-- 122: Зэрэглэлд (анги, сургууль) и-мэйлийн эхний хэсэг харагддагийг болиулна.
--
-- Өмнө нь ангийн жагсаалтын нэр (classroom_students.display_name) эхэнд, профайлын нэр дараа нь ордог байв.
-- Ангид элсэхэд тэр нэр ихэвчлэн и-мэйлийн эхний хэсэг болж хадгалагдсан тул бусад сурагчид
-- бие биеийнхээ и-мэйлийг (жнь нэр.овог) зэрэглэлээс харж байсан.
--
-- Шинэ дараалал:
--   1. Сурагчийн өөрөө профайлдаа тавьсан нэр (user_public_profile.display_name)
--   2. Ангийн жагсаалтын нэр — гэхдээ и-мэйлийн эхний хэсэгтэй яг ижил бол эхний 3 үсэг + «***»
--   3. «Сурагч»
-- Өөрийн мөр үргэлж бүтэн харагдана. Багш, админы самбар (өөр функц) өөрчлөгдөхгүй.
-- Дахин ажиллуулахад аюулгүй.

create or replace function public.rank_safe_name(p_uid uuid, p_roster_name text, p_profile_name text)
returns text
language sql
stable
security definer
set search_path = public
as $$
  select coalesce(
    nullif(btrim(p_profile_name), ''),
    case
      when nullif(btrim(p_roster_name), '') is null then null
      when p_uid = auth.uid() then p_roster_name
      when lower(p_roster_name) = lower(split_part((select u.email from auth.users u where u.id = p_uid), '@', 1))
        then left(p_roster_name, 3) || '***'
      else p_roster_name
    end,
    'Сурагч'
  );
$$;

revoke all on function public.rank_safe_name(uuid, text, text) from public;
grant execute on function public.rank_safe_name(uuid, text, text) to authenticated;

create or replace function public.rank_class(
  p_classroom_id uuid,
  p_period text default 'all'
)
returns table (user_id uuid, display_name text, points bigint, rank bigint, is_me boolean, is_demo boolean)
language plpgsql
stable
security definer
set search_path = public
as $$
begin
  if auth.uid() is null
     or not (public.can_read_org_classroom(p_classroom_id) or public.is_admin()) then
    return;
  end if;

  return query
  with members as (
    select distinct on (cs.student_user_id)
           cs.student_user_id as uid, cs.display_name as dn
    from public.classroom_students cs
    where cs.classroom_id = p_classroom_id and cs.student_user_id is not null
    order by cs.student_user_id, cs.created_at
  ), p as (select * from public.points_in_period(p_period))
  select m.uid,
         public.rank_safe_name(m.uid, m.dn, pp.display_name),
         coalesce(p.points, 0)::bigint,
         rank() over (order by coalesce(p.points, 0) desc),
         m.uid = auth.uid(),
         public.points_is_demo(m.uid)
  from members m
  left join p on p.user_id = m.uid
  left join public.user_public_profile pp on pp.user_id = m.uid
  order by 4, 2;
end;
$$;

create or replace function public.rank_organization(
  p_org_id uuid,
  p_period text default 'all'
)
returns table (user_id uuid, display_name text, points bigint, rank bigint, is_me boolean, is_demo boolean)
language plpgsql
stable
security definer
set search_path = public
as $$
begin
  if auth.uid() is null
     or not (public.is_org_member(p_org_id) or public.is_org_student(p_org_id) or public.is_admin()) then
    return;
  end if;

  return query
  with members as (
    select distinct on (cs.student_user_id)
           cs.student_user_id as uid, cs.display_name as dn
    from public.classroom_students cs
    join public.classrooms c on c.id = cs.classroom_id
    where c.organization_id = p_org_id and cs.student_user_id is not null
    order by cs.student_user_id, cs.created_at
  ), p as (select * from public.points_in_period(p_period))
  select m.uid,
         public.rank_safe_name(m.uid, m.dn, pp.display_name),
         coalesce(p.points, 0)::bigint,
         rank() over (order by coalesce(p.points, 0) desc),
         m.uid = auth.uid(),
         public.points_is_demo(m.uid)
  from members m
  left join p on p.user_id = m.uid
  left join public.user_public_profile pp on pp.user_id = m.uid
  order by 4, 2;
end;
$$;
