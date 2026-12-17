\set ON_ERROR_STOP on

do $$
declare
  missing text;
  template_privilege text;
begin
  select string_agg(name, ', ' order by name) into missing
  from (values
    ('public.users'), ('public.user_profiles'), ('public.academic_years'),
    ('public.memberships'), ('public.membership_register_keys'),
    ('public.officer_positions'), ('public.board_games'),
    ('public.board_game_borrowings'), ('public.board_game_reviews'),
    ('public.events'), ('public.event_templates'), ('public.event_attendances'), ('public.sessions'),
    ('public.password_recovery_tokens')
  ) required(name)
  where to_regclass(name) is null;
  if missing is not null then raise exception 'Missing required tables: %', missing; end if;

  if not exists (
    select 1 from pg_class c join pg_namespace n on n.oid=c.relnamespace
    where n.nspname='public' and c.relname='membership_register_keys'
      and c.relrowsecurity and not c.relforcerowsecurity
  ) then raise exception 'membership_register_keys RLS invariant missing'; end if;

  if not exists (
    select 1 from pg_class c join pg_namespace n on n.oid=c.relnamespace
    where n.nspname='public' and c.relname='password_recovery_tokens'
      and c.relrowsecurity and not c.relforcerowsecurity
  ) then raise exception 'password_recovery_tokens RLS invariant missing'; end if;

  if exists (
    select 1 from pg_policies
    where schemaname='public' and tablename='password_recovery_tokens'
  ) then raise exception 'password_recovery_tokens must not expose browser RLS policies'; end if;

  if exists (select 1 from pg_policies where schemaname='public' and tablename='membership_register_keys') then
    raise exception 'membership_register_keys must not expose browser RLS policies';
  end if;

  if not (select relrowsecurity from pg_class where oid = 'public.event_templates'::regclass)
     or exists (select 1 from pg_policies where schemaname = 'public' and tablename = 'event_templates') then
    raise exception 'event_templates must be restricted to server operations';
  end if;

  foreach template_privilege in array array['SELECT', 'INSERT', 'UPDATE', 'DELETE'] loop
    if has_table_privilege('anon', 'public.event_templates', template_privilege)
       or has_table_privilege('authenticated', 'public.event_templates', template_privilege)
       or not has_table_privilege('service_role', 'public.event_templates', template_privilege) then
      raise exception 'Unexpected event_templates % privileges', template_privilege;
    end if;
  end loop;

  if to_regprocedure('public.claim_membership_register_key(text,uuid)') is null
     or to_regprocedure('public.generate_membership_register_keys(uuid,integer,text,uuid)') is null
     or to_regprocedure('public.revoke_membership_register_keys(uuid[])') is null then
    raise exception 'Required register-key RPC missing';
  end if;

  if to_regprocedure('public.update_event_attendances_status(uuid,jsonb,public.attendance_status)') is null
     or to_regprocedure('public.delete_event_attendances(uuid,jsonb)') is null then
    raise exception 'Required attendance batch RPC missing';
  end if;

  if to_regprocedure('public.update_admin_memberships_status(jsonb,public.merbership_status)') is null then
    raise exception 'Required membership batch RPC missing';
  end if;

  if to_regprocedure('public.manage_admin_board_game_borrowings(uuid,jsonb,text,timestamp with time zone)') is null then
    raise exception 'Required borrowing batch RPC missing';
  end if;

  if to_regprocedure('public.issue_password_recovery_token(uuid,text,timestamp with time zone)') is null
     or to_regprocedure('public.activate_password_recovery_token(text)') is null
     or to_regprocedure('public.inspect_password_recovery_token(text)') is null
     or to_regprocedure('public.consume_password_recovery_token(text,text)') is null then
    raise exception 'Required password recovery RPC missing';
  end if;

  if not has_function_privilege('service_role', 'public.consume_password_recovery_token(text,text)', 'EXECUTE')
     or has_function_privilege('anon', 'public.consume_password_recovery_token(text,text)', 'EXECUTE')
     or has_function_privilege('authenticated', 'public.consume_password_recovery_token(text,text)', 'EXECUTE') then
    raise exception 'Password recovery RPC execute ACL invariant missing';
  end if;

  if not has_function_privilege('service_role', 'public.claim_membership_register_key(text,uuid)', 'EXECUTE')
     or has_function_privilege('anon', 'public.claim_membership_register_key(text,uuid)', 'EXECUTE')
     or not has_function_privilege('service_role', 'public.revoke_membership_register_keys(uuid[])', 'EXECUTE')
     or has_function_privilege('anon', 'public.revoke_membership_register_keys(uuid[])', 'EXECUTE')
     or has_function_privilege('authenticated', 'public.revoke_membership_register_keys(uuid[])', 'EXECUTE') then
    raise exception 'Register-key RPC execute ACL invariant missing';
  end if;

  if not has_function_privilege('service_role', 'public.update_event_attendances_status(uuid,jsonb,public.attendance_status)', 'EXECUTE')
     or has_function_privilege('anon', 'public.update_event_attendances_status(uuid,jsonb,public.attendance_status)', 'EXECUTE')
     or has_function_privilege('authenticated', 'public.update_event_attendances_status(uuid,jsonb,public.attendance_status)', 'EXECUTE')
     or not has_function_privilege('service_role', 'public.delete_event_attendances(uuid,jsonb)', 'EXECUTE')
     or has_function_privilege('anon', 'public.delete_event_attendances(uuid,jsonb)', 'EXECUTE')
     or has_function_privilege('authenticated', 'public.delete_event_attendances(uuid,jsonb)', 'EXECUTE') then
    raise exception 'Attendance batch RPC privilege invariant missing';
  end if;

  if not has_function_privilege('service_role', 'public.update_admin_memberships_status(jsonb,public.merbership_status)', 'EXECUTE')
     or has_function_privilege('anon', 'public.update_admin_memberships_status(jsonb,public.merbership_status)', 'EXECUTE')
     or has_function_privilege('authenticated', 'public.update_admin_memberships_status(jsonb,public.merbership_status)', 'EXECUTE') then
    raise exception 'Membership batch RPC privilege invariant missing';
  end if;

  if not has_function_privilege('service_role', 'public.manage_admin_board_game_borrowings(uuid,jsonb,text,timestamp with time zone)', 'EXECUTE')
     or has_function_privilege('anon', 'public.manage_admin_board_game_borrowings(uuid,jsonb,text,timestamp with time zone)', 'EXECUTE')
     or has_function_privilege('authenticated', 'public.manage_admin_board_game_borrowings(uuid,jsonb,text,timestamp with time zone)', 'EXECUTE') then
    raise exception 'Borrowing batch RPC privilege invariant missing';
  end if;

  if to_regclass('public.board_games_with_statistics') is null
     or to_regclass('public.board_game_popularity_statistics') is null
     or to_regclass('public.board_game_rankings') is null
     or to_regclass('public.board_game_review_rankings') is null
     or to_regclass('public.board_game_review_statistics') is null then
    raise exception 'Required statistics view missing';
  end if;

  if not exists (select 1 from pg_type t join pg_namespace n on n.oid=t.typnamespace where n.nspname='public' and t.typname='membership_register_key_status') then
    raise exception 'Required enum missing';
  end if;

  if (select count(*) from storage.buckets where id in ('avatars','rich-content-images','board-game-images')) <> 3 then
    raise exception 'Required Storage bucket declarations missing';
  end if;

  if exists (
    select 1 from storage.buckets
    where (id='avatars' and (not public or file_size_limit<>2097152 or allowed_mime_types<>array['image/jpeg','image/png','image/webp']))
       or (id in ('rich-content-images','board-game-images') and (not public or file_size_limit<>4194304 or allowed_mime_types<>array['image/jpeg','image/png','image/webp']))
  ) then raise exception 'Storage bucket configuration mismatch'; end if;
