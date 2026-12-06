//! Source locations retained alongside a parsed Verification Definition.
//!
//! `serde_yml::Value` intentionally contains values only.  Its libyaml
//! parser does expose an exact start mark for every YAML node, so the VD
//! parser records those marks in a sidecar map while the ordinary serde
//! representation remains unchanged.

use std::borrow::Cow;
use std::collections::BTreeMap;
use std::path::{Path, PathBuf};

use serde_yml::libyml::error::Mark;
use serde_yml::libyml::parser::{Event, Parser};

use crate::{Assertion, CriteriaImportSource, Expr, Step, ValidationError};

/// A one-based source position suitable for editor diagnostics.
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub struct SourceLocation {
    pub line: usize,
    pub column: usize,
}

#[derive(Debug, Clone, PartialEq, Eq, PartialOrd, Ord)]
pub(crate) enum SourcePathSegment {
    Key(String),
    Index(usize),
}

impl SourcePathSegment {
    pub(crate) fn key(value: impl Into<String>) -> Self {
        Self::Key(value.into())
    }

    pub(crate) fn index(value: usize) -> Self {
        Self::Index(value)
    }
}

#[derive(Debug, Clone)]
struct SourceNode {
    location: SourceLocation,
    scalar: Option<String>,
}

/// Stable authored coordinate for a step after flow expansion.
#[derive(Debug, Clone)]
pub(crate) enum StepSourceOrigin {
    AuthoredCheck { indices: Vec<usize> },
    FlowDefinition { name: String, indices: Vec<usize> },
}

impl StepSourceOrigin {
    pub(crate) fn prepend_group(&mut self, owner: Option<&str>, index: usize) {
        match self {
            Self::AuthoredCheck { indices } if owner.is_none() => indices.insert(0, index),
            Self::FlowDefinition { name, indices } if owner == Some(name.as_str()) => {
                indices.insert(0, index);
            }
            _ => {}
        }
    }
}

/// Exact YAML-node marks keyed by their structural path.
///
/// This is public only because `VerificationDefinition` is publicly
/// constructible with struct syntax. It is skipped by serde and JSON Schema,
/// and callers should leave it at `Default::default()` for definitions that
/// did not come from YAML source.
#[doc(hidden)]
#[derive(Debug, Clone, Default)]
pub struct SourceMap {
    nodes: BTreeMap<Vec<SourcePathSegment>, SourceNode>,
    keys: BTreeMap<Vec<SourcePathSegment>, SourceLocation>,
    expanded_step_origins: BTreeMap<Vec<SourcePathSegment>, Vec<StepSourceOrigin>>,
    importing_leaf: Option<PathBuf>,
    imported_criteria: Vec<PathBuf>,
    criteria_imports: Vec<CriteriaImportSource>,
}

// Source provenance is not part of a Verification Definition's semantic
// identity. Keeping it out of equality preserves existing round-trip and
// composition behavior.
impl PartialEq for SourceMap {
    fn eq(&self, _other: &Self) -> bool {
        true
    }
}

fn criterion_index(path: &[SourcePathSegment]) -> Option<usize> {
    match path {
        [
            SourcePathSegment::Key(key),
            SourcePathSegment::Index(index),
            ..,
        ] if key == "criteria" => Some(*index),
        _ => None,
    }
}

fn shift_criterion(path: &mut [SourcePathSegment], offset: usize) -> bool {
    if let [
        SourcePathSegment::Key(key),
        SourcePathSegment::Index(index),
        ..,
    ] = path
        && key == "criteria"
    {
        *index += offset;
        return true;
    }
    false
}

fn flow_steps_path(name: &str) -> Vec<SourcePathSegment> {
    vec![
        SourcePathSegment::key("flows"),
        SourcePathSegment::key(name),
        SourcePathSegment::key("steps"),
    ]
}

