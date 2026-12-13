import { createClient } from "@/lib/supabase/server";

const UUID = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;

/**
 * 접속 신호 수신(PresenceHeartbeat). 소속 클럽 검증은 RPC가 한다.
 * Server Action은 사용자의 출석·게임 액션과 한 줄로 실행돼 조작을 지연시킬 수 있어 쓰지 않는다.
 */
export async function POST(request: Request) {
  const body = (await request.json().catch(() => null)) as { clubId?: unknown } | null;
  const clubId = body?.clubId;
  if (typeof clubId !== "string" || !UUID.test(clubId)) {
    return new Response(null, { status: 400 });
  }

  const supabase = await createClient();
  const { error } = await supabase.rpc("touch_presence", { _club_id: clubId });
  if (error) {
    console.error("[presence]", error.message);
    return new Response(null, { status: 500 });
  }
  return new Response(null, { status: 204 });
}
