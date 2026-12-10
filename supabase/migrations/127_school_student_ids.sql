-- 127: Сургуулийн оюутны дугаар (МУИС-ийн 300 оюутан).
-- Ажиллуулах: Supabase SQL editor (дахин ажиллуулахад аюулгүй). Шаардлага: 011.
--
-- Юу өөрчлөгдөнө:
--   * school_student_ids — админы оруулсан оюутны дугаарын жагсаалт.
--   * Оюутан апп дээр дугаар + овог нэрээ оруулна (claim_student_id). Жагсаалтад
--     байхгүй дугаар бүртгэгдэхгүй; нэг дугаар нэг бүртгэлд, нэг бүртгэл нэг дугаарт.
--   * Дугаараа баталгаажуулсан оюутан багшийн ангид жинхэнэ овог нэрээрээ харагдана.
--   * is_school_student() — дараа төлбөртэй болоход үнэгүй эрхийг үүгээр шалгана.

create table if not exists public.school_student_ids (
  id uuid primary key default gen_random_uuid(),
  school text not null default 'МУИС',
  student_no text not null,
  claimed_by uuid references auth.users (id) on delete set null,
  claimed_name text,
  claimed_at timestamptz,
  created_at timestamptz not null default now(),
  unique (school, student_no)
);

create unique index if not exists school_student_ids_one_per_user
  on public.school_student_ids (claimed_by) where claimed_by is not null;

alter table public.school_student_ids enable row level security;

-- Шууд унших/бичих эрх хэнд ч байхгүй — бүгд доорх функцээр (жагсаалтыг бусад
-- хүн гүйлгэж харахаас сэргийлнэ). Админ мөн функцээр ажиллана.
drop policy if exists "school_student_ids_own" on public.school_student_ids;
create policy "school_student_ids_own"
  on public.school_student_ids for select to authenticated
  using (claimed_by = auth.uid());

-- Дугаарыг нэг хэлбэрт оруулна: зай, зураасгүй, том үсгээр.
create or replace function public.normalize_student_no(p text)
returns text
language sql
immutable
as $$
  select upper(regexp_replace(coalesce(p, ''), '[^[:alnum:]]', '', 'g'));
$$;

-- =============================================================================
-- Оюутан: дугаараа баталгаажуулах
-- =============================================================================
create or replace function public.claim_student_id(p_student_no text, p_full_name text)
returns table (out_status text, out_school text, out_student_no text, out_name text)
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_no text := public.normalize_student_no(p_student_no);
  v_name text := nullif(btrim(regexp_replace(coalesce(p_full_name, ''), '\s+', ' ', 'g')), '');
  v_row public.school_student_ids%rowtype;
begin
  if v_uid is null then
    return query select 'signin'::text, null::text, null::text, null::text;
    return;
  end if;
  if v_no = '' or v_name is null or char_length(v_name) < 3 then
    return query select 'invalid'::text, null::text, null::text, null::text;
    return;
  end if;

  -- Энэ бүртгэл өмнө нь өөр дугаар баталгаажуулсан уу
  select * into v_row from public.school_student_ids where claimed_by = v_uid;
  if found then
    if v_row.student_no = v_no then
      update public.school_student_ids set claimed_name = left(v_name, 80) where id = v_row.id;
      update public.classroom_students set display_name = left(v_name, 80)
        where student_user_id = v_uid;
      return query select 'ok'::text, v_row.school, v_row.student_no, left(v_name, 80);
    else
      return query select 'already'::text, v_row.school, v_row.student_no, v_row.claimed_name;
    end if;
    return;
  end if;

  select * into v_row from public.school_student_ids
    where student_no = v_no
    order by created_at
    limit 1
    for update;
  if not found then
    return query select 'not_found'::text, null::text, v_no, null::text;
    return;
  end if;
  if v_row.claimed_by is not null then
    return query select 'taken'::text, v_row.school, v_no, null::text;
    return;
  end if;

  update public.school_student_ids
    set claimed_by = v_uid, claimed_name = left(v_name, 80), claimed_at = now()
    where id = v_row.id;
  update public.classroom_students set display_name = left(v_name, 80)
    where student_user_id = v_uid;
  return query select 'ok'::text, v_row.school, v_no, left(v_name, 80);
