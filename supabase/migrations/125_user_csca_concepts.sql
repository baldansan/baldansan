-- 125: CSCA ойлголтын явц — сурагч ойлголт бүрийг сурсан/эргэлзээтэй/үзсэн эсэх.
-- Апп энэ хүснэгтгүйгээр ч ажиллана (утсан дээрээ хадгална); хүснэгт байвал
-- нэвтэрсэн хүний явц өөр төхөөрөмж дээр дагаж ирнэ.
-- Дахин ажиллуулахад аюулгүй.

create table if not exists public.user_csca_concepts (
  user_id    uuid        not null references auth.users (id) on delete cascade,
  subject    text        not null,
  concept_id text        not null,
  status     text        not null check (status in ('learned', 'shaky', 'seen')),
  score      integer     not null default 0,
  total      integer     not null default 0,
  at         timestamptz not null default now(),
  primary key (user_id, subject, concept_id)
);

comment on table public.user_csca_concepts is
  'CSCA ойлголтын явц (хэрэглэгч × хичээл × ойлголт). at = сүүлд өөрчлөгдсөн цаг; шинэ нь ялна.';

alter table public.user_csca_concepts enable row level security;

drop policy if exists "user_csca_concepts_select_own" on public.user_csca_concepts;
create policy "user_csca_concepts_select_own"
  on public.user_csca_concepts for select
  using (auth.uid() = user_id);

drop policy if exists "user_csca_concepts_insert_own" on public.user_csca_concepts;
create policy "user_csca_concepts_insert_own"
  on public.user_csca_concepts for insert
  with check (auth.uid() = user_id);

drop policy if exists "user_csca_concepts_update_own" on public.user_csca_concepts;
create policy "user_csca_concepts_update_own"
  on public.user_csca_concepts for update
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

drop policy if exists "user_csca_concepts_delete_own" on public.user_csca_concepts;
create policy "user_csca_concepts_delete_own"
  on public.user_csca_concepts for delete
  using (auth.uid() = user_id);

grant select, insert, update, delete on public.user_csca_concepts to authenticated;
