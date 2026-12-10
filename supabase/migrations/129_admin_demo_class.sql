-- 129: Жишээ анги (зөвхөн админд) — HSK түвшин бүрээр сүүлийн 30 хоногт хамгийн идэвхтэй
-- сурагчид. Багш нарт аппыг үзүүлэхэд хэрэглэнэ.
-- Ажиллуулах: Supabase SQL editor (дахин ажиллуулахад аюулгүй). Шаардлага: 045.
--
-- Юу ч хадгалахгүй, хэнийг ч ангид оруулахгүй — зөвхөн жагсаалт буцаана.
-- Нэр, имэйл буцаахгүй: «Сурагч 1», «Сурагч 2» … (идэвхээр эрэмбэлсэн).
-- Түвшинг сурагчийн хамгийн олон хариулсан хичээлийн кодоос (hsk4-l03, xinhsk5a-…,
-- hsk5 үгийн сан) тогтооно.

create or replace function public.admin_demo_class(p_level integer, p_limit integer default 20)
returns table (user_id uuid, label text, answers bigint)
language sql
stable
security definer
set search_path = public
as $$
  with att as (
    select qa.user_id,
           (regexp_match(lower(qa.lesson_id), 'hsk([1-9])'))[1]::integer as lvl,
           count(*) as n
    from public.question_attempts qa
    where qa.user_id is not null
      and qa.created_at > now() - interval '30 days'
      and lower(qa.lesson_id) ~ 'hsk[1-9]'
    group by 1, 2
  ),
  main_level as (
    select distinct on (a.user_id) a.user_id, a.lvl, a.n
    from att a
    order by a.user_id, a.n desc, a.lvl desc
  ),
  pick as (
    select m.user_id, m.n
    from main_level m
    where m.lvl = p_level
      and coalesce(public.is_admin(), false)
      and not exists (
        select 1 from public.admin_profiles ap where ap.user_id = m.user_id
      )
    order by m.n desc, m.user_id
    limit greatest(1, least(coalesce(p_limit, 20), 40))
  )
  select p.user_id,
         'Сурагч ' || row_number() over (order by p.n desc, p.user_id),
         p.n
  from pick p
  order by p.n desc, p.user_id;
$$;

revoke all on function public.admin_demo_class(integer, integer) from public, anon;
grant execute on function public.admin_demo_class(integer, integer) to authenticated;

notify pgrst, 'reload schema';
