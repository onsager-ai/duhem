//! Engines supported by the pinned Playwright sidecar.
use std::str::FromStr;

#[derive(Debug, Default, Clone, Copy, PartialEq, Eq)]
pub enum BrowserEngine {
    #[default]
    Chromium,
    Webkit,
}

impl BrowserEngine {
    pub const fn as_str(self) -> &'static str {
        match self {
            Self::Chromium => "chromium",
            Self::Webkit => "webkit",
        }
    }
}

impl FromStr for BrowserEngine {
    type Err = String;

    fn from_str(value: &str) -> Result<Self, Self::Err> {
        match value {
            "chromium" => Ok(Self::Chromium),
            "webkit" => Ok(Self::Webkit),
            _ => Err("expected chromium or webkit".into()),
        }
    }
}
