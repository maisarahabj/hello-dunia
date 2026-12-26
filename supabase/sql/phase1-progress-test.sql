-- Live integration verification. Every fixture, evidence write and unlock is
-- rolled back. No Java executionattempts are inserted. Run as database owner.
begin;
create temporary table hd_progress_checks(name text,passed boolean);
create temporary table hd_progress_proofs as
select p.user_id,coalesce((lp.learning_evidence->>'version')::integer,0) as before_version,
 jsonb_build_object('userId',p.user_id,'activityId','L5P1','version',coalesce((lp.learning_evidence->>'version')::integer,0),
  'events',jsonb_build_array(jsonb_build_object('kind','boolean','value',true),jsonb_build_object('kind','boolean','value',false)),
  'passed',true,'expiresAt',extract(epoch from clock_timestamp())*1000+120000)::text as proof,
 ''::text as signature,''::text as followup_proof,''::text as followup_signature
from public.profiles p left join public.learnerprogress lp on lp.user_id=p.user_id and lp.activity_id='L5P1' limit 1;
update hd_progress_proofs set
 signature=encode(extensions.hmac(proof,(select secret from hello_dunia_private.progress_signing_config where id),'sha256'),'hex'),
 followup_proof=(proof::jsonb || jsonb_build_object('passed',false,'version',before_version+1))::text;
update hd_progress_proofs set followup_signature=encode(extensions.hmac(followup_proof,(select secret from hello_dunia_private.progress_signing_config where id),'sha256'),'hex');
insert into public.learnerprogress(progress_id,user_id,activity_id,status,attempts_count)
select gen_random_uuid(),user_id,'L4P103','completed',0 from hd_progress_proofs
on conflict(user_id,activity_id) do update set status='completed';
grant select on hd_progress_proofs to authenticated;
grant select,insert on hd_progress_checks to authenticated;
set local role authenticated;
select set_config('request.jwt.claim.sub',(select user_id::text from hd_progress_proofs),true);
do $test$
declare before_attempts integer; after_attempts integer; receipt jsonb; denied boolean:=false;
begin
 select count(*) into before_attempts from public.executionattempts;
 select public.save_learning_proof(proof,signature) into receipt from hd_progress_proofs;
 insert into hd_progress_checks values('signed visual progress saves atomically',receipt->>'saved'='true');
 insert into hd_progress_checks select 'completion persists',status='completed' and learning_evidence->>'verified'='true' and jsonb_array_length(learning_evidence->'events')=2 from public.learnerprogress where user_id=auth.uid() and activity_id='L5P1';
 insert into hd_progress_checks select 'next activity unlocked',status in ('unlocked','completed') from public.learnerprogress where user_id=auth.uid() and activity_id='L6P101';
 begin
  perform public.save_learning_proof((select proof from hd_progress_proofs),(select signature from hd_progress_proofs));
  insert into hd_progress_checks values('stale proof rejected',false);
 exception when serialization_failure then insert into hd_progress_checks values('stale proof rejected',true); end;
 begin
  perform public.save_learning_proof((select proof from hd_progress_proofs),repeat('0',64));
  insert into hd_progress_checks values('forged proof rejected',false);
 exception when insufficient_privilege then insert into hd_progress_checks values('forged proof rejected',true); end;
 begin perform secret from hello_dunia_private.progress_signing_config;
 exception when insufficient_privilege then denied:=true; end;
 insert into hd_progress_checks values('learner cannot read signing key',denied);
 select public.save_learning_proof(followup_proof,followup_signature) into receipt from hd_progress_proofs;
 insert into hd_progress_checks select 'later incomplete interaction preserves completion',status='completed' and learning_evidence->>'verified'='true' from public.learnerprogress where user_id=auth.uid() and activity_id='L5P1';
 select count(*) into after_attempts from public.executionattempts;
 insert into hd_progress_checks values('visual interaction creates no execution attempts',before_attempts=after_attempts);
end $test$;
select * from hd_progress_checks;
rollback;
