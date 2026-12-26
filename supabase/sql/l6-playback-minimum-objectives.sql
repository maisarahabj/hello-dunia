-- Lower the exploration minimum without deleting any saved learner evidence.
update public.activities
set validation_rules = (validation_rules - 'required_branches' - 'require_all_branches')
      || '{"required_missions":[{"id":"matching_branches","min_distinct_matching_branches":1},{"id":"default_branch","min_default_branches":1}],"require_all_missions":true}'::jsonb,
    task_steps = E'Choose a blue, green or yellow car and follow its route.\nFollow the current condition on the TV as the car moves.\nChoose any other colour to explore the default lane.\nFinish one matching branch and one default branch to unlock Switch. You may keep exploring.\nUse Pause and Play to pause or resume. Stop returns the car to the start; an unfinished run does not count.',
    task_desc = 'The first true condition selects a lane. Other colours use the default lane. Complete one matching branch and one default branch. Selecting a car starts the animation automatically; completed objectives stay saved.',
    game_config = jsonb_set(game_config, '{ui}', ((game_config->'ui') - 'activity_tabs') || '{"show_activity_tabs":false}'::jsonb)
      || '{"playback":{"autoplay_on_selection":true,"pause_freezes_checks":true,"stop_returns_to_start":true,"credit_on_arrival_only":true}}'::jsonb
where activity_id = 'L6P101';

update public.activities
set validation_rules = jsonb_set(validation_rules, '{required_missions}', '[{"id":"matching_cases","min_distinct_matching_cases":1},{"id":"default_case","min_default_cases":1}]'::jsonb),
    task_steps = E'Click an animal or object to start its animation.\nFollow the current case on the TV as it moves through the circuit.\nFinish at least one matching case and read its sound at the endpoint.\nChoose a value with no matching case and finish the default lane.\nOne matching case and one default case are enough to complete. You may keep exploring.\nUse Pause and Play to pause or resume. Stop returns the selection to the start; an unfinished run does not count.',
    task_desc = 'A matching case prints its sound. An unmatched value uses default and prints No matching case! Complete one match and one default; repeated matches alone do not complete the activity. Completed objectives stay saved.',
    game_config = jsonb_set(game_config, '{ui}', ((game_config->'ui') - 'activity_tabs') || '{"show_activity_tabs":false}'::jsonb)
      || '{"playback":{"autoplay_on_selection":true,"pause_freezes_checks":true,"stop_returns_to_start":true,"credit_on_arrival_only":true}}'::jsonb
where activity_id = 'L6P102';
