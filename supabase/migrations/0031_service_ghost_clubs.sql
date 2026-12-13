-- =============================================================
-- 0031: 유령 클럽 일괄 삭제(/admin)
-- -------------------------------------------------------------
--  유령 클럽 = 만든 지 7일이 지났고, 다음이 모두 해당하는 클럽
--    · 회원 0명 · 게임 0회(취소 제외) · 출석 기록 없음 · 대회 없음
--    · 최근 7일 동안 운영자가 앱을 연 적 없음
--  - 기준은 service_ghost_clubs 한 곳에만 둔다. 삭제할 때 다시 검사하므로, 목록을 본 뒤
--    회원을 등록했거나 접속한 클럽은 지워지지 않는다.
--  - 0030과 같은 soft delete. 되돌리기는 service_restore_clubs(또는 0030의 SQL).
--  - 보안: service_admins 등록 계정만 실행 가능. 기존 RLS·권한은 변경하지 않는다.
-- ⚠️ Supabase SQL Editor(postgres 권한)에서 실행. 재실행해도 안전. 0030 이후,
--    앱 배포보다 먼저 실행(/admin 이 새 RPC를 조회한다).
-- =============================================================

create or replace function public.service_ghost_clubs()
returns setof uuid
language plpgsql
stable
security definer
set search_path = public
as $$
begin
  if not public.is_service_admin() then
    raise exception 'forbidden' using errcode = '42501';
  end if;
  return query
  select c.id
  from public.clubs c
  where c.deleted_at is null
    and c.created_at < now() - interval '7 days'
    and not exists (select 1 from public.club_members m
                     where m.club_id = c.id and m.deleted_at is null)
    and not exists (select 1 from public.games g
                     where g.club_id = c.id and g.status <> 'canceled')
    and not exists (select 1 from public.attendance_records a where a.club_id = c.id)
    and not exists (select 1 from public.tournaments t
                     where t.club_id = c.id and t.deleted_at is null)
    and not exists (select 1 from public.user_presence p
                     where p.club_id = c.id and p.last_seen_at > now() - interval '7 days');
end;
$$;

-- 고른 클럽 중 지금도 유령인 것만 삭제하고, 실제로 삭제한 id를 돌려준다.
create or replace function public.service_delete_ghost_clubs(_club_ids uuid[])
returns setof uuid
language plpgsql
security definer
set search_path = public
as $$
begin
  return query
  update public.clubs c set deleted_at = now()
    where c.id = any(_club_ids)
      and c.id in (select public.service_ghost_clubs()) -- 서비스 관리자 검증 포함
    returning c.id;
end;
$$;

create or replace function public.service_restore_clubs(_club_ids uuid[])
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if not public.is_service_admin() then
    raise exception 'forbidden' using errcode = '42501';
  end if;
  update public.clubs set deleted_at = null where id = any(_club_ids);
end;
$$;

revoke execute on function
  public.service_ghost_clubs(), public.service_delete_ghost_clubs(uuid[]),
  public.service_restore_clubs(uuid[]) from public, anon;
grant execute on function
  public.service_ghost_clubs(), public.service_delete_ghost_clubs(uuid[]),
  public.service_restore_clubs(uuid[]) to authenticated;
