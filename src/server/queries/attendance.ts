import { createClient } from "@/lib/supabase/server";
import { assertNoError } from "@/server/queries/assert";
import { operatingDate } from "@/lib/date";
import type { AttendanceSession, AttendanceRecord, MemberGender } from "@/types/db";

/** 출석 레코드 + 회원 정보(있으면) 조인 뷰모델 */
export interface AttendanceRecordView extends AttendanceRecord {
  member: {
    id: string;
    name: string;
    gender: MemberGender | null;
    level: number | null;
    birth_year: number | null;
  } | null;
}

/** 오늘 날짜의 가장 최근 세션(없으면 null). */
export async function getTodaySession(
  clubId: string,
): Promise<AttendanceSession | null> {
  const supabase = await createClient();
  const today = operatingDate();
  const { data, error } = await supabase
    .from("attendance_sessions")
    .select("*")
    .eq("club_id", clubId)
    .eq("session_date", today)
    .order("created_at", { ascending: false })
    .limit(1)
    .maybeSingle();

  // 실패를 "세션 없음"으로 넘기면 getOrCreateTodaySession이 세션을 새로 만들어 버린다.
  assertNoError(error, "오늘 세션");
  return data as AttendanceSession | null;
}

/** 오늘 세션을 반환하되 없으면 생성한다. (출석 탭 진입 시 즉시 출석 가능하도록) */
export async function getOrCreateTodaySession(
  clubId: string,
): Promise<AttendanceSession | null> {
  const existing = await getTodaySession(clubId);
  if (existing) return existing;

  const supabase = await createClient();
  const today = operatingDate();
  const { data, error } = await supabase
    .from("attendance_sessions")
    .insert({ club_id: clubId, session_date: today })
    .select("*")
    .single();

  // 다른 기기가 동시에 먼저 만든 경우(uq_session_club_date) 그 세션을 쓴다.
  if (error?.code === "23505") return getTodaySession(clubId);
  assertNoError(error, "오늘 세션 생성");
  return data as AttendanceSession;
}

/** 세션의 출석 레코드(회원 정보 조인). 출석 시각 순. */
export async function getAttendanceRecords(
  sessionId: string,
): Promise<AttendanceRecordView[]> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("attendance_records")
    .select(
      "*, member:club_members(id, name, gender, level, birth_year)",
    )
    .eq("session_id", sessionId)
    .order("checked_in_at", { ascending: true });

  assertNoError(error, "출석 목록");
  return data as unknown as AttendanceRecordView[];
}
