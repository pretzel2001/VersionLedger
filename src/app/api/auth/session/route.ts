import { NextResponse } from "next/server";
import { getSession } from "@/lib/auth/session";
import { toErrorResponse } from "@/lib/shared/errors";

export async function GET() {
  try {
    const session = await getSession();
    return NextResponse.json({ session });
  } catch (error) {
    return toErrorResponse(error);
  }
}
