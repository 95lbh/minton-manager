"use client";

import { useState } from "react";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { formatKstDateTime } from "@/lib/date";
import type { ServiceClub } from "@/server/queries/service-admin";

export function ClubTable({ clubs }: { clubs: ServiceClub[] }) {
  const [query, setQuery] = useState("");
  const q = query.trim().toLowerCase();
  const rows = q ? clubs.filter((c) => c.name.toLowerCase().includes(q)) : clubs;

  return (
    <>
      <Input
        type="search"
        value={query}
        onChange={(e) => setQuery(e.target.value)}
        placeholder="클럽 이름 검색"
        aria-label="클럽 이름 검색"
        className="mb-3 h-10 sm:max-w-xs"
      />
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
            </TableRow>
          </TableHeader>
          <TableBody>
            {rows.length === 0 && (
              <TableRow>
                <TableCell colSpan={7} className="py-10 text-center text-muted-foreground">
                  {q ? "검색 결과가 없습니다." : "아직 클럽이 없습니다."}
                </TableCell>
              </TableRow>
            )}
            {rows.map((c) => (
              <TableRow key={c.id}>
                <TableCell className="font-medium">
                  {c.name}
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
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>
    </>
  );
}
