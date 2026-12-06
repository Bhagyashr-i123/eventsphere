-- ============================================================
-- EventSphere – Assignment-Based Judging Migration
-- File: supabase/migrations/20261203_event_sphere_assigned_judging.sql
--
-- Applies on top of:
--   1. supabase/migrations/20261130_init.sql
--   2. supabase/migrations/20261201_fixes.sql
--
-- IMPORTANT: Supersedes the unapplied Open Pool draft
-- (20261203_event_sphere_open_pool.sql). Do NOT apply the Open Pool
-- draft; apply this file instead.
--
-- Requirements enforced:
--   1. Preserve multi-event support (no single-event restriction).
--   2. Preserve public.judge_assignments and assignment-based RLS.
--   3. Judges can access and evaluate ONLY teams assigned to them.
--   4. Secure assigned-team code lookup via lookup_assigned_team_by_code().
--   5. Secure assigned-team evaluation submission via
--      submit_assigned_evaluation() (4 scores 0..25 + feedback comments).
--   6. Enforce unique (judge_id, team_id) evaluations.
--   7. Preserve generated total_score, evaluation_corrections,
--      effective_evaluations view, audit_logs, and existing triggers.
--   8. Only super_admin manages events, teams, participants,
--      judge_assignments, and results.
--   9. No public participant access, no public signup/registration,
--      and no public result publication.
--  10. Preserve all historical data and existing tables (non-destructive).
-- ============================================================

begin;


-- ════════════════════════════════════════════════════════════
-- 1. MULTI-EVENT RESTORATION, TEAM CODE & EVALUATION CONSTRAINTS
-- ════════════════════════════════════════════════════════════

-- Remove any previously applied single-event restriction so multiple
-- concurrent upcoming/active/judging events are supported.
drop index if exists public.idx_events_single_non_completed;

-- Guarantee normalized team codes are globally unique across teams,
-- matching upper(btrim(code)) lookup comparisons.
--
-- PREFLIGHT CHECK (read-only; run BEFORE applying this migration):
-- Confirm no existing rows in public.teams collide after normalization,
-- because CREATE UNIQUE INDEX will roll back the transaction if duplicates
-- (e.g. 'ABC' and 'abc ') already exist:
--
--   select upper(btrim(code)) as normalized_code,
--          count(*)           as row_count,
--          array_agg(id)      as team_ids,
--          array_agg(code)    as raw_codes
--     from public.teams
--    group by upper(btrim(code))
--   having count(*) > 1;
--
create unique index if not exists idx_teams_code_normalized
  on public.teams (upper(btrim(code)));

-- Composite index supporting fast judge_assignments lookups by
-- (judge_id, team_id, event_id).
create index if not exists idx_judge_assignments_judge_team_event
  on public.judge_assignments (judge_id, team_id, event_id);

-- Ensure one evaluation per (judge_id, team_id) is enforced at table level
-- without creating a duplicate constraint if evaluations_one_per_judge_team
-- already exists from 20261130_init.sql.
do $$
begin
  if not exists (
    select 1
      from pg_constraint c
      join pg_class t on t.oid = c.conrelid
      join pg_namespace n on n.oid = t.relnamespace
     where n.nspname = 'public'
       and t.relname = 'evaluations'
       and c.contype = 'u'
       and (
         select array_agg(a.attname::text order by k.ord)
           from unnest(c.conkey) with ordinality as k(attnum, ord)
           join pg_attribute a on a.attrelid = t.oid and a.attnum = k.attnum
       ) = array['judge_id', 'team_id']
  ) then
    alter table public.evaluations
      add constraint evaluations_one_per_judge_team unique (judge_id, team_id);
  end if;
end
$$;


-- ════════════════════════════════════════════════════════════
-- 2. RETIRE LEGACY ROLE & PUBLIC ACCESS POLICIES
--    (No tables, columns, or existing rows are dropped.)
-- ════════════════════════════════════════════════════════════

