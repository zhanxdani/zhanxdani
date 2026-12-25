/**
 * All human-readable content for the site lives here.
 * The table, the 3D pizzeria, the plain /cv page and the PDF printed from it read from this file.
 * An empty field, or one marked TODO, is left out wherever it would be shown.
 *
 * These are the defaults. The operator console (hidden in the Data Lab terminal) can
 * replace any of them without a code change: see `content-overrides.ts` and the README.
 *
 * Everything is written in English here. Its Russian stands in `content.ru.ts`: whoever changes a text
 * here changes it there too, and `npm run ru` says what has been forgotten.
 */
import { inRussian, pick } from './content-overrides';
import { count, t } from './lang';

/** False for an empty field and for a placeholder somebody still has to fill in: a visitor sees neither. */
export const real = (v?: string): v is string => !!v?.trim() && !v.includes('TODO');
/** A number the way the site writes it: 1470 and "+" become "1,470+". */
export const figure = (value: number, suffix = '') => `${count(value)}${suffix}`;

/** Links may only go where a link should: no script URLs from loaded content. */
const safeUrl = (u: string, fallback = '') => (/^(https?:\/\/|mailto:|\/)/i.test(u) ? u : fallback);
/** Pictures are files under /art, or images embedded by the console while a draft is being previewed. */
const safeArt = (u: string, fallback: string) => (/^\/art\/[\w./-]+$/.test(u) || /^data:image\/(webp|png|jpeg);base64,/.test(u) ? u : fallback);

const personRaw = pick('person', {
  name: 'Zhantai Dan',
  nickname: 'Zhantonio',
  title: 'Full-stack / AI Product Engineer',
  tagline: 'Atomic-powered Full-stack / AI Product Engineer',
  slogan: 'Baked by fission. Shipped to production.',
  pitch:
    'One person takes a product from idea and design to code, AI and data, and ships it.',
  location: 'Prague, Czech Republic',
  /** For the clock in the lab: the name of the zone as computers know it. */
  timeZone: 'Europe/Prague',
  languages: ['English', 'Russian', 'Czech'],
  email: 'connect@tourricon.com',
  links: {
    github: 'https://github.com/ZhanXdani',
    linkedin: 'https://www.linkedin.com/in/zhantaidan',
    x: 'https://x.com/zhantvi',
    cvPdf: '/cv.pdf',
  },
  path: [
    'Graphic designer',
    'UX/UI designer',
    'Full-stack developer',
    'Founder of AI startups',
  ],
  current: 'Currently deep in data science.',
  openTo: ['Product companies looking for a one-person idea-to-production engineer', 'Co-founding AI ventures'],
});

export const person = {
  ...personRaw,
  links: {
    ...personRaw.links,
    github: safeUrl(personRaw.links.github, 'https://github.com'),
    linkedin: safeUrl(personRaw.links.linkedin),
    x: safeUrl(personRaw.links.x, 'https://x.com'),
    cvPdf: safeUrl(personRaw.links.cvPdf, '/cv.pdf'),
  },
};

/** What the downloaded PDF is called. */
export const cvFile = `${person.name.trim().replace(/\s+/g, '-')}-CV${t('', '-RU')}.pdf`;

export type Product = {
  id: string;
  name: string;
  kind: string;
  /** `demo` is open by invitation only, and `idea` to nobody yet: it is still in the oven. */
  status: 'live' | 'demo' | 'idea';
  url?: string;
  blurb: string;
  role: string;
  proud: string;
  /** More to know, for the reader of /cv and its PDF. */
  highlights?: string[];
  stack: string[];
  /** Poster artwork in /public/art, shown on the kiosk lightbox and in the Menu panel. */
  art: string;
  artAlt: string;
  /** What the product really looks like, for /cv: a wide screenshot, and one taken on a phone. */
  shot?: string;
  shotPhone?: string;
  shotAlt?: string;
  /** Top-down picture of the pizza itself. Optional: products without one are served the house pizza. */
  pizza?: string;
  /** "Toppings" shown falling onto the pizza in the Menu zone. */
  toppings: string[];
  secret?: boolean;
};

