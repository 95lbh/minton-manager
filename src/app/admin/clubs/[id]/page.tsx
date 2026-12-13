import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { Clock } from "lucide-react";
import { PersonAvatar } from "@/components/person-avatar";
import { Badge } from "@/components/ui/badge";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { AutoRefresh } from "@/features/admin/auto-refresh";
import { ElapsedTime } from "@/features/games/elapsed-time";
import { WaitTime } from "@/features/games/wait-time";
import {
  ATTENDEE_STATUS_LABEL,
  GENDER_LABEL,
  GRADE_BY_VALUE,
  ROUTES,
  UUID_PATTERN,
  type AttendeeStatus,
} from "@/lib/constants";
import { formatKstDateTime, formatYmd, operatingDate } from "@/lib/date";
import { hasSupabaseEnv } from "@/lib/env";
import { getCurrentUser } from "@/server/queries/auth";
import { getServiceClubView, isServiceAdmin } from "@/server/queries/service-admin";
import { buildAttendeeRows, gameMinutes, type AttendeeRow } from "@/server/services/club-view";

export const metadata: Metadata = { robots: { index: false, follow: false } };

const dayLabel = (date: string) =>
  formatYmd(date, { month: "short", day: "numeric", weekday: "short" });
const clock = (iso: string) => formatKstDateTime(iso).slice(11);
const personNote = (p: Pick<AttendeeRow, "gender" | "level">) =>
  [p.gender && GENDER_LABEL[p.gender], p.level && GRADE_BY_VALUE[p.level]]
    .filter(Boolean)
    .join(" · ");

function Empty({ children }: { children: React.ReactNode }) {
  return (
    <p className="rounded-xl border border-dashed py-10 text-center text-sm text-muted-foreground">
      {children}
    </p>
  );
}