impl SourceMap {
    pub(crate) fn append_import(&mut self, fragment: Self, path: PathBuf, count: usize) {
        let offset = self.imported_criteria.len();
        self.nodes
            .extend(fragment.nodes.into_iter().filter_map(|(mut path, node)| {
                shift_criterion(&mut path, offset).then_some((path, node))
            }));
        self.keys.extend(
            fragment
                .keys
                .into_iter()
                .filter_map(|(mut path, location)| {
                    shift_criterion(&mut path, offset).then_some((path, location))
                }),
        );
        self.imported_criteria
            .extend(std::iter::repeat_n(path, count));
    }

    pub(crate) fn finish_imports(
        &mut self,
        leaf: &Path,
        authored: Self,
        imports: Vec<CriteriaImportSource>,
    ) {
        self.importing_leaf = Some(leaf.to_path_buf());
        let offset = self.imported_criteria.len();
        self.nodes
            .extend(authored.nodes.into_iter().map(|(mut path, node)| {
                shift_criterion(&mut path, offset);
                (path, node)
            }));
        self.keys
            .extend(authored.keys.into_iter().map(|(mut path, location)| {
                shift_criterion(&mut path, offset);
                (path, location)
            }));
        self.criteria_imports = imports;
    }

    pub(crate) fn criteria_imports(&self) -> &[CriteriaImportSource] {
        &self.criteria_imports
    }

    #[doc(hidden)]
    pub fn imported_criterion_path(&self, criterion: usize) -> Option<&Path> {
        self.imported_criteria.get(criterion).map(PathBuf::as_path)
    }

    pub(crate) fn imported_path_for_node(&self, path: &[SourcePathSegment]) -> Option<&Path> {
        self.imported_criterion_path(criterion_index(path)?)
    }

    pub(crate) fn file_for_node(&self, path: &[SourcePathSegment]) -> Option<&Path> {
        self.imported_path_for_node(path)
            .or(self.importing_leaf.as_deref())
    }

    pub(crate) fn id_site(&self, leaf: &Path, criterion: usize, check: Option<usize>) -> String {
        let path = self.imported_criterion_path(criterion).unwrap_or(leaf);
        match self.id_location(criterion, check) {
            Some(at) => format!("{}:{}:{}", path.display(), at.line, at.column),
            None => path.display().to_string(),
        }
    }

    pub(crate) fn id_location(
        &self,
        criterion: usize,
        check: Option<usize>,
    ) -> Option<SourceLocation> {
        let path = match check {
            Some(check) => check_path(criterion, check, "id"),
            None => vec![
                SourcePathSegment::key("criteria"),
                SourcePathSegment::index(criterion),
                SourcePathSegment::key("id"),
            ],
        };
        self.node_location(&path)
    }

    pub(crate) fn tag_import_errors(
        &self,
        errors: &mut [ValidationError],
        criterion: usize,
        check: Option<usize>,
    ) {
        if let Some(path) = self.imported_criterion_path(criterion) {
            let fallback = self.id_location(criterion, check);
            for error in errors {
                *error = error.clone().at_source(path, fallback);
            }
        }
    }

    pub(crate) fn tag_import_node_errors(
        &self,
        errors: &mut [ValidationError],
        path: &[SourcePathSegment],
    ) {
        if let Some(file) = self.imported_path_for_node(path) {
            let fallback = self.node_location(path);
            for error in errors {
                *error = error.clone().at_source(file, fallback);
            }
        }
    }

    pub(crate) fn tag_step_errors(
        &self,
        errors: &mut [ValidationError],
        path: &[SourcePathSegment],
    ) {
        if errors.is_empty() {
            return;
        }
        if let Some(file) = self.file_for_node(path) {
            let location = self.node_location(path);
            for error in errors {
                *error = error.clone().at_source(file, location);
            }
        }
    }

