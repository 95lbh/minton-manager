import type { GameStatus, MemberGender } from "@/types/db";

export interface ClubViewAttendee {
  id: string;
  name: string;
  gender: MemberGender | null;
  level: number | null;
  is_guest: boolean;
  status: string;
  checked_in_at: string;
}

export interface ClubViewGame {
  id: string;
  court_id: string;
  court_name: string;
  status: GameStatus;
  started_at: string;
  ended_at: string | null;
  /** 출석 레코드 id */
  player_ids: string[];
}

export interface AttendeeRow extends ClubViewAttendee {
  playing: boolean;
  gamesPlayed: number;
  /** 대기 시작(ms) = 체크인과 마지막 게임 종료 중 늦은 쪽 */
  waitingSince: number;
}

/** 출석자별 게임 수·게임 중 여부·대기 시작을 계산한다. 출석 시각 순서를 유지한다. */
export function buildAttendeeRows(
  attendees: ClubViewAttendee[],
  games: ClubViewGame[],
): AttendeeRow[] {
  return attendees.map((a) => {
    const mine = games.filter((g) => g.player_ids.includes(a.id));
    return {
      ...a,
      playing: mine.some((g) => g.status === "ongoing"),
      gamesPlayed: mine.length,
      waitingSince: Math.max(
        Date.parse(a.checked_in_at),
        ...mine.map((g) => (g.ended_at ? Date.parse(g.ended_at) : 0)),
      ),
    };
  });
}

/** 게임 시간(분). 끝나지 않았으면 null. */
export function gameMinutes(game: Pick<ClubViewGame, "started_at" | "ended_at">): number | null {
  if (!game.ended_at) return null;
  return Math.max(0, Math.round((Date.parse(game.ended_at) - Date.parse(game.started_at)) / 60_000));
}
