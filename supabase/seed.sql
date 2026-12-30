-- Local test data only. One account per role: <role>@warehouse.test, password "warehouse-local".
do $$
declare
  r public.app_role;
  new_id uuid;
begin
  foreach r in array enum_range(null::public.app_role) loop
    new_id := gen_random_uuid();
    insert into auth.users (
      instance_id, id, aud, role, email, encrypted_password, email_confirmed_at,
      raw_app_meta_data, raw_user_meta_data, created_at, updated_at,
      confirmation_token, recovery_token, email_change, email_change_token_new
    ) values (
      '00000000-0000-0000-0000-000000000000', new_id, 'authenticated', 'authenticated',
      r || '@warehouse.test', extensions.crypt('warehouse-local', extensions.gen_salt('bf')), now(),
      '{"provider": "email", "providers": ["email"]}', jsonb_build_object('full_name', 'Test ' || r), now(), now(),
      '', '', '', ''
    );
    insert into auth.identities (id, user_id, provider_id, provider, identity_data, last_sign_in_at, created_at, updated_at)
    values (gen_random_uuid(), new_id, new_id::text, 'email',
      jsonb_build_object('sub', new_id::text, 'email', r || '@warehouse.test', 'email_verified', true), now(), now(), now());
    insert into public.user_roles (user_id, role) values (new_id, r);
  end loop;
end;
$$;
