# Chapter 3 assets

## People (`public/ch3/`, built by `tools/rocketbox/build-ch3.mjs`)
| File | Rocketbox avatar | Used as | Size |
|---|---|---|---|
| `mai.glb` | Female_Adult_07 | the protagonist (cinematics) | ~0.6 MB |
| `linh.glb` | Female_Adult_14 | Linh: 1.57 m, shoulder-length brown hair, grey cardigan | ~0.7 MB |
| `an.glb` | Male_Adult_02 | An (clothes darkened in code) | ~0.5 MB |
| `host.glb` | Male_Adult_14 | base body for all creatures and the Warden | ~0.4 MB |
| `anims3.glb` | Rocketbox animation library | sitting, drinking, sad listening | ~0.2 MB |

Each avatar carries 67 blendshapes (52 ARKit + 15 visemes), 1024 px colour, 512–1024 px normal maps, meshopt + WebP.

**Change from Chapter 2:** An used `Male_Adult_18` under a hood with his face in shadow. Chapter 3 needs a readable face that can pass as Linh's brother, so he uses `Male_Adult_02` with the hood down.

## Creatures (`src/chapter3/creatures.ts`)
These are **not bespoke sculpted models**. Each is the real human skeleton and skin mesh with per-vertex deformation, a repainted copy of its textures, added parts built in code, and custom movement.

| Creature | Construction | Movement |
|---|---|---|
| Listener | emaciated, ribbed, ear membranes, tissue over the eyes | hunched walk, head tilting to listen |
| Crawler | lengthened limbs, vertebral spikes | four-point IK gait with planted hands and feet, floor or ceiling |
| Imitator | stretched neck, uneven arms, fixed smile (blendshapes) | walk, sudden head snaps, vanishes when approached |
| Husk | swollen torso and limbs, growths | slow heavy walk, two-armed strike |
| Drowner | bloated, wet, gill fans, long arms | rises from and sinks into water, IK reaching; swims only in water |
| Warden | 1.9× scale, riveted plate, pauldron, back frame, tank, leg braces, cables, lens, hydraulic arm with claw | heavy walk, burst, wind-up and strike, breaks the first shutter |

## Environment
- `public/ch3/tex/`: 11 PBR sets from Poly Haven (colour, normal, roughness).
- `public/models/`: Poly Haven props already in the repository.
- Architecture, vehicles, trees, the Core and furniture without a model are built in code (`kit.ts`, `zones-*.ts`).

## Audio
The existing synthesiser. No recorded voices, no new sound files.
