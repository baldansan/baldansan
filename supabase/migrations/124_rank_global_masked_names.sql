-- 124: Нийт зэрэглэлд (нүүрийн «Долоо хоногийн шилдгүүд», /rank/top) нэрээ нээгээгүй хүнийг
-- «Нууц сурагч» биш, эхний 3 үсэг + «***» («bat***») хэлбэрээр харуулна.
--   нэрээ нээлттэй болгосон (is_public) → профайлын нэр бүтнээр
--   өөрийн мөр → өөрийн нэр бүтнээр
--   бусад → профайлын нэр, байхгүй бол и-мэйлийн @-ийн өмнөх хэсгийн эхний 3 үсэг + ***
-- Оноо, байр бодох дүрэм өөрчлөгдөхгүй. Дахин ажиллуулахад аюулгүй.

create or replace function public.rank_global(
  p_period text default 'all',
  p_limit int default 50,
  p_include_demo boolean default false
)
returns table (user_id uuid, display_name text, points bigint, rank bigint, is_me boolean, is_demo boolean)
language plpgsql
stable
security definer
set search_path = public
as $$
begin
  if auth.uid() is null then return; end if;

  return query
  with p as (
    select * from public.points_in_period(p_period) x
    where x.points > 0 and (p_include_demo or not public.points_is_demo(x.user_id))
  ), r as (
    select p.user_id as uid, p.points as pts, rank() over (order by p.points desc) as rk from p
  ), shown as (
    select r.uid, r.pts, r.rk from r
    where r.rk <= greatest(coalesce(p_limit, 50), 1) or r.uid = auth.uid()
  )
  select s.uid,
         case
           when pp.is_public then coalesce(nullif(btrim(pp.display_name), ''), 'Сурагч')
           when s.uid = auth.uid() then coalesce(nullif(btrim(pp.display_name), ''), 'Та')
           else coalesce(
             left(
               coalesce(
                 nullif(btrim(pp.display_name), ''),
                 nullif(split_part((select u.email from auth.users u where u.id = s.uid), '@', 1), '')
               ),
               3
             ) || '***',
             'Сурагч'
           )
         end,
         s.pts, s.rk, s.uid = auth.uid(), public.points_is_demo(s.uid)
  from shown s
  left join public.user_public_profile pp on pp.user_id = s.uid
  order by s.rk, 2;
end;
$$;

revoke all on function public.rank_global(text, int, boolean) from public, anon;
grant execute on function public.rank_global(text, int, boolean) to authenticated;