const productsDefault: Product[] = [
  {
    id: 'tourricon',
    art: '/art/tourricon.webp',
    artAlt: 'Poster: hikers meet a guide on horseback by a yurt and an alpine lake under the Tian Shan peaks.',
    name: 'Tourricon',
    kind: 'Marketplace',
    status: 'live',
    url: 'https://tourricon.com',
    blurb:
      'Tour marketplace for Kyrgyzstan: travellers book local guides directly, with no agents in between.',
    role: 'Founder. Product, design, architecture and code.',
    proud:
      'From first commit to a live marketplace in 8 weeks: catalog with moderation, requests through a Telegram bot, verified reviews, three languages, dashboards for travellers, organizers, moderators and admins.',
    highlights: [
      'About 40 tours from 30 local organizers in 7 regions are on the site (December 2026).',
      'Moved production from a no-code AI builder to infrastructure I control in one morning, after rehearsing the move on a copy of the data.',
      'Native apps for iPhone (Swift) and Android (Kotlin) are written; neither is in the stores yet.',
    ],
    stack: ['TypeScript', 'React', 'Postgres', 'Supabase', 'Cloudflare', 'Playwright', 'Swift', 'Kotlin'],
    shot: '/art/shots/tourricon.webp',
    shotPhone: '/art/shots/tourricon-phone.webp',
    shotAlt: 'Tourricon: the home page with tour search and categories, and a tour to a red canyon by Issyk-Kul open on a phone.',
    toppings: ['React', 'Postgres', 'Supabase', 'Cloudflare'],
  },
  {
    id: 'kyrgyzreos',
    art: '/art/kyrgyzreos.webp',
    artAlt: 'Poster: a tower crane sets a storey on a house; behind it the town turns into the lines of a blueprint.',
    shot: '/art/shots/kyrgyzreos.webp',
    shotAlt: 'The director\'s screen of KyrgyzREOS in Russian, with demo data: three houses on a map in 3D, one of them 42 days late, one 12 days late and one on schedule.',
    name: 'KyrgyzREOS',
    kind: 'Construction control',
    status: 'idea',
    blurb:
      'One screen for the director of a building company: how many days late each house is, what a day of delay costs, and which work has really been accepted.',
    role: 'Solo. Product, design and architecture are mine; AI agents write the Rust and the tests.',
    proud:
      'Change the pace of work and the finish date moves at once: the same Rust code runs on the server and, as WebAssembly, in the browser.',
    highlights: [
      'It checks the 3D model of a house against the Kyrgyz earthquake code and Eurocode 8, right in the browser, and marks where the two disagree. A first look, not a replacement for an engineer.',
    ],
    stack: ['Rust', 'WebAssembly', 'Postgres', 'React', 'TypeScript', 'Three.js'],
    toppings: ['Rust', 'WebAssembly', 'Postgres', 'Three.js'],
  },
  {
    id: 'fit-fresh',
    art: '/art/fit-fresh.webp',
    artAlt: 'Poster: an athlete swings a kettlebell beside a fruit smoothie and a stopwatch.',
    name: 'Fit-Fresh',
    kind: 'Telegram Mini App',
    status: 'live',
    url: 'https://fit-fresh.vercel.app',
    blurb: 'Workouts, progress tracking, a smoothie menu and a PRO plan for a fitness coach.',
    role: 'Solo developer and designer.',
    proud:
      'Caught a bug only iPhones could see: WebKit cancels a navigation that starts while the app boots. Every Mini App change is now also checked in WebKit.',
    stack: ['TypeScript', 'React', 'Telegram Mini Apps', 'Playwright'],
    shot: '/art/shots/fit-fresh.webp',
    shotAlt: 'Two Fit-Fresh screens in Russian, with demo data: the week of workouts on the home screen, and a weight chart on the progress screen.',
    toppings: ['Telegram', 'React', 'WebKit'],
  },
  {
    id: 'the-path',
    art: '/art/the-path.webp',
    artAlt: 'Poster: a snow leopard cub in an orange scarf on a road of lanterns and crescents that leads up to a tiled arch in the mountains.',
    shot: '/art/shots/the-path.webp',
    shotAlt: 'The home screen of The Path in Russian, by day and by night: a snow leopard cub in a scarf before a mosque, and the first lesson, "What is Islam".',
    name: 'The Path',
    kind: 'Learning app',
    status: 'idea',
    blurb:
      'A free way to learn Islam step by step, in Russian: 38 short lessons, prayer times, the Quran with a translation, and a compass that finds the way to Mecca.',
    role: 'Solo. Product, design and architecture are mine, AI agents write the code, and an imam has the last word on the texts.',
    proud:
      'No text goes public before an imam has approved it, and any later edit takes the approval off again.',
    highlights: [
      'It works offline and asks for no e-mail and no phone number. There are no ads, no coins and no leaderboards, and nobody is shamed for a missed day.',
    ],
    stack: ['TypeScript', 'Next.js', 'React', 'Playwright'],
    toppings: ['Lessons', 'Offline', 'Next.js'],
  },
  {
    id: 'mobile-jarvis',
    art: '/art/mobile-jarvis.webp',
    artAlt: 'Poster: a friendly robot at a desk catches paper airplanes flying in through the window and files them as notes.',
    name: 'Mobile Jarvis',
    kind: 'Personal Telegram Mini App',
    status: 'live',
    blurb:
      'An inbox for thoughts and tasks: ideas sent from Telegram land with a Claude agent on my Mac.',
    role: 'Solo developer. Built for my own daily use.',
    proud: 'Claude sorts the inbox and does the tasks I tick; the report lands back in the inbox.',
    stack: ['TypeScript', 'Telegram Mini Apps', 'Claude Code'],
    shot: '/art/shots/mobile-jarvis.webp',
    shotAlt: 'The Mobile Jarvis inbox with example tasks; one is marked "Claude\'s on it".',
    toppings: ['Telegram', 'Claude', 'macOS'],
  },
  {
    id: 'pult',
    art: '/art/pult.webp',
    artAlt: 'Poster: an octopus in headphones runs a television studio at the bottom of the sea, with something to do for every arm.',
    shot: '/art/shots/pult.webp',
    shotAlt: 'Two Pult screens in Russian, with test videos: the plan for today, and a Short that waits for "Fix" or "Approve".',
    name: 'Pult',
    kind: 'AI video studio',
    status: 'idea',
    blurb:
      'A studio for one person with several YouTube channels: talk to the camera, let the laptop do the editing, and approve every video from the phone.',
    role: 'Solo. Product, design and architecture are mine; AI agents write the code.',
    proud:
      'Nothing is published before a human presses Approve. If something is off, one button sends the video back to the scissors.',
    highlights: [
      'It checks its script against the article the topic came from: every claim gets an exact quote, or a mark that the source does not say so.',
      'The editing never leaves the laptop: Whisper, ffmpeg and a local model cut the pauses and the retakes, add subtitles and a cover, and make Shorts that follow the face.',
    ],
    stack: ['Node.js', 'ffmpeg', 'Whisper', 'Gemma', 'Ollama', 'YouTube API'],
    toppings: ['ffmpeg', 'Whisper', 'Gemma', 'Shorts'],
  },
  {
    id: 'jpass',
    art: '/art/jpass.webp',
    artAlt: "Poster: a blindfolded robot passes a sealed envelope through a vault's mail slot; the keys hang inside, out of its sight.",
    name: 'jpass',
    kind: 'Agent security tool',
    status: 'live',
    blurb: 'AI agents sign in and store keys for me without ever seeing a password.',
    role: 'Solo developer.',
    proud:
      'Keys the AI never sees: no password ever appears in the chat, the logs or the terminal.',
    stack: ['TypeScript', 'Claude Code'],
    toppings: ['Keys', 'Agents', 'Vault'],
  },
  {
    id: 'lefiria',
    art: '/art/lefiria.webp',
    artAlt: 'Poster: a film camera and a studio microphone under dust sheets on a spot-lit stage.',
    name: 'Lefiria',
    kind: 'Voice AI agent',
    status: 'demo',
    url: 'https://lefiria-landing.vercel.app',
    blurb:
      'A voice AI agent that produces a creator\'s blog: topics, scripts, a teleprompter for filming, a food diary through the camera and a nightly look at competitors.',
    role: 'Co-founder. Product and code.',
    proud: 'Two people took it from the first commit to a demo by invitation in two weeks, with more than 750 automated tests behind it by now.',
    stack: ['TypeScript', 'React', 'Supabase', 'Claude API', 'ElevenLabs', 'MediaPipe'],
    shot: '/art/shots/lefiria.webp',
    shotAlt: 'The Lefiria landing page in Russian: "A day with Efi", next to Efi, a pink marshmallow with a voice.',
    toppings: ['Voice', 'Camera', 'Scripts'],
    secret: true,
  },
];

