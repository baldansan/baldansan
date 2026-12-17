-- 137: Шилдгийн жагсаалтыг хоёр хэлээр бүрэн салгана (эзний дүрэм, 2026-12-17).
--   хятад хэлээр авсан оноо  → зөвхөн хятадын жагсаалтад
--   солонгос хэлээр авсан оноо → зөвхөн солонгосын жагсаалтад
-- Өмнө (136): өдрийн идэвхийн бонус хоёр жагсаалтад хоёуланд нь нэмэгддэг байсан тул хятад хэл сурдаг хүн
-- нэг солонгос хичээл үзэхэд бонустайгаа солонгосын жагсаалтын дээгүүр орчихдог байв.
-- Одоо өдрийн бонус тухайн өдөр аль хэлээр илүү оноо авсан тэр хэлд л тооцогдоно
-- (тэнцүү бол тухайн хугацаанд илүү оноотой хэлд). Оноо өгөх дүрэм, нийт оноо өөрчлөгдөхгүй.
-- Дахин ажиллуулахад аюулгүй.

create or replace function public.rank_global_lang(
  p_period text default 'all',
  p_limit int default 50,
  p_lang text default 'zh'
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
  with d as (
    -- хүн, өдөр бүрээр: солонгос оноо, хятад оноо, өдрийн бонус
    select l.user_id as uid, l.day,
           coalesce(sum(l.points) filter (where l.source <> 'streak_bonus' and public.points_ledger_is_ko(l.ref_id, l.meta)), 0) as ko,
           coalesce(sum(l.points) filter (where l.source <> 'streak_bonus' and not public.points_ledger_is_ko(l.ref_id, l.meta)), 0) as zh,
           coalesce(sum(l.points) filter (where l.source = 'streak_bonus'), 0) as st
    from public.user_points_ledger l
    where l.day >= coalesce(public.points_period_start(p_period), date '1970-01-01')
      and not public.points_is_demo(l.user_id)
    group by l.user_id, l.day
  ), d2 as (
    select d.*, sum(d.ko) over (partition by d.uid) as ko_all, sum(d.zh) over (partition by d.uid) as zh_all from d
  ), p as (
    select d2.uid,
           sum(
             case when p_lang = 'ko' then
               d2.ko + case when d2.ko > d2.zh or (d2.ko = d2.zh and d2.ko_all > d2.zh_all) then d2.st else 0 end
             else
               d2.zh + case when d2.zh > d2.ko or (d2.ko = d2.zh and d2.zh_all >= d2.ko_all) then d2.st else 0 end
             end
           )::bigint as pts
    from d2
    group by d2.uid
    -- тэр хэлээр юу ч хийгээгүй хүнийг жагсаахгүй
    having sum(case when p_lang = 'ko' then d2.ko else d2.zh end) > 0
  ), r as (
    select p.uid, p.pts, rank() over (order by p.pts desc) as rk from p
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
         s.pts, s.rk, s.uid = auth.uid(), false
  from shown s
  left join public.user_public_profile pp on pp.user_id = s.uid
  order by s.rk, 2;
end;
$$;

revoke all on function public.rank_global_lang(text, int, text) from public, anon;
grant execute on function public.rank_global_lang(text, int, text) to authenticated;
