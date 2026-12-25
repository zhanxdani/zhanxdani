import * as THREE from 'three';
import { play } from '../../audio/sound';
import { dataScience, figure, person } from '../../content';
import { some, t } from '../../lang';
import { TOUCH } from '../../lib/capability';
import { useStore } from '../../state/store';
import { changeRecord } from '../zones/records';
import { point, touch } from './computer';
import { head, type Note, type Place, type Thing, type Vec } from './head';

const { projects, figures, series, intro } = dataScience;

/** What the things on the bench are up to. Pressing them changes it, and hall/Hall.tsx makes it so on every frame. */
export const desk = {
  /** Whether the lamp is on. */
  lamp: true,
  /** When the tapes, the recorder's paper and the mug were last set going, in milliseconds. */
  tapes: -1e9,
  paper: -1e9,
  sip: -1e9,
  /** Which of the figures the oscilloscope shows. */
  figure: 0,
  /** When the paper balls were thrown, and which of them went in: the last few of them. */
  balls: [] as { at: number; from: THREE.Vector3; hit: boolean }[],
  thrown: 0,
  hits: 0,
};

/** How long a sip takes, in seconds. */
const SIP = 2.7;
const foot = new THREE.Vector3(3.43, 0.8, -0.996), up = new THREE.Vector3(0, 1, 0), to = new THREE.Vector3(), axis = new THREE.Vector3(), tip = new THREE.Quaternion(), shift = new THREE.Matrix4();
/** How far the mug has been moved from where it stands: up to the mouth of whoever drinks from it, tipped, and back. */
export function sip(out: THREE.Matrix4) {
  const t = (performance.now() - desk.sip) / 1000, { smoothstep } = THREE.MathUtils;
  if (t > SIP) return out.identity();
  const high = smoothstep(t, 0, 0.75) - smoothstep(t, 1.9, SIP), over = smoothstep(t, 0.6, 1.05) - smoothstep(t, 1.6, 2.1);
  // the mouth is a little below the eyes and in front of them
  to.set(0, -0.2, -0.2).applyAxisAngle(up, head.yaw).add(head.eye);
  to.lerpVectors(foot, to, high);
  tip.setFromAxisAngle(axis.set(Math.cos(head.yaw), 0, -Math.sin(head.yaw)), over * 0.9);
  return out.makeRotationFromQuaternion(tip).setPosition(to).multiply(shift.makeTranslation(-foot.x, -foot.y, -foot.z));
}
/** Where the waste basket's mouth is, and how wide. */
export const BASKET = { at: [3.42, 0.3, 0.52] as Vec, r: 0.115 };

const poster = projects.find((p) => /rain/i.test(p.name)) ?? projects[0], print = projects.find((p) => p !== poster);
const project = (p: (typeof projects)[number]): Note => ({ title: p.name, text: p.text, tags: p.tools, link: { label: t('Open the repository', 'Открыть репозиторий'), url: p.url } });

