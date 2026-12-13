"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import type { ActionResult } from "@/server/types";

// 권한(서비스 관리자)과 "이용 중" 여부는 RPC가 검증한다.

/** 클럽 삭제(soft delete). 이용 중인 클럽은 거부된다. */
export async function serviceDeleteClub(clubId: string): Promise<ActionResult> {
  const supabase = await createClient();
  const { error } = await supabase.rpc("service_delete_club", { _club_id: clubId });
  if (error) {
    const message = error.message.includes("club in use")
      ? "지금 이용 중인 클럽은 삭제할 수 없습니다. 접속이 끝나고 5분 뒤에 다시 시도하세요."
      : error.message.includes("club not found")
        ? "이미 삭제된 클럽입니다."
        : "클럽 삭제에 실패했습니다.";
    return { ok: false, error: { message, detail: error.message } };
  }
  revalidatePath("/admin");
  return { ok: true };
}

/** 삭제한 클럽 되돌리기. */
export async function serviceRestoreClub(clubId: string): Promise<ActionResult> {
  const supabase = await createClient();
  const { error } = await supabase.rpc("service_restore_club", { _club_id: clubId });
  if (error) {
    return { ok: false, error: { message: "되돌리지 못했습니다.", detail: error.message } };
  }
  revalidatePath("/admin");
  return { ok: true };
}

/** 유령 클럽 일괄 삭제. 지금도 유령인 클럽만 지우고, 실제로 지운 id를 돌려준다. */
export async function serviceDeleteGhostClubs(
  clubIds: string[],
): Promise<ActionResult<string[]>> {
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("service_delete_ghost_clubs", {
    _club_ids: clubIds,
  });
  if (error) {
    return {
      ok: false,
      error: { message: "유령 클럽 삭제에 실패했습니다.", detail: error.message },
    };
  }
  revalidatePath("/admin");
  return { ok: true, data: (data ?? []) as string[] };
}

/** 일괄 삭제한 클럽 되돌리기. */
export async function serviceRestoreClubs(clubIds: string[]): Promise<ActionResult> {
  const supabase = await createClient();
  const { error } = await supabase.rpc("service_restore_clubs", { _club_ids: clubIds });
  if (error) {
    return { ok: false, error: { message: "되돌리지 못했습니다.", detail: error.message } };
  }
  revalidatePath("/admin");
  return { ok: true };
}
