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
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useServerAction } from "@/hooks/use-server-action";
import { formatKstDateTime } from "@/lib/date";
import { serviceDeleteClub, serviceRestoreClub } from "@/server/mutations/service-admin";
import type { ServiceClub } from "@/server/queries/service-admin";

/** 클럽 삭제 확인. 게임 기록이 있는 클럽은 이름을 입력해야 지울 수 있다(오삭제 방지). */
export function DeleteClubDialog({ club, onClose }: { club: ServiceClub; onClose: () => void }) {
  const { pending, run } = useServerAction();
  const [typed, setTyped] = useState("");
  const needsName = club.total_games > 0;
  const confirmed = !needsName || typed.trim() === club.name.trim();

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!confirmed || pending) return;
    run(() => serviceDeleteClub(club.id), {
      onSuccess: () => {
        toast.success(`'${club.name}' 클럽을 삭제했습니다.`, {
          duration: 10_000,
          action: {
            label: "되돌리기",
            onClick: () =>
              run(() => serviceRestoreClub(club.id), { success: "클럽을 되돌렸습니다." }),
          },
        });
        onClose();
      },
    });
  };

  return (
    <Dialog open onOpenChange={(open) => !open && !pending && onClose()}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle className="leading-snug break-words">
            &lsquo;{club.name}&rsquo; 클럽을 삭제할까요?
          </DialogTitle>
          <DialogDescription className="break-keep">
            회원 {club.member_count}명 · 누적 게임 {club.total_games}회 · 마지막 활동{" "}
            {club.last_active_at ? formatKstDateTime(club.last_active_at) : "없음"}
          </DialogDescription>
        </DialogHeader>
        <form onSubmit={submit} className="space-y-4">
          <p className="break-keep">
            이 클럽의 운영자는 더 이상 클럽을 볼 수 없습니다. 기록은 지워지지 않으며, 삭제 직후
            나오는 알림에서 되돌릴 수 있습니다.
          </p>
          {needsName && (
            <div className="space-y-2">
              <Label htmlFor="delete-club-name">확인을 위해 클럽 이름을 입력하세요</Label>
              <Input
                id="delete-club-name"
                value={typed}
                onChange={(e) => setTyped(e.target.value)}
                placeholder={club.name}
                autoComplete="off"
              />
            </div>
          )}
          <DialogFooter>
            <DialogClose render={<Button type="button" variant="outline" disabled={pending} />}>
              취소
            </DialogClose>
            <Button type="submit" variant="destructive" disabled={!confirmed || pending}>
              {pending ? "삭제 중…" : "삭제"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