/** Every field a product can have, so the optional ones survive loading and the console can offer them. */
export const PRODUCT_SHAPE = {
  id: '', name: '', kind: '', status: 'live', url: '', blurb: '', role: '', proud: '', highlights: [''],
  stack: [''], art: '', artAlt: '', shot: '', shotPhone: '', shotAlt: '', pizza: '', toppings: [''], secret: false,
};
/** Shown for a product that has no poster of its own yet. */
export const DEFAULT_ART = '/art/testcard.webp';
export const HOUSE_PIZZA = '/art/pizza-house.webp';
/** The kiosk has room for this many cloches. */
export const MAX_PRODUCTS = 8;

const shippedPizzas = new Set(productsDefault.map((p) => p.id));
/** The form of an id: lowercase latin, digits and dashes. */
export const slug = (v: string) => v.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');

function tidyProducts(list: (typeof PRODUCT_SHAPE)[]): Product[] {
  const seen = new Set<string>();
  const out: Product[] = [];
  for (const p of list) {
    const id = slug(p.id || p.name);
    if (!id || !p.name.trim() || seen.has(id)) continue;
    seen.add(id);
    out.push({
      ...p,
      id,
      status: p.status === 'idea' || p.status === 'demo' ? p.status : 'live',
      url: safeUrl(p.url) || undefined,
      art: safeArt(p.art, DEFAULT_ART),
      shot: safeArt(p.shot, '') || undefined,
      shotPhone: safeArt(p.shotPhone, '') || undefined,
      pizza: safeArt(p.pizza, shippedPizzas.has(id) ? `/art/pizza-${id}.webp` : HOUSE_PIZZA),
      secret: p.secret || undefined,
    });
  }
  return out.slice(0, MAX_PRODUCTS);
}

