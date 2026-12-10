-- 130: Нэг бүртгэл = 1 утас + 1 компьютер.
-- Ажиллуулах: Supabase SQL editor (дахин ажиллуулахад аюулгүй). Шаардлага: 126.
--
-- Яаж ажилладаг:
--   * Апп нээгдэх бүрд device_heartbeat(төхөөрөмжийн id, төрөл) дуудна.
--   * Шинэ төхөөрөмж бүртгэгдэхэд ИЖИЛ төрлийн (утас эсвэл компьютер) өмнөх
--     төхөөрөмжүүд «гаргасан» болж тэмдэглэгдэнэ. Сүүлд нэвтэрсэн нь ялна.
--   * Гаргасан төхөөрөмж дараагийн удаа апп нээхэд 'revoked' хариу авч, өөрөө гарна.
--   * Админ болон батлагдсан багш хязгаарт орохгүй.
--
-- АЮУЛГҮЙ ЭХЛЭЛ: ажиллуулсны дараа хязгаар УНТРААЛТТАЙ (зөвхөн тоолно, хэнийг ч
-- гаргахгүй). Хэдэн бүртгэл олон утсаар орж байгааг /admin/devices дээр хараад,
-- тэндээс өөрөө асаана.

create table if not exists public.user_devices (
  user_id uuid not null references auth.users (id) on delete cascade,
  device_id uuid not null,
  kind text not null check (kind in ('phone', 'computer')),
  label text,
  created_at timestamptz not null default now(),
  last_seen_at timestamptz not null default now(),
  revoked_at timestamptz,
  primary key (user_id, device_id)
);

create index if not exists user_devices_user_kind_idx
  on public.user_devices (user_id, kind) where revoked_at is null;

alter table public.user_devices enable row level security;

drop policy if exists "user_devices_own_select" on public.user_devices;
create policy "user_devices_own_select"
  on public.user_devices for select to authenticated
  using (user_id = auth.uid() or (select public.is_admin()));
-- Бичих эрх шууд байхгүй — зөвхөн доорх функцээр.

create table if not exists public.device_limit_settings (
  id boolean primary key default true check (id),
  enforce boolean not null default false,
  updated_at timestamptz not null default now()
);
insert into public.device_limit_settings (id) values (true) on conflict (id) do nothing;
alter table public.device_limit_settings enable row level security;
-- Бодлогогүй = шууд унших/бичих эрхгүй; функцээр л.

-- =============================================================================
-- Апп: төхөөрөмжөө мэдэгдэх
-- =============================================================================
-- Хариу: 'ok' | 'revoked' (энэ төхөөрөмж гаргагдсан — апп өөрөө гарна) | 'off'
create or replace function public.device_heartbeat(p_device_id uuid, p_kind text, p_label text default null)
returns text
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_kind text := case when p_kind = 'phone' then 'phone' else 'computer' end;
  v_enforce boolean;
  v_row public.user_devices%rowtype;
  v_exempt boolean;
begin
  if v_uid is null or p_device_id is null then
    return 'off';
  end if;
  select s.enforce into v_enforce from public.device_limit_settings s limit 1;
  v_enforce := coalesce(v_enforce, false);

  v_exempt := coalesce(public.is_admin(), false) or exists (
    select 1 from public.teacher_profiles tp
    where tp.user_id = v_uid and tp.approval_status = 'approved'
  );

  select * into v_row from public.user_devices d
    where d.user_id = v_uid and d.device_id = p_device_id;

  if found then
    if v_row.revoked_at is not null and v_enforce and not v_exempt then
      return 'revoked';
    end if;
    update public.user_devices
      set last_seen_at = now(),
          revoked_at = case when v_enforce and not v_exempt then revoked_at else null end
      where user_id = v_uid and device_id = p_device_id;
    return case when v_enforce then 'ok' else 'off' end;
  end if;

  insert into public.user_devices (user_id, device_id, kind, label)
  values (v_uid, p_device_id, v_kind, left(nullif(btrim(coalesce(p_label, '')), ''), 80));

  -- Шинэ төхөөрөмж: ижил төрлийн бусдыг гаргана (хязгаар асаалттай, чөлөөлөгдөөгүй үед).
  if v_enforce and not v_exempt then
    update public.user_devices
      set revoked_at = now()
      where user_id = v_uid and kind = v_kind
        and device_id <> p_device_id and revoked_at is null;
  end if;
  return case when v_enforce then 'ok' else 'off' end;
