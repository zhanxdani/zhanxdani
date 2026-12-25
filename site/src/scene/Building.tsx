import { Front } from './front/Front';
import { Hall } from './hall/Hall';
import { Seat } from './seat/Seat';

/** The diner as it was modelled and lit in Blender: the hall, everything outside of it, and the places in it to be in first person. */
export function Building() {
  return <><Front /><Hall /><Seat /></>;
}