    pub(crate) fn from_yaml(source: &str) -> Self {
        let mut map = Self::default();
        let mut parser = Parser::new(Cow::Borrowed(source.as_bytes()));

        while let Ok((event, mark)) = parser.parse_next_event() {
            match event {
                Event::MappingStart(_) | Event::SequenceStart(_) | Event::Scalar(_) => {
                    map.record_node(event, mark, &mut parser, &mut Vec::new());
                    break;
                }
                Event::StreamEnd => break,
                _ => {}
            }
        }
        map
    }

    /// Return a mark only when both the structural path and decoded scalar
    /// agree. The value check is what makes locations safe after loaders have
    /// expanded or composed a definition: stale indices fall back instead of
    /// pointing at an unrelated node.
    pub(crate) fn scalar_location(
        &self,
        path: &[SourcePathSegment],
        expected: &str,
    ) -> Option<SourceLocation> {
        self.nodes
            .get(path)
            .and_then(|node| (node.scalar.as_deref() == Some(expected)).then_some(node.location))
    }

    /// Location of whatever node sits at `path`, scalar or not (a
    /// sequence or mapping's location is its opening mark). Unlike
    /// [`SourceMap::scalar_location`], this has no authored value to
    /// cross-check against a stale index, so callers should only use
    /// it for structural nodes a loader doesn't rewrite in place —
    /// e.g. a `steps:` sequence, never a `$...`-bearing scalar.
    pub(crate) fn node_location(&self, path: &[SourcePathSegment]) -> Option<SourceLocation> {
        self.nodes.get(path).map(|node| node.location)
    }

    pub(crate) fn key_location(&self, path: &[SourcePathSegment]) -> Option<SourceLocation> {
        self.keys.get(path).copied()
    }

    pub(crate) fn check_context_matches(
        &self,
        criterion_index: usize,
        criterion_id: &str,
        check_index: usize,
        check_id: &str,
    ) -> bool {
        let criterion = vec![
            SourcePathSegment::key("criteria"),
            SourcePathSegment::index(criterion_index),
            SourcePathSegment::key("id"),
        ];
        let check = check_path(criterion_index, check_index, "id");
        self.scalar_location(&criterion, criterion_id).is_some()
            && self.scalar_location(&check, check_id).is_some()
    }

    pub(crate) fn record_expanded_step_origins(
        &mut self,
        block: Vec<SourcePathSegment>,
        origins: Vec<StepSourceOrigin>,
    ) {
        self.expanded_step_origins.entry(block).or_insert(origins);
    }

    /// Map an expanded step back to its authored step mapping.
    pub(crate) fn authored_step_path(
        &self,
        block: &[SourcePathSegment],
        index: usize,
        step: &Step,
    ) -> Vec<SourcePathSegment> {
        use SourcePathSegment::Index;

        if let Some(origin) = self
            .expanded_step_origins
            .get(block)
            .and_then(|origins| origins.get(index))
        {
            let (mut path, indices) = match origin {
                StepSourceOrigin::AuthoredCheck { indices } => (block.to_vec(), indices),
                StepSourceOrigin::FlowDefinition { name, indices } => {
                    (flow_steps_path(name), indices)
                }
            };
            for (depth, index) in indices.iter().enumerate() {
                if depth > 0 {
                    path.push(SourcePathSegment::key("steps"));
                }
                path.push(Index(*index));
            }
            return path;
        }

        if let Some(origin) = &step.flow {
            let mut path = flow_steps_path(&origin.name);
            path.push(Index(origin.inner_index as usize));
            // A lifecycle or loop expansion may not carry a full authored
            // coordinate. Use the flow name, but only use the index if it
            // still identifies this action.
            if !self.step_matches(&path, step) {
                path.pop();
            }
            return path;
        }
        let mut path = block.to_vec();
        path.push(Index(index));
        path
    }

