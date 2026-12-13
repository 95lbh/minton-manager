import { describe, expect, it } from "vitest";
import { buildAttendeeRows, gameMinutes, type ClubViewAttendee, type ClubViewGame } from "./club-view";

const person = (id: string, checked_in_at: string): ClubViewAttendee => ({
  id,
  name: id,
  gender: null,
  level: null,
  is_guest: false,
  status: "present",
  checked_in_at,
});
const game = (over: Partial<ClubViewGame>): ClubViewGame => ({
  id: "g",
  court_id: "c",
  court_name: "1코트",
  status: "finished",
  started_at: "2026-12-14T10:00:00Z",
  ended_at: "2026-12-14T10:15:00Z",
  player_ids: [],
  ...over,
});

describe("buildAttendeeRows", () => {
  it("게임 수와 게임 중 여부를 센다", () => {
    const [a, b] = buildAttendeeRows(
      [person("a", "2026-12-14T09:00:00Z"), person("b", "2026-12-14T09:00:00Z")],
      [
        game({ id: "1", player_ids: ["a", "b"] }),
        game({ id: "2", status: "ongoing", ended_at: null, player_ids: ["a"] }),
      ],
    );
    expect([a.gamesPlayed, a.playing]).toEqual([2, true]);
    expect([b.gamesPlayed, b.playing]).toEqual([1, false]);
  });

  it("대기 시작은 체크인과 마지막 게임 종료 중 늦은 쪽이다", () => {
    const games = [game({ player_ids: ["a", "late"] })];
    const [a, none, late] = buildAttendeeRows(
      [
        person("a", "2026-12-14T09:00:00Z"),
        person("none", "2026-12-14T09:30:00Z"),
        person("late", "2026-12-14T11:00:00Z"),
      ],
      games,
    );
    expect(a.waitingSince).toBe(Date.parse("2026-12-14T10:15:00Z"));
    expect(none.waitingSince).toBe(Date.parse("2026-12-14T09:30:00Z"));
    expect(late.waitingSince).toBe(Date.parse("2026-12-14T11:00:00Z"));
  });
});

describe("gameMinutes", () => {
  it("끝난 게임은 분, 진행 중이면 null", () => {
    expect(gameMinutes(game({}))).toBe(15);
    expect(gameMinutes(game({ ended_at: null }))).toBeNull();
  });
});
