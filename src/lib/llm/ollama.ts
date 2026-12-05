import "server-only";

import { ExternalServiceError } from "../shared/errors";
import { buildReportPrompt } from "./prompt-builder";
import {
  aiReportNarrativeSchema,
  type LlmProviderHealth,
  type LlmReportInput,
  type LlmReportProvider,
  type LlmReportResult,
} from "./provider";

const OLLAMA_JSON_SCHEMA = {
  type: "object",
  properties: {
    overviewSummary: { type: "string" },
    architectureSummary: { type: "string" },
    apiSummary: { type: "string" },
    dataModelSummary: { type: "string" },
    changeImpactSummary: { type: ["string", "null"] },
    inferredNotes: {
      type: "array",
      items: {
        type: "object",
        properties: {
          statement: { type: "string" },
          citedEvidenceKeys: { type: "array", items: { type: "string" } },
        },
        required: ["statement", "citedEvidenceKeys"],
      },
    },
  },
  required: [
    "overviewSummary",
    "architectureSummary",
    "apiSummary",
    "dataModelSummary",
    "inferredNotes",
  ],
};

function stripCodeFences(raw: string): string {
  const trimmed = raw.trim();
  const match = /^```(?:json)?\s*([\s\S]*?)\s*```$/i.exec(trimmed);
  return match ? match[1].trim() : trimmed;
}

interface OllamaTagsResponse {
  models?: Array<{ name: string; model?: string }>;
}

interface OllamaChatResponse {
  model?: string;
  done?: boolean;
  prompt_eval_count?: number;
  eval_count?: number;
  total_duration?: number;
  message?: {
    role?: string;
    content?: string;
  };
}

export class OllamaReportProvider implements LlmReportProvider {
  readonly id = "ollama";
  readonly model: string;
  private readonly baseUrl: string;
  private readonly numCtx: number;

  constructor(options?: {
    baseUrl?: string;
    model?: string;
    numCtx?: number;
  }) {
    this.baseUrl = (
      options?.baseUrl ??
      process.env.OLLAMA_BASE_URL ??
      "http://127.0.0.1:11434"
    )
      .trim()
      .replace(/\/+$/, "");
    this.model = (
      options?.model ??
      process.env.OLLAMA_MODEL ??
      "qwen2.5:3b"
    ).trim();
    const parsedCtx = Number(
      options?.numCtx ?? process.env.OLLAMA_NUM_CTX ?? 4096
    );
    this.numCtx = Number.isFinite(parsedCtx) && parsedCtx >= 1024 ? parsedCtx : 4096;
  }

  isConfigured(): boolean {
    return Boolean(this.baseUrl && this.model);
  }

  async healthCheck(): Promise<LlmProviderHealth> {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 2500);

    try {
      const res = await fetch(`${this.baseUrl}/api/tags`, {
        signal: controller.signal,
        cache: "no-store",
      });
      if (!res.ok) {
        return {
          provider: this.id,
          reachable: false,
          model: this.model,
          modelAvailable: false,
          error: `HTTP ${res.status}`,
        };
      }
      const data = (await res.json()) as OllamaTagsResponse;
      const models = data.models ?? [];
      const modelAvailable = models.some(
        (m) => m.name === this.model || m.model === this.model
      );
      return {
        provider: this.id,
        reachable: true,
        model: this.model,
        modelAvailable,
      };
    } catch (error) {
      return {
        provider: this.id,
        reachable: false,
        model: this.model,
        modelAvailable: false,
        error: error instanceof Error ? error.message : "Ollama unreachable",
      };
    } finally {
      clearTimeout(timer);
    }
  }

  async generateReportNarrative(input: LlmReportInput): Promise<LlmReportResult> {
    const { system, user } = buildReportPrompt(input);
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 60_000);
    const started = Date.now();

    try {
      const res = await fetch(`${this.baseUrl}/api/chat`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        signal: controller.signal,
        cache: "no-store",
        body: JSON.stringify({
          model: this.model,
          stream: false,
          format: OLLAMA_JSON_SCHEMA,
          options: {
            num_ctx: this.numCtx,
            temperature: 0.1,
          },
          messages: [
            { role: "system", content: system },
            { role: "user", content: user },
          ],
        }),
      });

      if (!res.ok) {
        const text = await res.text().catch(() => "");
        throw new ExternalServiceError(
          `Ollama returned ${res.status}: ${text.slice(0, 200)}`
        );
      }

      const data = (await res.json()) as OllamaChatResponse;
      const rawContent = data.message?.content ?? "";
      const jsonText = stripCodeFences(rawContent);
      const parsed = JSON.parse(jsonText) as unknown;
      const narrative = aiReportNarrativeSchema.parse(parsed);

      return {
        provider: this.id,
        model: this.model,
        generatorVersion: `ollama:${this.model}`,
        narrative,
        durationMs: Date.now() - started,
        promptTokens: data.prompt_eval_count,
        completionTokens: data.eval_count,
      };
    } catch (error) {
      if (error instanceof ExternalServiceError) throw error;
      throw new ExternalServiceError(
        `Ollama generation failed: ${error instanceof Error ? error.message : "unknown"}`
      );
    } finally {
      clearTimeout(timer);
    }
  }
}
