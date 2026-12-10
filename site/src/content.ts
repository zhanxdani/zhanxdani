/**
 * All human-readable content for the site lives here.
 * Both the 3D pizzeria and the plain /cv page read from this file.
 * Anything marked TODO is a placeholder waiting for real data.
 *
 * These are the defaults. The operator console (hidden in the Data Lab terminal) can
 * replace any of them without a code change: see `content-overrides.ts` and the README.
 */
import { pick } from './content-overrides';

/** Links may only go where a link should: no script URLs from loaded content. */
const safeUrl = (u: string, fallback = '') => (/^(https?:\/\/|mailto:|\/)/i.test(u) || u.startsWith('TODO') ? u : fallback);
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
  languages: ['English', 'Russian', 'Czech'],
  email: 'TODO: your@email.com',
  links: {
    github: 'https://github.com/ZhanXdani',
    linkedin: 'TODO: https://www.linkedin.com/in/...',
    x: 'https://x.com/zhantvi',
    oldSite: 'https://zhandani.work',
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
    linkedin: safeUrl(personRaw.links.linkedin, 'TODO'),
    x: safeUrl(personRaw.links.x, 'https://x.com'),
    oldSite: safeUrl(personRaw.links.oldSite, '/'),
    cvPdf: safeUrl(personRaw.links.cvPdf, '/cv.pdf'),
  },
};

export type Product = {
  id: string;
  name: string;
  kind: string;
  status: 'live' | 'idea';
  url?: string;
  blurb: string;
  role: string;
  proud: string;
  stack: string[];
  /** Poster artwork in /public/art, shown on the kiosk lightbox and in the Menu panel. */
  art: string;
  artAlt: string;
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
    stack: ['TypeScript', 'React', 'Postgres', 'Supabase', 'Cloudflare', 'Playwright'],
    toppings: ['React', 'Postgres', 'Supabase', 'Cloudflare'],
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
    toppings: ['Telegram', 'React', 'WebKit'],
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
    proud: 'TODO: one line on what you are proud of in Mobile Jarvis.',
    stack: ['TypeScript', 'Telegram Mini Apps', 'Claude Code'],
    toppings: ['Telegram', 'Claude', 'macOS'],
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
    id: 'efirio',
    art: '/art/efirio.webp',
    artAlt: 'Poster: a film camera and a studio microphone under dust sheets on a spot-lit stage.',
    name: 'Efirio',
    kind: 'Idea in progress',
    status: 'idea',
    blurb: 'A voice AI assistant for creators that sees through the camera and plans scripts.',
    role: 'Founder. Idea stage.',
    proud: 'Coming soon.',
    stack: ['Voice AI', 'Computer vision'],
    toppings: ['Voice', 'Camera', 'Scripts'],
    secret: true,
  },
];

/** Every field a product can have, so the optional ones survive loading and the console can offer them. */
export const PRODUCT_SHAPE = {
  id: '', name: '', kind: '', status: 'live', url: '', blurb: '', role: '', proud: '',
  stack: [''], art: '', artAlt: '', pizza: '', toppings: [''], secret: false,
};
/** Shown for a product that has no poster of its own yet. */
export const DEFAULT_ART = '/art/testcard.webp';
export const HOUSE_PIZZA = '/art/pizza-house.webp';
/** The kiosk has room for this many cloches. */
export const MAX_PRODUCTS = 7;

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
      status: p.status === 'idea' ? 'idea' : 'live',
      url: safeUrl(p.url) || undefined,
      art: safeArt(p.art, DEFAULT_ART),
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
  { id: 'commits', value: 594, suffix: '', label: 'commits shipped to production' },
  { id: 'tests', value: 240, suffix: '+', label: 'end-to-end tests guarding every change' },
  { id: 'ai', value: 72, suffix: '%', label: 'of commits written by AI agents under my direction' },
  { id: 'weeks', value: 8, suffix: '', label: 'weeks from first commit to a live marketplace' },
]);
/** Every stat has an id: lists are keyed by it. */
export const stats = statsRaw.map((s, i) => ({ ...s, id: s.id || `stat-${i + 1}` }));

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
  { name: 'Playwright', note: '240+ end-to-end tests' },
  { name: 'Claude Code', note: 'AI agents under my direction' },
]);

