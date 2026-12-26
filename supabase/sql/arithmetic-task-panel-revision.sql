begin;
update public.activities set task_steps=E'Choose INT, FLOAT or DOUBLE\nEnter any basic calculation with (+ - x or /) and press evaluate. Note how x becomes * in Java\nTry 3 + 2 x 4 then (3 + 2) x 4 to explore order of operation\nFeel free to explore more operations',
validation_rules=jsonb_set(validation_rules #- '{required_missions,2}', '{required_missions,1,required_evidence}', '["mixed_precedence_expression_without_parentheses","parenthesized_expression_that_changes_evaluation_order"]'::jsonb)
where activity_id='L4P101';
commit;
