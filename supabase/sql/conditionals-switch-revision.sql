-- Data-only revision for the two Phase 1 activities. Preserve learner progress.
update public.activities
set title = 'If Else Statements',
    game_config = game_config
      || jsonb_build_object(
        'tv', (game_config->'tv') || jsonb_build_object(
          'language', 'pseudocode',
          'code_template', E'if (car == blue)\n    car.enter;\nelse if (car == green)\n    car.enter;\nelse if (car == yellow)\n    car.enter;\nelse\n    car.enter;',
          'display', 'current_check_snippet',
          'show_full_code', false,
          'allow_enlarge', false),
        'animation', (game_config->'animation') || jsonb_build_object(
          'failed_check_pause_ms', 1500,
          'highlight_active_route', false,
          'trail', false),
        'implementation_status', 'implemented'),
    learn_content = jsonb_set(learn_content, '{4,text}', to_jsonb('The TV previews the current check using short pseudocode. A dimmed enter instruction means the condition failed. Only the first matching branch runs; later branches are skipped. In Java, compare String contents with .equals().'::text)),
    validation_rules = validation_rules || '{"implementation_status":"implemented"}'::jsonb
where activity_id = 'L6P101';

update public.activities
set game_config = game_config
      || jsonb_build_object(
        'tv', (game_config->'tv') || jsonb_build_object(
          'language', 'pseudocode',
          'code_template', E'switch (animal)\n    case cat:\n        say "Meow!";\n        break;\n    case eagle:\n        say "Screech!";\n        break;\n    case duck:\n        say "Quack!";\n        break;\n    case dog:\n        say "Woof!";\n        break;\n    default:\n        say "No matching case!";',
          'display', 'current_case_snippet',
          'show_full_code', false,
          'allow_enlarge', false),
        'animation', (game_config->'animation') || jsonb_build_object(
          'failed_check_pause_ms', 1500,
          'highlight_active_route', false,
          'trail', false),
        'implementation_status', 'implemented'),
    validation_rules = validation_rules || '{"implementation_status":"implemented"}'::jsonb
where activity_id = 'L6P102';

update public.activities
set game_config = jsonb_set(game_config, '{ui,next_button_label}', '"NEXT"'::jsonb)
where activity_id = 'L5P1';
