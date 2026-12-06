//! Built-in action library for verification checks.
//!
//! Houses the canonical action types — `ui/*`, `api/*`, `db/*`, etc.
//! — that Verification Definitions reference. UI actions drive a real
//! browser through the official Playwright Node sidecar (see
//! [`browser`]; spec #71), replacing the unmaintained octaltree
//! `playwright` crate. The `Locator` → selector mapping ([`playwright`])
//! stays pure and driver-independent.
//!
//! Authoring lives here; the executor (which sequences action
//! invocations into a check) lives in `duhem-runtime`.

pub mod action;
pub mod api;
pub mod browser;
pub mod browser_provision;
pub mod cli;
pub mod db;
pub mod error;
pub mod locator;
mod observe_window;
pub mod playwright;
pub mod process;
pub mod ui;
pub mod with;

pub use action::{
    Action, ActionContract, ActionCtx, ActionResult, DEFAULT_TIMEOUT, FieldSpec, Observation,
    Outcome, layer_for_uses, uses_requires_page,
};
pub use api::{Call, Observe, Poll, Stream};
pub use browser::{
    BrowserPerformanceObservation, BrowserSessionEvidence, CheckBrowser, Cookie, ElementState,
    NetworkBatch, NetworkEvent, Page, PwError, Rect, RunBrowser, SelectBy,
};
pub use cli::Invoke;
pub use db::{DbObserve, Query, Seed};
pub use error::ActionError;
pub use locator::{ExistenceState, Locator};
pub use playwright::to_selector;
pub use ui::{
    AssertElement, AssertUrl, Back, CaptureSession, Click, Emulate, Extract, Focus, Forward,
    MeasureSafeArea, Navigate, ObserveConsole, Press, Select, Type, Wait, validate_field_source,
};
pub use with::TimeoutSpec;

mod score;
pub use score::Score;

/// Every built-in action's contract — the single source of truth for
/// `duhem describe` / `duhem actions` and validate-time field checking.
pub fn catalog() -> Vec<ActionContract> {
    let mut contracts = vec![
        Navigate.contract(),
        ObserveConsole.contract(),
        Back.contract(),
        Forward.contract(),
        Click.contract(),
        Extract.contract(),
        Type.contract(),
        Select.contract(),
        Press.contract(),
        Focus.contract(),
        AssertElement.contract(),
        AssertUrl.contract(),
        CaptureSession.contract(),
        Wait.contract(),
        Emulate.contract(),
        MeasureSafeArea.contract(),
        Call.contract(),
        Observe.contract(),
        Poll.contract(),
        Stream.contract(),
        Query.contract(),
        DbObserve.contract(),
        Seed.contract(),
        Invoke.contract(),
        Score.contract(),
    ];
    contracts.extend(process::contracts());
    contracts
}

/// The contract for a single action by its `uses` string, if it exists.
pub fn contract_for(uses: &str) -> Option<ActionContract> {
    catalog().into_iter().find(|c| c.uses == uses)
}

#[cfg(test)]
mod catalog_tests {
    use super::{catalog, contract_for};

    #[test]
    fn catalog_is_complete_with_unique_uses() {
        let cat = catalog();
        assert_eq!(cat.len(), 29, "expected 29 action contracts");
        let mut uses: Vec<&str> = cat.iter().map(|c| c.uses).collect();
        uses.sort();
        uses.dedup();
        assert_eq!(uses.len(), 29, "every `uses` is unique");
    }

    #[test]
    fn contract_for_resolves_and_carries_the_documented_output() {
        // The spec's headline case: an agent can learn `satisfied` by tool.
        assert!(
            contract_for("ui/assert-element")
                .unwrap()
                .outputs
                .contains(&"satisfied")
        );
        assert!(
            contract_for("api/call")
                .unwrap()
                .outputs
                .contains(&"status")
        );
        assert_eq!(
            contract_for("ui/capture-session").unwrap().secret_outputs,
            vec!["state"]
        );
        assert!(contract_for("nope/nope").is_none());
    }
}
