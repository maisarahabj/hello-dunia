-- Extend the existing signed progress RPC only for verified L6P2 observations.
-- Existing activity content, tables, permissions and prerequisite rules remain intact.
do $migration$
declare source text;
begin
 select pg_catalog.pg_get_functiondef(p.oid) into source
 from pg_catalog.pg_proc p join pg_catalog.pg_namespace n on n.oid=p.pronamespace
 where n.nspname='hello_dunia_private' and p.proname='save_learning_proof'
 and pg_catalog.pg_get_function_identity_arguments(p.oid)='proof text, signature text';
 if source is null or pg_catalog.strpos(source,'''L6P101'',''L6P102'',''L7P1''')=0
 or pg_catalog.strpos(source,'if activity.activity_type=''code'' and attempt is null then raise exception ''Genuine execution required'' using errcode=''22023''; end if;')=0
 then raise exception 'Unexpected progress function; inspect before updating'; end if;
 source:=pg_catalog.replace(source,'''L6P101'',''L6P102'',''L7P1''','''L6P101'',''L6P102'',''L6P2'',''L7P1''');
 source:=pg_catalog.replace(source,
 'if activity.activity_type=''code'' and attempt is null then raise exception ''Genuine execution required'' using errcode=''22023''; end if;',
 $replacement$if activity.activity_type='code' and attempt is null then
  if activity.activity_id <> 'L6P2' or not exists(
   select 1 from pg_catalog.jsonb_array_elements(coalesce(existing.learning_evidence->'events','[]'::jsonb)) e
   where e->>'kind'='movement_configuration'
     and payload->'events' @> pg_catalog.jsonb_build_array(e)
  ) then raise exception 'Genuine execution required' using errcode='22023'; end if;
 end if;$replacement$);
 execute source;
end $migration$;
