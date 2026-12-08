-- Explicit, consent-based racer friendships. Existing reciprocal friends remain
-- accepted. Only the two involved racers can read a pending request.
create table public.racer_friend_requests (
  requester_id uuid not null references public.racer_profiles(id) on delete cascade,
  recipient_id uuid not null references public.racer_profiles(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (requester_id, recipient_id),
  check (requester_id <> recipient_id)
);
alter table public.racer_friend_requests enable row level security;
create policy "See own friend requests" on public.racer_friend_requests for select to authenticated
  using (requester_id = (select auth.uid()) or recipient_id = (select auth.uid()));
grant select on public.racer_friend_requests to authenticated;

-- The old instant-friend RPC must not bypass consent after this migration.
revoke execute on function public.add_racer_friend(text) from authenticated;

create or replace function public.request_racer_friend(target_username text) returns void
language plpgsql security definer set search_path = '' as $$
declare target uuid; me uuid := (select auth.uid());
begin
  if me is null then raise exception 'Sign in first'; end if;
  select id into target from public.racer_profiles where username = lower(trim(target_username));
  if target is null then raise exception 'Racer not found'; end if;
  if target = me then raise exception 'You cannot add yourself'; end if;
  if not exists(select 1 from public.racer_profiles where id = me) then raise exception 'Complete your profile first'; end if;
  if exists(select 1 from public.racer_friends where user_id = me and friend_id = target) then
    raise exception 'You are already friends';
  end if;
  if exists(select 1 from public.racer_friend_requests where requester_id = target and recipient_id = me) then
    raise exception 'They already sent you a request. Accept it in Friend Requests.';
  end if;
  insert into public.racer_friend_requests(requester_id,recipient_id) values(me,target)
    on conflict do nothing;
end $$;
revoke all on function public.request_racer_friend(text) from public;
grant execute on function public.request_racer_friend(text) to authenticated;

create or replace function public.accept_racer_friend_request(requester uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare me uuid := (select auth.uid()); removed uuid;
begin
  if me is null then raise exception 'Sign in first'; end if;
  delete from public.racer_friend_requests where requester_id = requester and recipient_id = me
    returning requester_id into removed;
  if removed is null then raise exception 'Friend request no longer exists'; end if;
  insert into public.racer_friends(user_id,friend_id) values(me,requester),(requester,me)
    on conflict do nothing;
end $$;
revoke all on function public.accept_racer_friend_request(uuid) from public;
grant execute on function public.accept_racer_friend_request(uuid) to authenticated;

create or replace function public.decline_racer_friend_request(requester uuid) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null then raise exception 'Sign in first'; end if;
  delete from public.racer_friend_requests
    where requester_id = requester and recipient_id = auth.uid();
end $$;
revoke all on function public.decline_racer_friend_request(uuid) from public;
grant execute on function public.decline_racer_friend_request(uuid) to authenticated;

create or replace function public.cancel_racer_friend_request(recipient uuid) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null then raise exception 'Sign in first'; end if;
  delete from public.racer_friend_requests
    where requester_id = auth.uid() and recipient_id = recipient;
end $$;
revoke all on function public.cancel_racer_friend_request(uuid) from public;
grant execute on function public.cancel_racer_friend_request(uuid) to authenticated;
