import { useEffect } from 'react';
import { useStore } from '../state/store';
import { sceneText, person } from '../content';
import { play } from '../audio/sound';
import { notOurs } from '../experience/park';
import { pressed } from '../lang';

const KONAMI = ['ArrowUp', 'ArrowUp', 'ArrowDown', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'ArrowLeft', 'ArrowRight', 'b', 'a'];

/** The word nobody dares to order, in both languages. */
const PINEAPPLE = /(pineapple|ананас)$/;
/** The letters typed last. */
let typed = '';
/** Whether that word is being typed: the key of its L is not the one that opens the loyalty card. */
export const spelling = () => /pineappl?$/.test(typed);

/** Keyboard easter eggs: the Konami code (reactor overload) and typing "pineapple". */
export function useEasterEggs() {
  useEffect(() => {
    let k = 0;
    const onKey = (e: KeyboardEvent) => {
      if (notOurs(e)) return;
      const is = (key: string) => (key.length === 1 ? pressed(e, key) : e.key === key);
      k = is(KONAMI[k]) ? k + 1 : is(KONAMI[0]) ? 1 : 0;
      if (k === KONAMI.length) { k = 0; overload(); }
      if (e.key.length === 1) {
        typed = (typed + e.key.toLowerCase()).slice(-9);
        if (PINEAPPLE.test(typed)) { typed = ''; pineapple(); }
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);
}

function overload() {
  const s = useStore.getState();
  if (s.overload) return;
  s.set({ overload: true });
  play('switch', 0.7);
  window.setTimeout(() => {
    useStore.getState().set({ overload: false });
    useStore.getState().toast$(sceneText.stable, 4000);
  }, 6500);
}

function pineapple() {
  const s = useStore.getState();
  // (the hint is on the loyalty card, so the word may well be typed over it: it makes room for the cook's answer)
  s.set({ pineapple: true, cardOpen: false });
  play('ding', 0.8);
  window.setTimeout(() => useStore.getState().set({ pineapple: false }), 9000);
}

/** A note for curious developers in the browser console. */
export function consoleGreeting() {
  const art = `
        _.-"""""-._
      .'  ${'\u2022'}  o   ${'\u2022'} '.        ${'\u2022'}  ${'\u2022'}
     /  o  (@)   o   \\     ${'\u2022'} (o) ${'\u2022'}   Zhantonio's Pizza
    |  ${'\u2022'}   / \\  o  ${'\u2022'}  |       ${'\u2022'}  ${'\u2022'}     atomic-powered since 1955
     \\  o   \\_/   o  /
      '._   o  ${'\u2022'}   _.'
         '-.....-'
`;
  console.log(`%c${art}`, 'color:#5cff7a;font-family:monospace;');
  console.log(`%cHey dev 👋 Want to see how this was built? → ${person.links.github}`, 'color:#ffb356;font-size:14px;font-family:monospace;');
  console.log('%cTry: Konami code · type "pineapple" · click the flaky letter on the sign 5× · add #debug to the URL', 'color:#ffc267;font-family:monospace;');
  console.log('%cThere is more on the loyalty card (L): a cat, a duck, a horn worth honking three times, and a number on the speedometer.', 'color:#ffc267;font-family:monospace;');
}
