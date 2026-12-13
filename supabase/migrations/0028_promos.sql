-- =============================================================
-- 0028: 대시보드 배너(제휴 링크·직접 광고) + 노출/클릭 집계
-- -------------------------------------------------------------
--  - promos      : 배너 내용. 켜진 배너는 동시에 1개. SQL Editor에서만 등록·변경한다.
--  - promo_daily : 배너·운영일별 노출/클릭 합계. 누가 봤는지는 저장하지 않는다.
--
--  - 보안: 로그인 사용자는 켜진 배너 읽기만 가능(쓰기 권한 없음). 집계 테이블은 직접 접근
--    불가이고 track_promo(합계 +1)와 service_promos(서비스 관리자 검증)로만 쓴다.
--    링크는 https 만 허용한다. 기존 테이블·정책은 변경하지 않는다.
-- ⚠️ Supabase SQL Editor(postgres 권한)에서 실행. 재실행해도 안전. 0025·0027 이후 실행.
--
-- 배너 등록/교체 예시(기존 배너를 끄고 새로 켠다):
--   update public.promos set is_active = false where is_active;
--   insert into public.promos (title, body, url, disclosure, is_active)
--   values ('셔틀콕 준비하셨나요?', '동호회에서 많이 쓰는 셔틀콕 보기', 'https://...', '<제휴 고지 문구>', true);
-- 끄기: update public.promos set is_active = false where is_active;
-- =============================================================

create table if not exists public.promos (
  id         uuid primary key default gen_random_uuid(),
  title      text not null check (char_length(title) between 1 and 40),
  body       text check (char_length(body) <= 80),
  url        text not null check (url ~ '^https://[^[:space:]]+$'),
  -- 수수료를 받는 링크의 고지 문구(제휴 프로그램이 요구하는 문장). 직접 광고면 null.
  disclosure text check (char_length(disclosure) <= 200),
  is_active  boolean not null default false,
  created_at timestamptz not null default now()
);
create unique index if not exists uq_promos_one_active
  on public.promos (is_active) where is_active;

create table if not exists public.promo_daily (
  promo_id uuid not null references public.promos(id) on delete cascade,
  day      date not null,
  views    integer not null default 0,
  clicks   integer not null default 0,
  primary key (promo_id, day)
);

alter table public.promos      enable row level security;
alter table public.promo_daily enable row level security;
revoke all on public.promos, public.promo_daily from anon, authenticated;
grant select on public.promos to authenticated;

drop policy if exists "active promo select" on public.promos;
create policy "active promo select" on public.promos
  for select to authenticated using (is_active);

-- 켜진 배너의 오늘 합계만 +1 한다.
create or replace function public.track_promo(_promo_id uuid, _kind text)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if _kind is null or _kind not in ('view', 'click') then
    raise exception 'invalid kind';
  end if;
  if not exists (select 1 from public.promos where id = _promo_id and is_active) then
    return;
  end if;
  insert into public.promo_daily as d (promo_id, day, views, clicks)
    values (_promo_id, public.operating_date(),
            (_kind = 'view')::int, (_kind = 'click')::int)
  on conflict (promo_id, day) do update
    set views = d.views + excluded.views,
        clicks = d.clicks + excluded.clicks;
end;
$$;

-- 서비스 관리자용 배너 성과(최근 30일 / 누적).
create or replace function public.service_promos()
returns table (
  id uuid,
  title text,
  is_active boolean,
  views_30d bigint,
  clicks_30d bigint,
  views_total bigint,
  clicks_total bigint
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
    p.id, p.title, p.is_active,
    coalesce(sum(d.views)  filter (where d.day > public.operating_date() - 30), 0),
    coalesce(sum(d.clicks) filter (where d.day > public.operating_date() - 30), 0),
    coalesce(sum(d.views), 0),
    coalesce(sum(d.clicks), 0)
  from public.promos p
  left join public.promo_daily d on d.promo_id = p.id
  group by p.id
  order by p.is_active desc, p.created_at desc
  limit 50;
end;
$$;

revoke execute on function
  public.track_promo(uuid, text), public.service_promos() from public, anon;
grant execute on function
  public.track_promo(uuid, text), public.service_promos() to authenticated;
