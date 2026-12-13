/**
 * 조회 실패를 "데이터 없음"과 구분한다.
 * 실패를 빈 배열/null로 돌려주면 회원이 사라진 것처럼 보이거나, 없는 줄 알고 새로 만드는
 * (예: 오늘 세션 중복 생성) 사고로 이어진다. 던지면 error.tsx가 재시도 화면을 보여준다.
 */
export function assertNoError(
  error: { message: string } | null | undefined,
  what: string,
): void {
  if (!error) return;
  throw new Error(`${what} 조회 실패: ${error.message}`);
}
