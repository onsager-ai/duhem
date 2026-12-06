//! Local criteria composition for Verification Definitions.

use std::collections::{HashMap, HashSet};
use std::path::{Component, Path, PathBuf};

use schemars::JsonSchema;
use serde::{Deserialize, Serialize};
use sha2::{Digest, Sha256};

use crate::manifest_path::validate_entry_path;
use crate::verification::{VerificationDefinition, reject_removed_fixture_syntax};
use crate::{Criterion, LoadError, SourceMap};

/// An explicit YAML path relative to the checkout root (or leaf directory).
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize, JsonSchema)]
#[serde(deny_unknown_fields)]
pub struct CriteriaInclude {
    pub criteria: PathBuf,
}

/// A file of reusable criteria and checks, bound by the importing definition.
#[derive(Deserialize, JsonSchema)]
#[serde(deny_unknown_fields)]
pub(crate) struct CriteriaFragment {
    #[schemars(length(min = 1))]
    criteria: Vec<Criterion>,
}

/// One imported source, recorded in include order.
#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
pub struct CriteriaImportSource {
    pub source: String,
    pub sha256: String,
}

/// Identity of a composed definition before runtime input values are applied.
#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
pub struct DefinitionProvenance {
    pub criteria_imports: Vec<CriteriaImportSource>,
    pub definition_digest: String,
}

impl VerificationDefinition {
    /// Whether the loader composed any criteria fragments into this definition.
    pub fn has_criteria_imports(&self) -> bool {
        !self.source_map.criteria_imports().is_empty()
    }

    /// Provenance for definitions with criteria imports. The digest binds
    /// the composed definition and the exact bytes of each imported fragment.
    pub fn definition_provenance(&self) -> Option<DefinitionProvenance> {
        let imports = self.source_map.criteria_imports();
        if imports.is_empty() {
            return None;
        }
        // Use YAML for the authored definition so untyped action values
        // (including YAML maps with non-string keys) remain serializable.
        let definition = self.to_yaml_string().ok()?;
        let bytes = serde_json::to_vec(&(definition, imports)).ok()?;
        Some(DefinitionProvenance {
            criteria_imports: imports.to_vec(),
            definition_digest: sha256(&bytes),
        })
    }
}

fn sha256(bytes: &[u8]) -> String {
    format!("{:x}", Sha256::digest(bytes))
}

pub(crate) fn compose(path: &Path, def: &mut VerificationDefinition) -> Result<(), LoadError> {
    if def.includes.is_empty() {
        return Ok(());
    }

    let root = crate::catalogs::suite_root(path);
    let canonical_root = canonicalize(&root)?;
    let mut seen = HashSet::new();
    let mut criteria = Vec::new();
    let mut sources = Vec::new();
    let mut source_map = SourceMap::default();
    for include in std::mem::take(&mut def.includes) {
        let entry = include.criteria;
        validate_entry_path(path, &entry)?;
        let entry_text = entry.to_string_lossy();
        if entry_text.contains([':', '\\', '*', '?', '[', ']', '{', '}'])
            || !matches!(
                entry.extension().and_then(|ext| ext.to_str()),
                Some("yml" | "yaml")
            )
        {
            return Err(invalid(
                path,
                format!(
                    "criteria import `{entry_text}` must be an explicit local .yml or .yaml path"
                ),
            ));
        }

        let target = root.join(&entry);
        let canonical = canonicalize(&target)?;
        if !canonical.starts_with(&canonical_root) {
            return Err(invalid(
                path,
                format!(
                    "criteria import `{entry_text}` resolves outside the checkout or leaf directory"
                ),
            ));
        }
        if !seen.insert(canonical.clone()) {
            return Err(invalid(
                path,
                format!("repeated criteria import `{entry_text}`"),
            ));
        }

        // Only read ordinary files, so a FIFO or device cannot block the loader.
        let metadata = canonical.metadata().map_err(|source| LoadError::Io {
            path: target.clone(),
            source,
        })?;
        if !metadata.is_file() {
            return Err(invalid(&target, "criteria import must be a file".into()));
        }
        let src = std::fs::read_to_string(&canonical).map_err(|source| LoadError::Io {
            path: target.clone(),
            source,
        })?;
        let yaml_error = |source| LoadError::Yaml {
            path: target.clone(),
            source,
        };
        reject_removed_fixture_syntax(&src).map_err(yaml_error)?;
        let fragment: CriteriaFragment =
            serde_yml::from_str(&src).map_err(|source| yaml_error(source.into()))?;
        if fragment.criteria.is_empty() {
            return Err(invalid(
                &target,
                "criteria import must contain at least one criterion".into(),
            ));
        }

        let relative = entry
            .components()
            .filter_map(|component| match component {
                Component::Normal(part) => Some(part.to_string_lossy()),
                _ => None,
            })
            .collect::<Vec<_>>()
            .join("/");
        source_map.append_import(SourceMap::from_yaml(&src), target, fragment.criteria.len());
        sources.push(CriteriaImportSource {
            source: relative,
            sha256: sha256(src.as_bytes()),
        });
        criteria.extend(fragment.criteria);
    }
    source_map.finish_imports(path, std::mem::take(&mut def.source_map), sources);
    def.source_map = source_map;
    criteria.append(&mut def.criteria);
    def.criteria = criteria;
    check_ids(path, def)
}

fn canonicalize(path: &Path) -> Result<PathBuf, LoadError> {
    std::fs::canonicalize(path).map_err(|source| LoadError::Io {
        path: path.to_path_buf(),
        source,
    })
}

fn invalid(path: &Path, message: String) -> LoadError {
    LoadError::InvalidCriteriaImport {
        path: path.to_path_buf(),
        message,
    }
}

fn check_ids(leaf: &Path, def: &VerificationDefinition) -> Result<(), LoadError> {
    let mut criteria = HashMap::new();
    let mut checks = HashMap::new();
    for (ci, criterion) in def.criteria.iter().enumerate() {
        let source = def.source_map.imported_criterion_path(ci);
        let describe = |check| def.source_map.id_site(leaf, ci, check);
        if let Some(previous) = criteria.insert(criterion.id.as_str(), ci) {
            let first = def.source_map.id_site(leaf, previous, None);
            return Err(invalid(
                leaf,
                format!(
                    "{}: duplicate criterion id `{}` (first declared at {first})",
                    describe(None),
                    criterion.id
                ),
            ));
        }
        if source.is_some() && criterion.id.trim().is_empty() {
            return Err(invalid(
                leaf,
                format!("{}: criterion id must be nonempty", describe(None)),
            ));
        }
        for (hi, check) in criterion.checks.iter().enumerate() {
            if source.is_some() && check.id.trim().is_empty() {
                return Err(invalid(
                    leaf,
                    format!("{}: check id must be nonempty", describe(Some(hi))),
                ));
            }
            if let Some((previous_ci, previous_hi)) = checks.insert(check.id.as_str(), (ci, hi))
                && (source.is_some()
                    || def
                        .source_map
                        .imported_criterion_path(previous_ci)
                        .is_some())
            {
                let first = def.source_map.id_site(leaf, previous_ci, Some(previous_hi));
                return Err(invalid(
                    leaf,
                    format!(
                        "{}: duplicate check id `{}` (first declared at {first})",
                        describe(Some(hi)),
                        check.id
                    ),
                ));
            }
        }
    }
    Ok(())
}