const loadedProducts = tidyProducts(pick('products', productsDefault.map((p) => ({ ...PRODUCT_SHAPE, ...p })), { products: PRODUCT_SHAPE }));
/** Never an empty menu: the scene is built around at least one cloche. */
export const products: Product[] = loadedProducts.length ? loadedProducts : tidyProducts(productsDefault.map((p) => ({ ...PRODUCT_SHAPE, ...p })));

const statsRaw = pick('stats', [
  { id: 'commits', value: 1470, suffix: '+', label: 'commits shipped to production', short: 'Commits in production' },
  { id: 'tests', value: 630, suffix: '+', label: 'end-to-end tests guarding every change', short: 'End-to-end tests' },
  { id: 'ai', value: 72, suffix: '%', label: 'of commits written by AI agents under my direction', short: 'Commits written by AI agents' },
  { id: 'weeks', value: 8, suffix: '', label: 'weeks from first commit to a live marketplace', short: 'Weeks to a live marketplace' },
]);
/** Every stat has an id: lists are keyed by it. */
export const stats = statsRaw.map((s, i) => ({ ...s, id: s.id || `stat-${i + 1}` }));
/** The same number wherever a text repeats it, so that no copy goes stale. The texts are English at this point, and so is the number. */
const said = (id: string, fallback: string) => { const s = stats.find((v) => v.id === id); return s ? `${s.value.toLocaleString('en-US')}${s.suffix}` : fallback; };
const TESTS = said('tests', 'Hundreds of'), BY_AI = said('ai', 'most');

