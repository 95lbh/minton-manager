import { unstable_rethrow } from "next/navigation";
import type { ActionResult } from "@/server/types";

const NETWORK_MESSAGE =
  "연결이 불안정해 저장되지 않았을 수 있어요. 화면을 확인한 뒤 다시 시도해 주세요.";

/**
 * Server Action 호출을 감싸 통신 실패를 `ActionResult` 실패로 바꾼다.
 *
 * 신호가 약하면 액션 호출 자체가 throw 되는데, startTransition 안에서 던져진 에러는
 * 에러 바운더리까지 올라가 운영 화면 전체가 오류 화면으로 바뀐다. 이를 토스트로 낮춘다.
 * (redirect 같은 Next 내부 신호는 그대로 다시 던진다)
 */
export async function safeAction<T>(
  fn: () => Promise<ActionResult<T>>,
): Promise<ActionResult<T>> {
  try {
    return await fn();
  } catch (e) {
    unstable_rethrow(e);
    console.error("[action]", e);
    return { ok: false, error: { message: NETWORK_MESSAGE } };
  }
}