-- Retire event_admin & team_leader policies
drop policy if exists "profiles_select_event_admin"         on public.profiles;
drop policy if exists "eaa_select_own_admin"                on public.event_admin_assignments;
drop policy if exists "teams_all_event_admin"               on public.teams;
drop policy if exists "teams_select_leader"                 on public.teams;
drop policy if exists "participants_all_event_admin"        on public.participants;
drop policy if exists "participants_select_leader"          on public.participants;
drop policy if exists "judge_assignments_all_event_admin"   on public.judge_assignments;
drop policy if exists "evaluations_select_event_admin"      on public.evaluations;
drop policy if exists "eval_corrections_select_event_admin" on public.evaluation_corrections;
drop policy if exists "feedback_insert_leader"              on public.feedback;
drop policy if exists "feedback_select_own"                 on public.feedback;
drop policy if exists "feedback_select_event_admin"         on public.feedback;
drop policy if exists "announcements_select_authenticated"  on public.announcements;
drop policy if exists "announcements_all_event_admin"       on public.announcements;
drop policy if exists "results_all_event_admin"             on public.results;
drop policy if exists "audit_logs_select_event_admin"       on public.audit_logs;

-- Remove public/broad event & result publication read policies.
drop policy if exists "events_select_authenticated"         on public.events;
drop policy if exists "results_select_published"            on public.results;

-- Remove direct client INSERT policy on evaluations; judges must submit
-- through submit_assigned_evaluation() SECURITY DEFINER RPC.
drop policy if exists "evaluations_insert_judge"            on public.evaluations;


-- ════════════════════════════════════════════════════════════
-- 3. ASSIGNMENT-BASED & SUPER-ADMIN RLS POLICIES + GRANTS
-- ════════════════════════════════════════════════════════════

-- ── events ──────────────────────────────────────────────────
-- super_admin reads all events; judges read only events where they hold
-- at least one assignment in judge_assignments.
drop policy if exists "events_select_super_admin_or_assigned_judge" on public.events;
create policy "events_select_super_admin_or_assigned_judge"
  on public.events for select
  using (
    public.get_my_role() = 'super_admin'
    or (
      public.get_my_role() = 'judge'
      and exists (
        select 1
          from public.judge_assignments ja
         where ja.event_id = events.id
           and ja.judge_id = auth.uid()
      )
    )
  );

drop policy if exists "events_update_scoped"      on public.events;
drop policy if exists "events_update_super_admin" on public.events;
create policy "events_update_super_admin"
  on public.events for update
  using      ( public.get_my_role() = 'super_admin' )
  with check ( public.get_my_role() = 'super_admin' );

-- ── judge_assignments ───────────────────────────────────────
-- Judges can read only their own assignments (with active role guard).
drop policy if exists "judge_assignments_select_own" on public.judge_assignments;
create policy "judge_assignments_select_own"
  on public.judge_assignments for select
  using (
    judge_id = auth.uid()
    and public.get_my_role() = 'judge'
  );

-- ── teams ───────────────────────────────────────────────────
-- Assignment-based RLS: judges can read only non-deleted teams assigned
-- to them (matching both team_id and event_id in judge_assignments).
drop policy if exists "teams_select_judge" on public.teams;
create policy "teams_select_judge"
  on public.teams for select
  using (
    public.get_my_role() = 'judge'
    and is_deleted = false
    and (id, event_id) in (
      select ja.team_id, ja.event_id
        from public.judge_assignments ja
       where ja.judge_id = auth.uid()
    )
  );

-- ── participants ────────────────────────────────────────────
-- Assignment-based RLS: judges can read participants only for non-deleted
-- teams assigned to them.
drop policy if exists "participants_select_judge" on public.participants;
create policy "participants_select_judge"
  on public.participants for select
  using (
    public.get_my_role() = 'judge'
    and team_id in (
      select ja.team_id
        from public.judge_assignments ja
        join public.teams t
          on t.id = ja.team_id
         and t.event_id = ja.event_id
       where ja.judge_id = auth.uid()
         and t.is_deleted = false
    )
  );

