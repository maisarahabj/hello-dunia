-- PREPARED, NOT APPLIED. Dunia Assist conversations and assistance history.
-- Adds two tables and one signed save function; changes no existing object.
-- Requires hello_dunia_private.progress_signing_config (phase1-progress.sql).
begin;

create table public.assistmessages (
 message_no bigint generated always as identity primary key,
 user_id uuid not null references public.profiles(user_id) on delete cascade,
 activity_id text not null references public.activities(activity_id) on delete restrict,
 request_id uuid not null,
 role text not null check (role in ('learner','assistant')),
 content text not null check (length(content) between 1 and 6000),
 created_at timestamptz not null default now(),
 unique (user_id, request_id, role)
);
create index assistmessages_conversation on public.assistmessages(user_id, activity_id, message_no desc);

-- One row per reply or opened hint: scaffolding, usage caps and evaluation.
-- Holds no message text or source code.
create table public.assistevents (
 event_no bigint generated always as identity primary key,
 user_id uuid not null references public.profiles(user_id) on delete cascade,
 activity_id text not null references public.activities(activity_id) on delete restrict,
 request_id uuid not null,
 kind text not null check (kind in ('reply','hint')),
 phase smallint,
 request_category text,
 assistance_level smallint check (assistance_level between 1 and 3),
 problem_key text check (length(problem_key) <= 200),
 error_category text,
 attempt_id uuid references public.executionattempts(attempt_id) on delete set null,
 hint_id text references public.hints(hint_id) on delete set null,
 model text,
 input_tokens integer,
 output_tokens integer,
 latency_ms integer,
 validation_outcome text,
 rejections text[] not null default '{}',
 blocked_solution_request boolean not null default false,
 fallback text,
 created_at timestamptz not null default now(),
 unique (user_id, request_id)
);
create index assistevents_history on public.assistevents(user_id, activity_id, event_no desc);
create index assistevents_usage on public.assistevents(user_id, created_at) where kind = 'reply';
create index assistevents_attempt on public.assistevents(attempt_id);
create unique index assistevents_hint_once on public.assistevents(user_id, activity_id, hint_id) where kind = 'hint';

alter table public.assistmessages enable row level security;
alter table public.assistevents enable row level security;
-- New public tables are granted to everyone by default in this project.
revoke all on public.assistmessages, public.assistevents from public, anon, authenticated;
grant select on public.assistmessages to authenticated;
-- Evaluation-only columns (tokens, latency, rejections...) stay private.
grant select (event_no,user_id,activity_id,kind,request_category,assistance_level,problem_key,attempt_id,hint_id,fallback,model,validation_outcome,created_at) on public.assistevents to authenticated;
create policy "Learner read own assist messages" on public.assistmessages for select to authenticated using ((select auth.uid()) = user_id);
create policy "Learner read own assist events" on public.assistevents for select to authenticated using ((select auth.uid()) = user_id);

create function hello_dunia_private.save_assist_turn(proof text, signature text)
returns jsonb language plpgsql security definer set search_path='' as $fn$
declare
 learner uuid := auth.uid();
 secret_key text;
 payload jsonb;
 event jsonb;
 activity text;
 request uuid;
 now_ms numeric := extract(epoch from pg_catalog.clock_timestamp())*1000;
begin
 if learner is null then raise exception 'Sign in required' using errcode='42501'; end if;
 if proof is null or pg_catalog.octet_length(proof)>65536 or signature is null or signature !~ '^[0-9a-f]{64}$' then raise exception 'Invalid proof' using errcode='22023'; end if;
 select secret into secret_key from hello_dunia_private.progress_signing_config where id=true;
 if secret_key is null or signature <> pg_catalog.encode(extensions.hmac('assist:'||proof,secret_key,'sha256'),'hex') then raise exception 'Invalid proof signature' using errcode='42501'; end if;
 payload:=proof::jsonb;
 if payload->>'userId' is distinct from learner::text then raise exception 'Proof owner mismatch' using errcode='42501'; end if;
 if payload->>'expiresAt' is null or (payload->>'expiresAt')::numeric < now_ms or (payload->>'expiresAt')::numeric > now_ms+300000 then raise exception 'Expired proof' using errcode='42501'; end if;
 select a.activity_id into activity from public.activities a where a.activity_id=payload->>'activityId' and a.is_active;
 if activity is null then raise exception 'Activity unavailable' using errcode='42501'; end if;
 event:=payload->'event'; request:=(payload->>'requestId')::uuid;
 insert into public.assistevents(user_id,activity_id,request_id,kind,phase,request_category,assistance_level,problem_key,error_category,attempt_id,hint_id,model,input_tokens,output_tokens,latency_ms,validation_outcome,rejections,blocked_solution_request,fallback)
 values(learner,activity,request,event->>'kind',(event->>'phase')::smallint,event->>'request_category',(event->>'assistance_level')::smallint,event->>'problem_key',event->>'error_category',
  (select t.attempt_id from public.executionattempts t where t.attempt_id=(event->>'attempt_id')::uuid and t.user_id=learner),
  (select h.hint_id from public.hints h where h.hint_id=event->>'hint_id' and h.activity_id=activity),
  event->>'model',(event->>'input_tokens')::integer,(event->>'output_tokens')::integer,(event->>'latency_ms')::integer,event->>'validation_outcome',
  array(select pg_catalog.jsonb_array_elements_text(coalesce(event->'rejections','[]'::jsonb))),coalesce((event->>'blocked_solution_request')::boolean,false),event->>'fallback')
 on conflict do nothing;
 -- A repeated request or an already recorded hint changes nothing.
 if found and payload->>'learner' is not null then
  insert into public.assistmessages(user_id,activity_id,request_id,role,content)
  values(learner,activity,request,'learner',payload->>'learner'),(learner,activity,request,'assistant',payload->>'assistant');
 end if;
 return pg_catalog.jsonb_build_object('saved',true);
end $fn$;
revoke all on function hello_dunia_private.save_assist_turn(text,text) from public, anon;
grant execute on function hello_dunia_private.save_assist_turn(text,text) to authenticated;

create function public.save_assist_turn(proof text, signature text)
returns jsonb language sql security invoker set search_path=''
as $fn$ select hello_dunia_private.save_assist_turn(proof,signature); $fn$;
revoke all on function public.save_assist_turn(text,text) from public, anon;
grant execute on function public.save_assist_turn(text,text) to authenticated;
commit;
