-- Remove both edges of a mutual friendship. The caller may only remove their own link.
create or replace function public.remove_racer_friend(target_friend uuid) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null then raise exception 'Sign in first'; end if;
  delete from public.racer_friends
  where (user_id = auth.uid() and friend_id = target_friend)
     or (user_id = target_friend and friend_id = auth.uid());
end $$;
revoke all on function public.remove_racer_friend(uuid) from public;
grant execute on function public.remove_racer_friend(uuid) to authenticated;
