import { zones } from '../../content';
import { useScreen } from '../../state/screen';
import { useStore } from '../../state/store';
import { dock } from '../dock';
import { Crt } from './Crt';
import './crt.css';
import { AboutContent, ChefContent, DataContent, DeliveryContent, MenuContent, ReactorContent } from './ZoneContent';

const CONTENT = { menu: MenuContent, reactor: ReactorContent, chef: ChefContent, datalab: DataContent, about: AboutContent, delivery: DeliveryContent } as const;

/**
 * The panel that tells about the open zone, on a screen of its own: beside the picture, or at its foot in an upright window.
 * Where it lies is up to ../dock.ts, which tells the camera as well. In first person there is none.
 */
export function ZoneSheet() {
  const zone = useStore((s) => (s.phase === 'scene' && !s.seat ? s.zone : null)), setZone = useStore((s) => s.setZone);
  const { beside, ...edges } = dock(useScreen());
  if (!zone) return null;
  const Content = CONTENT[zone];
  return (
    <div className={`sheet ${beside ? 'beside' : ''}`} style={edges}>
      <Crt title={zones.find((z) => z.id === zone)!.label} tone={zone === 'reactor' ? 'green' : 'amber'} onBack={() => setZone(null)}><Content key={zone} /></Crt>
    </div>
  );
}