    pub(crate) fn step_matches(&self, path: &[SourcePathSegment], step: &Step) -> bool {
        let identity = if let Some(id) = step.id.as_deref().filter(|_| step.flow.is_none()) {
            ("id", id)
        } else if let Some(uses) = step.uses.as_deref() {
            ("uses", uses)
        } else if let Some(call) = step.call.as_deref() {
            ("call", call)
        } else {
            return false;
        };
        let mut path = path.to_vec();
        path.push(SourcePathSegment::key(identity.0));
        self.scalar_location(&path, identity.1).is_some()
    }

    pub(crate) fn assertion_location(
        &self,
        criterion_index: usize,
        check_index: usize,
        assertion_index: usize,
        assertion: &Assertion,
        raw: &str,
    ) -> Option<SourceLocation> {
        let mut path = check_path(criterion_index, check_index, "assertions");
        path.push(SourcePathSegment::index(assertion_index));
        match assertion {
            Assertion::Expr(_) => {}
            Assertion::TypeCheck { .. } | Assertion::Matches { .. } | Assertion::In { .. } => {
                let operator = match assertion {
                    Assertion::TypeCheck { .. } => "type_check",
                    Assertion::Matches { .. } => "matches",
                    Assertion::In { .. } => "in",
                    _ => unreachable!(),
                };
                path.push(SourcePathSegment::key(operator));
                path.push(SourcePathSegment::key("value"));
            }
            Assertion::Exists { .. } => path.push(SourcePathSegment::key("exists")),
            Assertion::Equal { values } => {
                // `walk_exprs` cannot distinguish repeated identical values.
                let mut matches = values
                    .iter()
                    .enumerate()
                    .filter(|(_, value)| value.raw == raw);
                let (index, _) = matches.next()?;
                if matches.next().is_some() {
                    return None;
                }
                path.push(SourcePathSegment::key("equal"));
                path.push(SourcePathSegment::index(index));
            }
        }
        self.scalar_location(&path, raw)
    }

    fn record_node<'input>(
        &mut self,
        event: Event<'input>,
        mark: Mark,
        parser: &mut Parser<'input>,
        path: &mut Vec<SourcePathSegment>,
    ) {
        let location = SourceLocation {
            line: mark.line() as usize + 1,
            column: mark.column() as usize + 1,
        };
        match event {
            Event::Scalar(scalar) => {
                let scalar = String::from_utf8(scalar.value.into_vec()).ok();
                self.nodes
                    .insert(path.clone(), SourceNode { location, scalar });
            }
            Event::SequenceStart(_) => {
                self.nodes.insert(
                    path.clone(),
                    SourceNode {
                        location,
                        scalar: None,
                    },
                );
                let mut index = 0;
                loop {
                    let Ok((child, child_mark)) = parser.parse_next_event() else {
                        return;
                    };
                    if matches!(child, Event::SequenceEnd | Event::StreamEnd) {
                        return;
                    }
                    path.push(SourcePathSegment::Index(index));
                    self.record_node(child, child_mark, parser, path);
                    path.pop();
                    index += 1;
                }
            }
            Event::MappingStart(_) => {
                self.nodes.insert(
                    path.clone(),
                    SourceNode {
                        location,
                        scalar: None,
                    },
                );
                loop {
                    let Ok((key_event, key_mark)) = parser.parse_next_event() else {
                        return;
                    };
                    if matches!(key_event, Event::MappingEnd | Event::StreamEnd) {
                        return;
                    }
                    let key = match key_event {
                        Event::Scalar(key) => String::from_utf8(key.value.into_vec()).ok(),
                        other => {
                            // Complex mapping keys are not part of the VD schema. Consume
                            // the node so parsing stays aligned, but record no descendants
                            // under a fabricated key.
                            self.record_node(other, key_mark, parser, &mut Vec::new());
                            None
                        }
                    };
                    let Ok((value, value_mark)) = parser.parse_next_event() else {
                        return;
                    };
                    if let Some(key) = key {
                        path.push(SourcePathSegment::Key(key));
                        self.keys.insert(
                            path.clone(),
                            SourceLocation {
                                line: key_mark.line() as usize + 1,
                                column: key_mark.column() as usize + 1,
                            },
                        );
                        self.record_node(value, value_mark, parser, path);
                        path.pop();
                    } else {
                        self.record_node(value, value_mark, parser, &mut Vec::new());
                    }
                }
            }
            // Aliases do not expose the aliased scalar through this event API.
            // Omitting a mark is safer than pointing at the alias or anchor when
            // the precise offending value cannot be proven.
            Event::Alias(_)
            | Event::StreamStart
            | Event::StreamEnd
            | Event::DocumentStart
            | Event::DocumentEnd
            | Event::SequenceEnd
            | Event::MappingEnd => {}
        }
    }
}

