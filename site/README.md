# Zhantonio's Pizza — a 3D résumé

An interactive atomic-age pizzeria that doubles as the résumé of Zhantai Dan ("Zhantonio"),
Full-stack / AI Product Engineer. Drag to look around, click the signpost, pull the lever.
The plain, ATS-friendly CV lives at `/cv`.

The diner is lit like a real one at dusk: tungsten bulbs, pendant lamps and a bulb marquee,
not neon. The only cold light in the scene is the reactor oven's green core.

## Run it

```bash
npm install
npm run dev        # http://localhost:5173
npm run build      # production build in dist/
npm run preview    # serve dist/ on http://localhost:4173
```

Regenerate the synthesized sounds or the placeholder PDF:

```bash
node scripts/gen-sounds.mjs          # public/sounds/*.ogg (needs ffmpeg; keeps .wav without it)
python3 scripts/gen-placeholder-pdf.py
```

## Edit the content

Everything a recruiter reads is in **`src/content.ts`**: name, links, products, stack, stats,
experience, education, zone labels and the text on the signs. The 3D scene and `/cv` both read it.
Search for `TODO` to find the placeholders.

Replace `public/cv.pdf` with the real CV (the current file is a one-page placeholder).

## Project layout

```
src/
  content.ts               all text and data (edit this)
  state/store.ts           zustand store: phase, zone, easter-egg flags
  audio/sound.ts           Howler: loops, one-shots, mute (M), auto-mute on hidden tab
  experience/
    Experience.tsx         <Canvas>, post-processing (bloom, vignette, grain, aberration)
    CameraRig.tsx          OrbitControls limits + GSAP camera flights between zones
  scene/
    layout.ts              zone positions and camera presets (tune framing here)
    Pizzeria.tsx           assembles the diorama; power-on timer; Geiger counter
    Building.tsx           Googie building: boomerang roof, counter, stools, pendant lamps, wallpaper
    AtomSign.tsx           rooftop atom with orbiting electrons
    MarqueeSign.tsx        bulb marquee with chasing lamps; the final "s" is the flaky letter
    Sky.tsx                painted dusk backdrop on a cylinder
    terrain.ts             the desert's height function, the highway's line, a seeded random
    Desert.tsx             everything beyond the lot: sand and dunes, highway, buttes, rocks, scrub, telephone line, radio mast
    Atmosphere.tsx         light cones under the lamps (a small shader) and dust in the lamp light
    Billboard.tsx          Atomo the chef mascot (painted artwork) + slogan
    Signpost.tsx           main navigation: one tin plate per zone
    Ground.tsx             asphalt lot, instanced cacti, "Next pizza: 300 miles" sign, street lamp, festoons
    CrtMaterial.ts         the reusable CRT shader (scanlines, curvature, glitch)
    common.tsx             Lamp, Pendant, StringLights, LightPool, Hoverable (lamp glow + Geiger click), Label
    materials.tsx          generated material sheets: useMat (tiling), useDisc, usePicture, TiledBox
    zones/                 MenuKiosk, ReactorOven, RobotChef, DataLab, TvAbout, DeliveryScooter
    ambient/               HoloPizza, FlyingScooter, Tumbleweed, Steam, PizzaRain
  ui/
    Loader.tsx             reactor warm-up gauge + "PULL TO START" lever (unlocks audio)
    Hud.tsx                name card, nav, back, mute, toast, landing glitch, phone sheet
    panels/                CRT info panels per zone (drei <Html> in the scene on desktop)
  cv/CvPage.tsx            the plain CV route
  easter/                  Konami overload, "pineapple", console greeting, #debug lil-gui
  lib/                     palette, canvas textures (text plates, hazard stripes), power-on helper, device check
public/art/                generated artwork (see "Artwork" below)
```

Every object is its own component built from primitives, skinned with the material sheets in
`public/art/mat` (see "Artwork"). To swap one for a Blender model,
replace the component's JSX with `useGLTF('/models/x.glb')` and keep its props, refs and
`Hoverable` wrapper; the logic (store, camera presets, panels) does not change.

