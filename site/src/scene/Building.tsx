import { useThree } from '@react-three/fiber';
import { Front } from './front/Front';
import { loadFront } from './front/load';
import { Hall } from './hall/Hall';
import { loadHall } from './hall/load';

/** The diner as it was modelled and lit in Blender: the hall, and everything outside of it. */
export function Building() {
  const gl = useThree((s) => s.gl);
  // each of the two waits for its own files: asked for here, they come at the same time and not one after the other
  void loadFront(gl);
  void loadHall(gl);
  return <><Front /><Hall /></>;
}