/** 클럽 한 곳의 게임판·출석부(읽기 전용). 관리자가 아니면 404. */
export default async function AdminClubPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ day?: string | string[] }>;
}) {
  if (!hasSupabaseEnv) notFound();
  const [{ id }, { day }] = await Promise.all([params, searchParams]);
  if (!UUID_PATTERN.test(id)) notFound();
  if (!(await getCurrentUser())) redirect(ROUTES.home);
  if (!(await isServiceAdmin())) notFound();

  const view = await getServiceClubView(
    id,
    typeof day === "string" && UUID_PATTERN.test(day) ? day : null,
  );
  if (!view) notFound();

  const { club, days, courts, games } = view;
  const selected = days.find((d) => d.id === view.session_id);
  const isToday = selected?.date === operatingDate();
  const people = buildAttendeeRows(view.attendees, games);
  const personById = new Map(people.map((p) => [p.id, p]));
  const ongoing = games.filter((g) => g.status === "ongoing");
  const finished = games.filter((g) => g.status === "finished").reverse();
  const waiting = people.filter((p) => !p.playing && p.status === "present").length;

  return (
    <main className="mx-auto w-full max-w-6xl px-4 py-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="min-w-0">
          <h1 className="text-2xl font-bold tracking-tight break-words">
            {club.name}
            {club.is_temporary && (
              <Badge variant="secondary" className="ml-2 align-middle">
                체험
              </Badge>
            )}
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            보기 전용 · 회원 {club.member_count}명 ·{" "}
            {club.online_users > 0 ? `운영자 ${club.online_users}명 접속 중` : "접속 중인 운영자 없음"}
          </p>
        </div>
        <div className="flex items-center gap-3">
          <Link href="/admin" className="text-sm underline underline-offset-4">
            클럽 목록
          </Link>
          <AutoRefresh />
        </div>
      </div>

      {days.length > 0 && (
        <nav aria-label="운영일" className="mt-6 flex gap-2 overflow-x-auto pb-1">
          {days.map((d) => (
            <Link
              key={d.id}
              href={`/admin/clubs/${id}?day=${d.id}`}
              replace
              aria-current={d.id === view.session_id ? "date" : undefined}
              className="flex h-10 shrink-0 items-center rounded-lg border px-3 text-sm aria-[current=date]:border-primary aria-[current=date]:bg-primary/10 aria-[current=date]:font-semibold aria-[current=date]:text-primary"
            >
              {d.date === operatingDate() ? "오늘" : dayLabel(d.date)}
            </Link>
          ))}
        </nav>
      )}

      {selected && (
        <p className="mt-4 text-sm">
          <b>{isToday ? "오늘" : dayLabel(selected.date)}</b> 출석 {people.length}명
          {isToday && ` · 대기 ${waiting}명`} · 끝난 게임 {finished.length}회
          {ongoing.length > 0 &&
            (isToday ? ` · 진행 중 ${ongoing.length}회` : ` · 종료 안 누름 ${ongoing.length}회`)}
        </p>
      )}

      <h2 className="mt-8 mb-2 text-sm font-bold tracking-tight">게임판</h2>
      {courts.length === 0 ? (
        <Empty>등록된 코트가 없습니다.</Empty>
      ) : (
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {courts.map((court) => {
            const game = ongoing.find((g) => g.court_id === court.id);
            return (
              <section
                key={court.id}
                className={`rounded-xl bg-card ${game ? "border shadow-sm" : "border-2 border-dashed"}`}
              >
                <div className="flex items-center justify-between gap-2 px-4 py-3">
                  <h3 className="min-w-0 truncate font-bold tracking-tight">{court.name}</h3>
                  <span
                    className={`shrink-0 rounded-full px-2 py-0.5 text-xs ${
                      game && isToday
                        ? "bg-accent/10 font-semibold text-accent"
                        : "bg-muted text-muted-foreground"
                    }`}
                  >
                    {!game ? "비어 있음" : isToday ? "진행중" : "종료 안 누름"}
                  </span>
                </div>
                {game && (
                  <div className="border-t p-4">
                    <p className="mb-3 flex items-center gap-1.5 text-xs font-medium text-muted-foreground">
                      <Clock className="size-3.5" aria-hidden />
                      {clock(game.started_at)} 시작
                      {isToday && (
                        <>
                          {" · "}
                          <ElapsedTime startedAt={game.started_at} />
                        </>
                      )}
                    </p>
                    <ul className="grid grid-cols-2 gap-2">
                      {game.player_ids.map((pid) => {
                        const p = personById.get(pid);
                        return (
                          <li
                            key={pid}
                            className="flex items-center gap-2 rounded-lg border bg-background px-2.5 py-2"
                          >
                            <PersonAvatar
                              gender={p?.gender}
                              label={p?.level ? GRADE_BY_VALUE[p.level] : null}
                              className="size-7 text-[10px]"
                            />
                            <div className="min-w-0">
                              <p className="truncate text-sm leading-tight font-semibold">
                                {p?.name ?? "?"}
                              </p>
                              <p className="truncate text-[11px] leading-tight text-muted-foreground">
                                {p && personNote(p)}
                              </p>
                            </div>
                          </li>
                        );
                      })}
                    </ul>
                  </div>
                )}
              </section>
            );
          })}
        </div>
      )}

      <h2 className="mt-8 mb-2 text-sm font-bold tracking-tight">출석부</h2>
      {people.length === 0 ? (
        <Empty>출석 기록이 없습니다.</Empty>
      ) : (
        <div className="overflow-x-auto rounded-xl border shadow-sm">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>이름</TableHead>
                <TableHead>상태</TableHead>
                <TableHead className="text-right">게임</TableHead>
                <TableHead className="text-right">출석</TableHead>
                <TableHead>성별 · 등급</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {people.map((p) => (
                <TableRow key={p.id}>
                  <TableCell className="font-medium">
                    {p.name}
                    {p.is_guest && (
                      <Badge variant="secondary" className="ml-2">
                        게스트
                      </Badge>
                    )}
                  </TableCell>
                  <TableCell>
                    {!isToday ? (
                      "-"
                    ) : p.playing ? (
                      <span className="font-semibold text-accent">게임 중</span>
                    ) : p.status === "present" ? (
                      <WaitTime since={p.waitingSince} />
                    ) : (
                      (ATTENDEE_STATUS_LABEL[p.status as AttendeeStatus] ?? p.status)
                    )}
                  </TableCell>
                  <TableCell className="text-right tabular-nums">{p.gamesPlayed}회</TableCell>
                  <TableCell className="text-right tabular-nums">{clock(p.checked_in_at)}</TableCell>
                  <TableCell className="text-muted-foreground">{personNote(p) || "-"}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      )}

      <h2 className="mt-8 mb-2 text-sm font-bold tracking-tight">끝난 게임</h2>
      {finished.length === 0 ? (
        <Empty>끝난 게임이 없습니다.</Empty>
      ) : (
        <div className="overflow-x-auto rounded-xl border shadow-sm">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>시작</TableHead>
                <TableHead>코트</TableHead>
                <TableHead>참가자</TableHead>
                <TableHead className="text-right">시간</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {finished.map((g) => (
                <TableRow key={g.id}>
                  <TableCell className="tabular-nums">{clock(g.started_at)}</TableCell>
                  <TableCell>{g.court_name}</TableCell>
                  <TableCell>
                    {g.player_ids.map((pid) => personById.get(pid)?.name ?? "?").join(", ")}
                  </TableCell>
                  <TableCell className="text-right tabular-nums">
                    {g.ended_at ? `${gameMinutes(g)}분` : "-"}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      )}
      <p className="mt-2 text-xs text-muted-foreground">
        시작한 지 1시간이 지난 게임은 종료를 누르지 않은 것으로 보고 60분으로 자동 종료됩니다.
      </p>
    </main>
  );
}
