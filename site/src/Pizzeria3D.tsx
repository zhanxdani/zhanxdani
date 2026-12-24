import { Experience } from './experience/Experience';
import { Hud } from './ui/Hud';
import { useEasterEggs } from './easter/eggs';

/** The 3D route: canvas and HUD. Split out so /cv never loads three.js; the lever in front of it is Home's. */
export default function Pizzeria3D() {
  useEasterEggs();
  return (
    <>
      <Experience />
      <Hud />
    </>
  );
}
