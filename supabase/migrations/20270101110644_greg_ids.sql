-- Every user is identified by an ID, not an email. The app signs people in anonymously, which gives them
-- a permanent user id. An email can be linked to the same id later. Run after greg_app_sync.

-- A short ID people can read out, for example when asking for help. It identifies, it never grants access.
-- Leaves out I, L, O and U, which are easy to misread.
create function public.new_greg_id() returns text language sql volatile set search_path = '' as $$
  select string_agg(substr('0123456789ABCDEFGHJKMNPQRSTVWXYZ', (get_byte(b.bytes, p.at) & 31) + 1, 1) || case when p.n = 4 then '-' else '' end, '' order by p.n)
  from (select uuid_send(gen_random_uuid()) as bytes) b, unnest(array[0, 1, 2, 3, 4, 5, 9, 10]) with ordinality as p (at, n)
$$;
revoke execute on function public.new_greg_id() from public, anon, authenticated;
alter table public.profiles add column greg_id text not null unique default public.new_greg_id();

-- Keeps the profile's email right when someone links or changes one.
create function public.handle_user_email() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  update public.profiles set email = new.email where id = new.id;
  return new;
end $$;
revoke execute on function public.handle_user_email() from public, anon, authenticated;
create trigger on_auth_user_email_changed after update of email on auth.users
  for each row when (old.email is distinct from new.email) execute function public.handle_user_email();

-- Lets people delete their own account. Every row they own goes with it.
create function public.delete_my_account() returns void language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null then raise exception 'Not signed in.' using errcode = 'insufficient_privilege'; end if;
  delete from auth.users where id = auth.uid();
end $$;
revoke execute on function public.delete_my_account() from public, anon;
grant execute on function public.delete_my_account() to authenticated;
