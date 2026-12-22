import { handleDataRequest } from "@/lib/server/auth";

type DataRouteContext = {
  params: Promise<{ path: string[] }>;
};

export const runtime = "nodejs";

async function handle(request: Request, context: DataRouteContext) {
  const { path } = await context.params;
  return handleDataRequest(request, path);
}

export const GET = handle;
export const POST = handle;
export const PUT = handle;
export const PATCH = handle;
export const DELETE = handle;
