-- ============================================================================
-- EventSphere Migration: Event Venue, Participant Profile Fields & Team Cap
-- Date: 2026-12-04
-- Purpose:
--   1. Add optional `venue` column to `public.events`.
--   2. Add `usn`, `phone`, and `department` columns to `public.participants`.
--   3. Enforce a strict maximum of 4 participants per team at the database level
--      via a SECURITY DEFINER row-locking BEFORE INSERT OR UPDATE trigger.
-- ============================================================================

begin;

-- 1. Add venue to public.events
alter table public.events
  add column if not exists venue text;

-- 2. Add participant metadata columns to public.participants
alter table public.participants
  add column if not exists usn text,
  add column if not exists phone text,
  add column if not exists department text;

-- 3. Guard trigger function enforcing max 4 participants per team
create or replace function public.guard_max_participants_per_team()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_count integer;
begin
  if tg_op = 'UPDATE' and new.team_id is not distinct from old.team_id then
    return new;
  end if;

  -- Serialize concurrent inserts/moves targeting the destination team
  perform 1
  from public.teams
  where id = new.team_id
  for update;

  if not found then
    raise exception 'Referenced team does not exist.'
      using errcode = '23503';
  end if;

  if tg_op = 'INSERT' then
    select count(*)
    into v_count
    from public.participants
    where team_id = new.team_id;
  elsif tg_op = 'UPDATE' and new.team_id is distinct from old.team_id then
    select count(*)
    into v_count
    from public.participants
    where team_id = new.team_id
      and id <> old.id;
  end if;

  if v_count >= 4 then
    raise exception 'A team cannot have more than 4 participants.'
      using errcode = '23514';
  end if;

  return new;
end;
$$;

revoke execute on function public.guard_max_participants_per_team() from public, anon, authenticated;

drop trigger if exists trg_guard_max_participants on public.participants;

create trigger trg_guard_max_participants
  before insert or update of team_id on public.participants
  for each row
  execute function public.guard_max_participants_per_team();

commit;
