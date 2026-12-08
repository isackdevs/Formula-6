# Starting-grid video: future driver/NPC slot map

The 37.9-second `src/assets/startinggrid.mp4` shows a title card followed by pairs of starting-grid positions. This is **reference metadata only**: do not spawn fictional cars or change the existing five-light start until NPC driving exists. Player is the pictured Mercedes driver in slot 13. The UI text uses `1TH` on the final card; that is in the supplied film and should be corrected only as part of a later video edit.

| Video order (approximate seconds) | Left slot | Right slot | Placeholder drivers |
| --- | --- | --- | --- |
| 3–6 | 13 | 14 | Player, NPC 1 |
| 7–10 | 11 | 12 | NPC 2, NPC 3 |
| 11–14 | 9 | 10 | NPC 4, NPC 5 |
| 15–18 | 7 | 8 | NPC 7, NPC 6 |
| 19–22 | 5 | 6 | NPC 9, NPC 8 |
| 23–26 | 3 | 4 | NPC 11, NPC 10 |
| 27–38 | 1 | 2 | NPC 14, NPC 13 |

The source video has a vertical red starting-grid divider and team branding on both sides of each card. For future gameplay, place each row on opposite sides of the existing `CL` circuit centreline and point all cars along its tangent. The playable car is currently spawned at `CL.n - 6` (approximately x=158.49, z=-52.63); `CL[0]` is approximately x=188.42, z=-54.78. Treat grid position numbers as editorial placeholders until NPC paths, collision avoidance, and spacing are implemented and tested.
