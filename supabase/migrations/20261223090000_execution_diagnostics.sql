-- PREPARED, NOT APPLIED. Adds private debugging history to executionattempts.
--   submitted_code: the exact code that ran; attempts cannot be explained without it.
--   details: stage results, output, raw and simplified diagnostics, memory use.
-- Both are nullable, so existing rows are untouched. The existing "Learner read
-- own attempts" policy also covers them. Only the signed save function can write.
do $diagnostics$
declare
 definition text := pg_get_functiondef('hello_dunia_private.save_learning_proof(text,text)'::regprocedure);
 old_columns constant text := 'execution_time_ms,passed_validation)';
 old_values constant text := '(attempt->>''passed'')::boolean)';
begin
 alter table public.executionattempts add column if not exists submitted_code text;
 alter table public.executionattempts add column if not exists details jsonb;
 if position('submitted_code' in definition) > 0 then return; end if;
 if position(old_columns in definition) = 0 or position(old_values in definition) = 0 then raise exception 'Unexpected save function; review it before adding diagnostics'; end if;
 execute replace(replace(definition,
  old_columns, 'execution_time_ms,passed_validation,submitted_code,details)'),
  old_values, '(attempt->>''passed'')::boolean,attempt->>''submittedCode'',attempt->''details'')');
end $diagnostics$;