end $$;

do $$
declare signature text;
begin
  if to_regclass('public.board_game_purchase_suggestions') is null then
    raise exception 'Purchase suggestion table missing';
  end if;
  if not (select relrowsecurity from pg_class where oid='public.board_game_purchase_suggestions'::regclass)
    or has_table_privilege('anon','public.board_game_purchase_suggestions','SELECT')
    or has_table_privilege('authenticated','public.board_game_purchase_suggestions','SELECT')
    or has_table_privilege('service_role','public.board_game_purchase_suggestions','INSERT')
    or has_table_privilege('service_role','public.board_game_purchase_suggestions','UPDATE')
    or has_table_privilege('service_role','public.board_game_purchase_suggestions','DELETE') then
    raise exception 'Purchase suggestion table ACL invariant missing';
  end if;
  foreach signature in array array[
    'public.submit_board_game_purchase_suggestion(uuid,uuid,text,text,text)',
    'public.manage_board_game_purchase_suggestion(uuid,uuid,integer,text)',
    'public.read_board_game_purchase_notice(uuid,uuid,integer)'
  ] loop
    if to_regprocedure(signature) is null then raise exception 'Purchase suggestion RPC missing'; end if;
    if not has_function_privilege('service_role',signature,'EXECUTE')
      or has_function_privilege('anon',signature,'EXECUTE')
      or has_function_privilege('authenticated',signature,'EXECUTE') then
      raise exception 'Purchase suggestion RPC ACL invariant missing';
    end if;
  end loop;
end $$;

select version, name
from supabase_migrations.schema_migrations
order by version desc
limit 1;