-- ── evaluations ─────────────────────────────────────────────
-- Judges can read only their own submitted evaluations (with active role guard).
drop policy if exists "evaluations_select_judge" on public.evaluations;
create policy "evaluations_select_judge"
  on public.evaluations for select
  using (
    judge_id = auth.uid()
    and public.get_my_role() = 'judge'
  );

-- Defense-in-depth: revoke direct write privileges on evaluations from
-- anon and authenticated users. Submissions must go through submit_assigned_evaluation().
revoke insert, update, delete on public.evaluations from anon, authenticated;

-- ── audit_logs ──────────────────────────────────────────────
-- Defense-in-depth: revoke direct write privileges on audit_logs from
-- anon and authenticated users. Writes occur only via SECURITY DEFINER / service_role.
revoke insert, update, delete on public.audit_logs from anon, authenticated;

-- Note on public.results:
-- results_select_published was dropped above and results_all_event_admin
-- was dropped in §2. Only results_all_super_admin remains, ensuring
-- Super Admin alone can manage, read, and record winners internally.


-- ════════════════════════════════════════════════════════════
-- 4. RETIRE / UPDATE EXISTING HELPER FUNCTIONS
-- ════════════════════════════════════════════════════════════

-- Update get_effective_total_score() to remove the retired event_admin branch.
-- Preserves SECURITY DEFINER + search_path = '' + caller role authorization.
create or replace function public.get_effective_total_score(p_evaluation_id uuid)
returns numeric(5,2)
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_judge_id    uuid;
  v_event_id    uuid;
  v_caller_role text;
  v_result      numeric(5,2);
begin
  if auth.uid() is null then
    return null;
  end if;

  select judge_id, event_id
    into v_judge_id, v_event_id
    from public.evaluations
   where id = p_evaluation_id;

  if v_event_id is null then
    return null;
  end if;

  v_caller_role := (select role from public.profiles where id = auth.uid());

  if v_caller_role = 'super_admin' then
    null;
  elsif v_caller_role = 'judge' then
    if v_judge_id <> auth.uid() then
      return null;
    end if;
  else
    return null;
  end if;

  select coalesce(
    ( select ec.new_score_innovation
               + ec.new_score_execution
               + ec.new_score_presentation
               + ec.new_score_impact
        from public.evaluation_corrections ec
       where ec.evaluation_id = p_evaluation_id
       order by ec.corrected_at desc, ec.id desc
       limit 1
    ),
    e.total_score
  )
  into v_result
  from public.evaluations e
  where e.id = p_evaluation_id;

  return v_result;
end;
$$;

revoke execute on function public.get_effective_total_score(uuid) from public, anon;
grant  execute on function public.get_effective_total_score(uuid) to authenticated;

-- Revoke client execution from retired event_admin helpers without dropping them.
revoke execute on function public.is_admin_for_event(uuid) from public, anon, authenticated;
revoke execute on function public.is_visible_profile_for_event_admin(uuid) from public, anon, authenticated;


-- ════════════════════════════════════════════════════════════
-- 5. ASSIGNMENT-BASED JUDGING RPC FUNCTIONS
-- ════════════════════════════════════════════════════════════
-- Uses CREATE OR REPLACE FUNCTION (no blind DROP FUNCTION statements).
-- If an earlier unrecorded draft with a different signature or RETURNS TABLE
-- layout was previously applied manually, CREATE OR REPLACE will fail cleanly.
-- To check for incompatible existing versions in advance (read-only):
--
--   select p.proname,
--          pg_get_function_identity_arguments(p.oid) as identity_args,
--          pg_get_function_result(p.oid)             as return_type
--     from pg_proc p
--     join pg_namespace n on n.oid = p.pronamespace
--    where n.nspname = 'public'
--      and p.proname in (
--        'lookup_assigned_team_by_code',
--        'get_judge_assigned_teams',
--        'submit_assigned_evaluation'
--      );
--
-- Only drop a conflicting prior draft manually if that query reveals an
-- incompatible return type or parameter signature.

