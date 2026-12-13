"use client";

import { ErrorView } from "@/components/error-view";

/** (app) 레이아웃·온보딩·QR 체크인 등에서 난 오류. (app) 안쪽 페이지는 (app)/error.tsx가 처리. */
export default function RootError({
  error,
  unstable_retry,
}: {
  error: Error & { digest?: string };
  unstable_retry: () => void;
}) {
  return <ErrorView error={error} onRetry={unstable_retry} />;
}
