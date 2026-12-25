import { useEffect } from 'react';
import { play } from '../../audio/sound';
import { nextRecord } from '../../audio/jukebox';
import { t } from '../../lang';
import { useStore } from '../../state/store';
import { notOurs } from '../../experience/park';

/** Puts the next record on, and says which. */
export function changeRecord() {
  play('switch', 1.5);
  const title = nextRecord();
  const s = useStore.getState();
  s.toast$(`${t('Now playing:', 'Сейчас играет:')} ${title}${s.soundOn ? '' : t(' (the sound is off)', ' (звук выключен)')}`, 2600, 'note');
}

/** J changes the record from anywhere in the scene, unless the visitor is typing. */
export function useRecordKey() {
  useEffect(() => {
    const down = (e: KeyboardEvent) => {
      const s = useStore.getState();
      if (e.code !== 'KeyJ' || e.repeat || e.metaKey || e.ctrlKey || e.altKey || notOurs(e) || s.admin || s.phase !== 'scene') return;
      changeRecord();
    };
    window.addEventListener('keydown', down);
    return () => window.removeEventListener('keydown', down);
  }, []);
}
