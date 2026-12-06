use duhem_schema::{Expr, Path};

use super::{EvalContext, EvalRes, InconclusiveCause, Value, ValueShape, eval_value};

pub(super) fn evaluate(path: &Path, args: &[Expr], ctx: &dyn EvalContext) -> EvalRes {
    let operand = |index, name| -> EvalRes {
        let value = eval_value(&args[index], ctx)?;
        ctx.record_within_operand(path, args, name, &value);
        Ok(value)
    };
    let actual = operand(0, "actual")?;
    let expected = operand(1, "expected")?;
    let tolerance = operand(2, "tolerance")?;
    let actual_number = finite_number(&actual, "actual")?;
    let expected_number = finite_number(&expected, "expected")?;
    let tolerance_number = finite_number(&tolerance, "tolerance")?;
    if tolerance_number < 0.0 {
        return Err(InconclusiveCause::InvalidWithinOperand("tolerance"));
    }

    let within = match (actual, expected, tolerance) {
        (Value::Int(a), Value::Int(b), Value::Int(t)) => a.abs_diff(b) <= t as u64,
        (Value::Int(a), Value::Int(b), Value::Float(t)) => a.abs_diff(b) as f64 <= t,
        _ => (actual_number - expected_number).abs() <= tolerance_number,
    };
    Ok(Value::Bool(within))
}

fn finite_number(value: &Value, name: &'static str) -> Result<f64, InconclusiveCause> {
    match value {
        Value::Int(value) => Ok(*value as f64),
        Value::Float(value) if value.is_finite() => Ok(*value),
        Value::Float(_) => Err(InconclusiveCause::InvalidWithinOperand(name)),
        other => Err(InconclusiveCause::TypeMismatch {
            lhs: other.shape(),
            rhs: ValueShape::Float,
        }),
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::engine::{RunContext, RunState};
    use crate::eval::{EvalResult, operands};
    use duhem_schema::ExprStr;
    use serde_json::json;
    use std::collections::BTreeMap;

    #[test]
    fn compares_finite_values_with_an_inclusive_absolute_tolerance() {
        let state = RunState::new(BTreeMap::new());
        let ctx = RunContext::new(&state);
        for (args, expected) in [
            ("4, 4, 0", EvalResult::True),
            ("4, 5, 0", EvalResult::False),
            ("4, 5, 1", EvalResult::True),
            ("5, 4, 1", EvalResult::True),
            ("5.25, 5, 0.25", EvalResult::True),
            ("4.75, 5, 0.25", EvalResult::True),
            ("5.25, 5, 0.125", EvalResult::False),
            ("4.75, 5, 0.125", EvalResult::False),
            ("9007199254740992, 9007199254740993, 0", EvalResult::False),
            ("9007199254740992, 9007199254740993, 0.0", EvalResult::False),
        ] {
            let expr = ExprStr::from_source(&format!("$runtime.within({args})")).unwrap();
            assert_eq!(super::super::eval(&expr.parsed, &ctx), expected, "{args}");
        }
    }

    #[test]
    fn invalid_and_missing_operands_propagate_and_record_evaluated_values() {
        let state = RunState::new(BTreeMap::from([
            ("inf".into(), Value::Float(f64::INFINITY)),
            ("nan".into(), Value::Float(f64::NAN)),
        ]));
        let ctx = RunContext::new(&state);
        for (args, cause) in [
            (
                "4, 4, -1",
                InconclusiveCause::InvalidWithinOperand("tolerance"),
            ),
            (
                "4, 4, $inputs.nan",
                InconclusiveCause::InvalidWithinOperand("tolerance"),
            ),
            (
                "$inputs.inf, 4, 0",
                InconclusiveCause::InvalidWithinOperand("actual"),
            ),
            (
                "4, $inputs.nan, 0",
                InconclusiveCause::InvalidWithinOperand("expected"),
            ),
            (
                "4, 4, $inputs.missing",
                InconclusiveCause::MissingInput("missing".into()),
            ),
            (
                "4, '4', 0",
                InconclusiveCause::TypeMismatch {
                    lhs: ValueShape::Str,
                    rhs: ValueShape::Float,
                },
            ),
        ] {
            let expr = ExprStr::from_source(&format!("$runtime.within({args})")).unwrap();
            assert_eq!(
                super::super::eval(&expr.parsed, &ctx),
                EvalResult::Inconclusive(cause),
                "{args}"
            );
        }

        let expr = ExprStr::from_source("$runtime.within(10, 12, 1)").unwrap();
        let (result, values) = operands::evaluate(&expr, &ctx);
        assert_eq!(result, EvalResult::False);
        assert_eq!(values["$runtime.within(10, 12, 1).actual"], json!(10));
        assert_eq!(values["$runtime.within(10, 12, 1).expected"], json!(12));
        assert_eq!(values["$runtime.within(10, 12, 1).tolerance"], json!(1));
    }
}
