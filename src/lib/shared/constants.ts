export const GENERATOR_VERSION = "0.1.0-deterministic";

export const MAX_REPO_FILES = 60;
export const MAX_FILE_BYTES = 128 * 1024;
export const GITHUB_TIMEOUT_MS = 10_000;

export const SECRET_PATH_PATTERNS = [
  /(^|\/)\.env(\.|$)/i,
  /\.pem$/i,
  /\.key$/i,
  /\.p12$/i,
  /\.pfx$/i,
  /id_rsa/i,
  /id_ed25519/i,
  /service[-_]?account.*\.json$/i,
  /\.npmrc$/i,
  /\.netrc$/i,
];

export const ANALYSIS_STEP_KEYS = [
  "resolving_revision",
  "fetching",
  "analysing",
  "impact_analysis",
  "generating",
  "verifying",
] as const;

export type AnalysisStepKey = (typeof ANALYSIS_STEP_KEYS)[number];
