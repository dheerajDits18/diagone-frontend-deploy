import { handleAuthRequest } from "@/lib/server/auth";

type AuthRouteContext = {
  params: Promise<{ action: string[] }>;
};

export const runtime = "nodejs";

export async function GET(request: Request, context: AuthRouteContext) {
  const { action } = await context.params;
  return handleAuthRequest(request, action);
}

export async function POST(request: Request, context: AuthRouteContext) {
  const { action } = await context.params;
  return handleAuthRequest(request, action);
}