## Stack

Vite + React + TypeScript · React Three Fiber · @react-three/drei · @react-three/postprocessing ·
GSAP (camera flights) · Howler.js (sound) · lil-gui (`#debug`) · zustand · react-router.

## Controls and easter eggs

- Drag to orbit, scroll/pinch to zoom, click a signpost plate or the bottom nav, `Esc` or Back to return.
- `M` toggles sound. Sound mutes itself when the tab is hidden.
- Konami code (↑↑↓↓←→←→BA): reactor overload, siren, pizza rain, then "Reactor stable. Pizza saved."
- Type `pineapple`: a pineapple pizza appears and the robot comments.
- Click the flaky letter on the marquee five times: it burns out, gets fixed, "Bug fixed ✅".
- The Geiger counter clicks faster near the reactor core and the holographic pizza. Click the hologram.
- The "Classified" pizza unlocks after all other pizzas have been viewed.
- `#debug` in the URL opens a lil-gui panel (post-processing, exposure, and what a frame costs: draw calls, triangles, textures, pixel ratio).
- `?force3d` skips the device check. `?hq` pins the resolution at its ceiling instead of letting it follow the frame rate.
- Open the browser console for a note to developers.

## Accessibility and fallbacks

- `Skip to plain CV` is always visible; `/cv` has no effects and works without JavaScript-heavy features.
- No WebGL, ≤2 CPU cores or ≤2 GB device memory: visitors are sent straight to `/cv`.
- `prefers-reduced-motion`: no flicker, grain, glitch or camera shake; flights are short and linear; ambient objects stay put, the dust hangs still and the mast's beacon is steady.
- Lamp flicker, the marquee chase, the critical lamp and the overload flash all stay at or below 3 Hz.
- Portrait phones: the camera pulls back, zone info opens as a bottom sheet, touch orbit works.

## Performance notes

Resolution follows the frame rate: the canvas starts at the device's pixel ratio (capped at 2, or
1.5 on phones) and drei's `PerformanceMonitor` steps it down toward 0.8 (0.7 on phones) when the
scene cannot hold its pace, and back up when there is headroom. Shadows are a single baked contact
shadow, and there is one post-processing pass with bloom. About fifteen small point lights carry
the lamp-light look; every festoon and the marquee's bulbs are instanced meshes with no light of
their own, and the pools of light on the ground are additive decals. `LAMP_GAIN` in
`scene/common.tsx` dims or brightens every lamp at once.

The desert is built to cost little: the sand is one mesh, the buttes are merged into one, and the
cacti, rocks, sagebrush and telephone poles are one instanced mesh each, so the whole surroundings
are about fifteen draw calls. Everything on the sand takes its height from `groundY` in
`scene/terrain.ts`, and placement is seeded, so the desert is the same on every visit. Measured with
Three.js DevTools at 1280×720, the scene is 443 draw calls and about 81,000 triangles (it was 499
draw calls before the cacti were instanced and the wall ornaments merged). Its one open finding is
texture memory: about 107 MB by the tool's estimate, because the WebP artwork is decoded to RGBA on
the GPU. KTX2/Basis textures would cut that several times over and are the next step if phones
struggle.

The artwork in `public/art` is WebP, about 2.8 MB in total; the material sheets are 256 to 768 px
and make up about 0.8 MB of it. Relief comes from `bumpMap` reusing each sheet's own colour image,
so it costs no extra download. Reflections use one small painted panorama (`mat/env.webp`) as the
scene environment, and its strength follows the power-on sequence.
three.js and the scene are code-split: `/cv` never downloads them.

## Artwork

Everything in `public/art` was generated for this project from text prompts and then resized
and converted to WebP. No stock or third-party images are used.