pub(crate) fn check_path(
    criterion_index: usize,
    check_index: usize,
    field: &str,
) -> Vec<SourcePathSegment> {
    vec![
        SourcePathSegment::key("criteria"),
        SourcePathSegment::index(criterion_index),
        SourcePathSegment::key("checks"),
        SourcePathSegment::index(check_index),
        SourcePathSegment::key(field),
    ]
}

/// Walk substitutable expression strings inside an untyped `with:` value
/// while retaining the structural YAML path to each scalar.
pub(crate) fn walk_with_refs<F: FnMut(&Expr, &str, &[SourcePathSegment])>(
    with: &serde_yml::Value,
    source_path: &mut Vec<SourcePathSegment>,
    visit: &mut F,
) {
    match with {
        serde_yml::Value::String(raw) => {
            if crate::expr::is_expression(raw)
                && let Ok(expression) = crate::expr::parse(raw)
                && matches!(expression, Expr::Path(_) | Expr::Call { .. })
            {
                visit(&expression, raw, source_path);
            }
        }
        serde_yml::Value::Sequence(values) => {
            for (index, value) in values.iter().enumerate() {
                source_path.push(SourcePathSegment::index(index));
                walk_with_refs(value, source_path, visit);
                source_path.pop();
            }
        }
        serde_yml::Value::Mapping(values) => {
            for (key, value) in values {
                let Some(key) = key.as_str() else {
                    continue;
                };
                source_path.push(SourcePathSegment::key(key));
                walk_with_refs(value, source_path, visit);
                source_path.pop();
            }
        }
        _ => {}
    }
}

/// Walk every string scalar inside an untyped `with:` value while
/// retaining its structural YAML path. Callers use this broader walk
/// for syntax checks before [`walk_with_refs`] narrows parsed values to
/// substitutable path/call expressions.
pub(crate) fn walk_with_strings<F: FnMut(&str, &[SourcePathSegment])>(
    with: &serde_yml::Value,
    source_path: &mut Vec<SourcePathSegment>,
    visit: &mut F,
) {
    match with {
        serde_yml::Value::String(raw) => visit(raw, source_path),
        serde_yml::Value::Sequence(values) => {
            for (index, value) in values.iter().enumerate() {
                source_path.push(SourcePathSegment::index(index));
                walk_with_strings(value, source_path, visit);
                source_path.pop();
            }
        }
        serde_yml::Value::Mapping(values) => {
            for (key, value) in values {
                let Some(key) = key.as_str() else {
                    continue;
                };
                source_path.push(SourcePathSegment::key(key));
                walk_with_strings(value, source_path, visit);
                source_path.pop();
            }
        }
        _ => {}
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn records_exact_nested_scalar_mark() {
        let map = SourceMap::from_yaml("root:\n  - with:\n      url: $inputs.MISSING\n");
        let path = [
            SourcePathSegment::key("root"),
            SourcePathSegment::index(0),
            SourcePathSegment::key("with"),
            SourcePathSegment::key("url"),
        ];
        assert_eq!(
            map.scalar_location(&path, "$inputs.MISSING"),
            Some(SourceLocation {
                line: 3,
                column: 12,
            })
        );
        assert_eq!(map.scalar_location(&path, "$inputs.OTHER"), None);
    }
}
