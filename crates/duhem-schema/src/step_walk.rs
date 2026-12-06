//! Shared enumeration for rules that apply to every authored step block.

use crate::source::{SourceMap, SourcePathSegment as Segment};
use crate::{Check, SourceLocation, Step, VerificationDefinition};

/// A step-bearing block and its diagnostic context. Only check bodies carry
/// `check`; lifecycle blocks and reusable templates never contribute judgment.
pub struct StepBlock<'a> {
    pub steps: &'a [Step],
    pub site: String,
    pub check: Option<&'a Check>,
    /// True for a list nested inside a step (a loop body or a step group)
    /// rather than a root list of the definition.
    pub nested: bool,
    pub(crate) path: Vec<Segment>,
    authored_parent: Option<Vec<Segment>>,
}

impl StepBlock<'_> {
    /// Human-readable identity of a step within this block.
    pub fn step_site(&self, index: usize) -> String {
        let separator = if self.check.is_some() { " /" } else { "" };
        format!("{}{separator} step {index}", self.site)
    }

    pub(crate) fn authored_path(
        &self,
        definition: &VerificationDefinition,
        index: usize,
    ) -> Vec<Segment> {
        let block = self.authored_parent.as_deref().unwrap_or(&self.path);
        definition
            .source_map
            .authored_step_path(block, index, &self.steps[index])
    }

    /// Source of this step in a composed verification.
    pub fn source_path<'a>(
        &self,
        definition: &'a VerificationDefinition,
        index: usize,
    ) -> Option<&'a std::path::Path> {
        let path = self.authored_path(definition, index);
        definition.source_map.file_for_node(&path)
    }

    /// Authored location of a step field, when retained by the loader.
    pub fn location(
        &self,
        definition: &VerificationDefinition,
        index: usize,
        fields: &[&str],
    ) -> Option<SourceLocation> {
        let mut path = self.authored_path(definition, index);
        path.extend(fields.iter().map(|field| Segment::key(*field)));
        definition.source_map.node_location(&path)
    }
}

/// All step collections, including lifecycle scopes, flow templates and nested
/// loop bodies. Rules visit each block's direct steps rather than re-enumerating
/// containers or recursively calling `Step::actions` themselves.
pub fn step_blocks(definition: &VerificationDefinition) -> Vec<StepBlock<'_>> {
    let mut blocks = Vec::new();
    for (phase, steps) in [
        ("setup", &definition.setup),
        ("teardown", &definition.teardown),
    ] {
        collect(
            steps,
            phase.into(),
            vec![Segment::key(phase)],
            None,
            None,
            &definition.source_map,
            &mut blocks,
        );
    }
    for (name, flow) in &definition.flows {
        for (field, steps, site) in [
            ("steps", &flow.steps, format!("flow `{name}`")),
            ("cleanup", &flow.cleanup, format!("flow `{name}` cleanup")),
        ] {
            collect(
                steps,
                site,
                vec![
                    Segment::key("flows"),
                    Segment::key(name),
                    Segment::key(field),
                ],
                None,
                None,
                &definition.source_map,
                &mut blocks,
            );
        }
    }
    for (ci, criterion) in definition.criteria.iter().enumerate() {
        let path = vec![Segment::key("criteria"), Segment::index(ci)];
        let label = format!("criterion `{}`", criterion.id);
        for (phase, steps) in [
            ("setup", &criterion.setup),
            ("teardown", &criterion.teardown),
        ] {
            let mut path = path.clone();
            path.push(Segment::key(phase));
            collect(
                steps,
                format!("{label} {phase}"),
                path,
                None,
                None,
                &definition.source_map,
                &mut blocks,
            );
        }
        for (hi, check) in criterion.checks.iter().enumerate() {
            let label = format!("{label} / check `{}`", check.id);
            for (phase, steps) in [
                ("setup", &check.setup),
                ("steps", &check.steps),
                ("teardown", &check.teardown),
            ] {
                let mut path = path.clone();
                path.extend([
                    Segment::key("checks"),
                    Segment::index(hi),
                    Segment::key(phase),
                ]);
                let body = phase == "steps";
                let site = if body {
                    label.clone()
                } else {
                    format!("{label} {phase}")
                };
                collect(
                    steps,
                    site,
                    path,
                    body.then_some(check),
                    None,
                    &definition.source_map,
                    &mut blocks,
                );
            }
        }
    }
    blocks
}