| Files | Where it shows | Made with |
| --- | --- | --- |
| `hero.webp`, `og.jpg` | loader backdrop, social preview | Figma AI image generation |
| `sky.webp`, `sand.webp`, `floor.webp`, `wood.webp` | dusk backdrop, ground, diner floor and back wall | Figma AI image generation |
| `billboard.webp` | roadside billboard | Figma AI image generation |
| `tourricon.webp`, `fit-fresh.webp`, `mobile-jarvis.webp`, `jpass.webp`, `efirio.webp` | product posters: kiosk lightboxes, Menu panel, `/cv` | Figma AI image generation |
| `pizza-*.webp` | painted tops of the pizzas under the cloches | Higgsfield |
| `rain.webp`, `postcard.webp`, `wallpaper.webp` | Data Lab poster, framed postcard, diner wallpaper | Higgsfield |
| `testcard.webp` | idle picture on the About television | Higgsfield |
| `emblem.webp`, `favicon.png`, `apple-touch-icon.png` | house emblem: counter, loader, name card, tab icon | Higgsfield |
| `hero-portrait.webp` | loader backdrop on portrait phones | Higgsfield |
| `mat/asphalt.webp` | the lot | Higgsfield |
| `mat/roof.webp` | standing-seam roof, kiosk awning | Higgsfield |
| `mat/mint.webp`, `mat/mustard.webp` | enamel panels: side walls, kiosk body, roof fin (the mustard sheet is the mint one with its hue turned) | Higgsfield |
| `mat/quilt.webp` | quilted steel on the diner counter | Higgsfield |
| `mat/copper.webp` | riveted hull and pipes of the reactor oven | Higgsfield |
| `mat/cactus.webp`, `mat/pole.webp` | saguaro skin; wooden power pole, signpost and billboard posts | Higgsfield |
| `mat/walnut.webp`, `mat/hammer.webp` | television cabinet, lab bench, kiosk rail; hammertone housings of the lab instruments and the robot's base | Higgsfield |
| `mat/tin.webp` | wear and rust multiplied over the signpost plates and the road sign | Higgsfield |
| `mat/stool.webp`, `mat/dough.webp`, `mat/chest.webp` | stool seats, the dough the robot tosses, the robot's chest panel | Higgsfield |
| `mat/env.webp` | dusk panorama that the chrome, glass and enamel reflect | Higgsfield |
| `mat/road.webp` | the two-lane highway, tiled along its length | Higgsfield |
| `mat/strata.webp` | red sandstone for the buttes and the boulders | Higgsfield |
| `mat/scrub.webp`, `mat/weed.webp` | sagebrush and tumbleweed cut-outs (transparent WebP, keyed from a black background) | Higgsfield |

The sheets are mapped in `src/scene/materials.tsx`. `useMat(name, repeatX, repeatY)` returns a
tiling copy of a sheet (mirrored repeats hide the joins), and `TiledBox` lays a box's UVs out in
metres so a sheet keeps one scale on every face.

A product's poster is set by `art` / `artAlt` in `src/content.ts`; its pizza is
`public/art/pizza-<id>.webp`. To add a product, add both images next to the others.

## Sounds

Every sound is synthesized by `scripts/gen-sounds.mjs` (reactor hum, neon buzz, Geiger clicks,
switch, whoosh, TV power-on, siren, glitch, pops, and a 16-second 50s-style diner loop).
No third-party samples are used, so there is nothing to license. Fonts are VT323, Monoton,
Righteous and IBM Plex Mono, all under the SIL Open Font License (`public/fonts/OFL.txt`).

## Deploy

**Cloudflare Pages**: create a project from this repository with
root directory `site`, build command `npm run build`, output directory `dist`.
`public/_redirects` already rewrites every path to `index.html` so `/cv` works on reload.

**Vercel**: import the repository, set the root directory to `site`, framework "Vite".
Add a `vercel.json` with `{ "rewrites": [{ "source": "/(.*)", "destination": "/index.html" }] }`
if deep links to `/cv` return 404.
