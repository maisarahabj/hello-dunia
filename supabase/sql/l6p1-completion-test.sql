-- Run as the database owner. All temporary fixture changes are rolled back.
-- Does not create users or execution attempts and never commits test progress.
begin;
do $test$
declare
 learner uuid;
 result jsonb;
 first_time timestamptz;
 first_count integer;
begin
 select user_id into learner from public.profiles limit 1;
 if learner is null then raise exception 'An existing development profile is needed'; end if;
 perform set_config('request.jwt.claim.sub','',true);
 begin
  perform public.complete_l6p1(array['blue','green','yellow','red']);
  raise exception 'Anonymous completion unexpectedly accepted';
 exception when insufficient_privilege then null;
 end;
 perform set_config('request.jwt.claim.sub',learner::text,true);
 update public.learnerprogress set status='locked',completed_at=null where user_id=learner and activity_id in ('L5P2','L6P1');
 begin
  perform public.complete_l6p1(array['blue','green','yellow','red']);
  raise exception 'Locked prerequisite unexpectedly accepted';
 exception when insufficient_privilege then null;
 end;
 update public.learnerprogress set status='completed' where user_id=learner and activity_id='L5P2';
 begin
  perform public.complete_l6p1(array['blue','green','red','purple']);
  raise exception 'Missing yellow branch unexpectedly accepted';
 exception when invalid_parameter_value then null;
 end;
 result:=public.complete_l6p1(array['blue','green','yellow','purple']);
 if result->>'completed'<>'true' or result->>'score'<>'100' then raise exception 'Unexpected completion response: %',result; end if;
 select completed_at,attempts_count into first_time,first_count from public.learnerprogress where user_id=learner and activity_id='L6P1';
 result:=public.complete_l6p1(array['blue','green','yellow','red']);
 if result->>'already_completed'<>'true' or not exists (
  select 1 from public.learnerprogress where user_id=learner and activity_id='L6P1' and completed_at=first_time and attempts_count=first_count
 ) then raise exception 'Repeated completion changed progress'; end if;
end $test$;
rollback;
