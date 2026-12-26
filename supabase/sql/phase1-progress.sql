-- Additive persistence boundary. No content imports, historical resets or RLS changes.
-- Replace __PROGRESS_PROOF_SECRET__ from server/.env.local when applying; never
-- commit an expanded copy of this SQL. The private key is not exposed by Data API.
begin;
alter table public.learnerprogress add column if not exists learning_evidence jsonb not null default '{"version":0,"events":[],"verified":false}'::jsonb;
create schema if not exists hello_dunia_private;
revoke all on schema hello_dunia_private from public, anon;
grant usage on schema hello_dunia_private to authenticated;
create table if not exists hello_dunia_private.progress_signing_config (
 id boolean primary key default true check (id), secret text not null check(length(secret)>=32)
);
revoke all on hello_dunia_private.progress_signing_config from public, anon, authenticated;
alter table hello_dunia_private.progress_signing_config enable row level security;
insert into hello_dunia_private.progress_signing_config(id,secret) values(true,'__PROGRESS_PROOF_SECRET__')
on conflict(id) do update set secret=excluded.secret;

create or replace function hello_dunia_private.save_learning_proof(proof text, signature text)
returns jsonb language plpgsql security definer set search_path='' as $fn$
declare
 learner uuid := auth.uid();
 secret_key text;
 payload jsonb;
 activity public.activities%rowtype;
 existing public.learnerprogress%rowtype;
 saved jsonb;
 passed boolean;
 attempt jsonb;
 prior_version integer;
 is_historical_output boolean;
