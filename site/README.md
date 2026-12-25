# Zhantonio's Pizza — a 3D résumé

An interactive atomic-age pizzeria that doubles as the résumé of Zhantai Dan ("Zhantonio"),
Full-stack / AI Product Engineer. Drag to look around, click the signpost, pull the lever.
The plain, ATS-friendly CV lives at `/cv`.

It stands in the desert at golden hour: a low sun throws long shadows across the dirt lot, and
the diner itself is lit like a real one, with tungsten bulbs, pendant lamps and a bulb marquee,
not neon. The only cold light in the scene is the reactor oven's green core.

The hour moves. The first frame is always golden hour; from there the scene glides to the hour it
is where the visitor is, and then the day runs on by itself: dusk, a starlit night with a moon,
dawn, and round again in about eight minutes. After dark the lamps are what lights the lot, moths
circle them, fireflies blink at the rim and whatever is on the highway drives with its headlamps
on. The clock in the corner of the HUD shows any of the four hours at once.

## Run it

```bash
npm install
npm run dev        # http://localhost:5173
npm run build      # production build in dist/
npm run preview    # serve dist/ on http://localhost:4173
```

Regenerate the synthesized sounds or the PDF of the CV:

```bash
node scripts/gen-sounds.mjs          # what a press sounds like: public/sounds/*.ogg and .m4a (needs ffmpeg)
node scripts/gen-tunes.mjs           # the jukebox's four records (one of them: gen-tunes.mjs tune-boogie)
npm run cv                           # builds the site and prints /cv to public/cv.pdf and cv-ru.pdf (needs Chrome)
npm run ru                           # which texts of the content have no Russian yet (see "Two languages")
```

## The table and the diner

The site opens on **the table** (`/`): the quick way through the résumé, for a visitor who wants
to read rather than play. It is a diner table seen from above, laid out the way a designer works: a
canvas that pans and zooms, a list of what is on it at the left, a name over every sheet, an outline
under the pointer, marks and measures round what is picked, a small map in the corner. Every project is
a pizza box. Open one and the lid folds back with the project written inside it; each slice of the pizza
is one thing to know (what it is, my part, proud of, the stack, the link), and taking a slice reads it.
The rest of the résumé lies around the boxes: a placemat, order tickets with the numbers, sticky notes,
the menu card (stack), a guest check (the AI workflow), a till receipt (experience), a clipboard (Data
Lab) and a napkin (contact). `/#tourricon` opens straight at one box, `/#receipt` at one sheet. A field
that is empty or still marked `TODO` is left out.

What lies between the sheets is only for the eye and the hand: cutlery, a plate, a coffee, a cola. It can
be pushed about with the mouse, and the red phone leads to the napkin. "Follow Zhantonio" is the walk for
those who would rather be shown round: a cursor goes from sheet to sheet in under a minute and says a line at
each (`tableText.tour` in `content.ts`); whoever moves the table is let go. Keys: Tab from sheet to
sheet, arrows to move, `+` and `-` to zoom, `0` for the whole table, Esc to let go.

The table moves with the hand, and goes on a little by itself when it is let go. What comes from a wheel, a key or a button
is followed rather than jumped to, so that the steps of a mouse wheel become one movement (`table/useCanvas.ts`). For that to be
smooth it may cost next to nothing: however much comes in, the plane is written to the page once a frame and at whole
dots of the screen, and for as long as it moves it is marked as moving (`will-change`), so that the browser only shifts a
finished picture. (Without the mark it draws all of the table anew whenever it takes its place for a new fraction of a dot, and
on a screen with two or three dots to a pixel that is often.) The names, outlines and marks above it are one more such picture. And whatever is being built for the 3D meanwhile waits for as long as somebody moves the table (`lib/calm.ts`).

