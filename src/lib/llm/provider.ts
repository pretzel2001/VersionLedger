import { z } from "zod";
import type { ExtractedEvidence, ExtractedFact, ImpactRecord } from "../shared/types";

export const aiReportNarrativeSchema = z.object({
  overviewSummary: z.string().trim().min(1).max(2000),
  architectureSummary: z.string().trim().max(2000).nullable().optional(),
  apiSummary: z.string().trim().max(2000).nullable().optional(),
  dataModelSummary: z.string().trim().max(2000).nullable().optional(),
  changeImpactSummary: z.string().trim().max(2000).nullable().optional(),
  inferredNotes: z
    .array(
      z.object({
        statement: z.string().trim().min(1).max(600),
        citedEvidenceKeys: z
          .array(z.string().trim().min(1))
          .max(10)
          .nullable()
          .optional()
          .transform((v) => v ?? []),
      })
    )
    .max(10)
    .nullable()
    .optional()
    .transform((v) => v ?? []),
});

export type AiReportNarrative = z.infer<typeof aiReportNarrativeSchema>;

export interface LlmReportInput {
  repositoryFullName: string;
  commitSha: string;
  baseCommitSha?: string | null;
  refName?: string | null;
  facts: ExtractedFact[];
  evidence: ExtractedEvidence[];
  impacts: ImpactRecord[];
  skippedFiles: Array<{ path: string; reason: string }>;
}

export interface LlmReportResult {
  provider: string;
  model: string;
  generatorVersion: string;
  narrative: AiReportNarrative;
  durationMs: number;
  promptTokens?: number;
  completionTokens?: number;
}

export interface LlmProviderHealth {
  provider: string;
  reachable: boolean;
  model: string;
  modelAvailable: boolean;
  error?: string;
}

export interface LlmReportProvider {
  readonly id: string;
  readonly model: string;
  isConfigured(): boolean;
  healthCheck(): Promise<LlmProviderHealth>;
  generateReportNarrative(input: LlmReportInput): Promise<LlmReportResult>;
}
