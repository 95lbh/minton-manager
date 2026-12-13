import { createClient } from "@/lib/supabase/server";
import { UUID_PATTERN } from "@/lib/constants";

/** 배너 노출/클릭 집계(PromoBanner). 합계만 올리고 사용자는 기록하지 않는다. */
export async function POST(request: Request) {
  const body = (await request.json().catch(() => null)) as
    | { promoId?: unknown; kind?: unknown }
    | null;
  const promoId = body?.promoId;
  const kind = body?.kind;
  if (
    typeof promoId !== "string" ||
    !UUID_PATTERN.test(promoId) ||
    (kind !== "view" && kind !== "click")
  ) {
    return new Response(null, { status: 400 });
  }

  const supabase = await createClient();
  const { error } = await supabase.rpc("track_promo", { _promo_id: promoId, _kind: kind });
  if (error) {
    console.error("[promo]", error.message);
    return new Response(null, { status: 500 });
  }
  return new Response(null, { status: 204 });
}
