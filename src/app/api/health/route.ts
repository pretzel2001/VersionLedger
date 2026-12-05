import { NextResponse } from "next/server";
import { checkDatabaseConnection } from "@/lib/db";
import { getConfiguredLlmProvider } from "@/lib/llm";
import { toErrorResponse } from "@/lib/shared/errors";

export async function GET() {
  try {
    const dbStatus = await checkDatabaseConnection();
    let ollama = null;
    try {
      ollama = await getConfiguredLlmProvider().healthCheck();
    } catch {
      ollama = null;
    }

    return NextResponse.json({
      ok: true,
      ...dbStatus,
      ollama,
      timestamp: new Date().toISOString(),
    });
  } catch (error) {
    return toErrorResponse(error);
  }
}
