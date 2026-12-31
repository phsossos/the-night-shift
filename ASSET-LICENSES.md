# Asset licences

The older, fuller credit list for Chapters 1 and 2 is `ASSET_CREDITS.md`; this file covers what Chapter 3 adds or reuses.

| Asset | Source | Licence | Where | Changes |
|---|---|---|---|---|
| Avatars Female_Adult_07, Female_Adult_14, Male_Adult_02, Male_Adult_14 (facial versions) | https://github.com/microsoft/Microsoft-Rocketbox | MIT, © 2020 Microsoft. Text: `public/people/LICENSE-Rocketbox.md` | `public/ch3/*.glb` | FBX to GLB, blendshapes reduced to 67, textures resized to WebP, specular dropped, meshopt. Creature versions are further altered at run time. |
| Rocketbox animations | same | MIT | `public/people/anims.glb`, `public/ch3/anims3.glb` | trimmed, 12 fps, face and root motion removed |
| Textures: asphalt_02, red_brick_03, wood_floor_deck, weathered_planks, rusty_metal_02, forrest_ground_01, beige_wall_001, large_grey_tiles, metal_plate, fabric_pattern_07, roof_tiles_14 | https://polyhaven.com | CC0 1.0 | `public/ch3/tex/` | resized and re-encoded; `fabric_d.jpg` converted to greyscale |
| Prop models (furniture, lamp, car cover, camera, boxes…) | https://polyhaven.com | CC0 1.0. Authors: `public/models/sources.json` | `public/models/` | unchanged in this chapter |

All files are stored in the repository; nothing is loaded from another site at run time. No assets from commercial games are used.