/** The oven holds between one and twelve rods. */
export const fuelRods = (fuelRodsRaw.filter((r) => r.name.trim()).length ? fuelRodsRaw.filter((r) => r.name.trim()) : [{ name: 'TypeScript', note: '' }]).slice(0, 12);

const aiWorkflowRaw = pick('aiWorkflow', {
  headline: 'One founder, a team of AI agents.',
  steps: [
    { name: 'Spec', text: 'I decide what to build and write it down.' },
    { name: 'AI agents', text: 'Claude Code writes most of the code.' },
    { name: 'Tests', text: '240+ end-to-end tests on a copy of the database.' },
    { name: 'Review', text: 'I read every change before it ships.' },
    { name: 'Deploy', text: 'Every push goes live automatically.' },
  ],
  robotLines: [
    'Greetings, human. I write 72% of the commits here.',
    'The chef reads every line before it ships. Every. Line.',
    '240+ end-to-end tests guard the oven door.',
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
  ],
  tools: ['Python', 'pandas', 'R', 'SQL'],
  /** Sample series drawn on the oscilloscope and the chart recorder (decorative). */
  series: [3, 5, 4, 8, 7, 11, 9, 14, 12, 17, 15, 21, 19, 24, 22, 28],
});

export const dataScience = {
  ...dataScienceRaw,
  projects: dataScienceRaw.projects.map((p) => ({ ...p, url: safeUrl(p.url, '/') })),
  // the oscilloscope needs a line to draw
  series: dataScienceRaw.series.length >= 2 ? dataScienceRaw.series : [3, 5, 4, 8, 7, 11, 9, 14],
};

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
    company: 'Own AI products (Tourricon, Fit-Fresh, Mobile Jarvis, jpass)',
    role: 'Founder, Full-stack / AI Product Engineer',
    period: '2024 — present (TODO: confirm start year)',
    text: 'Product, UX, architecture and code for live products; AI agents write most of the code under my direction.',
  },
  {
    company: 'TODO: company from LinkedIn',
    role: 'UX/UI designer',
    period: 'TODO: years',
    text: 'TODO: one line from LinkedIn.',
  },
  {
    company: 'IT company in Bishkek (TODO: name from LinkedIn)',
    role: 'Graphic designer and web developer',
    period: 'TODO: years',
    text: 'Graphic design and websites, then freelance web and digital projects.',
  },
]);

export const education = pick('education', [
  { school: 'Czech University of Life Sciences Prague', note: 'Graduate', period: 'TODO: years' },
  { school: 'Brno University of Technology', note: 'Information technology', period: 'TODO: years' },
  { school: 'Kyrgyz-Russian Slavic University, Bishkek', note: 'Organization management course', period: 'TODO: years' },
]);

export const zones = [
  { id: 'menu', label: 'Menu', hint: 'Products' },
  { id: 'reactor', label: 'Reactor Oven', hint: 'Stack' },
  { id: 'chef', label: 'AI Chef', hint: 'How I work with AI' },
  { id: 'datalab', label: 'Data Lab', hint: 'Data science' },
  { id: 'about', label: 'About', hint: 'Who I am' },
  { id: 'delivery', label: 'Delivery', hint: 'Contact' },
] as const;

export type ZoneId = (typeof zones)[number]['id'];

export const sceneText = pick('sceneText', {
  sign: "Zhantonio's Pizza",
  roadSign: 'NEXT PIZZA\n300 MILES',
  billboardChef: 'Atomo the Chef',
  criticalLamp: 'CRITICAL… ally delicious',
  classified: 'CLASSIFIED',
  loading: 'Warming up the reactor…',
  lever: 'PULL TO START',
  stable: 'Reactor stable. Pizza saved.',
  bugFixed: 'Bug fixed ✅',
});

/** What the operator console edits: the current value of every section. */
export const EDITABLE = { person, products, stats, stack, fuelRods, aiWorkflow, dataScience, about, experience, education, sceneText };
