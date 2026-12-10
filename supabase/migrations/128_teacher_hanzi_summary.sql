-- 128: Багшид ханзны бичилтийн товч тоо (бичсэн, цээжилсэн, их алддаг ханз).
-- Ажиллуулах: Supabase SQL editor (дахин ажиллуулахад аюулгүй). Шаардлага: 011, 057.
--
-- 1-р хэсэг нь 120_user_hanzi_history.sql-ийн хуулбар (ажиллаагүй байсан бол энд үүснэ;
--    ажилласан бол юу ч өөрчлөхгүй).
-- 2-р хэсэг: багш ӨӨРИЙН ангийн сурагчдын ханзны тоог харах функц. Хүснэгтийг багшид
--    шууд нээхгүй — зөвхөн тоо ба хамгийн их алдсан 5 ханз.

-- =============================================================================
-- 1. user_hanzi_history (120-ийн хуулбар)
-- =============================================================================

create table if not exists public.user_hanzi_history (
  user_id        uuid        not null references auth.users (id) on delete cascade,
  ch             text        not null,
  pinyin         text,
  meaning_mn     text,
  writes         integer     not null default 0,
  mistakes       integer     not null default 0,
  recall_ok      integer     not null default 0,
  recall_fail    integer     not null default 0,
  recall_days    text[]      not null default '{}',
  last_recall_ok boolean,
  by_source      jsonb       not null default '{}'::jsonb,
  in_review      boolean     not null default false,
  first_at       timestamptz not null default now(),
  last_at        timestamptz not null default now(),
  updated_at     timestamptz not null default now(),
  primary key (user_id, ch)
);

comment on table public.user_hanzi_history is
  'Ханз бүрийн бичсэн түүх (хэрэглэгч × ханз). in_review = сурагч өөрөө Давтах → Бичих хуваарьт нэмэхийг зөвшөөрсөн.';

create index if not exists user_hanzi_history_review_idx
  on public.user_hanzi_history (user_id)
  where in_review;

alter table public.user_hanzi_history enable row level security;

drop policy if exists "user_hanzi_history_select_own" on public.user_hanzi_history;
create policy "user_hanzi_history_select_own"
  on public.user_hanzi_history for select
  using (auth.uid() = user_id);

drop policy if exists "user_hanzi_history_insert_own" on public.user_hanzi_history;
create policy "user_hanzi_history_insert_own"
  on public.user_hanzi_history for insert
  with check (auth.uid() = user_id);

drop policy if exists "user_hanzi_history_update_own" on public.user_hanzi_history;
create policy "user_hanzi_history_update_own"
  on public.user_hanzi_history for update
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

drop policy if exists "user_hanzi_history_delete_own" on public.user_hanzi_history;
create policy "user_hanzi_history_delete_own"
  on public.user_hanzi_history for delete
  using (auth.uid() = user_id);

grant select, insert, update, delete on public.user_hanzi_history to authenticated;

-- =============================================================================
-- 2. Багшийн товч тоо
-- =============================================================================
-- «Цээжилсэн» = хамгийн сүүлд харахгүйгээр санаж зөв бичсэн (last_recall_ok).
create or replace function public.hanzi_summary_for(p_users uuid[])
returns table (
  student_user_id uuid,
  chars_written integer,
  memorized integer,
  total_writes integer,
  hardest jsonb,
  last_at timestamptz
)
language sql
stable
security definer
set search_path = public
as $$
  select
    h.user_id,
    count(*) filter (where h.writes > 0)::integer,
    count(*) filter (where h.last_recall_ok)::integer,
    coalesce(sum(h.writes), 0)::integer,
    coalesce(
      (
        select jsonb_agg(jsonb_build_object('ch', t.ch, 'mistakes', t.mistakes, 'meaning', t.meaning_mn)
                         order by t.mistakes desc, t.ch)
        from (
          select h2.ch, h2.mistakes, h2.meaning_mn
          from public.user_hanzi_history h2
          where h2.user_id = h.user_id and h2.mistakes > 0 and char_length(h2.ch) = 1
          order by h2.mistakes desc, h2.ch
          limit 5
        ) t
      ),
      '[]'::jsonb
    ),
    max(h.last_at)
  from public.user_hanzi_history h
  where h.user_id = any (p_users) and char_length(h.ch) = 1
  group by h.user_id;
$$;

-- Дотоод туслах — шууд дуудуулахгүй.
revoke all on function public.hanzi_summary_for(uuid[]) from public, anon, authenticated;

create or replace function public.teacher_hanzi_summary(p_classroom uuid, p_student uuid default null)
returns table (
  student_user_id uuid,
  chars_written integer,
  memorized integer,
  total_writes integer,
  hardest jsonb,
  last_at timestamptz
)
language plpgsql
stable
security definer
set search_path = public
as $$
begin
  if not (coalesce(public.is_admin(), false) or public.teacher_owns_classroom(p_classroom)) then
    return;
  end if;
  return query
    select s.*
    from public.hanzi_summary_for(
      array(
        select cs.student_user_id
        from public.classroom_students cs
        where cs.classroom_id = p_classroom
          and cs.student_user_id is not null
          and coalesce(cs.status, '') <> 'removed'
          and (p_student is null or cs.student_user_id = p_student)
      )
    ) s;
end;
$$;

revoke all on function public.teacher_hanzi_summary(uuid, uuid) from public, anon;
grant execute on function public.teacher_hanzi_summary(uuid, uuid) to authenticated;

-- Админд: дурын хэрэглэгчид (жишээ ангид хэрэглэнэ).
create or replace function public.admin_hanzi_summary(p_users uuid[])
returns table (
  student_user_id uuid,
  chars_written integer,
  memorized integer,
  total_writes integer,
  hardest jsonb,
  last_at timestamptz
)
language plpgsql
stable
security definer
set search_path = public
as $$
begin
  if not coalesce(public.is_admin(), false) then
    return;
  end if;
  return query select s.* from public.hanzi_summary_for(p_users) s;
end;
$$;

revoke all on function public.admin_hanzi_summary(uuid[]) from public, anon;
grant execute on function public.admin_hanzi_summary(uuid[]) to authenticated;

notify pgrst, 'reload schema';
