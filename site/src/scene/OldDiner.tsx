import { AtomSign } from './AtomSign';
import { Billboard } from './Billboard';
import { MarqueeSign } from './MarqueeSign';
import { Props } from './Props';
import { Signpost } from './Signpost';
import { DataLab } from './zones/DataLab';
import { DeliveryCar } from './zones/DeliveryCar';
import { Jukebox } from './zones/Jukebox';
import { MenuKiosk } from './zones/MenuKiosk';
import { ReactorOven } from './zones/ReactorOven';
import { RobotChef } from './zones/RobotChef';
import { TvAbout } from './zones/TvAbout';

/** The diner as it was put together from boxes and cylinders, before it was modelled: see hall/ and front/. */
export function OldDiner() {
  return (
    <>
      <AtomSign /><MarqueeSign /><Billboard /><Signpost /><MenuKiosk /><DeliveryCar /><Props />
      <ReactorOven /><RobotChef /><Jukebox /><DataLab /><TvAbout />
    </>
  );
}
