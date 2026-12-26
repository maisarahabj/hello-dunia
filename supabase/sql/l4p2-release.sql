-- L4P2 release. Changes one entry in the save function's allowed list, then
-- activates L4P2 and places it between Logical (L4P103) and Booleans (L5P1).
-- Patches the live function in place because it has drifted from
-- phase1-progress.sql. No learner progress, content or hints are changed.
do $release$
declare
 definition text := pg_get_functiondef('hello_dunia_private.save_learning_proof(text,text)'::regprocedure);
 changed integer;
begin
 if position('''L4P2'',''L5P1''' in definition) = 0 then
  if position('''L4P103'',''L5P1''' in definition) = 0 then raise exception 'Unexpected save function; review it before releasing L4P2'; end if;
  execute replace(definition, '''L4P103'',''L5P1''', '''L4P103'',''L4P2'',''L5P1''');
 end if;
 update public.activities set is_active = true where activity_id = 'L4P2' and prerequisite_activity_id = 'L4P103';
 get diagnostics changed = row_count;
 if changed <> 1 then raise exception 'L4P2 was not found as expected'; end if;
 update public.activities set prerequisite_activity_id = 'L4P2' where activity_id = 'L5P1' and prerequisite_activity_id in ('L4P103', 'L4P2');
 get diagnostics changed = row_count;
 if changed <> 1 then raise exception 'L5P1 was not found as expected'; end if;
end $release$;
