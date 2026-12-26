-- Ordered lane visits are a teaching animation; Java switch selects a case directly.
update public.activities set
 game_config=jsonb_set(game_config,'{routing,visual_checks_in_order}','true'::jsonb),
 task_steps_json=jsonb_set(task_steps_json,'{1,content,0,text}',to_jsonb('Watch the car check blue, then green, then yellow, and finally default if none match. Follow the highlighted case in the pseudocode panel.'::text)),
 task_steps=replace(task_steps,'Watch the pseudocode highlight the matching case.','Watch the car check blue, then green, then yellow, and finally default if none match. Follow the highlighted case in the pseudocode panel.'),
 learn_content=jsonb_set(learn_content,'{4,text}',to_jsonb('The animation visits blue, green, yellow and default in order as a teaching visualisation, stopping at the matching lane. Java selects a matching switch case directly; the visual journey does not represent Java evaluating earlier Boolean conditions.'::text))
where activity_id='L6P102';
