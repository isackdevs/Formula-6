// Catch regressions that locked a new Google user inside an undismissable popup
// or made RLS-protected tables unreadable despite their policies.
import assert from 'node:assert/strict';
import fs from 'node:fs';
const jsx=fs.readFileSync('src/Multiplayer.jsx','utf8');
const css=fs.readFileSync('src/multiplayer.css','utf8');
const grants=fs.readFileSync('supabase/migrations/20261208100911_grant_racer_table_access.sql','utf8');
assert.match(grants,/grant select, insert, update on table public\.racer_profiles to authenticated/i);
assert.match(grants,/grant select on table public\.racer_friends to authenticated/i);
assert.match(jsx,/<button className="multiClose" type="button" onClick=\{\(\)=>\{setOpen\(false\);setEditing\(false\);setAdd\(false\)\}\}/);
assert.doesNotMatch(jsx,/(open\|\|menu&&user&&!profile)|disabled=\{!!user&&!profile\}/);
assert.match(jsx,/sessionStorage\.getItem\(promptKey\)/);
assert.match(css,/\.multiPanel\{[^}]*background:#6b7f5a/);
assert.match(css,/\.multiSurface\{[^}]*background:#f6ecd9/);
assert.match(css,/\.multiArtwork\{[^}]*mix-blend-mode:multiply\}/);
assert.match(css,/\.profileForm\{[^}]*width:100%/);
assert.doesNotMatch(jsx,/Leaderboard abbreviation \(3\)/);
assert.match(jsx,/abbreviation=timingCode\(name\)/);
console.log('Multiplayer permissions, dismissible cream card and automatic timing code passed.');
