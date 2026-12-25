import { t } from '../lang';
import { load, loop, unload } from './player';

/**
 * The jukebox, and with it all the music of the diner: one of four records is always on, and this changes it.
 * They are our own tunes, played by scripts/gen-tunes.mjs; each is fetched when it is first put on.
 */
type Disc = { title: string; file: string; seconds: number };

export const RECORDS: Disc[] = [
  { title: t('Atomic Lullaby', 'Атомная колыбельная'), file: 'tune-lullaby', seconds: 128 / 3 },
  { title: t('Reactor Boogie', 'Реакторное буги'), file: 'tune-boogie', seconds: 22.86 },
  { title: t('Half-Life Slow Dance', 'Медленный танец полураспада'), file: 'tune-slowdance', seconds: 26.88 },
  { title: t('Isotope Twist', 'Изотопный твист'), file: 'tune-twist', seconds: 80 / 3 },
];

/** Which record is on, for whatever draws the machine. */
export const jukebox = { now: 0, changedAt: -1e9 };

/** They are all equally loud, and none of them talks over the visitor. */
const LOUD = 0.32, FADE = 0.6;
let end: ReturnType<typeof loop>;

/** Puts the chosen record on. One that comes when another has been chosen meanwhile stays in its sleeve. */
async function spin(fade: number) {
  const disc = RECORDS[jukebox.now];
  await load(disc.file);
  if (disc === RECORDS[jukebox.now] && !end) end = loop(disc.file, disc.seconds, LOUD, fade);
}

/** The first record of the evening comes up slowly. */
export const startMusic = () => spin(2.5).catch(() => { /* no record, no music: the diner is open all the same */ });

/** Lifts the needle and drops it on the next record. Returns its title. */
export function nextRecord() {
  end?.(FADE);
  end = undefined;
  unload(RECORDS[jukebox.now].file);
  jukebox.now = (jukebox.now + 1) % RECORDS.length;
  jukebox.changedAt = performance.now();
  spin(FADE).catch(() => { /* the same */ });
  return RECORDS[jukebox.now].title;
}