export const stack = pick('stack', {
  current: ['TypeScript', 'React', 'Postgres', 'Supabase', 'Cloudflare', 'Telegram Mini Apps', 'Playwright', 'Claude Code'],
  earlier: ['Swift / iOS', 'Python', 'R'],
  design: ['UX/UI design', 'Graphic design', 'Prototyping'],
});

/** Fuel rods in the reactor oven: one per technology, with a short caption. */
const fuelRodsRaw = pick('fuelRods', [
  { name: 'TypeScript', note: 'the whole stack, one language' },
  { name: 'React', note: 'UI from design to production' },
  { name: 'Postgres', note: 'the data lives here' },
  { name: 'Supabase', note: 'auth, storage, realtime' },
  { name: 'Cloudflare', note: 'edge, pages, workers' },
  { name: 'Telegram Mini Apps', note: 'products inside the messenger' },
  { name: 'Playwright', note: `${TESTS} end-to-end tests` },
  { name: 'Claude Code', note: 'AI agents under my direction' },
]);

/** The oven holds between one and twelve rods. */
export const fuelRods = (fuelRodsRaw.filter((r) => r.name.trim()).length ? fuelRodsRaw.filter((r) => r.name.trim()) : [{ name: 'TypeScript', note: '' }]).slice(0, 12);

const aiWorkflowRaw = pick('aiWorkflow', {
  headline: 'One founder, a team of AI agents.',
  steps: [
    { name: 'Spec', text: 'I decide what to build and write it down.' },
    { name: 'AI agents', text: 'Claude Code writes most of the code.' },
    { name: 'Tests', text: `${TESTS} end-to-end tests on a copy of the database.` },
    { name: 'Review', text: 'I read every change before it ships.' },
    { name: 'Deploy', text: 'Every push goes live automatically.' },
  ],
  robotLines: [
    `Greetings, human. I write ${BY_AI} of the commits here.`,
    'The chef reads every line before it ships. Every. Line.',
    `${TESTS} end-to-end tests guard the oven door.`,
    'Spec in, product out. Fission does the rest.',
  ],
  pineappleLine: 'Controversial… but I ship what users want.',
});

/** The robot always has something to say. */
export const aiWorkflow = { ...aiWorkflowRaw, robotLines: aiWorkflowRaw.robotLines.length ? aiWorkflowRaw.robotLines : ['Greetings, human.'] };

const dataScienceRaw = pick('dataScience', {
  headline: 'Data Lab',
  intro: 'Python pipelines, ETL that survives bad days, and charts that tell the truth.',
  projects: [
    {
      name: 'ShowMeRain',
      url: 'https://github.com/zhanxdani/raindetector-2.0',
      text: 'Rain-event ETL pipeline that keeps running on fallback data when Open-Meteo is unavailable.',
      tools: ['Python', 'pandas', 'ETL'],
    },
    {
      name: 'Water Pollution Risk Explorer',
      url: 'https://github.com/zhanxdani/Bachelour-Project-App_3.0.',
      text: 'The app from my bachelor thesis: pollution risk for the rivers Bečva (Czechia) and Chu (Kyrgyzstan), in Python and GIS. It runs on real water levels and demo nitrate values.',
      tools: ['Python', 'GIS', 'Machine learning'],
    },
  ],
  tools: ['Python', 'pandas', 'R', 'SQL'],
  /** Counted by running ShowMeRain's own detector over the Prague readings it ships with. */
  figures: [
    { value: 1488, suffix: '', label: 'hourly rain readings in Prague, 13 June to 13 August 2026' },
    { value: 20, suffix: '', label: 'rain events found in them' },
  ],
  /** Rain per event in millimetres, from the same run: what the chart recorder draws. */
  series: [0.4, 2.9, 0.6, 0.7, 0.8, 0.8, 14, 0.3, 0.4, 1.5, 0.7, 4.6, 0.6, 0.7, 13.7, 0.3, 0.3, 1.5, 0.4, 0.5],
});

