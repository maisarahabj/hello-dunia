-- Level 1 now needs one printed message instead of two. Content only: no schema or learner data changes.
-- Apply together with the matching backend and frontend release.
begin;

update public.activities set
  task_goal = 'Make your avatar speak by displaying a message using Java.',
  task_steps = E'Find the main method in the code editor.\nInside its braces, write a System.out.println() statement with your own message in double quotes.\nPress RUN and compare the console with the avatar’s speech bubble.\nOnce your message appears after a successful run, select NEXT.',
  task_desc = 'You only need one message, and you can choose any words. Blank lines do not count.',
  task_steps_json = jsonb_build_array(
    jsonb_build_object('type','step','number',1,'content',jsonb_build_array(jsonb_build_object('type','paragraph','text','Find the main method in the code editor.'))),
    jsonb_build_object('type','step','number',2,'content',jsonb_build_array(jsonb_build_object('type','paragraph','text','Inside its braces, write a System.out.println() statement with your own message in double quotes.'))),
    jsonb_build_object('type','step','number',3,'content',jsonb_build_array(jsonb_build_object('type','paragraph','text','Press RUN and compare the console with the avatar’s speech bubble.'))),
    jsonb_build_object('type','step','number',4,'content',jsonb_build_array(jsonb_build_object('type','paragraph','text','Once your message appears after a successful run, select NEXT.')))
  ),
  task_desc_json = jsonb_build_array(jsonb_build_object('type','paragraph','text','You only need one message, and you can choose any words. Blank lines do not count.')),
  validation_rules = jsonb_set(validation_rules::jsonb, '{min_nonempty_lines}', '1')
where activity_id = 'L1P1';

update public.hints set
  hint_text = 'Read the console after RUN. You need at least one non-empty output line in a successful run; the wording is up to you.'
where hint_id = 'H_L1P1_3' and activity_id = 'L1P1';

commit;