-- ── 5a. lookup_assigned_team_by_code(p_code text) ───────────
-- Allows an authenticated judge to look up ONE team by its code,
-- strictly restricted to teams assigned to that judge in judge_assignments.
-- Returns team, project, and participant info (without participant emails)
-- plus evaluation status.
create or replace function public.lookup_assigned_team_by_code(p_code text)
returns table (
  team_id             uuid,
  event_id            uuid,
  event_name          text,
  event_status        text,
  team_name           text,
  team_code           text,
  team_status         text,
  leader_name         text,
  project_title       text,
  project_description text,
  submission_url      text,
  participants        jsonb,
  already_evaluated   boolean,
  can_evaluate        boolean
)
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_uid  uuid := auth.uid();
  v_role text;
  v_code text;
begin
  if v_uid is null then
    raise exception 'Authentication required';
  end if;

  select p.role
    into v_role
    from public.profiles p
   where p.id = v_uid;

  if v_role is distinct from 'judge' then
    raise exception 'Forbidden: judge access required';
  end if;

  v_code := upper(btrim(coalesce(p_code, '')));
  if v_code = '' then
    raise exception 'Team code is required';
  end if;

  return query
  select
    t.id                  as team_id,
    e.id                  as event_id,
    e.name                as event_name,
    e.status              as event_status,
    t.name                as team_name,
    t.code                as team_code,
    t.status              as team_status,
    t.leader_name         as leader_name,
    t.project_title       as project_title,
    t.project_description as project_description,
    t.submission_url      as submission_url,
    coalesce(
      (
        select jsonb_agg(
          jsonb_build_object(
            'name', part.name,
            'role_in_team', part.role_in_team
          )
          order by part.created_at asc, part.id asc
        )
        from public.participants part
        where part.team_id = t.id
      ),
      '[]'::jsonb
    ) as participants,
    exists (
      select 1
        from public.evaluations ev
       where ev.team_id = t.id
         and ev.judge_id = v_uid
    ) as already_evaluated,
    (
      e.status = 'judging'
      and t.status <> 'disqualified'
      and not exists (
        select 1
          from public.evaluations ev
         where ev.team_id = t.id
           and ev.judge_id = v_uid
      )
    ) as can_evaluate
  from public.judge_assignments ja
  join public.teams t
    on t.id = ja.team_id
   and t.event_id = ja.event_id
  join public.events e
    on e.id = t.event_id
  where ja.judge_id = v_uid
    and upper(btrim(t.code)) = v_code
    and t.is_deleted = false
    and t.status <> 'disqualified'
    and e.status in ('active', 'judging', 'completed')
  limit 1;
end;
$$;

revoke all on function public.lookup_assigned_team_by_code(text) from public, anon;
grant  execute on function public.lookup_assigned_team_by_code(text) to authenticated;


-- ── 5b. get_judge_assigned_teams() ──────────────────────────
-- Returns ONLY teams assigned to the authenticated judge across events,
-- together with that judge's own evaluation progress and marks.
create or replace function public.get_judge_assigned_teams()
returns table (
  team_id            uuid,
  team_name          text,
  team_status        text,
  event_id           uuid,
  event_name         text,
  event_status       text,
  assigned_at        timestamptz,
  is_evaluated       boolean,
  score_innovation   numeric(5,2),
  score_execution    numeric(5,2),
  score_presentation numeric(5,2),
  score_impact       numeric(5,2),
  total_score        numeric(5,2),
  comments           text,
  submitted_at       timestamptz
)
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_uid  uuid := auth.uid();
  v_role text;