export const dataScience = {
  ...dataScienceRaw,
  projects: dataScienceRaw.projects.map((p) => ({ ...p, url: safeUrl(p.url, '/') })),
  // the chart recorder needs a line to draw, and no rain falls upwards
  series: dataScienceRaw.series.length >= 2 ? dataScienceRaw.series.map((mm) => Math.max(0, mm)) : [3, 5, 4, 8, 7, 11, 9, 14],
};

/** What is in use today: the stack, and whatever else a product is made with. */
export const inUse = [...new Set([...stack.current, ...products.flatMap((p) => p.stack)])];
/** What no longer is: "Swift / iOS" is not an earlier skill while an app is written in Swift, nor Python while the data projects are. */
export const earlier = stack.earlier.filter((s) => !s.split(' / ').some((t) => inUse.includes(t) || dataScience.tools.includes(t)));

export const about = pick('about', {
  headline: 'From pixels to production.',
  paragraphs: [
    'I started as a graphic designer, moved into UX/UI, then taught myself to build what I designed. Today I run my own AI products end to end: idea, design, code, data, launch.',
    'This pizzeria is the design portfolio: every chrome edge, light bulb and CRT screen here was built in code, and the posters are generated artwork I art-directed.',
    'Based in Prague. English, Russian and Czech.',
  ],
  stories: [
    {
      title: 'Moved production in one morning.',
      text: 'Tourricon started on a no-code AI builder. I rehearsed the move on a copy of the data, then switched production to infrastructure I control, in one morning.',
    },
    {
      title: 'A bug only iPhones could see.',
      text: 'The Telegram Mini App passed every Chromium test and still failed on iPhone: WebKit cancels a page navigation that starts while the app boots.',
    },
    {
      title: 'Keys the AI never sees.',
      text: 'I built jpass so agents can sign in and store API keys for me without a password ever appearing in the chat, the logs or the terminal.',
    },
  ],
});

export type Job = { company: string; role: string; period: string; text: string };

export const experience: Job[] = pick('experience', [
  {
    company: 'Tourricon',
    role: 'Founder, Full-stack / AI Product Engineer',
    period: 'Sep 2026 – present',
    text: 'Product, UX, architecture and code for a live marketplace; AI agents write most of the code under my direction.',
  },
  {
    company: 'Kami Motors, Bishkek',
    role: 'Technical Team Lead',
    period: 'Jun 2019 – Sep 2021',
    text: 'Led the technical team behind the KAMI NIMBLE, a compact city truck.',
  },
  {
    company: 'IT company in Bishkek, then freelance',
    role: 'Graphic and UX/UI designer, web developer',
    period: '',
    text: 'Graphic design, interfaces and websites, then freelance web and digital projects.',
  },
]);

export const education = pick('education', [
  { school: 'Czech University of Life Sciences Prague', note: 'Data Science, Faculty of Environmental Sciences (bachelor\'s)', period: 'Graduated' },
  { school: 'Brno University of Technology', note: 'Information technology', period: '2022 – 2024' },
  { school: 'Kyrgyz-Russian Slavic University, Bishkek', note: 'Organization management (bachelor\'s)', period: '2020 – 2025' },
]);

