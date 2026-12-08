-- Multiplayer identity and mutual friendships. All writes require a signed-in user.
create table if not exists public.racer_profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  username text not null unique check (username ~ '^[a-z0-9_]{3,20}$'),
  display_name text not null check (char_length(display_name) between 1 and 10),
  abbreviation text not null check (abbreviation ~ '^[A-Z0-9]{3}$'),
  racing_number smallint not null check (racing_number between 1 and 99),
  avatar_url text,
  created_at timestamptz not null default now()
);
alter table public.racer_profiles enable row level security;
create policy "Profiles visible to signed in racers" on public.racer_profiles for select to authenticated using (true);
create policy "Create own profile" on public.racer_profiles for insert to authenticated with check (id = (select auth.uid()));
create policy "Edit own profile" on public.racer_profiles for update to authenticated using (id = (select auth.uid())) with check (id = (select auth.uid()));
create table if not exists public.racer_friends (
  user_id uuid not null references public.racer_profiles(id) on delete cascade,
  friend_id uuid not null references public.racer_profiles(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key(user_id,friend_id),
  check (user_id <> friend_id)
);
alter table public.racer_friends enable row level security;
create policy "Read own friends" on public.racer_friends for select to authenticated using (user_id = (select auth.uid()));
-- Add a reciprocal friendship atomically without exposing direct writes to the join table.
create or replace function public.add_racer_friend(target_username text) returns void
language plpgsql security definer set search_path = '' as $$
declare target_id uuid;
begin
  if auth.uid() is null then raise exception 'Sign in first'; end if;
  select id into target_id from public.racer_profiles where username = lower(trim(target_username));
  if target_id is null then raise exception 'Racer not found'; end if;
  if target_id = auth.uid() then raise exception 'You cannot add yourself'; end if;
  if not exists(select 1 from public.racer_profiles where id = auth.uid()) then raise exception 'Complete your profile first'; end if;
  insert into public.racer_friends(user_id,friend_id) values (auth.uid(),target_id),(target_id,auth.uid()) on conflict do nothing;
end $$;
revoke all on function public.add_racer_friend(text) from public;
grant execute on function public.add_racer_friend(text) to authenticated;
insert into storage.buckets (id,name,public,file_size_limit,allowed_mime_types) values ('racer-avatars','racer-avatars',true,2097152,array['image/jpeg','image/png','image/webp']) on conflict (id) do nothing;
create policy "Public avatar reads" on storage.objects for select to public using (bucket_id = 'racer-avatars');
create policy "Upload own avatar" on storage.objects for insert to authenticated with check (bucket_id = 'racer-avatars' and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy "Replace own avatar" on storage.objects for update to authenticated using (bucket_id = 'racer-avatars' and (storage.foldername(name))[1] = (select auth.uid())::text) with check (bucket_id = 'racer-avatars' and (storage.foldername(name))[1] = (select auth.uid())::text);
