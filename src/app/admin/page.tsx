import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { hasSupabaseEnv } from "@/lib/env";
import { ROUTES } from "@/lib/constants";
import { formatKstDateTime } from "@/lib/date";
import { getCurrentUser } from "@/server/queries/auth";
import {
  getGhostClubIds,
  getServiceClubs,
  getServiceOverview,
  getServicePromos,
  isServiceAdmin,
} from "@/server/queries/service-admin";
import { Badge } from "@/components/ui/badge";
import { AutoRefresh } from "@/features/admin/auto-refresh";
import { ClubTable } from "@/features/admin/club-table";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";

export const metadata: Metadata = { robots: { index: false, follow: false } };

const PERIOD_LABEL: Record<number, string> = {
  1: "최근 24시간",
  7: "최근 7일",
  30: "최근 30일",
};

/** 현재 값과 직전 같은 길이 기간의 값. */
function WithPrev({ value, prev }: { value: number; prev: number }) {
  return (
    <>
      <span className="font-semibold">{value.toLocaleString("ko-KR")}</span>
      <span className="block text-xs text-muted-foreground">
        직전 {prev.toLocaleString("ko-KR")}
      </span>
    </>
  );
}

/** 클릭 수와 클릭률. 노출이 없으면 비율은 생략. */
function Clicks({ clicks, views }: { clicks: number; views: number }) {
  return (
    <>
      {clicks.toLocaleString("ko-KR")}
      {views > 0 && (
        <span className="ml-1 text-xs text-muted-foreground">
          ({((clicks / views) * 100).toFixed(1)}%)
        </span>
      )}
    </>
  );
}

/** 서비스 전체 현황 + 클럽 삭제. 관리자가 아니면 존재하지 않는 페이지처럼 404를 낸다. */
export default async function AdminPage() {
  if (!hasSupabaseEnv) notFound();
  if (!(await getCurrentUser())) redirect(ROUTES.home);
  if (!(await isServiceAdmin())) notFound();

  const [overview, clubs, promos, ghostIds] = await Promise.all([
    getServiceOverview(),
    getServiceClubs(),
    getServicePromos(),
    getGhostClubIds(),
  ]);

  const cards = [
    { label: "이용 중인 클럽", value: overview.online_clubs, accent: true },
    { label: "이용 중인 사용자", value: overview.online_users, accent: true },
    { label: "진행 중인 게임", value: overview.ongoing_games, accent: false },
    {
      label: "전체 클럽",
      value: overview.total_clubs,
      note: `체험 ${overview.trial_clubs}개 별도`,
      accent: false,
    },
  ];

  return (
    <main className="mx-auto w-full max-w-6xl px-4 py-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">서비스 현황</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            {formatKstDateTime(new Date().toISOString())} 기준 · 1분마다 갱신
          </p>
        </div>
        <div className="flex items-center gap-3">
          <Link href={ROUTES.dashboard} className="text-sm underline underline-offset-4">
            앱으로
          </Link>
          <AutoRefresh />
        </div>
      </div>

      <div className="mt-6 grid grid-cols-2 gap-3 lg:grid-cols-4">
        {cards.map((c) => (
          <div key={c.label} className="rounded-xl border bg-card p-4 shadow-sm">
            <div className="text-sm text-muted-foreground">{c.label}</div>
            <div
              className={`mt-1 text-3xl font-bold tabular-nums ${c.accent ? "text-accent" : ""}`}
            >
              {c.value.toLocaleString("ko-KR")}
            </div>
            {c.note && <div className="mt-1 text-xs text-muted-foreground">{c.note}</div>}
          </div>
        ))}
      </div>
      <p className="mt-2 text-xs text-muted-foreground">
        이용 중은 최근 5분 안에 앱 화면을 켜 둔 운영자(체험 포함)입니다. QR로 출석만 한 회원은
        포함하지 않습니다.
      </p>

      <h2 className="mt-8 mb-2 text-sm font-bold tracking-tight">이용 추이</h2>
      <div className="overflow-x-auto rounded-xl border shadow-sm">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>기간</TableHead>
              <TableHead className="text-right">이용자</TableHead>
              <TableHead className="text-right">활동 클럽</TableHead>
              <TableHead className="text-right">신규 클럽</TableHead>
              <TableHead className="text-right">게임</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {overview.periods.map((p) => (
              <TableRow key={p.days}>
                <TableCell>{PERIOD_LABEL[p.days]}</TableCell>
                <TableCell className="text-right align-top font-semibold tabular-nums">
                  {p.users.toLocaleString("ko-KR")}
                </TableCell>
                <TableCell className="text-right tabular-nums">
                  <WithPrev value={p.active_clubs} prev={p.active_clubs_prev} />
                </TableCell>
                <TableCell className="text-right tabular-nums">
                  <WithPrev value={p.new_clubs} prev={p.new_clubs_prev} />
                </TableCell>
                <TableCell className="text-right tabular-nums">
                  <WithPrev value={p.games} prev={p.games_prev} />
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>
      <p className="mt-2 text-xs text-muted-foreground">
        활동 클럽은 출석이나 게임 기록이 있는 클럽, 직전은 바로 앞 같은 길이의 기간입니다.
        신규 클럽에는 체험과 삭제된 클럽도 포함됩니다.
      </p>

      {promos.length > 0 && (
        <>
          <h2 className="mt-8 mb-2 text-sm font-bold tracking-tight">배너 성과</h2>
          <div className="overflow-x-auto rounded-xl border shadow-sm">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>배너</TableHead>
                  <TableHead className="text-right">30일 노출</TableHead>
                  <TableHead className="text-right">30일 클릭</TableHead>
                  <TableHead className="text-right">누적 노출</TableHead>
                  <TableHead className="text-right">누적 클릭</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {promos.map((p) => (
                  <TableRow key={p.id}>
                    <TableCell className="font-medium">
                      {p.title}
                      {p.is_active && (
                        <Badge variant="secondary" className="ml-2">
                          게시 중
                        </Badge>
                      )}
                    </TableCell>
                    <TableCell className="text-right tabular-nums">
                      {p.views_30d.toLocaleString("ko-KR")}
                    </TableCell>
                    <TableCell className="text-right tabular-nums">
                      <Clicks clicks={p.clicks_30d} views={p.views_30d} />
                    </TableCell>
                    <TableCell className="text-right tabular-nums">
                      {p.views_total.toLocaleString("ko-KR")}
                    </TableCell>
                    <TableCell className="text-right tabular-nums">
                      <Clicks clicks={p.clicks_total} views={p.views_total} />
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        </>
      )}

      <h2 className="mt-8 mb-2 text-sm font-bold tracking-tight">클럽 목록</h2>
      <p className="mb-3 text-xs text-muted-foreground">
        클럽 이름을 누르면 게임판과 출석부를 볼 수 있습니다(보기 전용).
      </p>
      <ClubTable clubs={clubs} ghostIds={ghostIds} />
    </main>
  );
}
