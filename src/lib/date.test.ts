import { describe, it, expect } from "vitest";
import {
  formatKstDateTime,
  formatOperatingDate,
  formatOperatingDay,
  operatingDate,
  statsRange,
} from "./date";

/** KST 시각을 Date(UTC 내부값)로 만든다. */
function kst(y: number, mo: number, d: number, h: number, mi = 0): Date {
  // KST = UTC+9 → UTC = KST - 9h
  return new Date(Date.UTC(y, mo - 1, d, h - 9, mi));
}

describe("operatingDate — KST 오전 6시 경계", () => {
  it("오전 6시 이후는 그날 운영일", () => {
    expect(operatingDate(kst(2026, 6, 2, 6, 0))).toBe("2026-06-02");
    expect(operatingDate(kst(2026, 6, 2, 9, 30))).toBe("2026-06-02");
    expect(operatingDate(kst(2026, 6, 2, 23, 59))).toBe("2026-06-02");
  });

  it("자정~오전 6시 이전은 전날 운영일(늦은 밤 게임 유지)", () => {
    // 6/3 00:30, 05:59 KST → 아직 6/2 운영일
    expect(operatingDate(kst(2026, 6, 3, 0, 30))).toBe("2026-06-02");
    expect(operatingDate(kst(2026, 6, 3, 5, 59))).toBe("2026-06-02");
  });

  it("오전 6시 정각에 새 운영일로 전환", () => {
    expect(operatingDate(kst(2026, 6, 3, 5, 59))).toBe("2026-06-02");
    expect(operatingDate(kst(2026, 6, 3, 6, 0))).toBe("2026-06-03");
  });

  it("월말 경계도 정확", () => {
    expect(operatingDate(kst(2026, 7, 1, 3, 0))).toBe("2026-06-30");
    expect(operatingDate(kst(2026, 7, 1, 6, 0))).toBe("2026-07-01");
  });
});

describe("statsRange — 운영일 기준 기간", () => {
  it("KST 오전(UTC로는 전날)에도 오늘을 포함한다", () => {
    expect(statsRange("30d", kst(2026, 12, 13, 8))).toEqual({
      from: "2026-11-14",
      to: "2026-12-13",
    });
  });

  it("매월 1일 오전에 지난달이 아니라 이번 달을 집계한다", () => {
    expect(statsRange("month", kst(2026, 12, 1, 8))).toEqual({
      from: "2026-12-01",
      to: "2026-12-01",
    });
    // 06시 전이면 아직 지난달 운영일
    expect(statsRange("month", kst(2026, 12, 1, 5))).toEqual({
      from: "2026-11-01",
      to: "2026-11-30",
    });
  });

  it("연도를 넘는 30일", () => {
    expect(statsRange("30d", kst(2027, 1, 5, 12))?.from).toBe("2026-12-07");
  });

  it("전체 기간은 null", () => {
    expect(statsRange("all")).toBeNull();
  });
});

describe("운영일 표기", () => {
  it("KST 오전에도 그날 날짜와 요일을 보여준다", () => {
    const label = formatOperatingDate(kst(2026, 12, 13, 8));
    expect(label).toContain("12월 13일");
    expect(label).toContain("일");
  });

  it("실제 시각 표기는 운영일이 아니라 KST 달력 날짜를 쓴다", () => {
    expect(formatKstDateTime(kst(2026, 12, 13, 2, 5).toISOString())).toBe("2026-12-13 02:05");
  });

  it("새벽 게임은 전날 운영일로 표기한다", () => {
    expect(formatOperatingDay(kst(2026, 12, 13, 2).toISOString())).toBe("12월 12일");
    expect(formatOperatingDay(kst(2026, 12, 13, 8).toISOString())).toBe("12월 13일");
  });
});
