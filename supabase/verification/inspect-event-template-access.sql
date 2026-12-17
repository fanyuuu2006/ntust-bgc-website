-- Catalog only. Safe to run through the Management API's read-only endpoint.
select
  current_user as session_role,
  templates.oid is not null as table_present,
  templates.relrowsecurity as rls_enabled,
  (select count(*) from pg_policy where polrelid = templates.oid) as policy_count,
  (
    select jsonb_object_agg(role_name, jsonb_build_object(
      'select', has_table_privilege(role_name, templates.oid, 'SELECT'),
      'insert', has_table_privilege(role_name, templates.oid, 'INSERT'),
      'update', has_table_privilege(role_name, templates.oid, 'UPDATE'),
      'delete', has_table_privilege(role_name, templates.oid, 'DELETE')
    ))
    from unnest(array['anon', 'authenticated', 'service_role']) as roles(role_name)
  ) as grants,
  (
    select count(*)
    from pg_proc routine
    join pg_namespace schema on schema.oid = routine.pronamespace
    where schema.nspname = 'public'
      and routine.prosecdef
      and routine.prosrc ilike '%event_templates%'
  ) as related_definer_function_count
from (select to_regclass('public.event_templates') as table_oid) target
left join pg_class templates on templates.oid = target.table_oid;
