//! Named browser-context declarations and selectors (spec #508).
use crate::source::{SourcePathSegment as S, check_path};
use crate::{Check, SourceLocation, Step, ValidationError, VerificationDefinition};

const DEFAULT_MAX_SESSIONS: usize = 4;

pub(crate) fn validate(
    v: &VerificationDefinition,
    outputs_for: &dyn Fn(&str) -> Vec<String>,
    errors: &mut Vec<ValidationError>,
) {
    super::session::validate_scopes(v, outputs_for, errors);
    // Validate authored selectors even if a flow has no browser actions.
    // A second pass over expanded actions checks inherited coverage.
    let mut expanded = v.clone();
    let expanded_ok = crate::flows::validate_and_expand(&mut expanded).is_ok();
    for (ci, criterion) in v.criteria.iter().enumerate() {
        for (ki, check) in criterion.checks.iter().enumerate() {
            let start = errors.len();
            let path = check_path(ci, ki, "sessions");
            let location = v.source_map.node_location(&path);
            let site = format!("criterion `{}` / check `{}`", criterion.id, check.id);
            if let Some(sessions) = &check.sessions {
                if check.session.is_some() {
                    error(
                        errors,
                        &site,
                        "`session:` and `sessions:` are mutually exclusive",
                        location,
                    );
                }
                let max = v.max_sessions.unwrap_or(DEFAULT_MAX_SESSIONS);
                if sessions.len() > max {
                    error(
                        errors,
                        &site,
                        &format!(
                            "`sessions:` declares {} contexts, exceeding defaults.max_sessions ({max})",
                            sessions.len()
                        ),
                        location,
                    );
                }
                for name in sessions.keys() {
                    // Session names must be bare names, not expression references.
                    if name.is_empty() || name.trim() != name || name.starts_with('$') {
                        error(
                            errors,
                            &site,
                            "`sessions:` keys must be non-empty bare names, never `$` expressions",
                            location,
                        );
                    }
                }
            }
            if expanded_ok {
                let expanded_check = &expanded.criteria[ci].checks[ki];
                for (field, steps) in [
                    ("steps", &expanded_check.steps),
                    ("setup", &expanded_check.setup),
                    ("teardown", &expanded_check.teardown),
                ] {
                    for (i, step) in steps
                        .iter()
                        .enumerate()
                        .filter(|(_, step)| step.flow.is_some())
                    {
                        let mut path = check_path(ci, ki, field);
                        path.push(S::index(i));
                        validate_step(&expanded, step, Some(check), path, &site, errors);
                    }
                }
            }
            for (i, step) in check.steps.iter().enumerate() {
                let mut path = check_path(ci, ki, "steps");
                path.push(S::index(i));
                validate_step(v, step, Some(check), path, &site, errors);
            }
            for field in ["setup", "teardown"] {
                let steps = if field == "setup" {
                    &check.setup
                } else {
                    &check.teardown
                };
                for (i, step) in steps.iter().enumerate() {
                    let mut path = check_path(ci, ki, field);
                    path.push(S::index(i));
                    validate_step(v, step, Some(check), path, &site, errors);
                }
            }
            v.source_map
                .tag_import_errors(&mut errors[start..], ci, Some(ki));
        }
        let start = errors.len();
        for (field, steps) in [
            ("setup", &criterion.setup),
            ("teardown", &criterion.teardown),
        ] {
            for (i, step) in steps.iter().enumerate() {
                validate_step(
                    v,
                    step,
                    None,
                    vec![S::key("criteria"), S::index(ci), S::key(field), S::index(i)],
                    field,
                    errors,
                );
            }
        }
        v.source_map
            .tag_import_errors(&mut errors[start..], ci, None);
    }
    for (field, steps) in [("setup", &v.setup), ("teardown", &v.teardown)] {
        for (i, step) in steps.iter().enumerate() {
            validate_step(
                v,
                step,
                None,
                vec![S::key(field), S::index(i)],
                field,
                errors,
            );
        }
    }
}

fn validate_step(
    v: &VerificationDefinition,
    step: &Step,
    check: Option<&Check>,
    path: Vec<S>,
    site: &str,
    errors: &mut Vec<ValidationError>,
) {
    let origin = match path.split_last() {
        Some((S::Index(index), block)) => v.source_map.authored_step_path(block, *index, step),
        _ => path,
    };
    if step.for_each.is_some() {
        for (index, inner) in step.for_each_body.iter().enumerate() {
            let mut inner_path = origin.clone();
            inner_path.extend([S::key("steps"), S::index(index)]);
            validate_step(v, inner, check, inner_path, site, errors);
        }
    }
    let start = errors.len();
    let ui = step
        .uses
        .as_deref()
        .is_some_and(|uses| uses.starts_with("ui/"));
    let location = v
        .source_map
        .step_matches(&origin, step)
        .then(|| {
            let mut field_path = origin.clone();
            let (field, raw) = match (step.session.as_deref(), step.uses.as_deref()) {
                (Some(session), _) => ("session", session),
                (None, Some(uses)) => ("uses", uses),
                (None, None) => return None,
            };
            field_path.push(S::key(field));
            v.source_map.scalar_location(&field_path, raw)
        })
        .flatten();
    if let Some(name) = &step.session {
        let message = if crate::expr::is_expression(name) {
            Some("step-level `session:` is a bare context name, never an expression; declare acquired state in check `sessions:`".to_string())
        } else if !ui && step.call.is_none() {
            Some("`session:` is only valid on browser-driving `ui/*` steps".to_string())
        } else if !check
            .and_then(|check| check.sessions.as_ref())
            .is_some_and(|sessions| sessions.contains_key(name))
        {
            Some(format!(
                "undeclared session `{name}`; declare it in the check's `sessions:` map"
            ))
        } else {
            None
        };
        if let Some(message) = message {
            error(errors, site, &message, location);
        }
    } else if ui && check.is_some_and(|check| check.sessions.is_some()) {
        error(
            errors,
            site,
            "every browser-driving step must name a `session:` when `sessions:` is declared",
            location,
        );
    }
    v.source_map.tag_step_errors(&mut errors[start..], &origin);
}

fn error(
    errors: &mut Vec<ValidationError>,
    site: &str,
    message: &str,
    location: Option<SourceLocation>,
) {
    errors.push(ValidationError::InvalidNamedSession {
        message: format!("{site}: {message}"),
        location,
    });
}
