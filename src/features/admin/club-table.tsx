"use client";

import { useState } from "react";
import Link from "next/link";
import { Trash2 } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { DeleteClubDialog } from "@/features/admin/delete-club-dialog";
import { GhostClubsDialog } from "@/features/admin/ghost-clubs-dialog";
import { formatKstDateTime } from "@/lib/date";
import type { ServiceClub } from "@/server/queries/service-admin";

export function ClubTable({ clubs, ghostIds }: { clubs: ServiceClub[]; ghostIds: string[] }) {
  const [query, setQuery] = useState("");
  const [target, setTarget] = useState<ServiceClub | null>(null);
  // 열 때의 목록을 고정한다(1분마다 갱신돼도 확인 중인 목록이 바뀌지 않게).
  const [ghostTargets, setGhostTargets] = useState<ServiceClub[] | null>(null);
  const ghosts = clubs.filter((c) => ghostIds.includes(c.id));
  const q = query.trim().toLowerCase();
  const rows = q ? clubs.filter((c) => c.name.toLowerCase().includes(q)) : clubs;

  return (
    <>
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <Input
          type="search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="클럽 이름 검색"
          aria-label="클럽 이름 검색"
          className="h-10 sm:max-w-xs"
        />
        {ghosts.length > 0 && (
          <Button variant="outline" onClick={() => setGhostTargets(ghosts)}>
            <Trash2 />
            유령 클럽 정리 ({ghosts.length})
          </Button>
        )}
      </div>
      <div className="overflow-x-auto rounded-xl border shadow-sm">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>클럽</TableHead>
              <TableHead className="text-right">접속</TableHead>
              <TableHead className="text-right">진행 중</TableHead>
              <TableHead className="text-right">회원</TableHead>
              <TableHead className="text-right">누적 게임</TableHead>
              <TableHead className="text-right">마지막 활동</TableHead>
              <TableHead className="text-right">가입</TableHead>
              <TableHead>
                <span className="sr-only">삭제</span>
              </TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {rows.length === 0 && (
              <TableRow>
                <TableCell colSpan={8} className="py-10 text-center text-muted-foreground">
                  {q ? "검색 결과가 없습니다." : "아직 클럽이 없습니다."}
                </TableCell>
              </TableRow>
            )}
            {rows.map((c) => (
              <TableRow key={c.id}>
                <TableCell className="font-medium">
                  <Link
                    href={`/admin/clubs/${c.id}`}
                    prefetch={false}
                    className="underline-offset-4 hover:underline"
                  >
                    {c.name}
                  </Link>
                  {c.is_temporary && (
                    <Badge variant="secondary" className="ml-2">
                      체험
                    </Badge>
                  )}
                </TableCell>
                <TableCell className="text-right tabular-nums">
                  {c.online_users > 0 ? (
                    <span className="font-bold text-accent">{c.online_users}명</span>
                  ) : (
                    "-"
                  )}
                </TableCell>
                <TableCell className="text-right tabular-nums">{c.ongoing_games || "-"}</TableCell>
                <TableCell className="text-right tabular-nums">{c.member_count}</TableCell>
                <TableCell className="text-right tabular-nums">{c.total_games}</TableCell>
                <TableCell className="text-right tabular-nums">
                  {c.last_active_at ? formatKstDateTime(c.last_active_at) : "-"}
                </TableCell>
                <TableCell className="text-right text-muted-foreground tabular-nums">
                  {formatKstDateTime(c.created_at).slice(0, 10)}
                </TableCell>
                <TableCell className="text-right">
                  <Button
                    variant="ghost"
                    size="icon"
                    disabled={c.online_users > 0}
                    title={c.online_users > 0 ? "이용 중인 클럽은 삭제할 수 없습니다" : undefined}
                    aria-label={`${c.name} 삭제`}
                    onClick={() => setTarget(c)}
                    className="text-muted-foreground hover:text-destructive"
                  >
                    <Trash2 />
                  </Button>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>
      {ghostTargets && (
        <GhostClubsDialog clubs={ghostTargets} onClose={() => setGhostTargets(null)} />
      )}
      {target && (
        <DeleteClubDialog key={target.id} club={target} onClose={() => setTarget(null)} />
      )}
    </>
  );
}