export const zones = [
  { id: 'menu', label: t('Menu', 'Меню'), hint: t('Products', 'Продукты') },
  { id: 'reactor', label: t('Reactor Oven', 'Печь-реактор'), hint: t('Stack', 'Стек') },
  { id: 'chef', label: t('AI Chef', 'ИИ-повар'), hint: t('How I work with AI', 'Как я работаю с ИИ') },
  { id: 'datalab', label: t('Data Lab', 'Лаборатория'), hint: t('Data science', 'Данные') },
  { id: 'about', label: t('About', 'Обо мне'), hint: t('Who I am', 'Кто я') },
  { id: 'delivery', label: t('Delivery', 'Доставка'), hint: t('Contact', 'Контакты') },
] as const;

export type ZoneId = (typeof zones)[number]['id'];

export const sceneText = pick('sceneText', {
  sign: "Zhantonio's Pizza",
  roadSign: 'NEXT PIZZA\n300 MILES',
  billboardChef: 'Atomo the Chef',
  criticalLamp: 'CRITICAL… ally delicious',
  fuelBoard: "TODAY'S FUEL",
  classified: 'CLASSIFIED',
  loading: 'Warming up the reactor…',
  lever: 'PULL DOWN TO START',
  stable: 'Reactor stable. Pizza saved.',
  bugFixed: 'Bug fixed.',
});

/** What is said on the table at /, and the walk over it that a visitor can follow. */
export const tableText = pick('tableText', {
  menu: "Today's menu",
  menuHint: 'Every box is a project. Open one and eat it slice by slice.',
  openMe: 'Open me',
  viewer: 'The diner in 3D',
  ready: 'The 3D is ready',
  readyText: 'It was built behind this table while you were reading.',
  inside: 'Done here? The 3D is ready, look inside.',
  /** `at` names a sheet: placemat, tickets, notes, menu, check, receipt, datalab, napkin, viewer, a project's id, "boxes" (all of them) or "box" (the first one). */
  tour: [
    { at: 'placemat', say: 'Hi! This is me on one sheet.' },
    { at: 'tickets', say: 'The numbers first.' },
    { at: 'notes', say: 'Three stories from the kitchen.' },
    { at: 'boxes', say: 'My projects, one to a box.' },
    { at: 'box', say: 'Every slice tells you one thing.' },
    { at: 'menu', say: 'What I cook with.' },
    { at: 'check', say: 'How I work with AI agents.' },
    { at: 'receipt', say: 'Where I have worked and studied.' },
    { at: 'datalab', say: 'The data side of it.' },
    { at: 'napkin', say: 'And this is how to reach me.' },
    { at: 'viewer', say: 'The same place in 3D. Look inside!' },
  ],
});

/** What the one-minute tour of the diner says besides the facts themselves (src/tour): its invitation, and for each stop its name on the road, the heading of its card and the way into the place. */
export const tourText = pick('tourText', {
  invite: 'The whole résumé in one minute',
  inviteText: 'Scroll, and the camera walks you through the diner.',
  begin: 'Take the tour',
  resume: 'Go on with the tour',
  sign: { name: 'Hello', way: 'Read it on one page instead' },
  front: { name: 'Numbers', heading: 'Served so far', text: 'All of it is Tourricon, my tour marketplace.', way: 'Walk around here' },
  stand: { name: 'Products', heading: 'Every pizza is a product', text: 'There is one more, under smoked glass.', way: 'Open the menu' },
  world: { name: 'Inside one', way: 'Look inside it yourself' },
  oven: { name: 'Stack', heading: 'What I cook with', way: 'Open the oven' },
  cook: { name: 'AI agents', way: 'Talk to the cook' },
  lab: { name: 'Data', heading: 'The data side of it', way: 'Go into the lab' },
  tv: { name: 'Work', heading: 'Where I worked and studied', way: 'Switch on the TV' },
  contact: { name: 'Contact', heading: "Let's talk", way: 'Look round yourself' },
});

/** What the operator console edits: the current value of every section, in English. Has to stay the last thing here: from this line on a visit in Russian has its texts. */
export const EDITABLE = inRussian({ person, products, stats, stack, fuelRods, aiWorkflow, dataScience, about, experience, education, tableText, tourText, sceneText });
