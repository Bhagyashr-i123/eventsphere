-- EventSphere fixes applied after 20261130_init.sql

-- Fix 1: role-protection trigger reads the JWT claims JSON (same as guard_eval_correction)
create or replace function public.protect_role_column()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_claims jsonb := nullif(current_setting('request.jwt.claims', true), '')::jsonb;
  v_role   text  := coalesce(v_claims ->> 'role', '');
begin
  new.updated_at := now();

  if new.role is not distinct from old.role then
    return new;
  end if;

  -- trusted: direct SQL (no JWT) or the service_role key
  if v_claims is null or v_role = 'service_role' then
    return new;
  end if;

  if coalesce(public.get_my_role(), '') <> 'super_admin' then
    raise exception 'Forbidden: only super_admin can change user roles';
  end if;

  return new;
end;
$$;

-- Fix 2: event admins can prepare draft results, only super_admin can publish
drop policy if exists "results_all_event_admin" on public.results;
create policy "results_all_event_admin"
  on public.results for all
  using (
    public.get_my_role() = 'event_admin'
    and public.is_admin_for_event(event_id)
    and status = 'draft'
  )
  with check (
    public.get_my_role() = 'event_admin'
    and public.is_admin_for_event(event_id)
    and status = 'draft'
  );

-- Fix 3: project/submission info that judges and team leaders can read
alter table public.teams
  add column if not exists project_title       text,
  add column if not exists project_description text,
  add column if not exists submission_url      text;
