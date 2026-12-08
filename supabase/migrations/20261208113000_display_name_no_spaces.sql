-- Preserve existing names while making the no-spaces rule apply to all racers.
-- Usernames and friend links are unchanged.
update public.racer_profiles
set display_name = regexp_replace(display_name, '[[:space:]]+', '_', 'g')
where display_name ~ '[[:space:]]';
alter table public.racer_profiles
add constraint racer_profiles_display_name_no_spaces check (display_name !~ '[[:space:]]');
