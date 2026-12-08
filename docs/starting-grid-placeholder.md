# Starting-grid video: future driver/NPC slot map

The 37.9-second `src/assets/startinggrid.mp4` shows a title card followed by pairs of starting-grid positions. The 13 NPC placeholders now drive lightweight instanced Mercedes-style cars, while the player occupies slot 13. This map links those initial grid slots to the video; names remain placeholders, not real driver identities. The five-light start is unchanged. The UI text uses `1TH` on the final card; that is in the supplied film and should be corrected only as part of a later video edit.

| Video order (approximate seconds) | Left slot | Right slot | Placeholder drivers |
| --- | --- | --- | --- |
| 3–6 | 13 | 14 | Player, NPC 1 |
| 7–10 | 11 | 12 | NPC 2, NPC 3 |
| 11–14 | 9 | 10 | NPC 4, NPC 5 |
| 15–18 | 7 | 8 | NPC 7, NPC 6 |
| 19–22 | 5 | 6 | NPC 9, NPC 8 |
| 23–26 | 3 | 4 | NPC 11, NPC 10 |
| 27–38 | 1 | 2 | NPC 14, NPC 13 |

The source video has a vertical red starting-grid divider and team branding on both sides of each card. NPCs start in alternating lanes along the extracted `CL` circuit centreline and steer along its tangent, shifting lanes smoothly when passing. The playable car starts at `CL.n - 6` in the left-hand grid lane; `CL[0]` is approximately x=188.42, z=-54.78. These are lightweight NPC prototypes with simple track-following and separation, not full racecraft or verified motorsport driver identities.
