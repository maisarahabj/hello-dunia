-- A narrow write boundary: browsers retain SELECT-only access to learnerprogress.
-- Endpoint arrivals in this deterministic visual simulation are client-reported,
-- not Java executions or independently verified physical animation events.
begin;
create schema if not exists hello_dunia_private;
revoke all on schema hello_dunia_private from public, anon;
grant usage on schema hello_dunia_private to authenticated;

create or replace function hello_dunia_private.complete_l6p1(colours text[])
returns jsonb language plpgsql security definer set search_path = '' as $fn$
declare
 learner uuid := auth.uid();
 activity public.activities%rowtype;
 existing public.learnerprogress%rowtype;
 required text[];
 explored text[];
 configured_score numeric;
begin
 if learner is null then raise exception 'Sign in required' using errcode='42501'; end if;
 select * into activity from public.activities where activity_id='L6P1';
 if not found or not activity.is_active then raise exception 'Activity unavailable' using errcode='42501'; end if;
 -- Serialize retries and concurrent tabs for this learner/activity.
 perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(learner::text || ':L6P1',0));
 select * into existing from public.learnerprogress where user_id=learner and activity_id='L6P1';
 if existing.status='completed' then return pg_catalog.jsonb_build_object('completed',true,'score',existing.best_score,'already_completed',true); end if;
 if activity.prerequisite_activity_id is not null and not exists (
   select 1 from public.learnerprogress where user_id=learner and activity_id=activity.prerequisite_activity_id and status='completed'
 ) then raise exception 'Complete L5P2 first' using errcode='42501'; end if;
 if colours is null or pg_catalog.cardinality(colours) <> 4 or exists (
   select 1 from pg_catalog.unnest(colours) c where c is null or c <> all(array['orange','white','red','green','purple','pink','blue','yellow'])
 ) then raise exception 'Report four distinct endpoint branches' using errcode='22023'; end if;
 select pg_catalog.array_agg(distinct case when c in ('blue','green','yellow') then c else 'other' end) into explored from pg_catalog.unnest(colours) c;
 select pg_catalog.array_agg(value) into required from pg_catalog.jsonb_array_elements_text(activity.validation_rules->'required_branches');
 if required is null or not (explored @> required and required @> explored) then raise exception 'Explore all four branches' using errcode='22023'; end if;
 configured_score := (activity.validation_rules->>'score')::numeric;
 if configured_score is null then raise exception 'Missing completion score'; end if;
 insert into public.learnerprogress(progress_id,user_id,activity_id,status,attempts_count,best_score,last_accessed_at,completed_at)
 values (pg_catalog.gen_random_uuid(),learner,'L6P1','completed',1,configured_score,pg_catalog.now(),pg_catalog.now())
 on conflict (user_id,activity_id) do update set status='completed',
   attempts_count=public.learnerprogress.attempts_count+1,
   best_score=greatest(public.learnerprogress.best_score,excluded.best_score),
   completed_at=coalesce(public.learnerprogress.completed_at,excluded.completed_at),last_accessed_at=excluded.last_accessed_at;
 return pg_catalog.jsonb_build_object('completed',true,'score',configured_score,'already_completed',false);
end $fn$;
revoke all on function hello_dunia_private.complete_l6p1(text[]) from public, anon;
grant execute on function hello_dunia_private.complete_l6p1(text[]) to authenticated;
create or replace function public.complete_l6p1(colours text[])
returns jsonb language sql security invoker set search_path = ''
as $fn$ select hello_dunia_private.complete_l6p1(colours); $fn$;
revoke all on function public.complete_l6p1(text[]) from public, anon;
grant execute on function public.complete_l6p1(text[]) to authenticated;
commit;
