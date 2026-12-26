-- Extend existing signed execution persistence to the active L8P2 activity.
-- No table/schema, RLS, authentication, prerequisite or content changes.
DO $patch$
DECLARE
 definition text := pg_catalog.pg_get_functiondef('hello_dunia_private.save_learning_proof(text,text)'::regprocedure);
 old_list text := '''L7P2'',''L8P1''])';
 new_list text := '''L7P2'',''L8P1'',''L8P2''])';
BEGIN
 IF pg_catalog.strpos(definition,new_list)>0 THEN RETURN; END IF;
 IF pg_catalog.strpos(definition,old_list)=0 THEN RAISE EXCEPTION 'Unexpected progress function; inspect before changing it'; END IF;
 EXECUTE pg_catalog.replace(definition,old_list,new_list);
END $patch$;
