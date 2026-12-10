# Zhantonio's Pizza — a 3D résumé

An interactive atomic-age pizzeria that doubles as the résumé of Zhantai Dan ("Zhantonio"),
Full-stack / AI Product Engineer. Drag to look around, click the signpost, pull the lever.
The plain, ATS-friendly CV lives at `/cv`.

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
    Building.tsx           Googie building: boomerang roof, counter, stools, starbursts
    AtomSign.tsx           rooftop atom with orbiting electrons
    NeonSign.tsx           neon sign; the final "s" is the flaky letter
    Billboard.tsx          Atomo the chef mascot (drawn on a canvas) + slogan
    Signpost.tsx           main navigation: one tin plate per zone
    Ground.tsx             asphalt disc, cacti, "Next pizza: 300 miles" sign, stars
    CrtMaterial.ts         the reusable CRT shader (scanlines, curvature, glitch)
    common.tsx             Lamp, Hoverable (green hover glow + Geiger click), Label
    zones/                 MenuKiosk, ReactorOven, RobotChef, DataLab, TvAbout, DeliveryScooter
    ambient/               HoloPizza, FlyingScooter, Tumbleweed, Steam, PizzaRain
  ui/
    Loader.tsx             reactor warm-up gauge + "PULL TO START" lever (unlocks audio)
    Hud.tsx                name card, nav, back, mute, toast, landing glitch, phone sheet
    panels/                CRT info panels per zone (drei <Html> in the scene on desktop)
  cv/CvPage.tsx            the plain CV route
  easter/                  Konami overload, "pineapple", console greeting, #debug lil-gui
  lib/                     palette, procedural textures, power-on helper, device check
```

Every object is its own component built from primitives. To swap one for a Blender model,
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
- Click the flaky neon letter five times: it burns out, gets fixed, "Bug fixed ✅".
- The Geiger counter clicks faster near the reactor core and the holographic pizza. Click the hologram.
- The "Classified" pizza unlocks after all other pizzas have been viewed.
- `#debug` in the URL opens a lil-gui panel. `?force3d` skips the device check.
- Open the browser console for a note to developers.

## Accessibility and fallbacks

- `Skip to plain CV` is always visible; `/cv` has no effects and works without JavaScript-heavy features.
- No WebGL, ≤2 CPU cores or ≤2 GB device memory: visitors are sent straight to `/cv`.
- `prefers-reduced-motion`: no flicker, grain, glitch or camera shake; flights are short and linear; ambient objects stay put.
- Neon flicker, the critical lamp and the overload flash all stay at or below 3 Hz.
- Portrait phones: the camera pulls back, zone info opens as a bottom sheet, touch orbit works.

## Performance notes

Pixel ratio is capped at 2, textures are small procedural canvases, shadows are a single baked
contact shadow, there are about eight point lights and one post-processing pass with bloom.
three.js and the scene are code-split: `/cv` never downloads them.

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