**The 3D diner** is at `/3d`, behind the "See it in 3D" button at the top of the table. While the
visitor reads the table, the diner is fetched and built out of sight (`Home.tsx`): the canvas is
mounted hidden and *parked* (`experience/park.ts`), which means it draws a frame only when
something new has loaded, enough to compile its shaders and no more. The button is a neon sign that fills
with light per cent by per cent while that happens. When the lever could be pulled the sign lights up and says
"Step inside", a note says once that the 3D is ready, and at the end of the table the lenses of the stereo viewer
light up with four looks into the diner. Pressing any of them then *is* the lever: the layer changes and the
power-on sequence starts, with no page load. If the button is pressed before the diner is ready, the usual loader
with its lever is shown. "Quick view" in the
diner (loader, top right corner, the phone's menu) brings the table back just as it was left, and
mutes the diner until the visitor returns. On a browser set to save data, or a line the browser itself calls 3G or
slower (`saving()` in `lib/capability.ts`), the diner is fetched only when asked for. A device that cannot run the scene gets the table without the sign and the viewer, and so does a visitor
whose connection lost a part of it. The lever, the sign and the viewer wait for the scene itself:
they light up once everything in it has come.

Should the page's own first files not arrive, or not start, there would be nothing on it at all. `index.html` tries
once more by itself and then shows the name, the job and the way to the PDF (`#lost`); without JavaScript it shows them at once.

How long that takes nobody can know beforehand, so the count (`lib/wait.ts`) is a promise and not a
measurement: quick to ninety, then a per cent every one to three seconds with the tenths turning in between
(the sign on the table writes them out from ninety-nine on, where a slow device waits longest),
never a hundred by itself, and a run up to a hundred as soon as everything is there. The browser turns the drums
and the needle on its own (Web Animations on `transform`), so they go on while the scene is being built.
Building is cut into portions. What is worked out rather than fetched (the dunes, the lettering, the sheets of posters and
pizzas, the figures) says by a `yield` where it may be interrupted, and goes on in pieces of eight milliseconds
(`piecemeal` in `lib/calm.ts`). React draws the scene once, when all of it is there (`scene/whole.ts`), and not anew with every
file that comes. Then the graphics card gets it (`experience/Warm.tsx`): shaders first, then a few things at a time into a tiny
picture nobody sees, waiting for the card after each. All of these ask first whether the table lies still. Measured without a
graphics card, and with nobody moving: fourteen pauses of the page that one could feel, two seconds together, became three of a quarter.

Addresses from before still work: `/table` goes to `/`, and `/` with a scene parameter
(`?force3d`, `?hq`, `?proto`, `?gfx=`, `?time=`) goes to `/3d` with it.

## The plain CV and its PDF

`/cv` (`src/cv/`) is the one-minute version: laid out like the diner's printed menu, with the first
product of the list served on the tablecloth and the others under it. A product shows its real
screenshot (`shot`, and `shotPhone` for the first one) and falls back to its poster.

`public/cv.pdf` is that same page printed by headless Chrome (`scripts/gen-cv-pdf.mjs`), so the two
cannot disagree: real text, tagged, with working links. `public/cv-ru.pdf` is the same in Russian. The `@media print`
rules in `cv.css` keep each to one A4 page; they leave out the pictures, the workflow steps and the second sentence about tools
that only their owner can open. The script says how many pages came out, so look at that number after
adding text: Russian needs more room, and has less to spare. On GitHub the `CV PDF` workflow prints both again whenever the
content or the page changes on `main`.

## Two languages

Everything is there in English and in Russian: the table, the diner down to its signs and the computer in the lab, the plain
CV, the PDF. The toggle (`ui/LangSwitch.tsx`), a chrome bat between EN and RU, stands in the bar of the table, over the plain CV, on
the loader and at the upper right of the diner; a phone has it in the menu there.

Which one a visitor gets is decided at the top of `index.html`, before anything is drawn: what the address asks for
(`/ru`, `/en`, or `?lang=ru` on any page), else what was chosen here before (`zp.lang` in the browser's `localStorage`), else the
first of the browser's own languages that the site speaks. Whoever reads Kyrgyz, Kazakh or Belarusian gets Russian. `/ru` is the
link to share: the build writes `ru.html` for it out of the `data-ru` in `index.html` (`russianDoor()` in `vite.config.ts`), so that the
preview of the link is in Russian too.

The language stays the same until the page is opened anew (`lang.ts`), so every text is a plain constant, and the toggle opens the page
again. The table is then found as it was left: the place, the open boxes and the slice one was reading, what was pushed aside. The
diner goes on from the same panel or stop of the tour as soon as the lever is pulled (`keep()` and `found()`).

- **What the site says about me** is written in `content.ts` in English, and `content.ru.ts` holds the Russian, by the English
  sentence. `#` stands for a number in both, so a new count does not need a new translation. A sentence without one
  is shown in English, and `npm run ru` lists these.
- **The words of the interface** stand where they are used, both side by side: `t('Close', 'Закрыть')`. `some()` picks the right one
  of the three Russian forms for a number of things, `count()` writes numbers the way the language does.
- **Names stay as they are**, but for two products that have a Russian one of their own: The Path is «Путь», Pult is «Пульт».
- **Letters**: four of the five typefaces know no Cyrillic. `scripts/fonts/cyrillic.py` makes letters that go with each. Only those who
  read Russian fetch them.
- **Keys** are taken by their place on the board (`pressed()`), so `M`, `T` and the others work with a Russian layout switched on.

In English on purpose: what is painted on the things of 1955 (the jukebox, the lab's machines, the test card), and what the lab's computer
types while nobody sits at it.

## Edit the content

Everything a recruiter reads is in **`src/content.ts`**: name, links, products, stack, stats,
experience, education, zone labels and the text on the signs. The table, the 3D scene and `/cv` all
read it. A field that is empty or contains `TODO` is hidden everywhere (`real()` decides), so an
unknown date is better left empty than guessed.

`src/content.ts` holds the defaults. The operator console below changes the same data from the
browser, without touching the code.

The name over the door is `sceneText.sign` ("Вывеска" in the console): its last word is painted
large on the second row, the rest on the first, and a long name is set smaller to fit the board.

## Operator console (the hidden admin)

Open **Data Lab** in the scene: the last line of its terminal is an idle shell prompt,
`operator@datalab:~$`. Click it. Adding `#operator` to any address (also `/cv#operator`) opens
the same console. Its interface is in Russian.

What it edits: everything in `content.ts` except the zone list. Profile and links, the products
(add, remove, reorder, with a poster and a pizza picture each), stats, stack, reactor rods, the AI
Chef lines, Data Lab, About, experience, education and the text on the signs.

**How it works.** The site has no server, so the console keeps content in the repository:

1. On each device, the first visit asks for a GitHub **fine-grained personal access token** limited
   to this repository with *Contents: Read and write*, and for a password of your choice.
   The console proves the token can write (it stores one orphan blob, which changes nothing) and
   then saves it in that browser, encrypted with the password (PBKDF2-SHA-256, 310,000 rounds, then
   AES-GCM). After that the password alone unlocks the console on that device.
2. **Сохранить и посмотреть** keeps a draft in the browser and reloads the site with it. Only that
   browser sees a draft; a yellow bar says so.
3. **Опубликовать** makes one commit to the branch the site was built from: `public/content.json`
   plus any new pictures in `public/art/uploads/`. The hosting rebuilds, and visitors get the
   change. Until the rebuild lands, the publishing browser keeps showing what was published.

What the password does and does not do: it protects the token on your device. It is never sent
anywhere and is not stored. What stops a stranger is GitHub, which accepts writes only with your
token: someone who finds the prompt on their own device sees a form asking for a token they do
not have. **Забыть устройство** wipes the token from a browser; revoking the token on GitHub
locks every device at once. If the password is forgotten, wipe and enter a token again.

The lab's computer opens the console too: sit down at it and type `operator`.

Loaded content is never trusted: every value is fitted to the type of the default it replaces,
links may only be `http(s)`, `mailto:` or site paths, pictures may only come from `/art/`, and a
broken or missing `content.json` leaves the defaults in place. The kiosk seats at most eight
products.

The switch «English | Русский» beside the title of a section shows its texts in Russian, each under the English it stands for. What is
typed there goes before `content.ru.ts`, and an emptied field gives the built-in text back. When an English sentence has
been changed its Russian no longer fits, and visitors see the English until a new one is written: the console counts such phrases,
marks them, and offers the former translation to start from. Publishing keeps the Russian in the same `content.json`, under `ru`.

Build-time settings, both optional:

| Variable | Default | Meaning |
| --- | --- | --- |
| `VITE_CONTENT_REPO` | `zhanxdani/zhanxdani` | repository the console commits to |
| `VITE_CONTENT_BRANCH` | the branch being built (`CF_PAGES_BRANCH`, `VERCEL_GIT_COMMIT_REF`, else git) | branch the console commits to |

Files: `src/content-overrides.ts` (loading and fitting), `src/admin/` (console, vault, GitHub
calls, `russian.ts` for the Russian texts), `public/content.json` (the published overrides; `{ "rev": 0, "data": {} }` means none).

## Project layout

```
src/
  content.ts               all text and data: the defaults (edit this); content.ru.ts the same sentences in Russian
  lang.ts                  the language of the visit, and the words of the interface in both (see "Two languages")
  content-overrides.ts     published content.json and local drafts, fitted to the defaults
  admin/                   operator console: password vault, form editor, GitHub publishing
  state/store.ts           zustand store: phase, zone, easter-egg flags, walk mode, driving, the loyalty card, the game's score sheet
  game/delivery.ts         Half-Life Delivery: the rules, the order generator, the record and found files (localStorage)
  loyalty/card.ts          the loyalty card: ten stamps, seven secrets, what earns each, saved in localStorage
  audio/                   sound.ts (what a press sounds like, mute, quiet on a hidden tab), jukebox.ts (the music: four records),
                           player.ts (the loudspeaker: Web Audio, nothing switched hard)
  experience/
    Experience.tsx         <Canvas>, post-processing (bloom, vignette, grain, aberration)
    quality.ts             the quality ladder: pixel ratio and edge smoothing per rung, for phones and for desktops
    glow.ts                keeps broken pixels out of the bloom, which would spread them over the whole picture
    Pace.tsx               reads the frame rate and moves the picture up or down that ladder
    CameraRig.tsx          OrbitControls limits + GSAP camera flights between zones; stands down in walk mode and in first person
    aim.ts                 where the camera belongs for a zone, in the window as it is now: the rig and the tour ask here
  scene/
    layout.ts              zone positions and camera presets (tune framing here)
    Pizzeria.tsx           assembles the diorama; power-on timer; fetches the building below
    Building.tsx           the diner, modelled and lit in Blender: hall/ inside, front/ outside (see "The diner")
    daylight.ts            the clock: the four hours, everything that changes with them (light, sky tint, exposure,
                           how much the lamps count), the visitor's own hour, `?time=`
    Daylight.tsx           runs the clock each frame and lights the scene by it: sky bounce, fills, the dust's colour, exposure
                           (no scene fog: the horizon's haze is painted into the sky)
    sun.tsx                the sun (the moon after dark) and its baked shadow map; decides what casts and receives
    Grounding.tsx          the baked soft shade under everything standing on the lot
    dust.ts                the haze-coloured dust on the lot's dirt, which pales it by day and darkens with the sky
    Sky.tsx                the painted backdrop on a cylinder, tinted by the hour; stars, the sun's glow, the moon
    terrain.ts             the desert's height function, the highway's line, a seeded random
    Desert.tsx             everything beyond the lot: sand and dunes, highway, buttes, rocks, scrub, telephone line, radio mast
    wires.ts               where the telephone poles stand and how the wires hang (the birds sit on them)
    Atmosphere.tsx         light cones under the lamps and dust in the lamp light
    fx.ts                  what the lamps share: the beam shader, headlamp cones, the soft dot and the pool-of-light textures
    Ground.tsx             packed-dirt lot with tyre tracks, instanced cacti
    CrtMaterial.ts         the reusable CRT shader (scanlines, curvature, glitch)
    common.tsx             Hoverable (lamp glow on hover, click), Pizza
    cast.tsx               casts a figure of dozens of small parts in one piece: the guests, the courier, the cat, the flying scooter
    ktx.ts                 the loader of baked files (meshopt, KTX2); asks again for one that got lost on the way
    whole.ts, structure.ts  all the scene is made of, awaited in one place
    pizza.ts, signLines.ts, shader.ts  the shape of a pizza; how the sign's text falls into two rows; swapping a piece of a three.js shader
    materials.tsx          generated material sheets for what is not modelled in Blender: useMat (tiling), useDisc, usePicture
    walk/                  walk mode: walk.ts (courier state, colliders for feet and for the car, zone reach), Walker.tsx (the courier,
                           its walk cycle, the follow camera), useLook.ts (drag, pinch and wheel for the follow camera)
    drive/                 the delivery car: drive.ts (arcade steering, bumpers, sand, the horn, 88 mph), Driver.tsx (chase camera,
                           dust off the wheels, fire trails), AtTheWheel.tsx (the courier in the driver's seat)
    game/DeliveryGame.tsx  the game in the scene: pickup spot, customers under a beam, the carried box, tumbleweeds
    game/Figures.tsx       the customers: sheriff, lady, scientist, trucker, prospector, out-of-town visitor
    game/Memes.tsx         ten more off the internet: shiba, capybara, rubber duck, cat loaf, hooded hacker,
                           404 ghost, skeleton, banana for scale, tin robot, raccoon (all our own drawings)
    game/parts.tsx         what every customer is built from: coat, eyes, legs (straight, or bent on a stool), waving and resting arms
    game/looks.ts          coat and skin palettes, the look a customer is handed, and the `Seated` context
    zones/DeliveryScooter.tsx  the scooter that flies by
    zones/kitchen.ts       the kitchen's clock: where the cook is in a round, how hot the oven runs, whether a pizza is served
    zones/Patrons.tsx      two of the sixteen customers on the counter stools while no shift is running
    zones/Wisps.tsx        steam: over the served pizza, the oven's stack and its window
    zones/labLog.ts        what the Data Lab's computer types while nobody sits at it
    zones/records.ts       changing the record (a click on the jukebox, or J); the records themselves are in audio/jukebox.ts
    hall/                  the inside of the diner: Hall.tsx (the room, the Data Lab, the jukebox: what moves and shines),
                           Kitchen.tsx (oven, cook, television), Cook.tsx and cook.ts (his round, second by second),
                           light.ts (the baked light), live.ts (the same lamps for whatever is not baked), mirror.ts (what polished
                           things mirror), hang.ts (all moving parts as one mesh on numbered hooks), load.ts, Touch.tsx,
                           screens.ts (oscilloscope, television, chart paper), baked.json (written by the bake)
    front/                 the outside of the diner: Front.tsx (roof, sign, pylon, yard), Kiosk.tsx and kiosk.ts (the menu
                           stand, for any number of pizzas), Car.tsx and car.ts, light.ts (paint, wear and light in one shader),
                           letters.ts (the sign's letters, cut from the font), writing.ts (all other lettering), bulbs.ts,
                           cells.ts (posters and pizzas on one sheet), pies.ts (the pizzas as models, and a slice on its way to the
                           mouth), glass.ts, load.ts, baked.json (written by the bake)
                           worlds.ts (the little world inside each pizza, and how it comes up), acts.ts (what moves in each, step by
                           step), worlds.json (written by their bake)
    layout.ts, view.ts     where the diner and each zone are seen from, and how far back that has to be for a window of any shape
    shift.ts               moves the middle of the picture aside, where a card needs the room
    seat/                  first person: head.ts (where the eyes are, and how they get to a thing), Seat.tsx (turning the head by hand,
                           what can be pressed), places.ts (where one can take a seat or step up), desk.ts (the things on the lab's
                           bench and what each does), computer.ts (the lab's computer: pages, commands, screen), Balls.tsx (paper for the
                           waste basket), counter.ts (the things on the counter of the menu stand, and the measurements of its bays)
    zones/CarBeams.tsx     the delivery car's headlamp beams after dark, hung on the car's group at run time
    ambient/Ambient.tsx    HoloPizza, FlyingScooter, tumbleweeds on four runs, the dust devil, Steam, PizzaRain
    ambient/Traffic.tsx    the highway's traffic: a sedan, a pickup and a freight truck of the period, headlamps at night;
                           it waits for the courier on the road, on foot or at the wheel
    ambient/highway.ts     what is on the highway just now, for the birds
    ambient/Birds.tsx      birds on the telephone wire that take off when a truck goes by, and a few circling by day
    ambient/Mirage.tsx     heat shimmer over the asphalt (a shader on one plane)
    ambient/NightLife.tsx  moths round the lamps and fireflies at the rim of the lot
  tour/                    the one-minute tour: stops.ts (where each stop is seen from, and at what hour), tour.ts (the camera's way
                           between them), scroll.ts (a page that scrolls by stops), Tour.tsx (road, invitation, keys), Cards.tsx (what the
                           papers say), Guide.tsx (its place in the scene, and the wheel that leads into it), tour.css
  ui/
    LangSwitch.tsx         the toggle for the language, lang-switch.css
    Loader.tsx             the breaker panel: a gauge, a counter with tenths and a lever that is pulled down (unlocks audio)
    Counter.tsx, loader.css  the counter's drums, and the panel's look
    Hud.tsx, hud.css       what lies over the picture: name card, ways to the plain résumé, hint, zones, and the plate at the lower right
    Doings.tsx             all there is to do besides looking: tour, walk, game, card. On the plate, and in a phone's menu
    PhoneBar.tsx, phone.css  a phone's top bar: name chip, clock, sound, menu; and all that is laid out differently on a phone
    dock.ts                where the panel of a zone lies, and what is left of the picture beside it: the camera asks here too
    Icon.tsx               the signs on the buttons, drawn; Dialog.tsx a window that keeps the keyboard inside
    proto.ts, ProtoSwitch.tsx  render presets on trial, behind `?proto` (see Performance)
    WalkUi.tsx, play.css   walk mode's keys, "open" and "drive" prompts and the thumb stick for touch screens
    SeatUi.tsx             first person's card, the names of things, and the keyboard's way to all of them
    DriveUi.tsx            the speedometer, "Get out" and the horn button
    LoyaltyUi.tsx          the punch card: stamps, the secret menu with hints, the coupon, the gold-paint switch
    GameUi.tsx             the game's HUD: shift clock, score, streak, warmth bar, arrow to the next stop, golden file card, summary
    TimeUi.tsx             the clock: four hours to pick from and a switch that lets the day run (phones have it in their bar)
    panels/                the panel of an open zone: ZoneSheet.tsx, its frame Crt.tsx, and what it says, ZoneContent.tsx
  cv/CvPage.tsx            the plain CV route
  Home.tsx                 the front door: the table in front, the diner warmed up behind it
  Diner.tsx                what Home loads lazily: the 3D route, plus entering and leaving it
  experience/park.ts       whether the scene is parked (kept ready, drawing only on demand)
  experience/Warm.tsx      hands the finished scene to the graphics card a little at a time, so that the page stays alive
  lib/wait.ts, along.ts    the wait for the 3D in per cent, and what moves along with it
  lib/calm.ts              long work in small pieces, and none of it while somebody moves the table
  table/Table.tsx          the table at /: the résumé laid flat on a pan-and-zoom canvas
  table/layout.ts          where everything lies, on a wide screen and on a phone, with one pizza or with eight
  table/useCanvas.ts       its camera: drag, wheel, pinch, glide to a frame. On its way the browser pushes and stretches the
                           picture it has, and draws the letters sharp again once it stands. A finger that goes up, down or
                           across keeps it on a straight line, though no thumb goes quite straight
  table/desk.ts            what is under the pointer, what is picked, which boxes are open, what was pushed aside
  table/Sheets.tsx         the papers; PizzaBox.tsx the boxes; Things.tsx what lies between them; Viewer.tsx the stereo viewer
  table/Layers.tsx         the list at the left; Overlay.tsx names, outlines, marks and cursors, drawn above the canvas at one size;
                           Sign.tsx the neon sign that says how far the 3D is
  easter/                  Konami overload, "pineapple", console greeting, #debug lil-gui, the cat, the saucer, the hidden duck
  lib/                     palette, canvas textures (text plates, tyre tracks), power-on helper, device check
public/art/                generated artwork (see "Artwork" below)
```

The things in the diner are parts of a few large meshes, and a component only holds what moves,
shines or can be clicked. What is not modelled in Blender (the desert, the guests, the courier, the
game) is built from primitives and skinned with the material sheets in `public/art/mat` (see
"Artwork").

## Stack

Vite + React + TypeScript · React Three Fiber · @react-three/drei · @react-three/postprocessing ·
GSAP (camera flights) · Web Audio (sound) · lil-gui (`#debug`) · zustand · react-router.

## Controls and easter eggs

- Drag to orbit, scroll/pinch to zoom, click a signpost plate or the bottom nav, `Esc` or Back to return.
- `G` or the "Walk around" button: walk the lot as the courier, seen from behind. `WASD` or the
  arrows to walk, `Shift` to run, `Space` to hop, drag to turn the camera, scroll or pinch to move it
  in and out. Walk up to a zone and press `E` (or tap the prompt) to open it; `Esc` closes the zone,
  and once more leaves walk mode. On touch screens a thumb stick and a jump button appear.
- **The one-minute tour**: "Take the tour", or simply scroll on once you have landed. The visitor scrolls and the camera walks
  through the diner in nine stops, from the sign to the car, with a paper about the résumé at each; the sun goes down on the way.
  One turn of the wheel, one flick of the finger or one press of an arrow key leads one stop on. The red car on the road at the
  foot of the screen shows how far it is, and can be driven by hand; the button beside it lets the tour go by itself, in sixty seconds.
  The camera moves like one on a trolley: it gets going, keeps to its speed and comes to rest, faster on a long way than on a
  short one, but never so fast that it makes one dizzy (`HASTE`, `SPIN`, `RAMP`, `BRAKE` in `tour.ts`).
  A paper whose text in `content.ts` is too long for the screen is set in smaller letters.
  Every paper has a way into the place it is about, and "Go on with the tour" leads back to where one left. `Esc` leaves it,
  `?tour` opens the scene with it.
- **The chair in the Data Lab**: walk up to the lab and press `E`, or open the zone and click the chair (or "Sit down at the
  computer" in its panel). From there you see the lab through your own eyes: drag or use the arrows to look round, scroll or
  pinch to look closer, press anything with a dot. The computer works: press a line on its screen, or type `help`; it opens the
  projects, draws the rain event by event and leads to the operator console. The oscilloscope steps through the Data Lab's
  figures, the poster, the printout and the pinboard say what they are about, the lamp has a switch, the coffee can be drunk
  and the waste basket wants paper balls. `Esc` leans back from a thing, and once more stands up. What the things say comes
  from `dataScience` in `src/content.ts`.
- **The counter with the pizzas**: walk up to the menu stand and press `E`, or open the zone and press "Step up to the counter".
  Every product is a pizza of its own under a glass dome. Press one and it is lifted out and held up to you, with a card about
  the product; drag it (or use the arrows) and it turns; press it again and a slice is torn off and eaten. After the eighth
  there is a fresh pizza. "Look inside" opens a pizza: its slices move apart and a little world comes up between them that shows
  what the product does, step by step. The posters say what I am proud of, the cartons hold the CV as a PDF, the napkins take a message, and
  the bell is a bell.
- "Play delivery", or `E` on the glowing spot in front of the diner while walking: **Half-Life
  Delivery**. Take a pizza from the spot, run it to the customer under the beam, come back for the
  next. There are sixteen kinds of customer (six desert regulars and ten walk-ins off the internet), never the same kind twice running. The shift clock starts at 35 s; every delivery pays some back, a smaller share each round,
  and customers stand further out each round. The bar under the score is the pizza's warmth: the
  warmer it arrives the more it scores, hot deliveries in a row build a streak multiplier (up to ×9),
  a cold one resets it and pays half the time. Tumbleweeds roll across the run: hop them (`Space`) or
  lose footing and a quarter of the warmth. Every third customer is a golden one: triple points, and
  they hand over a line from the CV (a stat, a story, a product). `Esc` quits; an open zone pauses
  the clock. The record and the files found are kept in the browser's `localStorage`.
- `F` next to the delivery car while walking (or tap "Drive the car"): take the wheel. `W`/`S` gas and
  brake (then reverse), `A`/`D` steer, `Space` is the handbrake, `H` the horn, `F` or `Esc` to get
  out. The car is quick on the asphalt and slower on sand, and it stops at the diner, cacti, buttes
  and telephone poles. Leave it anywhere: opening the Delivery zone or leaving walk mode has the
  valet park it back at the diner. On touch screens the thumb stick steers and a horn button appears.
- `L` or "Loyalty card": the **loyalty card**. Ten stamps: one per zone opened, one each for a walk,
  a drive, a first delivery and a golden order. A full card turns into a coupon for one free
  conversation, with the contact links, and comes up by itself, though never over a running shift.
  Under it is the secret menu: seven hidden things, each with a hint. They are: pet the cat by the
  diner (it then follows you, and rides in the car); find the rubber duck far out behind the diner;
  honk three times in a row, or type `ufo` (`нло`); reach 88 mph on the highway; plus the marquee letter,
  the Konami code and `pineapple` below. Five secrets unlock gold paint for the car. The card is
  kept in the browser's `localStorage`.
- `M` toggles sound: the record on the jukebox, and a short sound for whatever is pressed. Nothing else makes a noise.
  Sound mutes itself when the tab is hidden.
- `T` or the clock at the lower right: golden hour, dusk, night, dawn. Picking an hour holds
  it; the button beside them lets the day run again. On phones the clock is a round button that steps to the next hour.
  `?time=night` (or `dusk`, `dawn`, `golden`) opens the scene at that hour and keeps it there.
- Click the jukebox by the back wall, or press `J`: the next of four records.
- Konami code (↑↑↓↓←→←→BA): reactor overload, pizza rain, then "Reactor stable. Pizza saved."
- Type `pineapple`: a pineapple pizza appears and the robot comments.
- Click the flaky letter on the marquee five times: it burns out, gets fixed, "Bug fixed.".
- Click the holographic pizza: it falls apart and pulls itself together.
- The "Classified" pizza unlocks after all other pizzas have been viewed.
- `#debug` in the URL opens a lil-gui panel (post-processing, exposure, a time-of-day slider, and what a frame costs: draw calls, triangles, textures, pixel ratio).
- `?force3d` skips the device check. `?hq` pins the resolution at its ceiling instead of letting it follow the frame rate.
- Open the browser console for a note to developers.

## Accessibility and fallbacks

- `Skip to plain CV` is always visible; `/cv` has no effects and works without JavaScript-heavy features.
- No WebGL, ≤2 CPU cores or ≤2 GB device memory: the visitor gets the table without the "See it in 3D" sign; `/3d` shows the table too.
- `prefers-reduced-motion`: no flicker, grain, glitch or camera shake; flights are short and linear; ambient objects stay put, the dust hangs still and the mast's beacon is steady. The day does not run by itself: the scene goes straight to the visitor's hour and stays there, and picking another changes it at once, with no sweep of the shadows. The highway is empty, the birds stay on their wire, there is no dust devil or shimmer, the moths and fireflies hold still, and the cook only rolls the dough.
- On the tour `Tab` goes through the links of all papers, and each paper comes up with its links. With `prefers-reduced-motion` the
  camera cuts from stop to stop. All of its text is in the page from the start.
- In first person `Tab` goes from thing to thing: the head turns to each, and `Enter` presses it. The computer's screen is in the page as text too.
- Lamp flicker, the marquee chase, the critical lamp and the overload flash all stay at or below 3 Hz.
- Phones (a window that is narrow, upright, or as low as a phone on its side): the camera pulls back far enough to hold the whole sign, touch orbit works.
  The panel of a zone lies across the lower half, or stands at the right when the phone is turned on its side; so does the card
  in first person, whose buttons stay in sight however much there is to read.
  The name card and the buttons fold into a bar: a small name chip, round buttons for the hour and the sound, and
  a menu with the tour, "Walk around", "Play delivery", the loyalty card and the links to the CV. The zones are one row
  of short names along the bottom. While walking, the chip becomes a red "Stop walking" button.
  On the tour only the sound button stays, under the road or beside it.
- Up to 1100 px a window has no room for both the row of zones and the hint at the lower left, so the hint is there when it is needed:
  on foot, at the wheel, during a shift and in first person.
- Whatever a finger has to meet is at least 44 px high. Text that types itself out is there from the start for a screen reader,
  and takes its room from the start, so that no button runs away.

## Performance notes

Picture quality follows the frame rate, one rung of a ladder at a time (`experience/quality.ts`).
A desktop starts at the top: the device's pixel ratio, capped at 2, with 4× multisampling. A phone
starts at 1.5 with the same edge smoothing and can climb to 2; going down it gives up resolution
first (to 1) and the smoothing last, ending at 0.75. `experience/Pace.tsx` reads the frame rate two
seconds at a time: two slow readings step a rung down, three fast ones try the rung above, and a
rung that proved too much is not tried again, so the picture settles instead of pumping. (It
replaced drei's `PerformanceMonitor`, whose `flipflops` limit counts every step, up or down: after
four steps it dropped any device, however fast, to the lowest resolution for good.) `?hq` pins the
top rung. `?proto` adds a small switch at the left edge with two sharper presets to try on a real
device (twice the pixels with SMAA, or 2.5x held with 4x MSAA) and a readout of the resolution and
frame rate; the first position is this ladder, and without `?proto` nothing changes. The sun casts real shadows, but the diorama barely moves, so its shadow map (2048 px)
is drawn a handful of times while the scene settles and once more after a zone opens, then kept:
`scene/sun.tsx` re-bakes it and marks every lit, solid mesh as a caster (`userData.noCast` opts
out the terrain and whatever moves). It also makes the map's target itself: three.js would give it a
colour picture as well, which nothing ever reads, and 32 MB in place of 12. `scene/Grounding.tsx` bakes a second, soft map from straight
below: the shade around the foot of everything on the lot, drawn four times as the scene settles.
It is drawn into a cleared, transparent target. (drei's `ContactShadows` leaves the renderer's
clear colour in its map, so with an opaque clear colour it laid a pale veil over the whole lot
that no night could darken.) The pale, dusty look that veil gave the sunlit dirt now comes from
the dirt's own material, which mixes in the haze colour of the hour (`scene/dust.ts`), so it goes
dark with the sky. There is one post-processing pass: bloom,
then ACES tone mapping, vignette and grain. Bloom spreads whatever a pixel holds, so a single one that is not a
number would black out the whole picture for as long as it is there: `experience/glow.ts` keeps such a pixel out of it. A rung with
more or less edge smoothing changes the buffers of that pass and does not build it anew. As for brightness, the renderer's exposure in `experience/Experience.tsx`
sets how bright the sunlit ground lands. The clock moves the sun, and the map follows it without
becoming a per-frame cost: while the hour changes the map is drawn again only once the light has
turned a set angle and a set time has passed (0.006 rad and 0.08 s on desktop, 0.05 rad and 0.5 s
on phones), and once more when the clock comes to rest. Left to run, a full day takes eight
minutes, which works out at roughly two bakes a second on desktop and one every few seconds on a
phone; a held hour costs nothing. Day and night are one set of numbers in `scene/daylight.ts`
(light, sky tint, exposure, and `lamp`, the weight the painted pools of lamp light get), read by
everything else each frame, so no material or light is rebuilt as the hour changes. After dark the
moon is the one shadow-casting light, strong and blue enough that the desert, the buttes and the
far side of the diner still read, with the sky's own blue filling its shadows; the lot is lit by
the same lamps as by day. All their light is in the baked pictures and there is not one point light;
the bulbs of the festoons and of the sign are instanced meshes with no light of their own. `LAMPS` in
`hall/light.ts` and `front/light.ts` dims or brightens every lamp at once.

The desert is built to cost little: the sand is one mesh, the buttes are merged into one, and the
cacti, rocks, sagebrush and telephone poles are one instanced mesh each, so the whole surroundings
are about fifteen draw calls. Everything on the sand takes its height from `groundY` in
`scene/terrain.ts`, and placement is seeded, so the desert is the same on every visit. What a frame
takes is in the table under "The diner". Guests, customers, the courier and the cat
are made of dozens of small parts and cast in one piece when they come on (`scene/cast.tsx`): only a
head that turns or a leg that walks stays a mesh of its own. Walk mode adds the courier, and on desktop the sun's shadow map is drawn again on every
frame the courier moves, so walking costs roughly a second pass over the casters; on phones the
courier gets a painted blob shadow instead and the map stays baked. The courier collides with
circles and capsules listed by hand in `scene/walk/walk.ts`, not with the meshes: move a prop and
its collider has to move with it. The delivery game draws at most a customer, two beams, a box
and seven tumbleweeds while a shift runs, and its rules cost nothing to speak of: one distance check per tumbleweed per frame. What lives around the diner is
kept as cheap: a vehicle on the highway is two merged meshes plus its lamps, and there are never
more than two; the birds are two instanced meshes; the moths, the fireflies, the dust devil and
the steam are small point clouds; the shimmer is one plane. Nothing that moves casts a shadow
(`userData.noCast`). On phones there are fewer of each, one patron instead of two and two
tumbleweed runs instead of four. The golden files come from
`content.ts` (stats, stories, products), so content published from the operator console shows up
in the game without a code change; entries still marked TODO are left out. To retune the game,
the numbers are at the top of `game/delivery.ts` and in `makeOrder` and `deliver` there.

What weighs most on the graphics card is pictures that are decoded to four bytes a pixel: the painted
sky, the sand, the billboard and every canvas with lettering. The diner's own colours, and most
of its light, stay compressed there (KTX2), a quarter of the size or less. If phones struggle, the sheet
with the posters and pizzas (`front/kiosk.ts`) and the sky are the first to make smaller.

The artwork in `public/art` is WebP, about 3.8 MB in all with the screenshots and the small copies; the
material sheets make up about 0.25 MB of it. Relief comes from `bumpMap` reusing each sheet's own colour image,
so it costs no extra download. Reflections use one small painted panorama (`mat/env.webp`) as the
scene environment, and its strength follows the power-on sequence.
three.js and the scene are code-split: `/cv` never downloads them, and neither does the table
before it is on screen. `vite.config.ts` files React (with the router and zustand) in a chunk of
its own and three.js with everything 3D in another, with `includeDependenciesRecursively: false`:
rolldown otherwise pulls a group's dependencies in with it, which put React inside the 3D chunk
and made the first page wait for all of three.js (460 KB gzipped). The price of that setting is that
two chunks can end up waiting for each other, and then a visitor gets the table in place of the diner
without a word of why; `noCircles()` in the same file stops the build if it happens. (The dev server has
no chunks: try such changes on `npm run build`.) What only the building needs, three's file
loaders, stays out of the shared chunk. The page fonts are WOFF2
(VT323 went from 147 KB to 31 KB); the TTF files stay beside them for browsers without WOFF2 and for the
model scripts, which read only those. `index.html` preloads the loader's letters and backdrop only for a visit that opens
straight into the diner.

What every visit needs before anything can be drawn is named in the page itself, so that it all comes in one go: the published
content, the app with its styles and, for a visit in Russian, the Russian texts (`allAtOnce()` in `vite.config.ts`
puts in the names that change with every build). Otherwise each of these files tells of the next one, and the visitor waits
for four trips to the server in a row. The typefaces follow while the page is being put together (`main.tsx`). Whether the browser draws in 3D at all is asked only when the table is there (`draws3D()`), for
nothing else is drawn until that is answered.

On Lighthouse's slow-4G profile (1.6 Mbit/s, 150 ms round trip, phone
viewport, cold cache) the table went from 5.5 s and 894 KB to 2.0 s and 169 KB, and the diner
behind it became ready at 12.4 s instead of 13.8 s.

Where a frame of the diner before this one went (see "The diner"), measured in December 2026 in headless Chromium with a software
GPU, so the proportions count and the absolute numbers do not: about 79% is shading the lit materials,
12% the post-processing and 9% the geometry itself. Taking all seventeen point lights away made a
frame about a third faster, the bump maps about 15%; the cached shadows cost almost nothing, and
JavaScript, three.js's own render loop included, is 2 to 3% of the time. Removing a single lamp
was within the noise, so the lamp light was left as it is until the hall was rebuilt without any. There
the dearest thing turned out to be a filter: noise that is soft anyway was looked up with 4× anisotropy
three times for every pixel of the outside, and doing without took a third off the view from the lot.

## Artwork

Everything in `public/art` was generated for this project from text prompts and then resized
and converted to WebP, except the product screenshots in `shots/`. No stock images are used.

| Files | Where it shows | Made with |
| --- | --- | --- |
| `hero.webp`, `hero-portrait.webp` | loader backdrop (landscape and portrait phones) | Higgsfield |
| `og.jpg`, `og-ru.jpg` | what a shared link shows, 1200 by 630, in English and (at `/ru`) in Russian | the scene itself (`?time=dusk&hq`), with a paper card laid over it |
| `sky.webp` | the backdrop: painted at golden hour, tinted in a shader for the other hours | Higgsfield |
| `sand.webp`, `wood.webp` | desert sand and the dirt lot, the diner's back wall | Figma AI image generation |
| `billboard.webp` | roadside billboard | Figma AI image generation |
| `tourricon.webp`, `fit-fresh.webp`, `mobile-jarvis.webp`, `jpass.webp`, `lefiria.webp` | product posters: the menu stand's lightboxes, Menu panel, `/cv` for a product without a screenshot | Figma AI image generation |
| `kyrgyzreos.webp`, `the-path.webp`, `pult.webp` | the posters of these three | Blender, by `scripts/world/poster.py`: a photograph of the product's little world, painted over |
| `shots/*.webp` | `/cv` | screenshots of the products themselves, December 2026 (Mobile Jarvis and Fit-Fresh are filled with invented data) |
| `pizza-*.webp` | painted tops of the pizzas: under the cloches as seen from the street, in the boxes on the table | Higgsfield; `pizza-kyrgyzreos`, `pizza-the-path` and `pizza-pult` from their own models, by `scripts/pizza/picture.py` |
| `../pizza/*` | the same pizzas as models, for the counter in first person | Blender, by `scripts/pizza` |
| `../world/*` | the little worlds inside the pizzas: a model each, and its light by day and by night | Blender, by `scripts/world` |
| `rain.webp`, `postcard.webp`, `wallpaper.webp` | Data Lab poster, framed postcard, diner wallpaper | Higgsfield |
| `testcard.webp` | idle picture on the About television | Higgsfield |
| `table/*.webp` | what lies on the table: cutlery, plate, cups, phone, the stereo viewer and its reel | Blender, by `scripts/table/things.py` |
| `table/look-left.webp`, `table/look-right.webp` | the four looks into the diner in the viewer, a strip for each eye | the site itself, by `scripts/table/looks.mjs`: run it again when the diner has changed |
| `breaker-panel.webp`, `breaker-handle.webp` | the lever of the loader | Blender, by `scripts/table/breaker.py` |
| `emblem.webp`, `favicon.png`, `apple-touch-icon.png` | house emblem: counter, loader, name card, tab icon | Higgsfield |
| `mat/cactus.webp`, `mat/pole.webp` | saguaro skin; telephone poles | Higgsfield |
| `mat/walnut.webp`, `mat/cloth.webp` | read by the model scripts, not by the site: the wood of the lab bench, the jukebox and the television; the cloth over the jukebox's speaker and the television's | Higgsfield |
| `mat/dough.webp` | the dough on the counter and in the cook's hands | Higgsfield |
| `mat/env.webp` | golden-hour panorama that the chrome, glass and enamel reflect (made from `sky.webp`: the sky over a blurred ground half) | Higgsfield |
| `mat/road.webp` | the two-lane highway, tiled along its length | Higgsfield |
| `mat/strata.webp` | red sandstone for the buttes and the boulders | Higgsfield |
| `mat/scrub.webp`, `mat/weed.webp` | sagebrush and tumbleweed cut-outs (transparent WebP, keyed from a black background) | Higgsfield |
| `mat/card.webp`, `mat/boxlid.webp` | kraft cardboard and the printed lid of the pizza boxes in the delivery game; the lid is on the boxes behind the counter too | Higgsfield |
| `small/*.webp` | the product posters and pizzas once more, in the size the menu stand shows them | the pictures above, by `scripts/hall/pack.py small`: run it again when one of them is replaced |
| `../hall/*`, `../front/*` | the diner, inside and outside: its model, colours and light | Blender, by `scripts/hall` (the poster in the lab is `rain.webp` with its title set on it) |

The sheets are mapped in `src/scene/materials.tsx`. `useMat(name, repeatX, repeatY)` returns a
tiling copy of a sheet (mirrored repeats hide the joins). The weave of clothes and the nap of fur are not
sheets but a shader (`Woven` in `scene/game/parts.tsx`).

A product's poster is set by `art` / `artAlt` in `src/content.ts` and its pizza by `pizza`
(the shipped products default to `public/art/pizza-<id>.webp`, new ones to the house pizza).
The operator console uploads both: it crops a poster to 1024×768 and a pizza to 512×512 WebP.
A pizza that was uploaded has no model: at the counter it is held up and turned like the others, but it cannot be cut.

## The diner

The diner was first put together in the browser, from boxes and cylinders, and lit by lamps that
the graphics card works out again for every pixel of every frame. In December 2026 it was rebuilt in
Blender, inside and out: shapes that are modelled rather than stacked, in a few large meshes, with light
that is worked out once and painted on. (The first one is in the git history, up to `f34e770`.)

**Inside**, everything is painted onto two sets of pictures: `props` (the Data Lab and the jukebox)
and `kitchen` (the counter, the oven, the cook, the television and the back wall). The room and both
sets have pictures of the light as well: what the ceiling lamps give, what the lab's own lamps and
screens or the core of the oven give, and what comes in from the sky. `scene/hall/light.ts` adds
them up by how strong each is at the moment, so the breaker, the oven and the hour change the room
as they always did, for three texture reads and no lamp. When the reactor is overloaded it is the
room's own lamps that turn red (`alarm` in `scene/daylight.ts`), coming and going slowly enough to be
safe, and staying red for a visitor who asked for less motion. The sun and the moon move, so they are not
in the pictures: they stay live and keep their shadows. What polished things mirror is the room
itself, photographed from two places in it (`scene/hall/mirror.ts`).

**Outside** there is too much to paint: the building, the sign, the yard, the menu stand and the car.
There every corner of a mesh carries the number of its paint (one of 52, in `scripts/hall/outmats.py`)
and of its lamp. Two pictures say the rest: what light of the lamps falls on a place and how much of
the sky it sees, and how deep in a corner or how near an edge it is. From these `scene/front/light.ts`
works out the colour, the grime in the corners, the chipped edges and the dust on whatever faces up.

**What is not in the bake** is whatever moves and whatever `content.ts` or the operator console can
change. The sign's letters are drawn in the page's own font, and their outline is given depth
(`front/letters.ts`); all other lettering outside is on one sheet (`front/writing.ts`). The menu stand
is a bay that repeats, for one to eight pizzas (`front/kiosk.ts`). Screens, chart paper and fuel rods follow the
content, and the faces of the oven's gauges are drawn by themselves so that one can read them (`liftFaces` in
`hall/load.ts`). All the moving parts of a set are one mesh hung on numbered hooks (`hall/hang.ts`), and lamps
and lit parts are numbered too (`SLOT` in both `light.ts` files), so a component only turns hooks and
sets strengths. Guests, the courier and the cat are not baked; they get the light of the same lamps
from `hall/live.ts`.

**Where things are seen from** depends on the window. The panel of a zone stands beside the picture, or lies at its foot
where the window is upright (`ui/dock.ts`). Every zone has a view for each (`wide` and `tall` in `scene/layout.ts`), which says
how much of the picture must be free for all that matters to be in it; the camera moves it into the free part and steps back
if that is small (`scene/view.ts`). All of it follows the window as it is now (`state/screen.ts`): a phone can be turned at any time.
Only how much is drawn is decided once, when the page opens (`store.mobile`).

**What it costs**, against the first diner, in December 2026:

| | first diner | rebuilt |
| --- | --- | --- |
| Draw calls a frame, post-processing included | 577 (440 on a phone) | 93 (83) |
| Point lights | 16 | none |
| Triangles in the scene | 113,000 | 342,000 |
| Time for a frame, software GPU, so only the proportion counts | 1 | 0.94 from the lot, 0.90 in front of the counter, 0.84 at the oven, 0.78 in the Data Lab, 0.85 at the menu stand, 0.87 at the car |
| On the graphics card, every texture and buffer counted | 152 MB | 133 MB |
| To download on the way into the diner, as Vercel sends it | 3.1 MB | 6.2 MB |

**To change it**, edit the model and bake it again. The model is Python too, in `scripts/hall`.
Inside: `shell.py` is the room, `counter.py`, `reactor.py`, `robot.py`, `tv.py`, `wall.py`, `lab.py` and
`juke.py` what stands in it, `hall.py` puts it together and `paint.py` and `maps.py` hold the materials.
Outside: `facade.py`, `roof.py`, `kiosk.py`, `yard.py` and `car.py`, with `front.py` and `outmats.py`.
`kit.py` has the shapes everything is made from. It needs Python 3.13, the `ktx` tool from Khronos
([KTX-Software](https://github.com/KhronosGroup/KTX-Software/releases)) and Node for glTF Transform:

```bash
cd scripts/hall
python3.13 -m venv .venv && .venv/bin/pip install bpy==5.3.1 pyoidn pillow    # Blender as a Python module
PYTHON=.venv/bin/python KTX=/path/to/ktx ./all.sh quick     # about ten minutes on four cores, rough light
PYTHON=.venv/bin/python KTX=/path/to/ktx ./all.sh           # the real thing, about an hour
PYTHON=.venv/bin/python KTX=/path/to/ktx ./all.sh front     # only the outside (or `hall`), about ten minutes
.venv/bin/python look.py /tmp/looks lab,desk                # only a look at the model, straight from Blender
```

The pizzas have a kitchen of their own, `scripts/pizza`: `recipes.py` says what goes on each, `shapes.py` how a slice of
sausage or a leaf is made, `bake.py` models one from half a million faces and writes down what is to be seen from above: its
colour, which way every spot faces, how rough and how high it is. `pack.py` makes the eight light slices for the site out of
that, with one picture for the colour and one for the light. Modelling and baking one takes about two minutes:

```bash
cd scripts/pizza
../hall/.venv/bin/python bake.py jpass && KTX=/path/to/ktx ../hall/.venv/bin/python pack.py jpass
```

The table and the stand as seen from the street show a painted top instead. For a new pizza it can be made from the model:
`bake.py look 1024 <name>` takes a picture from above and `picture.py <name>` paints it over, in the hand of the others
(`scripts/brush.py`).

The little worlds inside the pizzas are in `scripts/world`, a file for each product, named after its `id` with underscores.
One unit there is the way from the middle of a pizza to its rim. A thing that moves is one of at most eight movers with a
pivot of its own; what they do is not in the model but in `src/scene/front/acts.ts`, so it can be changed without a bake.
`look.py` shows a world straight from Blender in some twenty seconds, inside the pizza that `scripts/pizza` has made, `bake.py` paints its light by day and by night, and `pack.py`
writes `public/world/` and `src/scene/front/worlds.json`. All worlds are packed at one brightness (`WHITE` there), whatever lamps burn
in them. A product without a world has no "Look inside".

```bash
cd scripts/world
../hall/.venv/bin/python look.py jpass night                # only a look
../hall/.venv/bin/python bake.py draft jpass                # half a minute, rough light; without `draft` about five minutes
KTX=/path/to/ktx GLTF="npx @gltf-transform/cli" ../hall/.venv/bin/python pack.py jpass
```

A world can sit for its product's poster too. `poster.py` says for each where the camera stands, what is moved or left out
and what the sky looks like; the picture is then given ink lines and brush strokes:

```bash
../hall/.venv/bin/python poster.py pult 640 8 look          # half a minute, to .work/
../hall/.venv/bin/python poster.py pult                     # public/art/pult.webp
```

`all.sh` writes `public/hall/` and `public/front/`, and next to the code that reads them
`hall/baked.json` and `front/baked.json`. Before anything is painted, `sight.py` looks at the model from
everywhere a visitor can stand: faces nobody can see are left out, and those one can walk up to get
more of the picture than those far away. It also looks into the finished room half a million times at
random and lists where one can see through it: the site draws only the front of each face, so a hole
there does not show in Blender. A single step can be done again by itself; `bake.py`, `outside.py` and
`pack.py` say at the top which steps there are.

## Sounds

There are two kinds: the record on the jukebox, and one short sound for whatever is pressed. The diner makes
no noise by itself: no hum, no ticking, no engine.

Everything is synthesized, no third-party samples are used, so there is nothing to license.
`scripts/gen-tunes.mjs` plays the four records, 23 to 43 seconds each: a lullaby for vibraphone, a boogie shuffle, a slow
dance and a twist. They are our own tunes, written as notes in the script, not arrangements of existing songs.
`scripts/gen-sounds.mjs` makes the presses: a tap, a switch, a bubble, a bell, a chime, the robot, a horn, a meow, a quack.
Both use `scripts/synth.mjs`, which is there to keep crackles out:

- every note swells in and dies away, and nothing in the band hisses (no brushes, no cymbals);
- a tune is laid on a loop, so whatever rings past its end carries on at its start. The file goes on for 0.2 seconds
  into its own beginning, and `audio/player.ts` jumps back inside that stretch;
- a sound with a jump in it is not written at all.

In the browser `audio/player.ts` fades whatever it turns up or down, muting included, and asks for a longer buffer than
usual, so that a busy moment of the 3D scene does not tear a hole in the music. Browsers that cannot play Ogg Vorbis
(Safari before 18.4) get the `.m4a` files. `audio/jukebox.ts` lists the records; each is downloaded when it is first put on.

Fonts are VT323, Monoton, Righteous, IBM Plex Mono and Kalam, all under the SIL Open Font License (`public/fonts/OFL.txt`).

## Deploy

The operator console publishes to the branch the hosting builds, so point the hosting at the
branch this folder lives on.

**Cloudflare Pages**: create a project from this repository with
root directory `site`, build command `npm run build`, output directory `dist`.
`public/_redirects` already rewrites every path to `index.html` so `/cv` works on reload.

**Vercel**: import the repository and set the root directory to `site`. `vercel.json` in this
folder carries the rest (Vite preset, `npm ci`, `npm run build`, output `dist`, the rewrite of
every path to `index.html` so `/cv` works on reload, long caching for the hashed files in
`/assets`). While this folder is not on the default branch, the import cannot see it: import
first, then in Settings set Root Directory to `site` and, under Environments → Production, the
branch to track, and deploy that branch.

The site's own address is written out in `index.html` (the picture for shared links, and the note for search engines that
says whom the page is about), `public/robots.txt` and `public/sitemap.xml`: change it there if the site moves.
