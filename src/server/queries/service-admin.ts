import { createClient } from "@/lib/supabase/server";
import { assertNoError } from "@/server/queries/assert";
import type { ClubViewAttendee, ClubViewGame } from "@/server/services/club-view";

export interface ServicePeriod {
  days: number;
  users: number;
  active_clubs: number;
  active_clubs_prev: number;
  new_clubs: number;
  new_clubs_prev: number;
  games: number;
  games_prev: number;
}

export interface ServiceOverview {
  online_users: number;
  online_clubs: number;
  ongoing_games: number;
  total_clubs: number;
  trial_clubs: number;
  periods: ServicePeriod[];
}

export interface ServiceClub {
  id: string;
  name: string;
  is_temporary: boolean;
  created_at: string;
  member_count: number;
  online_users: number;
  ongoing_games: number;
  total_games: number;
  last_active_at: string | null;
}

export interface ServicePromo {
  id: string;
  title: string;
  is_active: boolean;
  views_30d: number;
  clicks_30d: number;
  views_total: number;
  clicks_total: number;
}

/** 클럽 한 곳의 게임판·출석부(읽기 전용, 0032). */
export interface ServiceClubView {
  club: { name: string; is_temporary: boolean; member_count: number; online_users: number };
  /** 출석 기록이 있는 최근 운영일(최대 14일, 최신순) */
  days: { id: string; date: string }[];
  session_id: string | null;
  courts: { id: string; name: string }[];
  attendees: ClubViewAttendee[];
  games: ClubViewGame[];
}

/** 서비스 관리자(service_admins 등록 계정)인지. 클럽 관리자와는 별개다. */
export async function isServiceAdmin(): Promise<boolean> {
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("is_service_admin");
  assertNoError(error, "서비스 관리자 확인");
  return data === true;
}

export async function getServiceOverview(): Promise<ServiceOverview> {
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("service_overview");
  assertNoError(error, "서비스 현황");
  return data as ServiceOverview;
}

export async function getServiceClubs(): Promise<ServiceClub[]> {
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("service_clubs");
  assertNoError(error, "클럽 현황");
  return (data ?? []) as ServiceClub[];
}

/** 없거나 삭제된 클럽이면 null. sessionId가 없으면 가장 최근 운영일. */
export async function getServiceClubView(
  clubId: string,
  sessionId: string | null,
): Promise<ServiceClubView | null> {
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("service_club_view", {
    _club_id: clubId,
    _session_id: sessionId,
  });
  assertNoError(error, "클럽 보기");
  return data as ServiceClubView | null;
}

/** 유령 클럽(오래 비어 있고 접속도 없는 클럽) id. 기준은 0031 service_ghost_clubs. */
export async function getGhostClubIds(): Promise<string[]> {
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("service_ghost_clubs");
  assertNoError(error, "유령 클럽 조회");
  return (data ?? []) as string[];
}

export async function getServicePromos(): Promise<ServicePromo[]> {
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("service_promos");
  assertNoError(error, "배너 성과");
  return (data ?? []) as ServicePromo[];
}
