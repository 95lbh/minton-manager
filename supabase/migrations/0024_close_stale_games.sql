-- =============================================================
-- 0024: 지난 세션에 남은 '진행 중' 게임 자동 종료 (코트 잠김 해결)
-- -------------------------------------------------------------
-- 증상: 화면에는 빈 코트인데 배정은 "이미 진행 중인 게임", 삭제는
--       "게임이 진행 중인 코트"로 거부되어 코트를 쓸 수도 지울 수도 없다.
-- 원인: 코트 화면은 '오늘 세션'의 게임만 보여주지만, 점유 검사(start_game·코트 삭제)는
--       모든 세션의 ongoing 게임을 본다. 종료를 누르지 않은 채 운영일(KST 06시)이 바뀌면
--       그 게임은 화면에서 사라져 종료할 방법이 없는데 코트는 계속 점유한다.
--
-- 해결: "진행 중 게임은 클럽의 최신 세션에만 존재한다"를 DB가 보장한다.
--  1) 새 세션이 생기면 같은 클럽 이전 세션의 진행 중 게임을 자동 종료(트리거)
--  2) 지난 화면을 열어둔 기기가 이전 세션으로 게임을 시작하는 것을 거부(start_game)
--  3) 이미 잠겨 있는 코트를 일괄 해제(1회성 데이터 보정)
--
--  - canceled 가 아닌 finished: 실제로 친 게임이므로 통계에 그대로 남긴다.
--  - ended_at 은 실제 종료 시각을 알 수 없어 '자동 종료된 시각'이 들어간다.
--  - 참가자 비활성화는 기존 트리거(trg_deactivate_players)가 처리한다.
--  - 보안: RLS 정책 변경 없음. 트리거는 세션을 추가한 그 클럽의 게임만 건드린다.
-- ⚠️ Supabase SQL Editor(postgres 권한)에서 실행. 재실행해도 안전.
-- =============================================================

-- 1) 새 세션 생성 시 이전 세션의 진행 중 게임 종료 ----------------------------
create or replace function public.close_stale_games_on_new_session()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  update public.games g
    set status = 'finished', ended_at = now()
    from public.attendance_sessions s
    where s.id = g.session_id
      and g.club_id = new.club_id
      and g.status = 'ongoing'
      and (s.session_date, s.created_at) < (new.session_date, new.created_at);
  return new;
end;
$$;

drop trigger if exists trg_close_stale_games on public.attendance_sessions;
create trigger trg_close_stale_games
  after insert on public.attendance_sessions
  for each row execute function public.close_stale_games_on_new_session();

-- 2) start_game: 더 새로운 세션이 있으면 거부 (그 외는 0004와 동일) -------------
create or replace function public.start_game(
  _session_id uuid,
  _court_id   uuid,
  _team1      uuid[],   -- attendance_record_id 배열
  _team2      uuid[]
)
returns public.games
language plpgsql
security definer
set search_path = public
as $$
declare
  _session public.attendance_sessions;
  _club_id uuid;
  new_game public.games;
  rec uuid;
begin
  -- 세션에서 club_id 조회 + 권한 확인
  select * into _session
  from public.attendance_sessions
  where id = _session_id;
  _club_id := _session.club_id;

  if _club_id is null then
    raise exception 'session not found';
  end if;
  if not public.is_club_member(_club_id) then
    raise exception 'forbidden';
  end if;

  -- 지난 세션으로 시작하면 오늘 화면에 보이지 않는 게임이 코트를 점유하므로 거부
  if exists (
    select 1 from public.attendance_sessions s
    where s.club_id = _club_id
      and (s.session_date, s.created_at) > (_session.session_date, _session.created_at)
  ) then
    raise exception 'session superseded';
  end if;

  -- 코트에 진행 중 게임이 있으면 거부
  if exists (
    select 1 from public.games
    where court_id = _court_id and status = 'ongoing'
  ) then
    raise exception 'court busy';
  end if;

  insert into public.games (club_id, session_id, court_id, status, created_by)
  values (_club_id, _session_id, _court_id, 'ongoing', auth.uid())
  returning * into new_game;

  foreach rec in array _team1 loop
    insert into public.game_players (game_id, club_id, attendance_record_id, team, is_active)
    values (new_game.id, _club_id, rec, 1, true);
  end loop;

  foreach rec in array _team2 loop
    insert into public.game_players (game_id, club_id, attendance_record_id, team, is_active)
    values (new_game.id, _club_id, rec, 2, true);
  end loop;

  return new_game;
end;
$$;

-- 3) 이미 잠긴 코트 해제: 더 새로운 세션이 있는 클럽의 지난 진행 중 게임 종료 -----
update public.games g
  set status = 'finished', ended_at = now()
  from public.attendance_sessions s
  where s.id = g.session_id
    and g.status = 'ongoing'
    and exists (
      select 1 from public.attendance_sessions newer
      where newer.club_id = s.club_id
        and (newer.session_date, newer.created_at) > (s.session_date, s.created_at)
    );
