import { describe, it, expect, vi, beforeEach, type Mock } from "vitest";

vi.mock("@/lib/supabase/server", () => ({ createClient: vi.fn() }));

import { createClient } from "@/lib/supabase/server";
import { getCourtViewData } from "./games";

type Row = Record<string, unknown>;

/** select한 컬럼과 eq/neq 필터를 실제로 적용하는 최소 쿼리 빌더. */
function mockDb(tables: Record<string, Row[]>, error: { message: string } | null = null) {
  (createClient as unknown as Mock).mockResolvedValue({
    from(table: string) {
      let rows = tables[table] ?? [];
      let cols: string[] | null = null;
      const b = {
        select(s: string) {
          if (table === "games") cols = s.split(",").map((c) => c.trim());
          return b;
        },
        eq: () => b,
        is: () => b,
        order: () => b,
        neq(c: string, v: unknown) {
          rows = rows.filter((r) => r[c] !== v);
          return b;
        },
        then(resolve: (v: unknown) => void) {
          const data = rows.map((r) =>
            cols ? Object.fromEntries(cols.map((c) => [c, r[c]])) : r,
          );
          resolve(error ? { data: null, error } : { data, error: null });
        },
      };
      return b;
    },
  });
}

const att = (id: string): Row => ({
  id,
  is_guest: true,
  guest_name: id,
  guest_gender: "male",
  guest_level: 4,
  checked_in_at: "2026-12-13T10:00:00Z",
  status: "present",
  member: null,
});
const gp = (game_id: string, id: string, is_active = false): Row => ({
  game_id,
  attendance_record_id: id,
  team: 1,
  is_active,
});

describe("getCourtViewData", () => {
  beforeEach(() => (createClient as unknown as Mock).mockReset());

  const tables = {
    courts: [],
    attendance_records: ["done", "canceled", "p1", "p2"].map(att),
    games: [
      { id: "g1", court_id: "c", status: "finished", started_at: "2026-12-13T10:05:00Z", ended_at: "2026-12-13T10:20:00Z" },
      { id: "g2", court_id: "c", status: "canceled", started_at: "2026-12-13T10:21:00Z", ended_at: null },
      { id: "g3", court_id: "c", status: "ongoing", started_at: "2026-12-13T10:25:00Z", ended_at: null },
    ],
    game_players: [gp("g1", "done"), gp("g2", "canceled"), gp("g3", "p1", true), gp("g3", "p2", true)],
  };

  it("대기 시간은 마지막 게임 종료 시각부터 센다", async () => {
    mockDb(tables);
    const d = await getCourtViewData("club", "s");
    expect(d.pool.find((p) => p.id === "done")?.waitingSince).toBe(
      Date.parse("2026-12-13T10:20:00Z"),
    );
  });

  it("취소한 게임은 게임 수·순번에 세지 않는다", async () => {
    mockDb(tables);
    const d = await getCourtViewData("club", "s");
    const p = d.pool.find((x) => x.id === "canceled");
    expect(p?.gamesPlayed).toBe(0);
    expect(p?.lastPlayedSeq).toBeNull();
    expect(d.currentSeq).toBe(3);
  });

  it("게임 중인 사람은 pool이 아니라 playing에 있다", async () => {
    mockDb(tables);
    const d = await getCourtViewData("club", "s");
    expect(d.pool.map((p) => p.id)).toEqual(["done", "canceled"]);
    expect(d.playing.map((p) => p.id)).toEqual(["p1", "p2"]);
  });

  it("조회 실패는 빈 화면이 아니라 에러로 알린다", async () => {
    mockDb(tables, { message: "timeout" });
    await expect(getCourtViewData("club", "s")).rejects.toThrow("코트 현황");
  });
});
