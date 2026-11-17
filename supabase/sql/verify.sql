-- READ-ONLY checks for the existing remote Hello Dunia Supabase database.
select 'profiles' as entity, count(*) from public.profiles
union all select 'worlds', count(*) from public.worlds
union all select 'levels', count(*) from public.levels
union all select 'activities', count(*) from public.activities
union all select 'hints', count(*) from public.hints
union all select 'learnerprogress', count(*) from public.learnerprogress
union all select 'executionattempts', count(*) from public.executionattempts;

select activity_id, is_active from public.activities order by activity_id;
