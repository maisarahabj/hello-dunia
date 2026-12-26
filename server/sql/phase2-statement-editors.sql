begin;
update activities set starter_code='// Declare the five variables here, following Your Task.' where activity_id='L2P2';
update activities set starter_code='double calculatedHealth = 60.5;

// Declare and convert the health variable here.


// Keep these output statements.
System.out.println("originalHealth=" + calculatedHealth);
System.out.println("health=" + health);' where activity_id='L3P2';
update activities set starter_code='int ammo = 100;
boolean spacebarButton = true;

if (spacebarButton) {

    // Replace this loop for Steps 2 and 3
    for (int i = ammo; i > 0; i--) {
        ammo--;
        System.out.println(ammo);
    }
    // End of loop

}' where activity_id='L7P2';
update activities set
 game_config=jsonb_set(jsonb_set(game_config,'{editor}',coalesce(game_config->'editor','{}'::jsonb)||'{"source_format":"main_body","show_main_wrapper":false}'::jsonb),'{execution}',coalesce(game_config->'execution','{}'::jsonb)||'{"source_format":"main_body","wrap_snippet_in_main":true}'::jsonb),
 validation_rules=case when validation_rules is null then null else validation_rules||'{"learner_source_format":"main_body","require_visible_main_wrapper":false}'::jsonb end
 where phase=2 and activity_id<>'L1P2' and game_config is not null;
update activities set task_steps=replace(task_steps,'Inside main, declare','In the editor, declare'),task_steps_json=replace(task_steps_json::text,'Inside main, declare','In the editor, declare')::jsonb where activity_id='L2P2';
commit;
