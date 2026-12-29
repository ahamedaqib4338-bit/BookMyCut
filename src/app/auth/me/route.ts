import { getViewer } from "@/lib/auth";

/** Lets the public pages show who is signed in without making every page wait for it. */
export async function GET() {
  return Response.json(await getViewer(), { headers: { "Cache-Control": "private, no-store" } });
}