end;
$$;

revoke all on function public.claim_student_id(text, text) from public, anon;
grant execute on function public.claim_student_id(text, text) to authenticated;

create or replace function public.my_student_id()
returns table (out_school text, out_student_no text, out_name text)
language sql
stable
security definer
set search_path = public
as $$
  select s.school, s.student_no, s.claimed_name
  from public.school_student_ids s
  where s.claimed_by = auth.uid();
$$;

revoke all on function public.my_student_id() from public, anon;
grant execute on function public.my_student_id() to authenticated;

create or replace function public.is_school_student(p_user uuid default auth.uid())
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (select 1 from public.school_student_ids s where s.claimed_by = p_user);
$$;

revoke all on function public.is_school_student(uuid) from public, anon;
grant execute on function public.is_school_student(uuid) to authenticated;

-- Баталгаажсан оюутан ангид орох бүрд жинхэнэ нэрээр бичигдэнэ.
create or replace function public.classroom_students_real_name()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_name text;
begin
  if new.student_user_id is null then
    return new;
  end if;
  select s.claimed_name into v_name
    from public.school_student_ids s
    where s.claimed_by = new.student_user_id;
  if v_name is not null then
    new.display_name := v_name;
  end if;
  return new;
end;
$$;

drop trigger if exists classroom_students_real_name on public.classroom_students;
create trigger classroom_students_real_name
  before insert or update of student_user_id, display_name on public.classroom_students
  for each row execute function public.classroom_students_real_name();

-- =============================================================================
-- Админ
-- =============================================================================
create or replace function public.admin_add_student_ids(p_school text, p_numbers text[])
returns table (out_added integer, out_skipped integer)
language plpgsql
security definer
set search_path = public
as $$
declare
  v_school text := coalesce(nullif(btrim(coalesce(p_school, '')), ''), 'МУИС');
  v_total integer;
  v_added integer;
begin
  if not coalesce(public.is_admin(), false) then
    raise exception 'Admin only';
  end if;
  select count(*) into v_total from (
    select distinct public.normalize_student_no(n) as no
    from unnest(coalesce(p_numbers, '{}')) as n
  ) t where t.no <> '';
  with ins as (
    insert into public.school_student_ids (school, student_no)
    select distinct v_school, public.normalize_student_no(n)
    from unnest(coalesce(p_numbers, '{}')) as n
    where public.normalize_student_no(n) <> ''
    on conflict (school, student_no) do nothing
    returning 1
  )
  select count(*) into v_added from ins;
  return query select v_added, v_total - v_added;
end;
$$;

revoke all on function public.admin_add_student_ids(text, text[]) from public, anon;
grant execute on function public.admin_add_student_ids(text, text[]) to authenticated;

create or replace function public.admin_student_ids()
returns table (
  id uuid,
  school text,
  student_no text,
  claimed_name text,
  claimed_email text,
  claimed_at timestamptz,
  created_at timestamptz
)
language sql
stable
security definer
set search_path = public, auth
as $$
  select s.id, s.school, s.student_no, s.claimed_name, u.email::text, s.claimed_at, s.created_at
  from public.school_student_ids s
  left join auth.users u on u.id = s.claimed_by
  where coalesce(public.is_admin(), false)
  order by (s.claimed_by is null), s.claimed_at desc nulls last, s.student_no;
$$;

revoke all on function public.admin_student_ids() from public, anon;
grant execute on function public.admin_student_ids() to authenticated;

-- p_action: 'release' = бүртгэлээс салгана (дугаар жагсаалтад үлдэнэ), 'delete' = жагсаалтаас хасна.
create or replace function public.admin_update_student_id(p_id uuid, p_action text)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if not coalesce(public.is_admin(), false) then
    raise exception 'Admin only';
  end if;
  if p_action = 'release' then
    update public.school_student_ids
      set claimed_by = null, claimed_name = null, claimed_at = null
      where id = p_id;
  elsif p_action = 'delete' then
    delete from public.school_student_ids where id = p_id;
  else
    raise exception 'Unknown action %', p_action;
  end if;
end;
$$;

revoke all on function public.admin_update_student_id(uuid, text) from public, anon;
grant execute on function public.admin_update_student_id(uuid, text) to authenticated;

notify pgrst, 'reload schema';
