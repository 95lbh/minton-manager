-- =============================================================
-- 0029: 대시보드 배너 이미지
-- -------------------------------------------------------------
--  - promos에 이미지 주소·표시 크기를 추가한다. 없으면 지금처럼 글 배너로 보인다.
--  - 제휴사가 제공한 이미지는 자르거나 늘리지 않고 제공된 크기 그대로 보여준다.
--  - 보안: 권한·RLS는 0028 그대로(로그인 사용자는 켜진 배너 읽기만). 이미지도 https만 허용.
-- ⚠️ Supabase SQL Editor(postgres 권한)에서 실행. 재실행해도 안전. 0028 이후,
--    앱 배포보다 먼저 실행(앱이 새 컬럼을 조회한다).
--
-- 등록 예시(쿠팡 파트너스 "블로그용 태그"의 href / src / width / height 값을 그대로 넣는다):
--   update public.promos set is_active = false where is_active;
--   insert into public.promos
--     (title, body, url, disclosure, image_url, image_width, image_height, is_active)
--   values ('제목', '상품명', 'https://...', '<제휴 고지 문구>', 'https://...jpg', 120, 240, true);
-- =============================================================

alter table public.promos
  add column if not exists image_url    text,
  add column if not exists image_width  smallint,
  add column if not exists image_height smallint;

alter table public.promos drop constraint if exists promos_image_check;
alter table public.promos add constraint promos_image_check check (
  num_nonnulls(image_url, image_width, image_height) = 0
  or (
    num_nonnulls(image_url, image_width, image_height) = 3
    and image_url ~ '^https://[^[:space:]]+$'
    -- 모바일(폭 320px)에서도 글과 나란히 들어가는 크기까지만
    and image_width between 1 and 160
    and image_height between 1 and 300
  )
);
