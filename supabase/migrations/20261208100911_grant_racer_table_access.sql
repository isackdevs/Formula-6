-- RLS policies do not grant SQL privileges. PostgREST still needs the
-- authenticated role's table grants; anonymous visitors retain no access.
grant select, insert, update on table public.racer_profiles to authenticated;
grant select on table public.racer_friends to authenticated;
