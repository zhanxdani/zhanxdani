import { Html } from '@react-three/drei';
import { useStore } from '../../state/store';
import { CAMS } from '../../scene/layout';
import { zones } from '../../content';
import { Crt } from './Crt';
import { MenuContent, ReactorContent, ChefContent, DataContent, AboutContent, DeliveryContent } from './ZoneContent';

export const CONTENT = {
  menu: MenuContent, reactor: ReactorContent, chef: ChefContent, datalab: DataContent, about: AboutContent, delivery: DeliveryContent,
} as const;

/** The CRT info panel placed in the scene next to the active zone (desktop). On phones the HUD shows it instead, and in first person there is none. */
export function ZonePanels() {
  const zone = useStore((s) => s.zone);
  const mobile = useStore((s) => s.mobile);
  const phase = useStore((s) => s.phase);
  const setZone = useStore((s) => s.setZone);
  const seat = useStore((s) => s.seat);
  if (!zone || seat || mobile || phase !== 'scene') return null;
  const cam = CAMS[zone];
  const Content = CONTENT[zone];
  const title = zones.find((z) => z.id === zone)!.label;
  return (
    <Html transform position={cam.panel} rotation={cam.panelRot ?? [0, 0, 0]} distanceFactor={1.9} zIndexRange={[20, 10]} occlude={false} style={{ pointerEvents: 'auto' }}>
      <Crt title={title} tone={zone === 'reactor' ? 'green' : 'amber'} onBack={() => setZone(null)} className="in-scene">
        <Content key={zone} />
      </Crt>
    </Html>
  );
}
