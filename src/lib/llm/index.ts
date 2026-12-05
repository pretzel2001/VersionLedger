import "server-only";

import { AppError } from "../shared/errors";
import { OllamaReportProvider } from "./ollama";
import type { LlmReportProvider } from "./provider";

export function getConfiguredLlmProvider(): LlmReportProvider {
  const providerName = (process.env.AI_PROVIDER ?? "ollama").trim().toLowerCase();

  if (providerName === "ollama") {
    return new OllamaReportProvider();
  }

  if (providerName === "openrouter") {
    throw new AppError(
      "OpenRouter provider is reserved for Phase 2. Set AI_PROVIDER=ollama to use local Ollama.",
      501,
      "OPENROUTER_NOT_IMPLEMENTED"
    );
  }

  throw new AppError(
    `Unsupported AI_PROVIDER "${providerName}"`,
    500,
    "UNSUPPORTED_AI_PROVIDER"
  );
}
