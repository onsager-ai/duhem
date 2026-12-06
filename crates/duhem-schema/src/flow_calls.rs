//! Binding checks on authored calls, before flow parameters are substituted.

use std::collections::BTreeMap;

use serde_yml::Value;

use crate::source::{SourcePathSegment as Segment, walk_with_refs};
use crate::verification::{InputDecl, InputType};
use crate::{Expr, Path, PathRoot, SourceMap, Step, VerificationDefinition, expr};

pub(super) fn validate(
    definition: &VerificationDefinition,
    manifest_inputs: &BTreeMap<String, InputDecl>,
) -> Vec<String> {
    let mut errors = Vec::new();
    for block in crate::step_walk::step_blocks(definition) {
        let outer_flow = match block.path.as_slice() {
            [Segment::Key(root), Segment::Key(name), ..] if root == "flows" => Some(name.as_str()),
            _ => None,
        };
        let source = definition.source_map.for_path(&block.path);
        for (index, step) in block.steps.iter().enumerate() {
            let Some(name) = step
                .call
                .as_deref()
                .filter(|_| step.for_each_body.is_empty())
            else {
                continue;
            };
            let mut path = block.path.clone();
            path.push(Segment::index(index));
            let call = Call {
                name,
                definition,
                manifest_inputs,
                outer_flow,
                step,
                source,
                site: block.step_site(index),
                path,
            };
            call.validate(&mut errors);
        }
    }
    errors
}

/// Render the most specific available coordinate in the selected document.
pub(super) fn marked(source: &SourceMap, path: &[Segment], key: bool) -> String {
    let location = key
        .then(|| source.key_location(path))
        .flatten()
        .or_else(|| {
            (1..=path.len())
                .rev()
                .find_map(|end| source.node_location(&path[..end]))
        });
    match (source.file(), location) {
        (Some(file), Some(at)) => format!("{}:{}:{}: ", file.display(), at.line, at.column),
        (Some(file), None) => format!("{}: ", file.display()),
        (None, Some(at)) => format!("line {}, column {}: ", at.line, at.column),
        (None, None) => String::new(),
    }
}

struct Call<'a> {
    name: &'a str,
    definition: &'a VerificationDefinition,
    manifest_inputs: &'a BTreeMap<String, InputDecl>,
    outer_flow: Option<&'a str>,
    step: &'a Step,
    source: &'a SourceMap,
    site: String,
    path: Vec<Segment>,
}

