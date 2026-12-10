-- 132: Багшийн дасгал — багш нарын дундын сан (хуваалцах, хуулж авах).
-- Ажиллуулах: Supabase SQL editor (дахин ажиллуулахад аюулгүй). Шаардлага: 131.
--
--   teacher_sets.shared = true бол бусад БАТЛАГДСАН багш уншиж, өөртөө хуулж авч болно.
--   Эх хувийг зөвхөн эзэн нь засна, устгана (131-ийн дүрэм хэвээр).
--   Сурагч хуваалцсан дасгалыг харахгүй — зөвхөн өөрт нь даалгавраар ирснийг (131).

alter table public.teacher_sets
  add column if not exists shared boolean not null default false;

create index if not exists teacher_sets_shared_idx
  on public.teacher_sets (updated_at desc) where shared;

drop policy if exists "teacher_sets_read_shared" on public.teacher_sets;
create policy "teacher_sets_read_shared"
  on public.teacher_sets for select to authenticated
  using (shared and (select public.is_approved_teacher()));

-- Бусад багшийн хуваалцсан дасгалууд, багшийн нэртэй нь.
create or replace function public.shared_teacher_sets()
returns table (
  id uuid,
  teacher_user_id uuid,
  teacher_name text,
  title text,
  note text,
  items jsonb,
  created_at timestamptz,
  updated_at timestamptz
)
language sql
stable
security definer
set search_path = public
as $$
  select s.id, s.teacher_user_id,
         coalesce(nullif(trim(tp.display_name), ''), 'Багш') as teacher_name,
         s.title, s.note, s.items, s.created_at, s.updated_at
  from public.teacher_sets s
  left join public.teacher_profiles tp on tp.user_id = s.teacher_user_id
  where s.shared
    and s.teacher_user_id <> auth.uid()
    and public.is_approved_teacher()
  order by s.updated_at desc
  limit 300;
$$;

revoke all on function public.shared_teacher_sets() from public, anon;
grant execute on function public.shared_teacher_sets() to authenticated;

notify pgrst, 'reload schema';
