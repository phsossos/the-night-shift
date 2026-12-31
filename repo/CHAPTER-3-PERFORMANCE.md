# Chapter 3 performance

**No frame rate has been measured on a real GPU or phone.** Everything below comes from headless Chromium with software WebGL (SwiftShader) on a 2 GB container. Draw calls, triangles and sizes carry over to real hardware; frame times do not, so none are claimed. The 60 FPS desktop and 30 FPS mobile targets are **unverified**.

## What is done
- One area is built at a time. The likely next areas have their prop models fetched ahead; leaving an area disposes its geometry, its own textures, and any shared material or model whose reference count reaches zero.
- An area is shown only after its textures arrive.
- Static geometry is merged per material; grass, leaves and litter are instanced.
- Lamps are a fixed pool assigned to the nearest fixtures: 10 / 8 / 5 / 4 (High / Medium / Low / Mobile).
- Chapter 3 code is loaded only when the chapter is opened (in the Next.js build).

| Preset | Pixel ratio | Shadows | Post | Textures | Scatter density |
|---|---|---|---|---|---|
| High | up to chosen resolution | sun + torch | bloom, GTAO | colour, normal, roughness | 100% |
| Medium | ≤ 1.25 | sun | bloom | all | 100% |
| Low | ≤ 0.75 | none | none | all | 50% |
| Mobile | 0.62, 30 FPS cap | none | none | colour only | 25% |

Presets are never forced; weak touch devices get a suggestion in the menu. Texture, normal-map and density changes apply to areas loaded afterwards.

## Measured (Medium preset, 960×540, software renderer)
| Area | Draw calls | Triangles | Build + load |
|---|---|---|---|
| Town square | 76–97 | 87–116k | 336 ms |
| Gas station | 83 | 83k | 180 ms |
| School | 65 | 43k | 71 ms |
| Water plant | 48 | 64k | 92 ms |
| Wing A | 62 | 52k | 332 ms |
| Flooded sector | 51 | 67k | 102 ms |
| Core | 43 | 31k | 59 ms |
| Escape route | 39 | 27k | 83 ms |
| House (epilogue) | 100–220 | 260–640k | 714–854 ms |
| Archive with the Warden | ~260 | ~220k | — |

Load times are from a local server, so they exclude real network time. The house was measured before scatter density was tied to the preset and is by far the heaviest area.

AI update: about 0.1 ms in the areas sampled.

## Download size
`public/ch3/` is 5.2 MB (cast, animations, textures). Prop models are shared with earlier chapters.

## Not done
KTX2/Basis, mesh LOD, occlusion culling, texture atlases, baked lighting or light probes. These are the next steps if real-device testing shows a problem.

## How to measure
Add `?debug` to the URL for an on-screen FPS, frame time, draw call, triangle, geometry, texture, AI and load-time readout.
