import { describe, it, expect, vi } from "vitest";
import { redirect } from "next/navigation";
import { safeAction } from "./safe-action";

describe("safeAction", () => {
  it("액션 결과(성공·실패)는 그대로 반환", async () => {
    expect(await safeAction(async () => ({ ok: true, data: 3 }))).toEqual({
      ok: true,
      data: 3,
    });
    const fail = { ok: false as const, error: { message: "안 됨" } };
    expect(await safeAction(async () => fail)).toBe(fail);
  });

  it("통신 실패(throw)는 실패 결과로 변환", async () => {
    const log = vi.spyOn(console, "error").mockImplementation(() => {});
    const res = await safeAction(async () => {
      throw new TypeError("Failed to fetch");
    });
    expect(res.ok).toBe(false);
    if (!res.ok) expect(res.error.message).toContain("다시 시도");
    log.mockRestore();
  });

  it("redirect 신호는 삼키지 않는다", async () => {
    await expect(safeAction(async () => redirect("/x"))).rejects.toThrow(
      "NEXT_REDIRECT",
    );
  });
});
