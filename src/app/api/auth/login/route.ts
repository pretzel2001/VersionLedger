import { NextResponse } from "next/server";
import {
  createOrResumeUserSession,
  SESSION_COOKIE_NAME,
} from "@/lib/auth/session";
import { loginSchema } from "@/lib/security/validation";
import { toErrorResponse } from "@/lib/shared/errors";

export async function POST(request: Request) {
  try {
    const body = loginSchema.parse(await request.json());
    const { session, token } = await createOrResumeUserSession(body);

    const response = NextResponse.json({ session }, { status: 200 });
    response.cookies.set(SESSION_COOKIE_NAME, token, {
      httpOnly: true,
      sameSite: "lax",
      secure: process.env.NODE_ENV === "production",
      path: "/",
      maxAge: 7 * 24 * 60 * 60,
    });
    return response;
  } catch (error) {
    return toErrorResponse(error);
  }
}
