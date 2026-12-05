export type EvidenceKind =
  | "package_manifest"
  | "typescript_route"
  | "openapi"
  | "sql_schema"
  | "markdown_doc"
  | "commit_diff"
  | "ci_check";

export interface ExtractedEvidence {
  key: string;
  evidenceType: EvidenceKind;
  repositoryPath: string | null;
  lineStart: number | null;
  lineEnd: number | null;
  contentHash: string | null;
  description: string;
  metadata?: Record<string, unknown>;
}

export interface ExtractedFact {
  category:
    | "project"
    | "api"
    | "data"
    | "dependency"
    | "documentation"
    | "configuration";
  subject: string | null;
  statement: string;
  confidence: "high" | "medium" | "low";
  isInference: boolean;
  evidenceKeys: string[];
  metadata?: Record<string, unknown>;
}

export interface ImpactRecord {
  filePath: string;
  oldFilePath?: string | null;
  changeType: "added" | "modified" | "deleted" | "renamed";
  impactType:
    | "api"
    | "database"
    | "dependency"
    | "configuration"
    | "test"
    | "documentation"
    | "other";
  affectedSection: string | null;
  rationale: string;
  confidence: "high" | "medium" | "low";
  evidenceKey?: string | null;
}

export type VerificationStatus = "passed" | "failed" | "not_run" | "inconclusive";

export interface VerificationCheckInput {
  checkType: string;
  status: VerificationStatus;
  message: string;
  details?: Record<string, unknown>;
}

export interface RepositoryFileArtifact {
  path: string;
  sha: string | null;
  content: string;
}

export interface AnalysisOutput {
  evidence: ExtractedEvidence[];
  facts: ExtractedFact[];
  skippedFiles: Array<{ path: string; reason: string }>;
  supportedFilesCount: number;
}
