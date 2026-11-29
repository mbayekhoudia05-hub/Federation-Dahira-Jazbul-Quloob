-- Fédération: modules agenda, galerie et notifications.
-- Schéma neuf et vide : aucun contenu de la Cellule Dakar n'est importé.
-- Le rôle content_manager est ajouté mais aucun compte n'est affecté automatiquement.

alter table public.profiles drop constraint if exists profiles_role_check;
alter table public.profiles add constraint profiles_role_check
  check (role = any (array['member','admin','finance','content_manager']::text[]));

create table if not exists public.dahira_events (
  id uuid primary key default gen_random_uuid(),
  title text not null check (length(btrim(title)) between 2 and 180),
  description text not null default '',
  starts_at timestamptz not null,
  ends_at timestamptz,
  location text,
  is_published boolean not null default false,
  created_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint dahira_events_valid_dates check (ends_at is null or ends_at >= starts_at)
);

create table if not exists public.dahira_gallery (
  id uuid primary key default gen_random_uuid(),
  title text not null check (length(btrim(title)) between 2 and 180),
  description text not null default '',
  image_url text not null check (image_url ~ '^https?://'),
  event_date date,
  is_published boolean not null default false,
  created_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.dahira_notifications (
  id uuid primary key default gen_random_uuid(),
  title text not null check (length(btrim(title)) between 2 and 180),
  message text not null check (length(btrim(message)) between 1 and 3000),
  notification_type text not null default 'information'
    check (notification_type = any (array['information','rappel','convocation','important']::text[])),
  target_member_id uuid references public.members(id) on delete cascade,
  is_published boolean not null default true,
  expires_at timestamptz,
  created_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now()
);

create index if not exists dahira_events_public_start_idx on public.dahira_events (starts_at desc) where is_published;
create index if not exists dahira_gallery_public_date_idx on public.dahira_gallery (event_date desc, created_at desc) where is_published;
create index if not exists dahira_notifications_target_created_idx on public.dahira_notifications (target_member_id, created_at desc);

alter table public.dahira_events enable row level security;
alter table public.dahira_gallery enable row level security;
alter table public.dahira_notifications enable row level security;

grant select on public.dahira_events, public.dahira_gallery to anon, authenticated;
grant insert, update, delete on public.dahira_events, public.dahira_gallery to authenticated;
grant select on public.dahira_notifications to authenticated;
grant insert, update, delete on public.dahira_notifications to authenticated;

drop policy if exists "Federation public reads published events" on public.dahira_events;
create policy "Federation public reads published events" on public.dahira_events
  for select to anon using (is_published = true);
drop policy if exists "Federation members read published events and admins all" on public.dahira_events;
create policy "Federation members read published events and admins all" on public.dahira_events
  for select to authenticated using (
    is_published = true or exists (
      select 1 from public.profiles p where p.id = (select auth.uid()) and p.role = 'admin'
    )
  );
drop policy if exists "Federation admins manage events" on public.dahira_events;
create policy "Federation admins manage events" on public.dahira_events
  for all to authenticated
  using (exists (select 1 from public.profiles p where p.id = (select auth.uid()) and p.role = 'admin'))
  with check (exists (select 1 from public.profiles p where p.id = (select auth.uid()) and p.role = 'admin'));

drop policy if exists "Federation public reads published gallery" on public.dahira_gallery;
create policy "Federation public reads published gallery" on public.dahira_gallery
  for select to anon using (is_published = true);
drop policy if exists "Federation members read published gallery and managers all" on public.dahira_gallery;
create policy "Federation members read published gallery and managers all" on public.dahira_gallery
  for select to authenticated using (
    is_published = true or exists (
      select 1 from public.profiles p where p.id = (select auth.uid()) and p.role in ('admin','content_manager')
    )
  );
drop policy if exists "Federation content managers manage gallery" on public.dahira_gallery;
create policy "Federation content managers manage gallery" on public.dahira_gallery
  for all to authenticated
  using (exists (select 1 from public.profiles p where p.id = (select auth.uid()) and p.role in ('admin','content_manager')))
  with check (exists (select 1 from public.profiles p where p.id = (select auth.uid()) and p.role in ('admin','content_manager')));

drop policy if exists "Federation members read their notifications" on public.dahira_notifications;
create policy "Federation members read their notifications" on public.dahira_notifications
  for select to authenticated using (
    exists (select 1 from public.profiles p where p.id = (select auth.uid()) and p.role = 'admin')
    or (
      is_published = true and (expires_at is null or expires_at > now())
      and exists (
        select 1 from public.members m
        where m.auth_user_id = (select auth.uid())
          and m.status = 'active'
          and (target_member_id is null or target_member_id = m.id)
      )
    )
  );
drop policy if exists "Federation admins manage notifications" on public.dahira_notifications;
create policy "Federation admins manage notifications" on public.dahira_notifications
  for all to authenticated
  using (exists (select 1 from public.profiles p where p.id = (select auth.uid()) and p.role = 'admin'))
  with check (exists (select 1 from public.profiles p where p.id = (select auth.uid()) and p.role = 'admin'));

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'dahira-gallery','dahira-gallery',true,52428800,
  array['image/jpeg','image/png','image/webp','video/mp4','video/webm','video/quicktime']
)
on conflict (id) do update set
  public = excluded.public,
  file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "Federation public reads gallery media" on storage.objects;
create policy "Federation public reads gallery media" on storage.objects
  for select to anon, authenticated using (bucket_id = 'dahira-gallery');
drop policy if exists "Federation content managers upload gallery media" on storage.objects;
create policy "Federation content managers upload gallery media" on storage.objects
  for insert to authenticated with check (
    bucket_id = 'dahira-gallery' and exists (
      select 1 from public.profiles p where p.id = (select auth.uid()) and p.role in ('admin','content_manager')
    )
  );
drop policy if exists "Federation content managers update gallery media" on storage.objects;
create policy "Federation content managers update gallery media" on storage.objects
  for update to authenticated using (
    bucket_id = 'dahira-gallery' and exists (
      select 1 from public.profiles p where p.id = (select auth.uid()) and p.role in ('admin','content_manager')
    )
  ) with check (
    bucket_id = 'dahira-gallery' and exists (
      select 1 from public.profiles p where p.id = (select auth.uid()) and p.role in ('admin','content_manager')
    )
  );
drop policy if exists "Federation content managers delete gallery media" on storage.objects;
create policy "Federation content managers delete gallery media" on storage.objects
  for delete to authenticated using (
    bucket_id = 'dahira-gallery' and exists (
      select 1 from public.profiles p where p.id = (select auth.uid()) and p.role in ('admin','content_manager')
    )
  );