begin
  if v_uid is null then
    raise exception 'Authentication required';
  end if;

  select p.role
    into v_role
    from public.profiles p
   where p.id = v_uid;

  if v_role is distinct from 'judge' then
    raise exception 'Forbidden: judge access required';
  end if;

  return query
  select
    t.id                     as team_id,
    t.name                   as team_name,
    t.status                 as team_status,
    e.id                     as event_id,
    e.name                   as event_name,
    e.status                 as event_status,
    ja.assigned_at           as assigned_at,
    (ev.id is not null)      as is_evaluated,
    ev.score_innovation      as score_innovation,
    ev.score_execution       as score_execution,
    ev.score_presentation    as score_presentation,
    ev.score_impact          as score_impact,
    ev.total_score           as total_score,
    ev.comments              as comments,
    ev.submitted_at          as submitted_at
  from public.judge_assignments ja
  join public.teams t
    on t.id = ja.team_id
   and t.event_id = ja.event_id
  join public.events e
    on e.id = t.event_id
  left join public.evaluations ev
    on ev.team_id = t.id
   and ev.judge_id = v_uid
  where ja.judge_id = v_uid
    and t.is_deleted = false
    and t.status <> 'disqualified'
  order by (ev.id is not null) asc, e.created_at desc, t.name asc;
end;
$$;

revoke all on function public.get_judge_assigned_teams() from public, anon;
grant  execute on function public.get_judge_assigned_teams() to authenticated;


-- ── 5c. submit_assigned_evaluation(...) ─────────────────────
-- Validates caller authentication, judge role, team code, judge_assignments
-- membership, event status = 'judging', score bounds (0..25), and uniqueness.
-- Inserts into public.evaluations without setting generated total_score,
-- and appends a server-side audit_logs entry.
create or replace function public.submit_assigned_evaluation(
  p_code               text,
  p_score_innovation   numeric(5,2),
  p_score_execution    numeric(5,2),
  p_score_presentation numeric(5,2),
  p_score_impact       numeric(5,2),
  p_comments           text default null
)
returns table (
  evaluation_id uuid,
  team_id       uuid,
  event_id      uuid,
  total_score   numeric(5,2),
  submitted_at  timestamptz
)
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_uid          uuid := auth.uid();
  v_role         text;
  v_code         text;
  v_team_id      uuid;
  v_event_id     uuid;
  v_team_status  text;
  v_event_status text;
  v_assigned     boolean;
  v_comments     text := nullif(btrim(coalesce(p_comments, '')), '');
  v_eval_id      uuid;
  v_total_score  numeric(5,2);
  v_submitted_at timestamptz;
