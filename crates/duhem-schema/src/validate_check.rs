//! Check references and assertions, including seed timing.
use super::*;

pub(super) fn validate_check(
    c: &Criterion,
    criterion_index: usize,
    ch: &Check,
    check_index: usize,
    definition: &DefinitionScope<'_>,
    errs: &mut Vec<ValidationError>,
) {
    let DefinitionScope {
        inputs,
        pages,
        flows,
        source_map,
        setup_outputs,
        outputs_for,
    } = *definition;
    let step_block = crate::source::check_path(criterion_index, check_index, "steps");
    let mut check_steps = Vec::new();
    for (index, step) in ch.steps.iter().enumerate() {
        let origin = source_map.authored_step_path(&step_block, index, step);
        let body = if step.for_each_body.is_empty() {
            step.steps.as_deref().unwrap_or(&[])
        } else {
            &step.for_each_body
        };
        let mut nested = origin.clone();
        nested.push(SourcePathSegment::key("steps"));
        check_steps.push((step, None, origin));
        for (index, body_step) in body.iter().enumerate() {
            let origin = source_map.authored_step_path(&nested, index, body_step);
            check_steps.push((body_step, step.as_binding.as_deref(), origin));
        }
    }
    let source_context_matches =
        source_map.check_context_matches(criterion_index, &c.id, check_index, &ch.id);
    if let Err(error) = ch.worst_case_step_count() {
        errs.push(ValidationError::UncomputableStepCount {
            criterion: c.id.clone(),
            check: ch.id.clone(),
            reason: error.to_string(),
        });
    }
    // A check with neither assertions nor steps can never produce a
    // verdict (the judge would see an empty aggregation). With steps
    // but no assertions the schema layer accepts — whether one of the
    // steps is a judging action (implicit judgment, spec #253) is a
    // catalog question the contract-aware CLI layer answers.
    if ch.assertions.is_empty() && ch.steps.is_empty() {
        errs.push(ValidationError::NothingToJudge {
            criterion: c.id.clone(),
            check: ch.id.clone(),
        });
    }

    let mut step_outputs: HashMap<&str, HashSet<String>> = HashMap::new();
    let mut seen_step_ids: HashSet<&str> = HashSet::new();

    for (s, _, origin) in &check_steps {
        let start = errs.len();
        if let Some(id) = &s.id {
            if !seen_step_ids.insert(id.as_str()) {
                errs.push(ValidationError::DuplicateStepId {
                    criterion: c.id.clone(),
                    check: ch.id.clone(),
                    id: id.clone(),
                });
            }
            let outputs = if let Some(call) = s.call.as_deref() {
                flows
                    .get(call)
                    .map(|flow| flow.outputs.keys().cloned().collect())
                    .unwrap_or_default()
            } else {
                effective_outputs(s, outputs_for)
            };
            if !crate::score::is_score(s) {
                step_outputs.insert(id.as_str(), outputs);
            }
        }
        source_map.tag_step_errors(&mut errs[start..], origin);
    }

    // Declared but not check-body-addressable (#441 Part B) — see
    // `PathScope::out_of_scope_setup_ids`.
    let out_of_scope_setup_ids: HashSet<&str> = c
        .setup
        .iter()
        .chain(ch.setup.iter())
        .filter(|step| {
            !step
                .uses
                .as_deref()
                .is_some_and(|uses| uses.starts_with("process/"))
        })
        .filter_map(|s| s.id.as_deref())
        .collect();

    // #579 exposes only process observations from nested setup blocks.
    // Existing ordinary setup outputs remain out of scope in the body.
    let mut body_setup_outputs = setup_outputs.clone();
    for step in c
        .setup
        .iter()
        .chain(&ch.setup)
        .flat_map(Step::actions)
        .filter(|step| {
            step.uses
                .as_deref()
                .is_some_and(|uses| uses.starts_with("process/"))
        })
    {
        if let Some(id) = step.id.as_deref() {
            body_setup_outputs.insert(id, effective_outputs(step, outputs_for));
        }
    }
    let scope = PathScope {
        active_loop: None,
        c,
        ch,
        step_outputs: &step_outputs,
        setup_outputs: &body_setup_outputs,
        out_of_scope_setup_ids: &out_of_scope_setup_ids,
        inputs,
        pages,
    };

    // Value-based `if:` (#440 Tier 2): a path may only read steps that
    // precede the conditioned step, so a forward or self reference
    // resolves like an undeclared step. Same resolver as assertions.
    let mut earlier_outputs: HashMap<&str, HashSet<String>> = HashMap::new();
    let mut seen_groups: HashSet<u32> = HashSet::new();
    for (idx, &(s, active_loop, ref origin)) in check_steps.iter().enumerate() {
        let start = errs.len();
        if matches!(
            s.uses.as_deref(),
            Some("api/observe" | "ui/observe-console")
        ) && let Some(window) = s.with.get("window")
            && let Some(problem) = crate::validate_observe_window::problem(window, |id| {
                earlier_outputs.contains_key(id)
            })
        {
            errs.push(ValidationError::InvalidFlow {
                message: format!(
                    "check `{}`: {} {problem}",
                    ch.id,
                    s.uses.as_deref().unwrap()
                ),
            });
        }
        if s.uses.as_deref() == Some("ui/observe-console") && s.with.get("window").is_none() {
            errs.push(ValidationError::InvalidFlow {
                message: format!("check `{}`: ui/observe-console window is required", ch.id),
            });
        }
        if let StepCondition::Expr(expr) = &s.condition {
            let location = source_map
                .step_matches(origin, s)
                .then(|| {
                    let mut path = origin.clone();
                    path.push(SourcePathSegment::key("if"));
                    source_map.scalar_location(&path, &expr.raw)
                })
                .flatten();
            let condition_scope = PathScope {
                step_outputs: &earlier_outputs,
                active_loop,
                ..scope
            };
            let site = RefSite::StepCondition {
                step: step_label(s, idx),
            };
            walk_checkable_paths(&expr.parsed, &mut |p, arity| {
                check_path(&condition_scope, p, arity, &expr.raw, &site, location, errs);
            });
        }
        // A group's `if:` (#614) reads what precedes the group, so it is
        // resolved at the first step inside the group, like entry time.
        for frame in &s.group {
            if let StepCondition::Expr(expr) = &frame.condition
                && seen_groups.insert(frame.key)
            {
                let condition_scope = PathScope {
                    step_outputs: &earlier_outputs,
                    active_loop,
                    ..scope
                };
                let site = RefSite::StepCondition {
                    step: format!("group `{}`", frame.label),
                };
                walk_checkable_paths(&expr.parsed, &mut |p, arity| {
                    check_path(&condition_scope, p, arity, &expr.raw, &site, None, errs);
                });
            }
        }
        if let Some(id) = s.id.as_deref()
            && let Some(outputs) = step_outputs.get(id)
        {
            earlier_outputs.insert(id, outputs.clone());
        }
        source_map.tag_step_errors(&mut errs[start..], origin);
    }

    // A browser session is acquired state, not an inline fixture. Only
    // a whole-string path reference is accepted: literals and runtime
    // calls could fabricate auth state at the authoring boundary. Once
    // parsed, the ordinary reference checker supplies the same
    // undeclared input/setup diagnostics as `with:` (#134).
    let mut session_outputs = setup_outputs.clone();
    for step in &c.setup {
        if let Some(id) = step.id.as_deref() {
            session_outputs.insert(id, effective_outputs(step, outputs_for));
        }
    }
    let own_setup_ids = ch.setup.iter().filter_map(|s| s.id.as_deref()).collect();
    let session_scope = PathScope {
        setup_outputs: &session_outputs,
        out_of_scope_setup_ids: &own_setup_ids,
        ..scope
    };
    for (name, raw) in ch
        .session
        .iter()
        .flatten()
        .map(|raw| (None, raw.as_str()))
        .chain(
            ch.sessions
                .iter()
                .flat_map(|sessions| sessions.iter())
                .filter_map(|(name, value)| {
                    value.as_ref().map(|expr| (Some(name), expr.raw.as_str()))
                }),
        )
    {
        let location = source_context_matches
            .then(|| {
                let mut path = crate::source::check_path(
                    criterion_index,
                    check_index,
                    if name.is_some() {
                        "sessions"
                    } else {
                        "session"
                    },
                );
                if let Some(name) = name {
                    path.push(SourcePathSegment::key(name));
                }
                source_map.scalar_location(&path, raw)
            })
            .flatten();
        match crate::expr::parse(raw) {
            Ok(Expr::Path(path)) => {
                if matches!(path.root, PathRoot::Steps | PathRoot::Loop) {
                    errs.push(ValidationError::InvalidSessionReference {
                        criterion: c.id.clone(),
                        check: ch.id.clone(),
                        value: raw.to_string(),
                        location,
                    });
                } else {
                    check_path(
                        &session_scope,
                        &path,
                        None,
                        raw,
                        &RefSite::Session,
                        location,
                        errs,
                    );
                }
            }
            _ => errs.push(ValidationError::InvalidSessionReference {
                criterion: c.id.clone(),
                check: ch.id.clone(),
                value: raw.to_string(),
                location,
            }),
        }
    }

    for (assertion_index, assertion) in ch.assertions.iter().enumerate() {
        assertion.walk_exprs(|expr_str| {
            let raw = expr_str.raw.as_str();
            let location = source_context_matches
                .then(|| {
                    source_map.assertion_location(
                        criterion_index,
                        check_index,
                        assertion_index,
                        assertion,
                        raw,
                    )
                })
                .flatten();
            walk_checkable_paths(&expr_str.parsed, &mut |p, arity| {
                check_path(&scope, p, arity, raw, &RefSite::Assertion, location, errs);
            });
        });
    }

    // Beyond assertions, a `$...` reference inside a step's `with:`
    // payload is the most common place an author writes one — and was
    // historically unscanned, so a typo'd or undeclared ref reached
    // the action as a literal `$...` string (#134). Walk every string
    // scalar in the (untyped) `with:` tree and resolve its references
    // against the same scope.
    for (idx, &(s, active_loop, ref origin)) in check_steps.iter().enumerate() {
        let start = errs.len();
        if let Some(expr) = &s.for_each {
            walk_checkable_paths(&expr.parsed, &mut |p, arity| {
                check_path(
                    &scope,
                    p,
                    arity,
                    &expr.raw,
                    &RefSite::StepWith {
                        step: step_label(s, idx),
                    },
                    None,
                    errs,
                );
            });
        }
        let scope = PathScope {
            active_loop: active_loop.or(s.as_binding.as_deref()),
            ..scope
        };
        let site = RefSite::StepWith {
            step: step_label(s, idx),
        };
        let authored = source_map.step_matches(origin, s);
        let mut source_path = origin.clone();
        source_path.push(SourcePathSegment::key("with"));
        crate::source::walk_with_strings(&s.with, &mut source_path, &mut |raw, path| {
            if crate::expr::is_expression(raw)
                && let Err(error) = crate::expr::parse(raw)
            {
                let location = authored
                    .then(|| source_map.scalar_location(path, raw))
                    .flatten();
                errs.push(ValidationError::InvalidWithExpression {
                    raw: raw.to_string(),
                    context: error.to_string(),
                    site: site.clone(),
                    location,
                });
            }
        });
        crate::source::walk_with_refs(&s.with, &mut source_path, &mut |expr, raw, path| {
            let location = authored
                .then(|| source_map.scalar_location(path, raw))
                .flatten();
            walk_checkable_paths(expr, &mut |p, arity| {
                check_path(&scope, p, arity, raw, &site, location, errs);
            });
        });
        source_map.tag_step_errors(&mut errs[start..], origin);
    }
}
