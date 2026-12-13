# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## 언어

이 프로젝트의 모든 대화·설명·문서·커밋 메시지는 **한국어**로 작성한다.

## 프로젝트 상태

**마이민턴(myminton)** — 배드민턴 동호회 관리자가 출석·코트 배정·게임 진행·통계를 운영하는 멀티테넌트 웹앱. URL로 어떤 기기·브라우저에서든 접속하는 반응형 웹 서비스이며 PWA 설치도 지원한다.

두 가지 운영 모드가 있다:
- **일반 운영 모드**: 평소 게임 운영. **승패/점수는 기록하지 않고** 누가 같은 게임에 묶였는지와 게임 횟수만 남긴다.
- **대회 모드(별도)**: 토너먼트/리그전/청팀·백팀 — **승패·점수·대진표(수동/자동)·순위**까지 관리. 데이터·화면 분리.

로그인·클럽 공유, 회원·코트·출석(QR 셀프 체크인 포함), 코트 배정·게임, 통계, 대회 모드까지 **모두 구현되어 있다**.

설계 문서(`docs/`)를 먼저 두고 그에 맞춰 구현하는 **문서 우선(docs-first)** 워크플로를 따른다. 작업 시작 전 관련 문서를 읽는다: [docs/prd.md](docs/prd.md)(요구사항), [docs/architecture.md](docs/architecture.md)(구조·인증), [docs/database.md](docs/database.md)(스키마·RLS), [docs/assignment.md](docs/assignment.md)(자동 배정 룰 원본).
⚠️ 문서와 README의 **구현 현황 서술은 코드보다 뒤처진 곳이 있다**(예: "대진은 다음 증분 예정", README의 마이그레이션 범위·dnd-kit). 의도·규칙은 문서를, 현재 상태는 코드와 `supabase/migrations/`를 기준으로 판단한다.

## 제품 방향성 (모든 설계 결정의 기준)

- 회원은 **최소 조작**. 조작 주체는 관리자다.
- 관리자가 **빠르게** 출석·게임을 관리하고, **코트 현황이 한눈에** 보여야 한다.
- 운영 중 **실수 방지**(중복 배정·기록 유실)가 최우선 안정성 목표.
- **모바일 우선** UX(느린 3G 포함). "멋진 앱"이 아니라 "현장 운영 도구".

## 기술 스택

Next.js 16 (App Router) · React 19 · TypeScript strict · Tailwind CSS v4 · shadcn/ui(**`@base-ui/react` 기반**, Radix 아님) · Supabase(PostgreSQL·Auth·RLS·Realtime) · Vitest · Playwright · Vercel(`icn1` 리전).

Zustand·React Query는 `package.json`에 있지만 **`src/`에서 쓰지 않는다**. 상태는 서버 컴포넌트 props + `useOptimistic`으로 처리한다. dnd-kit은 제거됐다.

## 빌드/테스트 명령

