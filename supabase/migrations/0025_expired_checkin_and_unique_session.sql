-- =============================================================
-- 0025: 지난 QR 출석 차단 + 하루 1세션 보장
-- -------------------------------------------------------------
--  1) 세션은 마감 처리 없이 계속 open 이라, 지난 날짜의 QR을 스캔해도 "출석 완료"가 뜨고
--     실제로는 지난 세션에 기록됐다. 운영일(KST 06시 경계)이 지난 세션은 거부한다.
--       - get_checkin_roster: session_status 를 'expired' 로 반환(행 구조는 유지)
--       - self_check_in: 'session expired' 예외
--  2) (club_id, session_date) 유니크: 두 기기가 동시에 출석 화면을 열 때 세션이 둘로 갈라져
--     출석이 사라진 것처럼 보이는 사고를 DB에서 차단한다.
--
--  - 보안: RLS·권한(grant) 변경 없음. 공개 RPC의 허용 범위는 좁아지기만 한다.
--  - 전제: 같은 날 중복 세션이 없어야 2)가 성공한다(2026-12-13 운영 DB 0건 확인).
-- ⚠️ Supabase SQL Editor(postgres 권한)에서 실행. 재실행해도 안전.
-- =============================================================

-- 운영 기준 오늘(KST 06시 경계). src/lib/date.ts 의 operatingDate() 와 같은 규칙.
create or replace function public.operating_date()
returns date
language sql
stable
set search_path = public
as $$
  select ((now() at time zone 'Asia/Seoul') - interval '6 hours')::date;
$$;

-- 1) 지난 QR 차단 -------------------------------------------------------------
create or replace function public.get_checkin_roster(_token uuid)
returns table (
  session_id uuid,
  club_name text,
  session_date date,
  session_status text,
  member_id uuid,
  member_name text,
  gender member_gender,
  level smallint,
  present boolean
)
language sql
security definer
set search_path = public
as $$
  select
    s.id, c.name, s.session_date,
    case when s.session_date < public.operating_date() then 'expired' else s.status::text end,
    m.id, m.name, m.gender, m.level,
    exists (
      select 1 from attendance_records r
      where r.session_id = s.id and r.member_id = m.id
    ) as present
  from attendance_sessions s
  join clubs c on c.id = s.club_id and c.deleted_at is null
  join club_members m on m.club_id = s.club_id and m.deleted_at is null
  where s.checkin_token = _token
  order by m.name;
$$;

create or replace function public.self_check_in(_token uuid, _member_id uuid)
returns text
language plpgsql
security definer
set search_path = public
as $$
declare
  v_session attendance_sessions;
  v_member  club_members;
begin
  select * into v_session from attendance_sessions where checkin_token = _token;
  if v_session.id is null then
    raise exception 'invalid token';
  end if;
  if v_session.status <> 'open' then
    raise exception 'session closed';
  end if;
  if v_session.session_date < public.operating_date() then
    raise exception 'session expired';
  end if;

  select * into v_member from club_members
    where id = _member_id and club_id = v_session.club_id and deleted_at is null;
  if v_member.id is null then
    raise exception 'invalid member';
  end if;

  if exists (
    select 1 from attendance_records r
    where r.session_id = v_session.id and r.member_id = _member_id
  ) then
    return 'already';
  end if;

  insert into public.attendance_records (session_id, club_id, member_id, is_guest, status)
    values (v_session.id, v_session.club_id, _member_id, false, 'present');

  return 'ok';
exception
  -- 동시 요청으로 둘 다 위 SELECT를 통과한 뒤 한쪽이 uq_session_member 에 걸린 경우.
  when unique_violation then
    return 'already';
end;
$$;

-- 2) 하루 1세션 ---------------------------------------------------------------
create unique index if not exists uq_session_club_date
  on public.attendance_sessions (club_id, session_date);
