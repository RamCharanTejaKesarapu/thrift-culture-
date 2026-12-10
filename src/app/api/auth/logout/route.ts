import { NextResponse } from "next/server";
import { clearSessionCookie, verifySameOrigin } from "@/lib/auth";
import { apiError } from "@/lib/api-utils";

export async function POST(request: Request) {
  if (!verifySameOrigin(request)) {
    return apiError("Invalid origin", 403);
  }
  await clearSessionCookie();
  return NextResponse.json({ success: true });
}
