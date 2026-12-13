/**
 * 운영 기준 "오늘" 날짜 (YYYY-MM-DD).
 *
 * 동호회 운영 특성상 자정이 아니라 **한국시간(KST, UTC+9) 오전 6시**에 날짜가 바뀐다.
 * 즉 새벽 게임(예: 02:00)은 전날 운영일에 묶이고, 오전 6시를 지나야 새 운영일이 된다.
 *
 * 계산: KST 06:00을 자정으로 보이게 하려면 (UTC+9 - 6h) = UTC+3 만큼 시프트한 뒤
 * UTC 날짜를 취한다. toISOString()은 항상 UTC라 서버 타임존에 영향받지 않는다.
 */
export const DAY_BOUNDARY_HOUR_KST = 6;

export function operatingDate(now: Date = new Date()): string {
  const shiftHours = 9 - DAY_BOUNDARY_HOUR_KST; // UTC+3
  const shifted = new Date(now.getTime() + shiftHours * 60 * 60 * 1000);
  return shifted.toISOString().slice(0, 10);
}

/** "YYYY-MM-DD"를 한국어로 표기한다. 실행 환경(서버 UTC·기기)의 시간대에 영향받지 않는다. */
export function formatYmd(ymd: string, options: Intl.DateTimeFormatOptions): string {
  return new Date(`${ymd}T00:00:00Z`).toLocaleDateString("ko-KR", {
    ...options,
    timeZone: "UTC",
  });
}

/** 운영일 전체 표기. 예: "2026년 12월 13일 (일)" */
export function formatOperatingDate(now: Date = new Date()): string {
  return formatYmd(operatingDate(now), {
    year: "numeric",
    month: "long",
    day: "numeric",
    weekday: "short",
  });
}

/** 특정 시각이 속한 운영일의 짧은 표기. 예: "12월 13일" */
export function formatOperatingDay(iso: string): string {
  return formatYmd(operatingDate(new Date(iso)), { month: "short", day: "numeric" });
}

/** 실제 시각의 KST 표기(운영일 아님). 예: "2026-12-13 23:05" */
export function formatKstDateTime(iso: string): string {
  const shifted = new Date(new Date(iso).getTime() + 9 * 60 * 60 * 1000);
  return shifted.toISOString().slice(0, 16).replace("T", " ");
}

export const STATS_PERIODS = ["all", "30d", "month"] as const;
export type StatsPeriod = (typeof STATS_PERIODS)[number];

/** 통계 기간 → [from, to] 운영일(양끝 포함). 전체 기간이면 null. */
export function statsRange(
  period: StatsPeriod,
  now: Date = new Date(),
): { from: string; to: string } | null {
  if (period === "all") return null;
  const to = operatingDate(now);
  if (period === "month") return { from: `${to.slice(0, 8)}01`, to };
  const from = new Date(`${to}T00:00:00Z`);
  from.setUTCDate(from.getUTCDate() - 29); // 최근 30일(오늘 포함)
  return { from: from.toISOString().slice(0, 10), to };
}