- `npm run dev` — 개발 서버 (http://localhost:3000)
- `npm run build` — 프로덕션 빌드 + 타입체크 (코드 검증 시 이걸 돌린다)
- `npm run lint` — ESLint
- `npm test` — 단위 테스트(Vitest, `src/**/*.test.ts`, 소스 옆에 둠). `npm run test:watch`는 watch 모드
  - 파일 하나: `npx vitest run src/server/services/assignment.test.ts`
  - 이름으로: `npx vitest run -t "court busy"`
- `npm run test:e2e` — Playwright 골든패스([e2e/smoke.spec.ts](e2e/smoke.spec.ts)). 최초 1회 `npx playwright install chromium`. dev 서버는 자동 기동/재사용. ⚠️ `.env.local`이 가리키는 **실제 Supabase에 익명 사용자·임시 클럽·게임을 만든다**.
- `npm run check:db` — 환경변수/Auth/마이그레이션 적용 점검(읽기 전용, 비밀값 미출력). 누락 시 종료코드 1.

CI([.github/workflows/ci.yml](.github/workflows/ci.yml))는 main push·PR마다 lint → test → build를 돌린다. `check:db`와 e2e는 CI에 없으므로 로컬에서 확인한다.

### 환경변수 (`.env.local`)

- 필수: `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`. 선택(광고): `NEXT_PUBLIC_ADSENSE_CLIENT`, `NEXT_PUBLIC_ADSENSE_SLOT_DASHBOARD`. (README가 말하는 `.env.example`은 `.gitignore`의 `.env*`에 걸려 저장소에 없다.)
- 필수값이 없어도 dev 서버와 빌드는 동작하고, 보호 페이지는 설정 안내를 보여준다([src/lib/env.ts](src/lib/env.ts)의 `hasSupabaseEnv`).
- ⚠️ `NEXT_PUBLIC_SUPABASE_URL`은 **프로젝트 기본 URL**(`https://xxx.supabase.co`)이어야 한다. Data API 엔드포인트(`.../rest/v1/`)를 넣으면 안 됨.
- 변경 후에는 dev 서버를 **재시작**해야 반영된다.

⚠️ **dev 서버가 떠 있는 동안 `npm run build`나 `npm install`을 돌리지 말 것.** 같은 `.next`를 두고 충돌해 캐시가 꼬이면 기본 템플릿/빈 페이지가 서빙된다. 증상이 보이면: dev 서버 종료 → `rm -rf .next` → `npm run dev` 재시작 → 브라우저 강력 새로고침(Ctrl+Shift+R).

## 핵심 아키텍처 원칙

- **멀티테넌트**: 모든 운영 데이터의 기본 단위는 `club`이다. 운영 테이블은 `club_id`를 가지며 **Supabase RLS(`is_club_member`, 기록이 많이 쌓이는 테이블은 같은 기준의 `my_club_ids()`)로 격리**한다. 앱 쿼리에서도 `club_id`를 명시적으로 필터한다(이중 방어).
- **인증 모델**: 로그인하는 사용자는 **운영자뿐**이다(Google/Kakao OAuth). **회원(`club_members`)은 로그인하지 않는** 데이터일 뿐이다 — auth와 혼동하지 말 것.
- **비회원 운영**: Supabase 익명 로그인 → `is_temporary` 클럽 생성(7일 무활동 시 cron이 soft delete) → `linkIdentity`로 정식 계정 전환 시 데이터 유지.
- **권한 2단계**: 소유자(`clubs.owner_id`)와 공동 관리자(`club_admins`, `join_code`로 합류). 클럽 삭제·소유권 이임·관리자 내보내기·일괄 초기화 등 **되돌릴 수 없는 작업은 소유자 전용**(`isActiveClubOwner()` 또는 RPC에서 검증).
- **서비스 관리자**(`/admin`, 조회 + 클럽 soft delete. `/admin/clubs/[id]`는 게임판·출석부 읽기 전용): 클럽 권한과 별개로 `service_admins`에 등록된 계정만 본다. 전체 클럽을 가로지르는 조회·삭제는 이 검증을 거치는 RPC로만 하고 RLS를 넓히지 말 것. 접속 현황은 앱 화면이 2분마다 `/api/presence`로 보내는 신호로 센다.
- **QR 셀프 체크인**(`/checkin/[token]`): 유일한 **비로그인 데이터 경로**. 세션별 `checkin_token`을 검증하는 SECURITY DEFINER RPC(`get_checkin_roster`, `self_check_in`)로만 접근한다. 공개 기능을 위해 RLS를 완화하지 말 것.
- **경로 가드**: [src/lib/supabase/middleware.ts](src/lib/supabase/middleware.ts)가 미인증 요청을 랜딩(`/`)으로 보낸다. 새 공개 페이지는 `PUBLIC_PATH_PREFIXES`([constants](src/lib/constants/index.ts))에, 새 공개 정적 파일은 [src/proxy.ts](src/proxy.ts)의 `matcher` 제외 목록에 추가해야 한다.
- **모드 분리**: 일반 모드에는 승패/점수가 없고 `game_players`는 전원 `team=1`로 저장한다. 승패·점수·대진은 **대회 전용 테이블**(`tournaments`, `tournament_participants`, `tournament_matches`, `tournament_match_sides`, `tournament_results`)에만 둔다.
- **게임 참가자의 단위는 회원이 아니라 `attendance_records.id`**다(게스트 포함). 게임·배정 코드의 player id는 모두 이 값이다.
- **Soft delete**: 클럽·회원·코트·대회는 `deleted_at`을 쓰고, 조회 시 `.is("deleted_at", null)`을 빠뜨리지 않는다. 출석 레코드·대진 재생성·통계 초기화는 예외로 실제 삭제한다(세션 삭제는 게임까지 cascade).
- **정합성은 DB가 보장**: 게임 시작/교체는 RPC 트랜잭션(`start_game`, `replace_game_players`), 중복 배정은 `uq_active_player` 인덱스, 타 클럽 회원 참조는 트리거(0021)가 막는다. 여러 테이블을 함께 바꿔야 하면 RPC를 우선 고려한다.
- **시작한 지 1시간이 지난 게임은 자동 종료된다**(0033, pg_cron 5분 주기). 종료 시각은 시작 + 1시간으로 남는다.
- **운영일은 KST 오전 6시에 바뀐다.** "오늘"은 `new Date()`가 아니라 [operatingDate()](src/lib/date.ts)로 구한다. 화면 표기·기간 계산도 같은 파일의 함수를 쓴다(서버는 UTC라 `toLocaleDateString`을 시간대 없이 쓰면 오전에 하루 밀린다).

### 데이터 흐름 (확립된 패턴 — 따를 것)

1. **읽기**: 조회 실패는 빈 값으로 숨기지 말고 `assertNoError`로 던진다(error.tsx가 재시도 화면 표시). 서버 컴포넌트(page.tsx)에서 `server/queries/*` 호출 → 클라이언트 매니저에 props로 전달. 활성 클럽은 `active_club_id` 쿠키 기반 [getActiveClub()](src/server/queries/clubs.ts)으로 얻는다(`cache()`로 요청당 1회). 독립적인 쿼리는 `Promise.all`로 병렬화한다.
2. **쓰기**: `server/mutations/*`의 Server Action → DB 에러를 한국어 메시지로 변환 → `revalidatePath`. 반환은 `ActionResult`([src/server/types.ts](src/server/types.ts)).
3. **클라이언트**: 매니저(`features/<domain>/`)에서는 [useServerAction](src/hooks/use-server-action.ts)의 `run()`으로 액션을 호출한다. 훅 없이 직접 호출할 때는 `safeAction`으로 감싼다(통신 실패 시 화면 전체가 오류로 바뀌는 것 방지). 훅은 transition·토스트·낙관적 갱신을 처리한다. `revalidatePath`가 화면을 갱신하므로 `router.refresh()`는 대개 불필요하다.
4. **낙관적 UI**: `useOptimistic` + 별도 파일의 순수 리듀서(`*-reducer.ts`, 단위 테스트 있음). 예: [court-board.tsx](src/features/games/court-board.tsx) + [court-board-reducer.ts](src/features/games/court-board-reducer.ts).
5. **실시간**: 출석·코트 화면은 [useRealtimeRefresh](src/hooks/use-realtime-refresh.ts)로 변경을 구독해 `router.refresh()`한다. 새 테이블을 구독하려면 `supabase_realtime` 퍼블리케이션 추가 + `replica identity full` 마이그레이션이 필요하다(0017·0022 참고).

**도메인 알고리즘은 `server/services/*`의 순수 함수**(DB 비의존, 단위 테스트 필수): 코트 자동 배정(`assignment`, 추후 AI 추천으로 교체할 수 있게 인터페이스 분리), 토너먼트 시드(`bracket`), 리그 대진(`league`), 청/백팀 편성(`team-split`)·게임 편성(`team-schedule`).

**번들 크기**: 앱 공통 화면에 걸리는 코드(`use-realtime-refresh`, `auth-error-handler`)는 무거운 `supabase-js`를 `await import("@/lib/supabase/client")`로 **동적 로드**한다(3G 대응). 정적 import로 되돌리지 말 것.

### 도메인 규칙

- **실력 등급**: DB는 `level` smallint(1~7), UI는 **S/A/B/C/D/E/F**(S=7 … F=1). 변환은 [constants](src/lib/constants/index.ts)의 `SKILL_VALUE`/`GRADE_BY_VALUE`, 미상은 C. 게스트도 성별/실력을 가진다(`attendance_records.guest_gender/guest_level`).
- **성별 입력**은 셀렉트가 아니라 남/여 토글 버튼([gender-toggle.tsx](src/components/ui/gender-toggle.tsx), 다시 누르면 해제).
- **회원에 활성/비활성 개념은 없다**(soft delete만). `club_members.status`는 UI에서 쓰지 않음.
- **코트 관리 UI는 별도 페이지 없이 `/games` 화면 안**에 있다.

### 마이그레이션

- `supabase/migrations/*.sql`은 자동 적용되지 않는다. **Supabase SQL Editor에 번호순으로 수동 실행**한다(CLI 미연결). 새 마이그레이션을 만들면 사용자에게 실행이 필요하다고 알린다.
- 새 마이그레이션 추가 시 [scripts/check-supabase.mjs](scripts/check-supabase.mjs)에 검사도 추가한다. 트리거·퍼블리케이션·cron·함수 본문 변경은 anon 키로 확인할 수 없으므로, `check:db` 통과가 전체 적용을 보장하지는 않는다.
- [supabase/setup_all.sql](supabase/setup_all.sql)은 편의용 합본으로 **0017까지만** 들어 있다. 새 환경은 이후 0018부터 개별 실행해야 한다. 원본은 항상 `migrations/`다.

## 작업 규칙 (Agent Harness)

- **순서를 지킨다**: 설계 → 변경 범위 제안 → 구현 → 검증. 코드 생성 전 현재 폴더 구조를 확인한다.
- **한 번에 너무 많은 파일을 만들거나 수정하지 않는다.** 기능별 작은 단위로 진행한다.
- 새 컴포넌트 생성 전 **기존 컴포넌트·디자인 시스템을 우선 재사용**한다.
- **DB 변경 시 반드시 `supabase/migrations`에 migration 파일을 작성**한다. RLS 정책 변경 시 보안 영향을 설명한다.
- 구현 후 **테스트 시나리오를 작성**한다([docs/qa-checklist.md](docs/qa-checklist.md) 기준 — 정상/예외/보안/성능/회귀).
- TypeScript strict, `any` 최소화. 관리자 파괴적 작업은 confirm/undo 고려, 모바일 터치·접근성 기본 준수.

## 토큰 효율화

- 작업 시작 시 현재 범위를 먼저 요약. 전체 코드 반복 출력 금지, **변경 파일/diff 중심**으로 설명.
- 공통 규칙은 `docs/`에 두고 참조. 같은 설명 반복 금지. 불확실한 부분은 가정으로 명시하고 진행.

## Next.js 16 주의 (중요)

설치된 버전은 **Next.js 16**(15 아님)이라 학습 데이터와 다를 수 있다. `node_modules/next/dist/docs/`에 실제 문서가 있으니 코드 작성 전 관련 가이드를 확인한다. 이 프로젝트에서 이미 확인한 차이:

- **Middleware → Proxy**: 루트 규칙 파일은 `src/middleware.ts`가 아니라 **`src/proxy.ts`** 이고 `proxy` 함수를 export 한다(기능 동일).
- **`cookies()`/`params`/`searchParams`는 async** → `await` 필수. 그래서 서버 Supabase 클라이언트 `createClient()`도 async다([src/lib/supabase/server.ts](src/lib/supabase/server.ts)).
- **라우트 그룹 `(app)`** 은 URL에 접두사를 만들지 않는다. 즉 `src/app/(app)/dashboard` → `/dashboard`. 경로는 `ROUTES` 상수를 단일 출처로 쓴다(하드코딩 금지).
