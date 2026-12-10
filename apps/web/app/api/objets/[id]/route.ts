import { getApplication } from "@/server/application";
import { getCurrentMember } from "@/server/session";

const ITEM_ID = /^[1-9]\d{0,9}$/;

/** An item's tooltip, shown on hover as the game draws it, for a signed-in member. */
export async function GET(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const member = await getCurrentMember();
  const tooltip = member && ITEM_ID.test(id) ? await getApplication().items.tooltip(Number(id)) : undefined;
  if (tooltip === undefined) {
    return new Response("Introuvable", { status: 404 });
  }
  return Response.json(tooltip, { headers: { "Cache-Control": "private, max-age=3600" } });
}