/** Hours and minutes somewhere. A zone nobody knows gives none. */
function hours(timeZone?: string) {
  try { return new Date().toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit', timeZone }); } catch { return ''; }
}
function clock(): Note {
  const here = hours(), there = person.timeZone ? hours(person.timeZone) : '', city = person.location.split(',')[0];
  return { title: here, text: !there ? t('Your time.', 'Ваше время.')
    : there === here ? t(`The same time as in ${city}, where I am.`, `Ваше время. Там, где я (${city}), столько же.`)
    : t(`Your time. In ${city}, where I am, it is ${there}.`, `Ваше время. Там, где я (${city}), сейчас ${there}.`) };
}

/** Everything on and around the bench that can be pressed from the chair, from the left to the right. */
const things: (Thing | false | undefined)[] = [
  {
    id: 'jukebox', label: t('Jukebox', 'Музыкальный автомат'), boxes: [[[1.8, 0.95, -2.2], [1.3, 1.85, 0.8]]], dot: [1.95, 1.12, -1.86],
    act: changeRecord,
  },
  figures.length > 0 && {
    id: 'tapes', label: t('Rain archive', 'Архив дождей'), boxes: [[[2.977, 0.9, -2.29], [0.82, 1.66, 0.5]]], dot: [2.977, 1.19, -2.02],
    close: { at: [2.977, 1.27, -2.06], wide: 0.84, high: 0.92, from: [0.08, 0.08, 1] },
    note: () => ({ title: t('Rain archive', 'Архив дождей'), text: `${figure(figures[0].value, figures[0].suffix)} ${figures[0].label}.` }),
    act: () => { desk.tapes = performance.now(); play('switch', 0.8); },
  },
  {
    id: 'computer', label: t('Computer', 'Компьютер'), boxes: [[[3.73, 1.14, -1.56], [0.6, 0.68, 0.78]], [[3.4, 0.83, -1.57], [0.24, 0.1, 0.62]]], dot: [3.5, 1.02, -1.23],
    close: { at: [3.52, 1.19, -1.56], wide: 0.76, high: 0.54, from: [-1, 0.05, 0] },
    note: () => ({ title: t('The lab computer', 'Компьютер лаборатории'), text: `${t('It works. Press a line on the screen', 'Он работает. Нажмите на строку на экране')}${TOUCH ? '' : t(', or type help', ' или наберите «помощь»')}.` }),
    act: (near, ray) => { if (near && ray) touch(ray); },
    over: point,
  },
  {
    id: 'clock', label: t('Clock', 'Часы'), boxes: [[[4.07, 2.36, -1.62], [0.14, 0.74, 0.74]]], dot: [4.05, 2.13, -1.62],
    close: { at: [4.07, 2.36, -1.62], wide: 0.78, high: 0.78, from: [-1, -0.45, 0.08] },
    note: clock,
  },
  {
    id: 'lamp', label: t('Desk lamp', 'Настольная лампа'), boxes: [[[3.78, 1.38, -1.07], [0.42, 0.34, 0.32]], [[3.8, 0.99, -1.05], [0.2, 0.4, 0.2]]], dot: [3.62, 1.4, -1.06],
    act: () => { desk.lamp = !desk.lamp; play('switch', desk.lamp ? 1.2 : 0.95); },
  },
  {
    id: 'mug', label: t('Coffee', 'Кофе'), boxes: [[[3.43, 0.85, -0.996], [0.15, 0.13, 0.14]]], dot: [3.43, 0.93, -0.996],
    act: () => { if (performance.now() - desk.sip < SIP * 1000) return; desk.sip = performance.now(); play('tap', 0.8); },
  },
  {
    id: 'scope', label: t('Oscilloscope', 'Осциллограф'), boxes: [[[3.75, 1.05, -0.66], [0.56, 0.48, 0.5]]], dot: [3.5, 1.2, -0.52],
    close: { at: [3.52, 1.06, -0.68], wide: 0.6, high: 0.46, from: [-1, 0.12, 0] },
    note: () => {
      const f = figures[desk.figure % Math.max(1, figures.length)];
      return { title: t('Oscilloscope', 'Осциллограф'), text: `${t('The trace is the rain itself, event after event.', 'Линия на экране и есть дождь, событие за событием.')}${f ? ` ${figure(f.value, f.suffix)} ${f.label}.` : ''}`, aside: figures.length > 1 ? t('Press it again for the next figure.', 'Нажмите ещё раз, покажу следующее число.') : undefined };
    },
    act: (near) => { if (near) { desk.figure++; play('tap', 1.2); } },
  },
  print && {
    id: 'printout', label: t('Printout', 'Распечатка'), boxes: [[[3.44, 0.85, -0.62], [0.3, 0.12, 0.44]]], dot: [3.42, 0.89, -0.6],
    close: { at: [3.45, 0.82, -0.62], wide: 0.52, high: 0.36, from: [-0.62, 0.8, 0] },
    note: () => project(print),
  },
  poster && {
    id: 'poster', label: t('Poster', 'Плакат'), boxes: [[[4.08, 2.05, -0.5], [0.1, 1.12, 0.84]]], dot: [4.05, 1.68, -0.5],
    close: { at: [4.08, 2.07, -0.5], wide: 0.86, high: 1.16, from: [-1, -0.36, 0] },
    note: () => project(poster),
  },
  {
    id: 'recorder', label: t('Chart recorder', 'Самописец'), boxes: [[[3.73, 0.96, -0.03], [0.52, 0.34, 0.48]], [[3.26, 0.6, -0.04], [0.12, 0.56, 0.26]]], dot: [3.5, 1.06, -0.04],
    close: { at: [3.56, 0.96, -0.03], wide: 0.62, high: 0.48, from: [-0.8, 0.72, 0] },
    note: () => ({ title: t('Chart recorder', 'Самописец'), text: t(`It inks ${series.length} rain events, one after another. The highest peak is ${Math.max(...series)} mm.`, `Вычерчивает ${series.length} ${some(series.length, 'дождь', 'дождя', 'дождей')} один за другим. Самый высокий пик: ${Math.max(...series)} мм.`) }),
    act: (near) => { desk.paper = performance.now(); if (near) play('tap', 1.1); },
  },
  {
    id: 'board', label: t('Pinboard', 'Доска с заметками'), boxes: [[[4.08, 2, 0.72], [0.1, 0.84, 1.16]]], dot: [4.05, 1.72, 0.72],
    close: { at: [4.08, 2, 0.72], wide: 1.2, high: 0.86, from: [-1, -0.3, -0.1] },
    note: () => ({ title: t('Pinboard', 'Доска с заметками'), text: intro }),
  },
  {
    id: 'basket', label: t('Waste basket', 'Корзина для бумаг'), boxes: [[[3.45, 0.17, 0.5], [0.4, 0.36, 0.36]]], dot: [3.35, 0.32, 0.585],
    act: () => {
      // two in three go in: any more would be no game
      const hit = Math.random() < 0.67;
      desk.balls = [...desk.balls.slice(-7), { at: performance.now(), from: new THREE.Vector3(NaN), hit }];
      desk.thrown++;
      if (hit) desk.hits++;
      const { hits, thrown } = desk;
      play('pop', 0.9);
      window.setTimeout(() => useStore.getState().toast$(`${hit ? t('In!', 'Попали!') : t('Missed.', 'Мимо.')} ${hits} ${t('of', 'из')} ${thrown}`, 1800), useStore.getState().reducedMotion ? 0 : 850);
    },
  },
];

export const LAB: Place = {
  zone: 'datalab',
  invite: t('Sit down at the computer', 'Сесть за компьютер'),
  leave: t('Stand up', 'Встать'),
  start: () => ({ eye: [2.66, 1.2, -1.4], look: [3.6, 1.12, -1.18], upright: [3.5, 1.12, -1.5] }),
  things: things.filter((it): it is Thing => !!it),
};