begin
 if learner is null then raise exception 'Sign in required' using errcode='42501'; end if;
 if proof is null or pg_catalog.octet_length(proof)>524288 or signature is null or signature !~ '^[0-9a-f]{64}$' then raise exception 'Invalid proof' using errcode='22023'; end if;
 select secret into secret_key from hello_dunia_private.progress_signing_config where id=true;
 if secret_key is null or signature <> pg_catalog.encode(extensions.hmac(proof,secret_key,'sha256'),'hex') then raise exception 'Invalid proof signature' using errcode='42501'; end if;
 payload:=proof::jsonb;
 if payload->>'userId' <> learner::text or payload->>'userId' is null then raise exception 'Proof owner mismatch' using errcode='42501'; end if;
 if (payload->>'expiresAt')::numeric < extract(epoch from pg_catalog.clock_timestamp())*1000 or (payload->>'expiresAt')::numeric > extract(epoch from pg_catalog.clock_timestamp())*1000+300000 then raise exception 'Expired proof' using errcode='42501'; end if;
 if payload->>'activityId' <> all(array['L1P1','L1P2','L2P1','L2P2','L3P1','L3P2','L4P101','L4P102','L4P103','L4P2','L5P1','L6P101','L6P102','L7P1','L8P1']) then raise exception 'Activity unavailable' using errcode='42501'; end if;
 select * into activity from public.activities where activity_id=payload->>'activityId' and is_active;
 if not found then raise exception 'Activity unavailable' using errcode='42501'; end if;
 -- Serialize every progress write for this learner, including child unlocking.
 perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(learner::text,0));
 select * into existing from public.learnerprogress where user_id=learner and activity_id=activity.activity_id;
 if payload->'attempt' is not null and exists(select 1 from public.executionattempts where attempt_id=(payload->'attempt'->>'id')::uuid and user_id=learner and activity_id=activity.activity_id) then
  return pg_catalog.jsonb_build_object('saved',true,'already_saved',true,'version',coalesce((existing.learning_evidence->>'version')::integer,0),'completed',existing.status='completed');
 end if;
 prior_version:=coalesce((existing.learning_evidence->>'version')::integer,0);
 if prior_version <> (payload->>'version')::integer then raise exception 'Concurrent progress update; reload and retry' using errcode='40001'; end if;
 select exists(select 1 from public.learnerprogress where user_id=learner and activity_id='L1P2' and status='completed') into is_historical_output;
 if activity.prerequisite_activity_id is not null and not exists(
  select 1 from public.learnerprogress p where p.user_id=learner and p.activity_id=activity.prerequisite_activity_id and p.status='completed'
 ) and not (activity.prerequisite_activity_id='L1P1' and is_historical_output) then raise exception 'Complete the prerequisite first' using errcode='42501'; end if;
 if activity.prerequisite_activity_id='L1P1' and not is_historical_output and not exists(
  select 1 from public.learnerprogress where user_id=learner and activity_id='L1P1' and learning_evidence->>'verified'='true'
 ) then raise exception 'Run the Level 1 Java activity first' using errcode='42501'; end if;
 if activity.activity_id='L7P1' and (select count(*) from public.learnerprogress where user_id=learner and activity_id in ('L6P101','L6P102') and status='completed')<>2 then raise exception 'Complete both conditional activities first' using errcode='42501'; end if;
 if pg_catalog.jsonb_typeof(payload->'events')<>'array' or pg_catalog.jsonb_array_length(payload->'events')>2000 then raise exception 'Invalid evidence' using errcode='22023'; end if;
 passed:=coalesce((payload->>'passed')::boolean,false);
 saved:=pg_catalog.jsonb_build_object('version',prior_version+1,'events',payload->'events','verified',coalesce((existing.learning_evidence->>'verified')::boolean,false) or passed);
 attempt:=payload->'attempt';
 if activity.activity_type='visual' and attempt is not null then raise exception 'Visual activities cannot create Java attempts' using errcode='22023'; end if;
 if activity.activity_type='code' and attempt is null then raise exception 'Genuine execution required' using errcode='22023'; end if;
 if attempt is not null then
  insert into public.executionattempts(attempt_id,user_id,activity_id,execution_status,error_type,execution_time_ms,passed_validation)
  values((attempt->>'id')::uuid,learner,activity.activity_id,attempt->>'status',attempt->>'errorType',(attempt->>'executionTimeMs')::integer,(attempt->>'passed')::boolean)
  on conflict(attempt_id) do nothing;
 end if;
 insert into public.learnerprogress(progress_id,user_id,activity_id,status,attempts_count,best_score,last_accessed_at,completed_at,learning_evidence)
 values(pg_catalog.gen_random_uuid(),learner,activity.activity_id,
  case when passed or existing.status='completed' then 'completed' else 'unlocked' end,
  coalesce(existing.attempts_count,0)+case when attempt is null then 0 else 1 end,
  case when passed then (activity.validation_rules->>'score')::numeric else existing.best_score end,
  pg_catalog.now(),case when passed then coalesce(existing.completed_at,pg_catalog.now()) else existing.completed_at end,saved)
 on conflict(user_id,activity_id) do update set
  status=excluded.status,attempts_count=excluded.attempts_count,best_score=greatest(public.learnerprogress.best_score,excluded.best_score),
  last_accessed_at=excluded.last_accessed_at,completed_at=excluded.completed_at,learning_evidence=excluded.learning_evidence;
 if passed then
  insert into public.learnerprogress(progress_id,user_id,activity_id,status,attempts_count,last_accessed_at)
  select pg_catalog.gen_random_uuid(),learner,a.activity_id,'unlocked',0,pg_catalog.now() from public.activities a
  where a.is_active and a.prerequisite_activity_id=activity.activity_id
   and (a.activity_id<>'L7P1' or (select count(*) from public.learnerprogress where user_id=learner and activity_id in ('L6P101','L6P102') and status='completed')=2)
   and (a.activity_id<>'L4P2' or (select count(*) from public.learnerprogress where user_id=learner and activity_id in ('L4P101','L4P102','L4P103') and status='completed')=3)
  on conflict(user_id,activity_id) do update set status=case when public.learnerprogress.status='locked' then 'unlocked' else public.learnerprogress.status end;
 end if;
 return pg_catalog.jsonb_build_object('saved',true,'version',prior_version+1,'completed',passed or existing.status='completed');
end $fn$;
revoke all on function hello_dunia_private.save_learning_proof(text,text) from public,anon;
grant execute on function hello_dunia_private.save_learning_proof(text,text) to authenticated;
create or replace function public.save_learning_proof(proof text, signature text)
returns jsonb language sql security invoker set search_path=''
as $fn$ select hello_dunia_private.save_learning_proof(proof,signature); $fn$;
revoke all on function public.save_learning_proof(text,text) from public,anon;
grant execute on function public.save_learning_proof(text,text) to authenticated;
commit;
