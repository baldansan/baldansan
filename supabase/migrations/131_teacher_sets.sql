-- 131: Багшийн дасгал (багш өөрөө зохиодог дасгалын багц).
-- Ажиллуулах: Supabase SQL editor (дахин ажиллуулахад аюулгүй). Шаардлага: 011, 058, 126.
--
--   teacher_sets — багшийн зохиосон дасгалын багц. items (jsonb) дотор дасгалууд:
--     choice (сонгох), tf (зөв/буруу), fill (үг нөхөх), order (өгүүлбэр эвлүүлэх),
--     write (ханз гараар бичих).
--   Ангид өгөхдөө: assignments.lesson_id = 'set:<id>' (ханзны даалгаврын 'writing:<id>'-тай адил).
--   Унших эрх: эзэн багш, админ, мөн тэр багцыг даалгавраар авсан ангийн сурагч.

create table if not exists public.teacher_sets (
  id uuid primary key default gen_random_uuid(),
  teacher_user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  title text not null,
  note text,
  items jsonb not null default '[]'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists teacher_sets_owner_idx
  on public.teacher_sets (teacher_user_id, updated_at desc);

alter table public.teacher_sets enable row level security;

-- Сурагч энэ багцыг унших эрхтэй юу: өөрийнх нь ангид (гараагүй) өгөгдсөн даалгавар мөн үү.
create or replace function public.can_read_teacher_set(p_set uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.assignments a
    join public.classroom_students cs on cs.classroom_id = a.classroom_id
    where a.lesson_id = 'set:' || p_set::text
      and cs.student_user_id = auth.uid()
      and coalesce(cs.status, '') <> 'removed'
      and (a.target_student_user_id is null or a.target_student_user_id = auth.uid())
  );
$$;

revoke all on function public.can_read_teacher_set(uuid) from public, anon;
grant execute on function public.can_read_teacher_set(uuid) to authenticated;

drop policy if exists "teacher_sets_owner_all" on public.teacher_sets;
create policy "teacher_sets_owner_all"
  on public.teacher_sets for all to authenticated
  using (teacher_user_id = auth.uid())
  with check (teacher_user_id = auth.uid());

-- Багц үүсгэх: зөвхөн батлагдсан багш (эсвэл админ). Сурагч үүсгэж чадахгүй.
drop policy if exists "teacher_sets_insert_approved_teacher" on public.teacher_sets;
create policy "teacher_sets_insert_approved_teacher"
  on public.teacher_sets as restrictive for insert to authenticated
  with check ((select public.is_approved_teacher()));

drop policy if exists "teacher_sets_read" on public.teacher_sets;
create policy "teacher_sets_read"
  on public.teacher_sets for select to authenticated
  using ((select public.is_admin()) or public.can_read_teacher_set(id));

grant select, insert, update, delete on public.teacher_sets to authenticated;

notify pgrst, 'reload schema';
