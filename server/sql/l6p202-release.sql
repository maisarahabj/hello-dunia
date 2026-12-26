update public.activities set
 is_active=true,
 game_config=jsonb_set(jsonb_set(game_config,'{implementation_status}','"implemented"'::jsonb),'{progression,live_prerequisite_change_deferred_until_phase2_ready}','false'::jsonb),
 validation_rules=jsonb_set(jsonb_set(validation_rules,'{implementation_status}','"implemented"'::jsonb),'{completion,live_prerequisite_change_deferred}','false'::jsonb)
where activity_id='L6P202';
update public.activities set prerequisite_activity_id='L6P202' where activity_id='L7P1';
update public.activities set game_config=jsonb_set(jsonb_set(
 game_config #- '{navigation,future_next_activity_id}' #- '{progression,future_next_activity_id}',
 '{navigation,next_activity_id}','"L6P202"'::jsonb),
 '{progression,next_activity_id}','"L6P202"'::jsonb)
where activity_id='L6P2';
update public.activities set game_config=jsonb_set(game_config,'{progression,level_requires_completed_activity_ids}','["L6P101","L6P102","L6P2","L6P202"]'::jsonb)
where activity_id in ('L6P101','L6P102');
update public.activities set game_config=jsonb_set(jsonb_set(
 game_config #- '{progression,next_level_activity_id}',
 '{progression,unlock_next_activity_id}','"L6P2"'::jsonb),
 '{progression,next_activity_id}','"L6P2"'::jsonb)
where activity_id='L6P102';
