-- Preserve the existing signed-proof implementation and extend only its ID allowlist.
do $release$
declare definition text; updated text;
begin
 select pg_get_functiondef('hello_dunia_private.save_learning_proof(text,text)'::regprocedure) into definition;
 if position('''L5P2''' in definition) = 0 then
  updated := replace(definition, '''L5P1'',''L6P101''', '''L5P1'',''L5P2'',''L6P101''');
  if updated = definition then raise exception 'Progress allowlist changed; inspect before releasing L5P2'; end if;
  execute updated;
 end if;
end $release$;

update public.activities
set is_active = true,
    starter_code = 'boolean hasWeapon = false;',
    game_config = jsonb_set(jsonb_set(game_config, '{implementation_status}', '"implemented"'::jsonb), '{player,sprite_assets}',
      '{"standing":"/assets/shared/characters/avatar/front.png","sitting":"/assets/shared/characters/avatar/sit.png","lying_down":"/assets/shared/characters/avatar/sleep.png","equipped":"/assets/shared/characters/avatar/gun/front_gun.png"}'::jsonb),
    validation_rules = jsonb_set(validation_rules, '{implementation_status}', '"implemented"'::jsonb)
where activity_id = 'L5P2';
