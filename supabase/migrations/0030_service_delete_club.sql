-- =============================================================
-- 0030: 서비스 관리자의 클럽 삭제·되돌리기(/admin)
-- -------------------------------------------------------------
--  - 소유자의 클럽 삭제(0006 delete_club)와 같은 soft delete. 회원·출석·게임 기록은 남는다.
--  - 최근 5분 안에 이용 중인 클럽은 거부한다(화면 확인과 삭제 사이에 접속한 경우 포함).
--  - 종료를 누르지 않고 남은 게임은 종료 처리한다(0024와 같은 기준). 그대로 두면
--    /admin 의 "진행 중인 게임"에 계속 잡힌다.
--  - 보안: service_admins 등록 계정만 실행 가능. 기존 RLS·권한은 변경하지 않는다.
-- ⚠️ Supabase SQL Editor(postgres 권한)에서 실행. 재실행해도 안전. 0027 이후 실행.
--
-- 나중에 되돌리기(SQL Editor):
--   select id, name, deleted_at from public.clubs where deleted_at is not null order by deleted_at desc;
--   update public.clubs set deleted_at = null where id = '<클럽 id>';
-- =============================================================

create or replace function public.service_delete_club(_club_id uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if not public.is_service_admin() then
    raise exception 'forbidden' using errcode = '42501';
  end if;
  if exists (
    select 1 from public.user_presence
    where club_id = _club_id and last_seen_at > now() - interval '5 minutes'
  ) then
    raise exception 'club in use';
  end if;

  update public.clubs set deleted_at = now()
    where id = _club_id and deleted_at is null;
  if not found then
    raise exception 'club not found';
  end if;

  update public.games set status = 'finished', ended_at = now()
    where club_id = _club_id and status = 'ongoing';
end;
$$;

create or replace function public.service_restore_club(_club_id uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if not public.is_service_admin() then
    raise exception 'forbidden' using errcode = '42501';
  end if;
  update public.clubs set deleted_at = null where id = _club_id;
  if not found then
    raise exception 'club not found';
  end if;
end;
$$;

revoke execute on function
  public.service_delete_club(uuid), public.service_restore_club(uuid) from public, anon;
grant execute on function
  public.service_delete_club(uuid), public.service_restore_club(uuid) to authenticated;
