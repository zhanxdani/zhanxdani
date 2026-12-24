import { toggleMute } from '../audio/sound';
import { useStore } from '../state/store';
import { Icon } from './Icon';

export function SoundButton() {
  const on = useStore((s) => s.soundOn);
  return (
    <button className="round sound" onClick={toggleMute} aria-pressed={on} aria-label="Sound" title={on ? 'Turn the sound off (M)' : 'Turn the sound on (M)'}>
      <Icon name={on ? 'loud' : 'mute'} />
    </button>
  );
}
