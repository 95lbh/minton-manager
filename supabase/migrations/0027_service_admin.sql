-- =============================================================
-- 0027: 서비스 관리자 페이지(/admin) + 접속 현황
-- -------------------------------------------------------------
--  1) service_admins: 서비스 전체 현황을 볼 수 있는 계정. SQL Editor에서만 등록한다.
--  2) user_presence : 사용자·클럽별 "마지막 접속 시각" 한 줄만 유지(이력은 쌓지 않음).
--  3) 조회 RPC 2개  : 집계 숫자와 클럽 목록만 반환. 회원 이름·연락처는 반환하지 않는다.
--
--  - 보안: 두 테이블은 RLS ON + 정책 없음 + 권한 회수 → 앱에서 직접 읽기/쓰기 불가.
--    접근은 아래 SECURITY DEFINER RPC로만 하며, 조회 RPC는 service_admins 를 먼저 검증한다.
--    기존 운영 테이블의 RLS는 변경하지 않는다.
-- ⚠️ Supabase SQL Editor(postgres 권한)에서 실행. 재실행해도 안전.
--
-- 관리자 등록(실행 후 1회, 이메일을 바꿔서):
--   insert into public.service_admins (user_id)
--   select id from auth.users where email = '<관리자 로그인 이메일>'
--   on conflict do nothing;
-- =============================================================

create table if not exists public.service_admins (
  user_id    uuid primary key references auth.users(id) on delete cascade,
  created_at timestamptz not null default now()
);

create table if not exists public.user_presence (
  user_id      uuid not null references auth.users(id) on delete cascade,
  club_id      uuid not null references public.clubs(id) on delete cascade,
  last_seen_at timestamptz not null default now(),
  primary key (user_id, club_id)
);
create index if not exists ix_presence_club on public.user_presence (club_id);

alter table public.service_admins enable row level security;
alter table public.user_presence  enable row level security;
revoke all on public.service_admins, public.user_presence from anon, authenticated;

-- 현재 로그인 사용자가 서비스 관리자인가
create or replace function public.is_service_admin()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (select 1 from public.service_admins where user_id = auth.uid());
$$;

-- 접속 신호: 본인이 속한 클럽에 대해서만 기록. 30초 안의 반복 신호는 무시한다.
create or replace function public.touch_presence(_club_id uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if not public.is_club_member(_club_id) then
    return;
  end if;
  insert into public.user_presence as p (user_id, club_id, last_seen_at)
    values (auth.uid(), _club_id, now())
  on conflict (user_id, club_id) do update
    set last_seen_at = excluded.last_seen_at
    where p.last_seen_at < now() - interval '30 seconds';
end;
$$;

-- 전체 현황. 접속 중 = 최근 5분 안에 신호.
-- 기간별 이용자는 접속 신호와 로그인 세션 갱신 시각 중 늦은 쪽으로 센다(신호 도입 전 기간 보완).
create or replace function public.service_overview()
returns jsonb
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  v jsonb;
begin
  if not public.is_service_admin() then
    raise exception 'forbidden' using errcode = '42501';
  end if;

  with seen as (
    select user_id, max(t) as t
    from (
      select user_id, last_seen_at as t from public.user_presence
      union all
      select user_id, greatest(created_at, refreshed_at at time zone 'utc') from auth.sessions
    ) x
    group by user_id
  ),
  live_games as (
    select club_id, started_at from public.games where status <> 'canceled'
  ),
  activity as (
    select club_id, started_at as t from live_games
    union all
    select club_id, checked_in_at from public.attendance_records
  ),
  periods as (
    select d,
      now() - make_interval(days => d)     as cur,
      now() - make_interval(days => d * 2) as prev
    from unnest(array[1, 7, 30]) as d
  )
  select jsonb_build_object(
    'online_users', (select count(distinct user_id) from public.user_presence
                      where last_seen_at > now() - interval '5 minutes'),
    'online_clubs', (select count(distinct club_id) from public.user_presence
                      where last_seen_at > now() - interval '5 minutes'),
    'ongoing_games', (select count(*) from public.games where status = 'ongoing'),
    'total_clubs', (select count(*) from public.clubs where deleted_at is null and not is_temporary),
    'trial_clubs', (select count(*) from public.clubs where deleted_at is null and is_temporary),
    'periods', (
      select jsonb_agg(jsonb_build_object(
        'days', d,
        'users', (select count(*) from seen where t > cur),
        'active_clubs', (select count(distinct club_id) from activity where t > cur),
        'active_clubs_prev', (select count(distinct club_id) from activity where t > prev and t <= cur),
        'new_clubs', (select count(*) from public.clubs where created_at > cur),
        'new_clubs_prev', (select count(*) from public.clubs where created_at > prev and created_at <= cur),
        'games', (select count(*) from live_games where started_at > cur),
        'games_prev', (select count(*) from live_games where started_at > prev and started_at <= cur)
      ) order by d)
      from periods
    )
  ) into v;
  return v;
end;
$$;

-- 클럽 목록(접속 중 → 최근 활동 순, 최대 500개).
create or replace function public.service_clubs()
returns table (
  id uuid,
  name text,
  is_temporary boolean,
  created_at timestamptz,
  member_count bigint,
  online_users bigint,
  ongoing_games bigint,
  total_games bigint,
  last_active_at timestamptz
)
language plpgsql
stable
security definer
set search_path = public
as $$
#variable_conflict use_column
begin
  if not public.is_service_admin() then
    raise exception 'forbidden' using errcode = '42501';
  end if;

  return query
  select
    c.id, c.name, c.is_temporary, c.created_at,
    coalesce(m.n, 0), coalesce(p.online, 0), coalesce(g.ongoing, 0), coalesce(g.total, 0),
    greatest(g.last_at, a.last_at, p.last_at)
  from public.clubs c
  left join (
    select club_id, count(*) as n from public.club_members
    where deleted_at is null group by club_id
  ) m on m.club_id = c.id
  left join (
    select club_id,
      count(*) filter (where status = 'ongoing') as ongoing,
      count(*) as total,
      max(started_at) as last_at
    from public.games where status <> 'canceled' group by club_id
  ) g on g.club_id = c.id
  left join (
    select club_id, max(checked_in_at) as last_at
    from public.attendance_records group by club_id
  ) a on a.club_id = c.id
  left join (
    select club_id,
      count(*) filter (where last_seen_at > now() - interval '5 minutes') as online,
      max(last_seen_at) as last_at
    from public.user_presence group by club_id
  ) p on p.club_id = c.id
  where c.deleted_at is null
  order by coalesce(p.online, 0) desc,
           greatest(g.last_at, a.last_at, p.last_at) desc nulls last,
           c.created_at desc
  limit 500;
end;
$$;

revoke execute on function
  public.is_service_admin(), public.touch_presence(uuid),
  public.service_overview(), public.service_clubs()
  from public, anon;
grant execute on function
  public.is_service_admin(), public.touch_presence(uuid),
  public.service_overview(), public.service_clubs()
  to authenticated;
