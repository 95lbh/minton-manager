"use client";

import { useEffect } from "react";
import { AlertTriangle } from "lucide-react";
import { Button } from "@/components/ui/button";

/** 에러 바운더리 공용 화면. onRetry는 서버 데이터까지 다시 불러와야 한다(unstable_retry). */
export function ErrorView({
  error,
  onRetry,
  children,
}: {
  error: Error & { digest?: string };
  onRetry: () => void;
  children?: React.ReactNode;
}) {
  useEffect(() => {
    console.error("[app-error]", error);
  }, [error]);

  return (
    <div className="flex min-h-[60vh] flex-col items-center justify-center gap-4 p-6 text-center">
      <span className="flex size-14 items-center justify-center rounded-2xl bg-destructive/10 text-destructive">
        <AlertTriangle className="size-7" />
      </span>
      <div>
        <h1 className="text-lg font-bold">화면을 불러오지 못했어요</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          인터넷 연결을 확인하고 다시 시도해 주세요. 저장된 기록은 그대로 있어요.
        </p>
        {error.digest && (
          <p className="mt-1 text-xs text-muted-foreground/70">
            오류 코드: {error.digest}
          </p>
        )}
      </div>
      <div className="flex gap-2">
        <Button onClick={onRetry}>다시 시도</Button>
        {children}
      </div>
    </div>
  );
}
