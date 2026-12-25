import { toggleMute } from '../audio/sound';
import { t } from '../lang';
import { useStore } from '../state/store';
import { Icon } from './Icon';

export function SoundButton() {
  const on = useStore((s) => s.soundOn);
  return (
    <button className="round sound" onClick={toggleMute} aria-pressed={on} aria-label={t('Sound', 'Звук')} title={on ? t('Turn the sound off (M)', 'Выключить звук (M)') : t('Turn the sound on (M)', 'Включить звук (M)')}>
      <Icon name={on ? 'loud' : 'mute'} />
    </button>
  );
}
