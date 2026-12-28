# Asset credits

## Remote player character (`src/assets/explorer.glb`)
Licences below are as recorded by the intermediate repository; the original asset pages were not checked one by one.

| Part | Asset id | Author (from id) | Licence |
| --- | --- | --- | --- |
| Body, morph targets, Mixamo-compatible rig and weights | MakeHuman hm08 / MPFB 2 | MakeHuman project | CC0 1.0 |
| Skin, eyes, eyebrows, eyelashes | young_caucasian_female, low-poly eyes, eyebrow010, eyelashes02 | MakeHuman system assets | CC0 1.0 |
| Hair | ponytail01, material dariush086_ponytail01_brown | MakeHuman system assets; colour by dariush086 | CC0 1.0 |
| Jacket, trousers, shirt | toigo_female_suit_2 | toigo (MakeHuman community) | CC0 1.0 |
| Gloves | toigo_gloves_short | toigo | CC0 1.0 |
| Boots | toigo_ankle_boots_female | toigo | CC0 1.0 |
| Animations | Universal Animation Library 1, Standard | Quaternius | CC0 1.0 |

Sources:
- https://github.com/lolgg313/Heaven3D (packages/mh_characters; assets CC0 per ASSETS_LICENSE.md, code Apache-2.0, used only at build time)
- https://static.makehumancommunity.org/assets/assetpacks.html
- https://quaternius.com/packs/universalanimationlibrary.html
- UAL1 GLB taken from the mirror https://github.com/aether-lang-dev/ae3d (tests/fixtures/people/ual1_rigify.glb),
  sha256 1b7bf67866360665426bb99e4c71bd619f19b408453c24e30f0c3071601eee5c

Changes made: garments re-dyed with dust and grain, the suit split into its meshes, tie removed,
glove weights repaired, animations retargeted. Attribution is not required by CC0.

## Other assets
- First-person hand meshes: see `src/assets/HAND_MODEL_LICENSE.md` (MIT).
- `src/assets/*.jpg`: AI-generated for this project (from the original README).