fn collect<'a>(
    steps: &'a [Step],
    site: String,
    path: Vec<Segment>,
    check: Option<&'a Check>,
    authored_parent: Option<Vec<Segment>>,
    source_map: &SourceMap,
    blocks: &mut Vec<StepBlock<'a>>,
) {
    let source_block = authored_parent.as_deref().unwrap_or(&path);
    for (index, step) in steps.iter().enumerate() {
        let nested = if step.for_each_body.is_empty() {
            step.steps.as_deref().unwrap_or(&[])
        } else {
            &step.for_each_body
        };
        if !nested.is_empty() {
            let mut nested_path = path.clone();
            nested_path.extend([Segment::index(index), Segment::key("steps")]);
            let mut nested_source = source_map.authored_step_path(source_block, index, step);
            nested_source.push(Segment::key("steps"));
            collect(
                nested,
                site.clone(),
                nested_path,
                check,
                Some(nested_source),
                source_map,
                blocks,
            );
        }
    }
    blocks.push(StepBlock {
        steps,
        site,
        check,
        nested: authored_parent.is_some(),
        authored_parent,
        path,
    });
}

#[cfg(test)]
mod tests {
    use std::collections::BTreeSet;

    use super::*;

    #[test]
    fn walker_covers_the_schema_step_collections() {
        let definition = VerificationDefinition::from_yaml_str(include_str!(
            "../tests/fixtures/coverage-blocks.yaml"
        ))
        .unwrap();
        for block in step_blocks(&definition) {
            assert!(
                block.steps.iter().any(|step| step.uses.is_some()),
                "coverage fixture has no action in {}: {:?}",
                block.site,
                block.path
            );
        }
        let observed: BTreeSet<String> = step_blocks(&definition)
            .iter()
            .map(|block| {
                let (owner, field) = match block.path.as_slice() {
                    [Segment::Key(field)] => ("VerificationDefinition", field.as_str()),
                    [Segment::Key(root), _, Segment::Key(field)] if root == "fixtures" => {
                        ("Fixture", field.as_str())
                    }
                    [Segment::Key(root), _, Segment::Key(field)] if root == "flows" => {
                        ("Flow", field.as_str())
                    }
                    [Segment::Key(root), _, Segment::Key(field)] if root == "criteria" => {
                        ("Criterion", field.as_str())
                    }
                    [
                        Segment::Key(root),
                        _,
                        Segment::Key(checks),
                        _,
                        Segment::Key(field),
                    ] if root == "criteria" && checks == "checks" => ("Check", field.as_str()),
                    _ => ("Step", "steps"),
                };
                format!("{owner}.{field}")
            })
            .collect();
        let schema = crate::json_schema();
        let mut declared = BTreeSet::new();
        for (owner, definition) in schema["definitions"].as_object().unwrap() {
            if let Some(properties) = definition["properties"].as_object() {
                for (field, property) in properties {
                    if property["items"]["$ref"].as_str() == Some("#/definitions/Step") {
                        declared.insert(format!("{owner}.{field}"));
                    }
                }
            }
        }
        assert_eq!(
            observed, declared,
            "new schema step collections must join the shared walker"
        );
    }

    #[test]
    fn expanded_loop_bodies_are_visited_once_with_the_enclosing_scope() {
        let mut definition = VerificationDefinition::from_yaml_str(
            "verification: loop\nsetup:\n  - uses: cli/invoke\ncriteria: []\n",
        )
        .unwrap();
        let body = definition.setup[0].clone();
        definition.setup[0].uses = None;
        definition.setup[0].for_each_body = vec![body];
        let sites: Vec<_> = step_blocks(&definition)
            .into_iter()
            .flat_map(|block| {
                block
                    .steps
                    .iter()
                    .filter_map(|step| step.uses.as_ref().map(|_| block.site.clone()))
                    .collect::<Vec<_>>()
            })
            .collect();
        assert_eq!(sites, ["setup"]);
    }
}
