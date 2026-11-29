-- Espace projet personnel de la Fédération : chaque compte conserve son propre dossier.
-- Aucun contenu, prix ou propriétaire de la Cellule Dakar n'est repris.
create table if not exists public.personal_development_projects (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null unique references public.profiles(id) on delete cascade,
  project_data jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
alter table public.personal_development_projects enable row level security;
grant select, insert, update, delete on public.personal_development_projects to authenticated;
drop policy if exists "Owners manage their own Federation project" on public.personal_development_projects;
create policy "Owners manage their own Federation project"
  on public.personal_development_projects for all to authenticated
  using (owner_id = (select auth.uid()))
  with check (owner_id = (select auth.uid()));
