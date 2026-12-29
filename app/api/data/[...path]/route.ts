import { handleDataRequest } from "@/lib/server/auth";

type DataRouteContext = {
  params: Promise<{ path: string[] }>;
};

export const runtime = "nodejs";
/** Seconds. An AI summary draft can take the API 30. */
export const maxDuration = 60;

async function handle(request: Request, context: DataRouteContext) {
  const { path } = await context.params;
  return handleDataRequest(request, path);
}

export const GET = handle;
export const POST = handle;
export const PUT = handle;
export const PATCH = handle;
export const DELETE = handle;
