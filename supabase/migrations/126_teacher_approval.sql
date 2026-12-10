-- 126: Багшийн эрхийг админ батална.
-- Ажиллуулах: Supabase SQL editor (дахин ажиллуулахад аюулгүй). Шаардлага: 011, 013, 091.
-- 120 (хамт сурах бүлэг) ажиллаагүй байсан ч болно — kind баганыг энд өөрөө нэмнэ.
--
-- Юу өөрчлөгдөнө:
--   * teacher_profiles дээр approval_status ('pending' | 'approved' | 'rejected') нэмэгдэнэ.
--   * Багшийн АНГИ (classrooms руу шууд бичих) зөвхөн батлагдсан багш, админ, эсвэл
--     байгууллагын багшид нээлттэй. Хамт сурах БҮЛЭГ (create_study_group) хэвээр —
--     нэвтэрсэн хэн ч үүсгэнэ.
--   * Багш өөрийн мөрийг засахдаа approval_status / blocked-ийг өөрчилж чадахгүй
--     (өмнө нь blocked-ийг өөрөө тайлах боломжтой цоорхой байсан).
--   * Админд: admin_teacher_requests(), admin_set_teacher_approval().

-- =============================================================================
-- 1. Баганууд
-- =============================================================================
-- 120-р migration ажиллаагүй өгөгдлийн санд classrooms.kind байхгүй — энд нэмнэ
-- (120 нь яг ижил тодорхойлолтоор «if not exists» нэмдэг тул зөрчилдөхгүй).
alter table public.classrooms
  add column if not exists kind text not null default 'class';

alter table public.teacher_profiles
  add column if not exists approval_status text not null default 'pending',
  add column if not exists approved_at timestamptz,
  add column if not exists approved_by uuid;

do $$
begin
  if not exists (
    select 1 from pg_constraint where conname = 'teacher_profiles_approval_status_check'
  ) then
    alter table public.teacher_profiles
      add constraint teacher_profiles_approval_status_check
      check (approval_status in ('pending', 'approved', 'rejected'));
  end if;
end $$;

-- Админ өөрөө багшийн мөртэй бол шууд батлагдсан.
update public.teacher_profiles tp
set approval_status = 'approved', approved_at = coalesce(tp.approved_at, now())
where tp.approval_status <> 'approved'
  and exists (
    select 1 from public.admin_profiles ap
    where ap.user_id = tp.user_id and ap.role in ('admin', 'owner')
  );

-- =============================================================================
-- 2. Өөрийгөө батлахаас хамгаалах
-- =============================================================================
create or replace function public.teacher_profiles_guard()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  -- SQL editor / service role (auth.uid() байхгүй) болон админ чөлөөтэй.
  if auth.uid() is null or coalesce(public.is_admin(), false) then
    return new;
  end if;
  if tg_op = 'INSERT' then
    new.approval_status := 'pending';
    new.approved_at := null;
    new.approved_by := null;
    new.blocked := false;
  else
    new.approval_status := old.approval_status;
    new.approved_at := old.approved_at;
    new.approved_by := old.approved_by;
    new.blocked := old.blocked;
  end if;
  return new;
end;
$$;

drop trigger if exists teacher_profiles_guard on public.teacher_profiles;
create trigger teacher_profiles_guard
  before insert or update on public.teacher_profiles
  for each row execute function public.teacher_profiles_guard();

-- =============================================================================
-- 3. Батлагдсан багш мөн үү
-- =============================================================================
create or replace function public.is_approved_teacher()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select coalesce(public.is_admin(), false)
    or exists (
      select 1 from public.teacher_profiles tp
      where tp.user_id = auth.uid()
        and tp.approval_status = 'approved'
        and not tp.blocked
    );
$$;

revoke all on function public.is_approved_teacher() from public, anon;
grant execute on function public.is_approved_teacher() to authenticated;

-- Нэмэлт хязгаар (бусад дүрэм хэвээр). create_study_group нь security definer тул
-- энэ дүрэмд өртөхгүй — бүлгийг хэн ч үүсгэсээр байна.
drop policy if exists "classrooms_insert_approved_teacher" on public.classrooms;
create policy "classrooms_insert_approved_teacher"
  on public.classrooms as restrictive for insert to authenticated
  with check (
    (select public.is_approved_teacher())
    or (organization_id is not null and public.is_org_teacher(organization_id))
  );

-- =============================================================================
-- 4. Админ: хүсэлтийн жагсаалт, батлах
-- =============================================================================
create or replace function public.admin_teacher_requests()
returns table (
  user_id uuid,
  display_name text,
  email text,
  organization text,
  bio text,
  approval_status text,
  blocked boolean,
  requested_at timestamptz,
  class_count bigint,
  student_count bigint,
  assignment_count bigint
)
language sql
stable
security definer
set search_path = public, auth
as $$
  with people as (
    select tp.user_id from public.teacher_profiles tp
    union
    select c.teacher_user_id from public.classrooms c
    where c.kind = 'class' and c.teacher_user_id is not null
  )
  select
    u.id,
    coalesce(
      nullif(btrim(tp.display_name), ''),
      nullif(btrim(u.raw_user_meta_data ->> 'full_name'), ''),
      nullif(btrim(u.raw_user_meta_data ->> 'name'), '')
    ),
    u.email::text,
    tp.organization,
    tp.bio,
    case
      when exists (
        select 1 from public.admin_profiles ap
        where ap.user_id = u.id and ap.role in ('admin', 'owner')
      ) then 'approved'
      else coalesce(tp.approval_status, 'pending')
    end,
    coalesce(tp.blocked, false),
    tp.created_at,
    (select count(*) from public.classrooms c
      where c.teacher_user_id = u.id and c.kind = 'class'),
    (select count(*) from public.classroom_students cs
      where coalesce(cs.status, '') <> 'removed'
        and cs.classroom_id in (
          select id from public.classrooms
          where teacher_user_id = u.id and kind = 'class'
        )),
    (select count(*) from public.assignments a
      where a.classroom_id in (
        select id from public.classrooms
        where teacher_user_id = u.id and kind = 'class'
      ))
  from people p
  join auth.users u on u.id = p.user_id
  left join public.teacher_profiles tp on tp.user_id = u.id
  where coalesce(public.is_admin(), false);
$$;

revoke all on function public.admin_teacher_requests() from public, anon;
grant execute on function public.admin_teacher_requests() to authenticated;

create or replace function public.admin_set_teacher_approval(p_user uuid, p_status text)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if not coalesce(public.is_admin(), false) then
    raise exception 'Admin only';
  end if;
  if p_status not in ('pending', 'approved', 'rejected') then
    raise exception 'Unknown status %', p_status;
  end if;
  insert into public.teacher_profiles (user_id, approval_status, approved_at, approved_by)
  values (
    p_user,
    p_status,
    case when p_status = 'approved' then now() else null end,
    case when p_status = 'approved' then auth.uid() else null end
  )
  on conflict (user_id) do update
    set approval_status = excluded.approval_status,
        approved_at = excluded.approved_at,
        approved_by = excluded.approved_by,
        updated_at = now();
end;
$$;

revoke all on function public.admin_set_teacher_approval(uuid, text) from public, anon;
grant execute on function public.admin_set_teacher_approval(uuid, text) to authenticated;

notify pgrst, 'reload schema';
