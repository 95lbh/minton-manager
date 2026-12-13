"use client";

import Link from "next/link";
import { ErrorView } from "@/components/error-view";
import { ROUTES } from "@/lib/constants";

/** 운영 화면 렌더/조회 오류 바운더리. 헤더·내비는 유지된다. */
export default function AppError({
  error,
  unstable_retry,
}: {
  error: Error & { digest?: string };
  unstable_retry: () => void;
}) {
  return (
    <ErrorView error={error} onRetry={unstable_retry}>
      <Link
        href={ROUTES.dashboard}
        className="inline-flex h-10 items-center justify-center rounded-lg border px-4 text-sm font-medium transition-colors hover:bg-muted"
      >
        대시보드로
      </Link>
    </ErrorView>
  );
}
