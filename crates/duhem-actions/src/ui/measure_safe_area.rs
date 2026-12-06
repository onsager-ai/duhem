//! Observe CSS safe areas and layout with one optional scoped override.

use std::collections::BTreeMap;

use async_trait::async_trait;
use serde::{Deserialize, Serialize};
use serde_json::json;

use crate::action::{Action, ActionContract, ActionCtx, ActionResult, FieldSpec};
use crate::playwright::{frame_selectors, to_selector};
use crate::{ActionError, Locator};

#[derive(Default, Deserialize)]
#[serde(deny_unknown_fields)]
struct With {
    #[serde(default)]
    samples: BTreeMap<String, Sample>,
    #[serde(default, rename = "override")]
    inset_override: Option<InsetOverride>,
}

#[derive(Deserialize)]
#[serde(deny_unknown_fields)]
struct Sample {
    locator: Locator,
    field: SampleField,
}

#[derive(Deserialize, Serialize)]
#[serde(rename_all = "snake_case")]
enum SampleField {
    Rect,
    PaddingBottom,
    TextGeometry,
}

#[derive(Deserialize)]
#[serde(deny_unknown_fields)]
struct InsetOverride {
    scope: Locator,
    property: String,
    px: f64,
}

fn top_level_selector(locator: &Locator) -> Result<String, ActionError> {
    if !frame_selectors(locator).is_empty() {
        return Err(invalid(
            "scope and sample locators must target the top-level document",
        ));
    }
    Ok(to_selector(locator))
}

fn invalid(message: &str) -> ActionError {
    ActionError::Playwright(format!("ui/measure-safe-area: {message}"))
}

impl With {
    fn driver_params(self) -> Result<serde_json::Value, ActionError> {
        if self.samples.len() > 16 {
            return Err(invalid("at most 16 samples are supported"));
        }
        let mut samples = serde_json::Map::new();
        for (name, sample) in self.samples {
            let selector = top_level_selector(&sample.locator)?;
            samples.insert(name, json!({ "selector": selector, "field": sample.field }));
        }
        let inset_override = if let Some(spec) = self.inset_override {
            let valid_property = spec.property.strip_prefix("--").is_some_and(|name| {
                !name.is_empty()
                    && name.chars().all(|c| {
                        c.is_ascii_alphanumeric() || matches!(c, '-' | '_') || c >= '\u{80}'
                    })
            });
            if !valid_property {
                return Err(invalid(
                    "override.property must be an unescaped CSS custom property name",
                ));
            }
            if !(0.0..=256.0).contains(&spec.px) {
                return Err(invalid("override.px must be a finite number from 0 to 256"));
            }
            let selector = top_level_selector(&spec.scope)?;
            json!({ "selector": selector, "property": spec.property, "px": spec.px })
        } else {
            serde_json::Value::Null
        };
        Ok(json!({ "samples": samples, "override": inset_override }))
    }
}

pub struct MeasureSafeArea;

#[async_trait]
impl Action for MeasureSafeArea {
    fn uses(&self) -> &'static str {
        "ui/measure-safe-area"
    }

    fn contract(&self) -> ActionContract {
        ActionContract {
            uses: self.uses(),
            summary: "Read native CSS safe-area insets and layout, optionally sampling with one scoped CSS custom-property override.",
            with: vec![
                FieldSpec::optional("samples"),
                FieldSpec::optional("override"),
            ],
            outputs: vec![
                "native",
                "browser",
                "layout_viewport",
                "visual_viewport",
                "samples",
                "override",
            ],
            secret_outputs: vec![],
            example: "- id: area\n  uses: ui/measure-safe-area\n  with: { samples: { bar: { locator: { testid: bar }, field: rect } } }",
        }
    }

    async fn invoke(
        &self,
        ctx: &ActionCtx<'_>,
        with: &serde_yml::Value,
    ) -> Result<ActionResult, ActionError> {
        let with = if with.is_null() {
            With::default()
        } else {
            serde_yml::from_value(with.clone()).map_err(|source| ActionError::InvalidWith {
                action: self.uses(),
                source,
            })?
        };
        let outputs = ctx
            .require_page()?
            .measure_safe_area(with.driver_params()?)
            .await
            .map_err(|error| invalid(&error.to_string()))?;
        let mut result = ActionResult::ok();
        for field in self.contract().outputs {
            result = result.with_output(field, outputs[field].clone());
        }
        Ok(result)
    }
}
