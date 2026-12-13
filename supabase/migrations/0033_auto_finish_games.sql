-- =============================================================
-- 0033: 시작한 지 1시간이 지난 게임 자동 종료
-- -------------------------------------------------------------
--  종료를 누르지 않은 게임으로 보고 5분마다 일괄 종료한다(실제 종료는 60~65분 사이).
--  - 종료 시각은 "시작 + 1시간"으로 기록한다. 실행 시각을 넣으면 며칠 방치된 게임이
--    며칠짜리 게임으로 남는다.
--  - canceled 가 아닌 finished: 실제로 친 게임이므로 게임 수·통계에 남는다(0024와 같은 기준).
--  - 참가자는 기존 트리거(trg_deactivate_players)가 대기로 돌려보내고, 열려 있는 코트 화면은
--    실시간 구독으로 갱신된다.
--  - 새 세션을 만들 때 이전 게임을 닫는 0024 트리거는 그대로 둔다(예약 실행이 멈춘 경우 대비).
--  - 대회 경기는 별도 테이블이라 영향이 없다.
--  - 보안: 예약 실행 전용. 앱 사용자는 실행할 수 없다. 기존 RLS·권한은 변경하지 않는다.
-- ⚠️ Supabase SQL Editor(postgres 권한)에서 실행. 재실행해도 안전. 0014(pg_cron) 이후 실행.
--
-- 확인: select * from cron.job where jobname = 'auto-finish-games';
--       select * from cron.job_run_details order by start_time desc limit 5;
-- 해제: select cron.unschedule('auto-finish-games');
-- =============================================================

create or replace function public.auto_finish_games()
returns int
language plpgsql
security definer
set search_path = public
as $$
declare
  n int;
begin
  update public.games
    set status = 'finished', ended_at = started_at + interval '1 hour'
    where status = 'ongoing'
      and started_at <= now() - interval '1 hour';
  get diagnostics n = row_count;
  return n;
end;
$$;

revoke execute on function public.auto_finish_games() from public, anon, authenticated;

-- 같은 이름으로 다시 등록하면 기존 예약을 덮어쓴다.
select cron.schedule('auto-finish-games', '*/5 * * * *', $$select public.auto_finish_games();$$);

-- 지금 남아 있는 게임도 바로 정리
select public.auto_finish_games();
