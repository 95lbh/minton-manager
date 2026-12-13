-- =============================================================
-- 0032: 서비스 관리자의 클럽 게임판·출석부 보기(/admin/clubs/[id], 읽기 전용)
-- -------------------------------------------------------------
--  - service_club_view: 한 클럽의 코트, 선택한 운영일의 출석부·게임, 최근 운영일 목록을
--    한 번에 돌려준다. 날짜를 고르지 않으면 출석 기록이 있는 가장 최근 운영일.
--  - 보안: 회원 이름이 포함되므로 service_admins 등록 계정만 실행 가능하다. 화면에 필요한
--    이름·성별·등급만 주고 전화번호·출생년도·QR 토큰은 주지 않는다.
--    stable 함수라 데이터를 바꿀 수 없고, 기존 RLS·권한도 변경하지 않는다.
-- ⚠️ Supabase SQL Editor(postgres 권한)에서 실행. 재실행해도 안전. 0027 이후 실행.
-- =============================================================

create or replace function public.service_club_view(_club_id uuid, _session_id uuid default null)
returns jsonb
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  v_club    jsonb;
  v_days    jsonb;
  v_session uuid;
begin
  if not public.is_service_admin() then
    raise exception 'forbidden' using errcode = '42501';
  end if;

  select jsonb_build_object(
    'name', c.name,
    'is_temporary', c.is_temporary,
    'member_count', (select count(*) from public.club_members m
                      where m.club_id = c.id and m.deleted_at is null),
    'online_users', (select count(*) from public.user_presence p
                      where p.club_id = c.id and p.last_seen_at > now() - interval '5 minutes')
  ) into v_club
  from public.clubs c
  where c.id = _club_id and c.deleted_at is null;
  if v_club is null then
    return null;
  end if;

  select coalesce(jsonb_agg(jsonb_build_object('id', d.id, 'date', d.session_date)
                            order by d.session_date desc, d.created_at desc), '[]')
    into v_days
  from (
    select s.id, s.session_date, s.created_at
    from public.attendance_sessions s
    where s.club_id = _club_id
      and exists (select 1 from public.attendance_records a where a.session_id = s.id)
    order by s.session_date desc, s.created_at desc
    limit 14
  ) d;

  -- 다른 클럽의 세션이나 목록에 없는 날짜를 넘기면 최근 운영일로 대신한다.
  select (d->>'id')::uuid into v_session
  from jsonb_array_elements(v_days) with ordinality as t(d, n)
  order by ((d->>'id')::uuid is not distinct from _session_id) desc, n
  limit 1;

  return jsonb_build_object(
    'club', v_club,
    'days', v_days,
    'session_id', v_session,
    'courts', (
      select coalesce(jsonb_agg(jsonb_build_object('id', c.id, 'name', c.name)
                                order by c.sort_order, c.created_at), '[]')
      from public.courts c where c.club_id = _club_id and c.deleted_at is null
    ),
    'attendees', (
      select coalesce(jsonb_agg(jsonb_build_object(
        'id', a.id,
        'name', case when a.is_guest then coalesce(a.guest_name, '게스트') else coalesce(m.name, '회원') end,
        'gender', case when a.is_guest then a.guest_gender else m.gender end,
        'level', case when a.is_guest then a.guest_level else m.level end,
        'is_guest', a.is_guest,
        'status', a.status,
        'checked_in_at', a.checked_in_at
      ) order by a.checked_in_at), '[]')
      from public.attendance_records a
      left join public.club_members m on m.id = a.member_id
      where a.session_id = v_session
    ),
    'games', (
      select coalesce(jsonb_agg(jsonb_build_object(
        'id', g.id,
        'court_id', g.court_id,
        'court_name', c.name,
        'status', g.status,
        'started_at', g.started_at,
        'ended_at', g.ended_at,
        'player_ids', (select coalesce(jsonb_agg(gp.attendance_record_id order by gp.team), '[]')
                        from public.game_players gp where gp.game_id = g.id)
      ) order by g.started_at), '[]')
      from public.games g
      join public.courts c on c.id = g.court_id
      where g.session_id = v_session and g.status <> 'canceled'
    )
  );
end;
$$;

revoke execute on function public.service_club_view(uuid, uuid) from public, anon;
grant execute on function public.service_club_view(uuid, uuid) to authenticated;
