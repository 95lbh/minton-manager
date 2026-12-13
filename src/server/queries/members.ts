import { createClient } from "@/lib/supabase/server";
import { assertNoError } from "@/server/queries/assert";
import type { ClubMember } from "@/types/db";

/** 클럽 회원 목록. includeInactive=false 면 active 만. */
export async function getMembers(
  clubId: string,
  includeInactive = true,
): Promise<ClubMember[]> {
  const supabase = await createClient();
  // 실제 사용 컬럼만 — 클라이언트로 직렬화되는 payload를 줄인다.
  let query = supabase
    .from("club_members")
    .select("id, club_id, name, gender, level, birth_year, phone")
    .eq("club_id", clubId)
    .is("deleted_at", null)
    .order("name", { ascending: true });

  if (!includeInactive) query = query.eq("status", "active");

  const { data, error } = await query;
  assertNoError(error, "회원 목록");
  return (data ?? []) as ClubMember[];
}
