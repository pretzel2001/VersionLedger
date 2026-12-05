import { NextResponse } from "next/server";
import { checkDatabaseConnection } from "@/lib/db";
import { toErrorResponse } from "@/lib/shared/errors";

export async function GET() {
  try {
    const dbStatus = await checkDatabaseConnection();
    return NextResponse.json({
      ok: true,
      ...dbStatus,
      timestamp: new Date().toISOString(),
    });
  } catch (error) {
    return toErrorResponse(error);
  }
}
