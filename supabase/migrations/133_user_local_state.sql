-- 133: Зогссон газраа төхөөрөмж хооронд үргэлжлүүлэх (утас ↔ компьютер).
-- Ажиллуулах: Supabase SQL editor (дахин ажиллуулахад аюулгүй).
--
--   Апп «хаана зогссон»-оо төхөөрөмж дээрээ (localStorage) хадгалдаг:
--     bs:progress:<хичээл>:<алхам>  — хичээл доторх тест, дасгал, үгийн картын байрлал
--     bs:mock-exam:<шалгалт>        — бүтэн загвар шалгалтын хариулт, байрлал, үлдсэн цаг
--   Энэ хүснэгт тэдгээрийн хуулбарыг хэрэглэгч бүрээр хадгална. Өөр төхөөрөмжөөс
--   нэвтрэхэд шинэ нь татагдана. value = null бол «устгасан» гэсэн тэмдэг.

create table if not exists public.user_local_state (
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  key text not null check (key ~ '^bs:(progress|mock-exam):' and length(key) <= 200),
  value text check (value is null or length(value) <= 200000),
  client_updated_at timestamptz not null,
  updated_at timestamptz not null default now(),
  primary key (user_id, key)
);

create index if not exists user_local_state_recent_idx
  on public.user_local_state (user_id, updated_at desc);

alter table public.user_local_state enable row level security;

drop policy if exists "user_local_state_own" on public.user_local_state;
create policy "user_local_state_own"
  on public.user_local_state for all to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));

grant select, insert, update, delete on public.user_local_state to authenticated;

notify pgrst, 'reload schema';
