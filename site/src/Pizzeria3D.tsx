import { Experience } from './experience/Experience';
import { Hud } from './ui/Hud';
import { Loader } from './ui/Loader';
import { useEasterEggs } from './easter/eggs';

/** The 3D route: canvas, HUD and the lever loader. Split out so /cv never loads three.js. */
export default function Pizzeria3D() {
  useEasterEggs();
  return (
    <>
      <Experience />
      <Hud />
      <Loader />
    </>
  );
}