end;
$$;

revoke all on function public.device_heartbeat(uuid, text, text) from public, anon;
grant execute on function public.device_heartbeat(uuid, text, text) to authenticated;

-- =============================================================================
-- Админ: тойм, асаах/унтраах
-- =============================================================================
create or replace function public.admin_device_overview()
returns table (
  enforce boolean,
  users_seen bigint,
  users_multi_phone bigint,
  users_multi_computer bigint,
  kicked_total bigint
)
language sql
stable
security definer
set search_path = public
as $$
  with recent as (
    select d.user_id, d.kind, count(*) as n
    from public.user_devices d
    where d.last_seen_at > now() - interval '30 days'
    group by 1, 2
  )
  select
    (select s.enforce from public.device_limit_settings s limit 1),
    (select count(distinct r.user_id) from recent r),
    (select count(*) from recent r where r.kind = 'phone' and r.n > 1),
    (select count(*) from recent r where r.kind = 'computer' and r.n > 1),
    (select count(*) from public.user_devices d where d.revoked_at is not null)
  where coalesce(public.is_admin(), false);
$$;

revoke all on function public.admin_device_overview() from public, anon;
grant execute on function public.admin_device_overview() to authenticated;

-- Сүүлийн 30 хоногт ижил төрлийн олон төхөөрөмжөөр орсон бүртгэлүүд.
create or replace function public.admin_device_sharers()
returns table (user_id uuid, email text, phones bigint, computers bigint, last_seen_at timestamptz)
language sql
stable
security definer
set search_path = public, auth
as $$
  select d.user_id, u.email::text,
         count(*) filter (where d.kind = 'phone'),
         count(*) filter (where d.kind = 'computer'),
         max(d.last_seen_at)
  from public.user_devices d
  join auth.users u on u.id = d.user_id
  where d.last_seen_at > now() - interval '30 days'
    and coalesce(public.is_admin(), false)
  group by d.user_id, u.email
  having count(*) filter (where d.kind = 'phone') > 1
      or count(*) filter (where d.kind = 'computer') > 1
  order by count(*) desc, max(d.last_seen_at) desc
  limit 200;
$$;

revoke all on function public.admin_device_sharers() from public, anon;
grant execute on function public.admin_device_sharers() to authenticated;

create or replace function public.admin_set_device_limit(p_enforce boolean)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if not coalesce(public.is_admin(), false) then
    raise exception 'Admin only';
  end if;
  -- Асаах үед: бүртгэл бүрийн төрөл тус бүрээс хамгийн сүүлд ашигласан нэгийг үлдээж,
  -- бусдыг гаргана. Унтраах үед: бүх гаргалтыг цуцална.
  if p_enforce then
    update public.user_devices d
      set revoked_at = now()
      where d.revoked_at is null
        and exists (
          select 1 from public.user_devices n
          where n.user_id = d.user_id and n.kind = d.kind and n.revoked_at is null
            and (n.last_seen_at > d.last_seen_at
                 or (n.last_seen_at = d.last_seen_at and n.device_id > d.device_id))
        )
        and not exists (
          select 1 from public.admin_profiles ap where ap.user_id = d.user_id
        )
        and not exists (
          select 1 from public.teacher_profiles tp
          where tp.user_id = d.user_id and tp.approval_status = 'approved'
        );
  else
    update public.user_devices set revoked_at = null where revoked_at is not null;
  end if;
  update public.device_limit_settings set enforce = p_enforce, updated_at = now();
end;
$$;

revoke all on function public.admin_set_device_limit(boolean) from public, anon;
grant execute on function public.admin_set_device_limit(boolean) to authenticated;

notify pgrst, 'reload schema';
