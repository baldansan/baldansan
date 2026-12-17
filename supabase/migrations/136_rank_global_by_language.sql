-- 136: Шилдгийн жагсаалт хэл тус бүрээр (хятад / солонгос).
-- Солонгос хэл рүү ороход зөвхөн солонгос хэлний оноогоор, хятад дээр хятадын оноогоор жагсана.
-- Оноо өгөх дүрэм, нийт оноо өөрчлөгдөхгүй — зөвхөн жагсаахдаа ledger-ийн мөрийг хэлээр ялгана.
--   солонгос мөр: meta.lang = 'ko', эсвэл ref_id нь 'ko:' / 'ko-' -оор эхэлсэн (хичээл, тоглоом, дүрэм),
--                 эсвэл TOPIK шалгалт (meta.testId / meta.label / ref_id = K1xxxx, K2xxxx)
--   хятад мөр:    бусад бүх мөр (өдрийн бонус хоёр талд тоологдоно)
-- Дахин ажиллуулахад аюулгүй.

create or replace function public.points_ledger_is_ko(p_ref text, p_meta jsonb)
returns boolean
language sql
immutable
as $$
  select coalesce(p_meta ->> 'lang', '') = 'ko'
      or coalesce(p_ref, '') like 'ko:%'
      or coalesce(p_ref, '') like 'ko-%'
      or coalesce(p_ref, '') ~ '^K[12][0-9]{4}'
      or coalesce(p_meta ->> 'testId', '') ~ '^K[12][0-9]{4}'
      or coalesce(p_meta ->> 'label', '') ~ '^K[12][0-9]{4}'
      or coalesce(p_meta ->> 'lessonId', '') ~ '^K[12][0-9]{4}';
$$;

create index if not exists user_points_ledger_day_idx on public.user_points_ledger (day);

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
  with p as (
    select l.user_id as uid, sum(l.points)::bigint as pts
    from public.user_points_ledger l
    where l.day >= coalesce(public.points_period_start(p_period), date '1970-01-01')
      and (
        l.source = 'streak_bonus'
        or (p_lang = 'ko') = public.points_ledger_is_ko(l.ref_id, l.meta)
      )
      and not public.points_is_demo(l.user_id)
    group by l.user_id
    having sum(l.points) > 0
       -- зөвхөн өдрийн бонустай (тэр хэлээр юу ч хийгээгүй) хүнийг жагсаахгүй
       and sum(l.points) filter (where l.source <> 'streak_bonus') > 0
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