impl Call<'_> {
    fn error(&self, path: &[Segment], key: bool, message: &str, errors: &mut Vec<String>) {
        let mark = marked(self.source, path, key);
        errors.push(format!(
            "{mark}{}: flow `{}` {message}",
            self.site, self.name
        ));
    }

    fn validate(&self, errors: &mut Vec<String>) {
        let mut call_path = self.path.clone();
        call_path.push(Segment::key("call"));
        let Some(flow) = self.definition.flows.get(self.name) else {
            let mark = marked(self.source, &call_path, true);
            errors.push(format!("{mark}{}: unknown flow `{}`", self.site, self.name));
            return;
        };
        let mut with_path = self.path.clone();
        with_path.push(Segment::key("with"));
        let with = self.step.with.as_mapping();
        if with.is_none() && !self.step.with.is_null() {
            self.error(
                &with_path,
                false,
                "expects `with:` to be a parameter map",
                errors,
            );
            return;
        }
        for param in flow.params.keys() {
            if !with.is_some_and(|args| args.contains_key(Value::String(param.clone()))) {
                let path = if with.is_some() {
                    &with_path
                } else {
                    &call_path
                };
                self.error(
                    path,
                    with.is_none(),
                    &format!("is missing parameter `{param}`"),
                    errors,
                );
            }
        }
        for (key, value) in with.into_iter().flatten() {
            let Some(param) = key.as_str() else {
                self.error(&with_path, false, "requires string parameter names", errors);
                continue;
            };
            with_path.push(Segment::key(param));
            match flow.params.get(param) {
                Some(decl) => self.validate_binding(param, decl, value, &mut with_path, errors),
                None => self.error(
                    &with_path,
                    true,
                    &format!("received unknown parameter `{param}`"),
                    errors,
                ),
            }
            with_path.pop();
        }
    }

    fn validate_binding(
        &self,
        param: &str,
        decl: &InputDecl,
        value: &Value,
        path: &mut Vec<Segment>,
        errors: &mut Vec<String>,
    ) {
        let mut invalid_reference = false;
        walk_with_refs(value, path, &mut |expression, _, path| {
            expression.walk_paths(|reference| {
                if !invalid_reference && let Some(reason) = self.invalid_reference(reference) {
                    self.error(
                        path,
                        false,
                        &format!("parameter `{param}` {reason}"),
                        errors,
                    );
                    invalid_reference = true;
                }
            });
        });
        if !invalid_reference
            && let Some(expected) = decl.kind
            && let Some(actual) = self.value_type(value)
            && actual != expected.as_str()
            && (expected, actual) != (InputType::Number, "integer")
        {
            self.error(
                path,
                false,
                &format!("parameter `{param}` expects `{expected}`, got `{actual}`"),
                errors,
            );
        }
    }

    fn invalid_reference(&self, path: &Path) -> Option<String> {
        match (path.root, path.segments(), self.outer_flow) {
            (PathRoot::Inputs, [name, ..], None) if !self.definition.inputs.contains_key(name) => {
                Some(format!("references undeclared input `{name}`"))
            }
            (PathRoot::Inputs, _, Some(flow)) => Some(format!(
                "violates flow `{flow}` hygiene: flow calls cannot reference caller `$inputs`"
            )),
            (PathRoot::Steps, _, Some(flow))
                if self.path.get(2) == Some(&Segment::key("steps")) =>
            {
                Some(format!(
                    "violates flow `{flow}` hygiene: flow body calls cannot reference `$steps`"
                ))
            }
            (PathRoot::Steps, [id, ..], Some(flow)) if !self.cleanup_can_read(flow, id) => Some(
                format!("references `$steps.{id}`, which is not a prior step of flow `{flow}`"),
            ),
            (PathRoot::Loop, [root, name, ..], Some(flow))
                if root == "params" && !self.definition.flows[flow].params.contains_key(name) =>
            {
                Some(format!(
                    "references unknown param `{name}` in flow `{flow}`"
                ))
            }
            _ => None,
        }
    }

    fn cleanup_can_read(&self, flow: &str, id: &str) -> bool {
        let flow = &self.definition.flows[flow];
        crate::step_groups::tree(&flow.steps)
            .into_iter()
            .chain(
                crate::step_groups::tree(&flow.cleanup)
                    .into_iter()
                    .take_while(|step| !std::ptr::eq(*step, self.step)),
            )
            .any(|step| step.id.as_deref() == Some(id))
    }

    fn value_type(&self, value: &Value) -> Option<&'static str> {
        match value {
            Value::String(raw) if expr::is_expression(raw) => match expr::parse(raw).ok()? {
                Expr::Path(path) => match (path.root, path.segments()) {
                    (PathRoot::Inputs, [name]) => {
                        let decl = self.definition.inputs.get(name)?;
                        if decl.inherit {
                            self.manifest_inputs.get(name)?.kind.map(InputType::as_str)
                        } else {
                            decl.kind.map(InputType::as_str)
                        }
                    }
                    (PathRoot::Loop, [root, name])
                        if root == "params" && raw.starts_with("$params.") =>
                    {
                        self.definition
                            .flows
                            .get(self.outer_flow?)?
                            .params
                            .get(name)?
                            .kind
                            .map(InputType::as_str)
                    }
                    (PathRoot::Pages, [_, _]) => Some("object"),
                    _ => None,
                },
                Expr::Call { path, .. } if path.root == PathRoot::Pages => Some("object"),
                _ => None,
            },
            Value::String(_) => Some("string"),
            Value::Bool(_) => Some("boolean"),
            Value::Number(number) if number.is_i64() => Some("integer"),
            Value::Number(_) => Some("number"),
            Value::Sequence(_) => Some("array"),
            Value::Mapping(_) => Some("object"),
            Value::Null => Some("null"),
            Value::Tagged(_) => None,
        }
    }
}