begin
  -- 1. Authentication check
  if v_uid is null then
    raise exception 'Authentication required';
  end if;

  -- 2. Role check
  select p.role
    into v_role
    from public.profiles p
   where p.id = v_uid;

  if v_role is distinct from 'judge' then
    raise exception 'Forbidden: only judges can submit evaluations';
  end if;

  -- 3. Team code normalization & presence check
  v_code := upper(btrim(coalesce(p_code, '')));
  if v_code = '' then
    raise exception 'Team code is required';
  end if;

  -- 4. Score validation (all 4 required, each 0..25)
  if p_score_innovation is null or p_score_innovation < 0 or p_score_innovation > 25 then
    raise exception 'Innovation score must be between 0 and 25';
  end if;
  if p_score_execution is null or p_score_execution < 0 or p_score_execution > 25 then
    raise exception 'Execution score must be between 0 and 25';
  end if;
  if p_score_presentation is null or p_score_presentation < 0 or p_score_presentation > 25 then
    raise exception 'Presentation score must be between 0 and 25';
  end if;
  if p_score_impact is null or p_score_impact < 0 or p_score_impact > 25 then
    raise exception 'Impact score must be between 0 and 25';
  end if;

  -- 5. Resolve team & event via normalized team code + assignment check
  select
    t.id,
    t.event_id,
    t.status,
    e.status,
    exists (
      select 1
        from public.judge_assignments ja
       where ja.judge_id = v_uid
         and ja.team_id = t.id
         and ja.event_id = t.event_id
    )
    into v_team_id, v_event_id, v_team_status, v_event_status, v_assigned
    from public.teams t
    join public.events e on e.id = t.event_id
   where upper(btrim(t.code)) = v_code
     and t.is_deleted = false
   limit 1;

  -- Return identical authorization error whether code does not exist or
  -- team is not assigned to this judge (prevents probing unassigned codes).
  if v_team_id is null or not v_assigned then
    raise exception 'Team not found or not assigned to you';
  end if;

  if v_team_status = 'disqualified' then
    raise exception 'Disqualified teams cannot be evaluated';
  end if;

  if v_event_status <> 'judging' then
    raise exception 'Judging is not currently open for this event (status: %)', v_event_status;
  end if;

  -- 6. Duplicate submission guard (paired with UNIQUE (judge_id, team_id))
  if exists (
    select 1
      from public.evaluations ev
     where ev.judge_id = v_uid
       and ev.team_id = v_team_id
  ) then
    raise exception 'You have already submitted an evaluation for this team';
  end if;

  -- 7. Insert evaluation (total_score is generated automatically by PostgreSQL)
  begin
    insert into public.evaluations (
      judge_id,
      team_id,
      event_id,
      score_innovation,
      score_execution,
      score_presentation,
      score_impact,
      comments
    )
    values (
      v_uid,
      v_team_id,
      v_event_id,
      p_score_innovation,
      p_score_execution,
      p_score_presentation,
      p_score_impact,
      v_comments
    )
    returning evaluations.id, evaluations.total_score, evaluations.submitted_at
      into v_eval_id, v_total_score, v_submitted_at;
  exception
    when unique_violation then
      raise exception 'You have already submitted an evaluation for this team';
  end;

  -- 8. Server-side audit trail
  insert into public.audit_logs (
    user_id,
    action,
    entity,
    entity_id,
    event_id,
    metadata
  )
  values (
    v_uid,
    'evaluation_submitted',
    'evaluations',
    v_eval_id,
    v_event_id,
    jsonb_build_object(
      'team_id', v_team_id,
      'total_score', v_total_score
    )
  );

  evaluation_id := v_eval_id;
  team_id       := v_team_id;
  event_id      := v_event_id;
  total_score   := v_total_score;
  submitted_at  := v_submitted_at;
  return next;
end;
$$;

revoke all on function public.submit_assigned_evaluation(text, numeric, numeric, numeric, numeric, text) from public, anon;
grant  execute on function public.submit_assigned_evaluation(text, numeric, numeric, numeric, numeric, text) to authenticated;


-- ════════════════════════════════════════════════════════════
-- 6. LOCK DOWN ANON, PUBLIC TRIGGER EXECUTE & TRUNCATE ACCESS
-- ════════════════════════════════════════════════════════════

-- Explicitly revoke EXECUTE from PUBLIC, anon, and authenticated on all
-- existing SECURITY DEFINER trigger functions (in PostgreSQL, REVOKE ... FROM
-- anon alone does not strip EXECUTE inherited through PUBLIC).
-- All attached triggers remain intact and continue firing normally.
revoke execute on function public.handle_new_user()                    from public, anon, authenticated;
revoke execute on function public.protect_role_column()                from public, anon, authenticated;
revoke execute on function public.check_assignment_event_consistency() from public, anon, authenticated;
revoke execute on function public.check_result_event_consistency()     from public, anon, authenticated;
revoke execute on function public.guard_team_delete()                  from public, anon, authenticated;
revoke execute on function public.guard_event_delete()                 from public, anon, authenticated;
revoke execute on function public.guard_eval_correction()              from public, anon, authenticated;

revoke truncate on all tables in schema public from anon, authenticated;
revoke all on all tables    in schema public from anon;
revoke all on all functions in schema public from anon;
revoke all on all sequences in schema public from anon;

commit;
