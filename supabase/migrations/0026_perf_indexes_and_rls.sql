-- =============================================================
-- 0026: 장기 이용 성능 — 조회 인덱스 + RLS 검사 1회화
-- -------------------------------------------------------------
--  1) 기록이 쌓일수록 전체를 훑던 조회에 인덱스를 추가한다.
--  2) RLS가 행마다 is_club_member(club_id)를 호출하던 것을, 쿼리당 한 번만
--     "내 클럽 목록"을 구해 비교하도록 바꾼다. 기록이 계속 늘어나는 5개 테이블만 대상.
--
--  - 보안: 허용 범위는 그대로다. 판정 기준(club_admins 에 내 행이 있는가)이
--    is_club_member 와 같고, using / with check 모두 유지한다.
--    my_club_ids() 는 호출자 본인의 클럽 id만 돌려준다(비로그인은 0행).
--  - 데이터 변경 없음. alter policy 라 정책이 비는 순간이 없다.
-- ⚠️ Supabase SQL Editor(postgres 권한)에서 실행. 재실행해도 안전.
-- =============================================================

-- 1) 인덱스 -------------------------------------------------------------------
-- 누적 게임 수(통계·대시보드)
create index if not exists ix_games_club
  on public.games (club_id);
-- 코트 점유 검사(게임 시작·코트 삭제)
create index if not exists ix_games_court_ongoing
  on public.games (court_id) where status = 'ongoing';
-- 회원별 통계 조인, 출석 취소 시 게임 참여 검사
create index if not exists ix_gameplayers_attendance
  on public.game_players (attendance_record_id);
-- 온보딩 출석 수
create index if not exists ix_attend_club
  on public.attendance_records (club_id);

-- 2) RLS ----------------------------------------------------------------------
create or replace function public.my_club_ids()
returns setof uuid
language sql
stable
security definer
set search_path = public
as $$
  select club_id from public.club_admins where user_id = auth.uid();
$$;

-- 정책이 호출하므로 실행 권한이 필요하다(anon 은 0행 → 기존처럼 빈 결과).
grant execute on function public.my_club_ids() to anon, authenticated;

alter policy "members all" on public.club_members
  using (club_id in (select public.my_club_ids()))
  with check (club_id in (select public.my_club_ids()));
alter policy "sessions all" on public.attendance_sessions
  using (club_id in (select public.my_club_ids()))
  with check (club_id in (select public.my_club_ids()));
alter policy "attend all" on public.attendance_records
  using (club_id in (select public.my_club_ids()))
  with check (club_id in (select public.my_club_ids()));
alter policy "games all" on public.games
  using (club_id in (select public.my_club_ids()))
  with check (club_id in (select public.my_club_ids()));
alter policy "players all" on public.game_players
  using (club_id in (select public.my_club_ids()))
  with check (club_id in (select public.my_club_ids()));
