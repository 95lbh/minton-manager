"use client";

import { useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { useServerAction } from "@/hooks/use-server-action";
import { formatKstDateTime } from "@/lib/date";
import { serviceDeleteGhostClubs, serviceRestoreClubs } from "@/server/mutations/service-admin";
import type { ServiceClub } from "@/server/queries/service-admin";

/** 유령 클럽 일괄 삭제 확인. 처음에는 모두 선택되어 있고 남길 클럽만 뺀다. */
export function GhostClubsDialog({
  clubs,
  onClose,
}: {
  clubs: ServiceClub[];
  onClose: () => void;
}) {
  const { pending, run } = useServerAction();
  const [kept, setKept] = useState<ReadonlySet<string>>(new Set());
  const selected = clubs.filter((c) => !kept.has(c.id)).map((c) => c.id);

  const toggle = (id: string) =>
    setKept((prev) => {
      const next = new Set(prev);
      if (!next.delete(id)) next.add(id);
      return next;
    });

  const submit = () =>
    run(() => serviceDeleteGhostClubs(selected), {
      onSuccess: (deleted = []) => {
        onClose();
        const skipped = selected.length - deleted.length;
        const note = skipped > 0 ? ` 그사이 사용 기록이 생긴 ${skipped}개는 남겼습니다.` : "";
        if (deleted.length === 0) {
          toast.info(`삭제한 클럽이 없습니다.${note}`);
          return;
        }
        toast.success(`클럽 ${deleted.length}개를 삭제했습니다.${note}`, {
          duration: 10_000,
          action: {
            label: "되돌리기",
            onClick: () =>
              run(() => serviceRestoreClubs(deleted), {
                success: `클럽 ${deleted.length}개를 되돌렸습니다.`,
              }),
          },
        });
      },
    });

  return (
    <Dialog open onOpenChange={(open) => !open && !pending && onClose()}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>유령 클럽 정리</DialogTitle>
          <DialogDescription className="break-keep">
            만든 지 7일이 지났는데 회원·게임·출석·대회가 하나도 없고, 최근 7일 동안 접속도 없는
            클럽입니다. 남길 클럽은 선택을 해제하세요.
          </DialogDescription>
        </DialogHeader>
        <ul className="max-h-[45vh] divide-y overflow-y-auto rounded-lg border">
          {clubs.map((c) => (
            <li key={c.id}>
              <label className="flex min-h-11 cursor-pointer items-center gap-3 px-3 py-2">
                <input
                  type="checkbox"
                  checked={!kept.has(c.id)}
                  onChange={() => toggle(c.id)}
                  className="size-4 shrink-0 accent-primary"
                />
                <span className="min-w-0 flex-1 break-words">
                  {c.name}
                  {c.is_temporary && <span className="text-muted-foreground"> (체험)</span>}
                </span>
                <span className="shrink-0 text-xs text-muted-foreground tabular-nums">
                  {formatKstDateTime(c.created_at).slice(0, 10)} 가입
                </span>
              </label>
            </li>
          ))}
        </ul>
        <DialogFooter>
          <DialogClose render={<Button type="button" variant="outline" disabled={pending} />}>
            취소
          </DialogClose>
          <Button
            type="button"
            variant="destructive"
            disabled={selected.length === 0 || pending}
            onClick={submit}
          >
            {pending ? "삭제 중…" : `${selected.length}개 삭제`}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
