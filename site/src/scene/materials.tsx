import { useMemo } from 'react';
import { useTexture } from '@react-three/drei';
import type { ThreeElements } from '@react-three/fiber';
import * as THREE from 'three';
import { NEW_CORNER } from './hall/flag';

/** Material sheets generated for the scene (see the README, "Artwork"). */
export const MAT = {
  roof: '/art/mat/roof.webp',
  mint: '/art/mat/mint.webp',
  mustard: '/art/mat/mustard.webp',
  quilt: '/art/mat/quilt.webp',
  copper: '/art/mat/copper.webp',
  cactus: '/art/mat/cactus.webp',
  pole: '/art/mat/pole.webp',
  walnut: '/art/mat/walnut.webp',
  hammer: '/art/mat/hammer.webp',
  tin: '/art/mat/tin.webp',
  stool: '/art/mat/stool.webp',
  dough: '/art/mat/dough.webp',
  chest: '/art/mat/chest.webp',
  env: '/art/mat/env.webp',
  road: '/art/mat/road.webp',
  strata: '/art/mat/strata.webp',
  scrub: '/art/mat/scrub.webp',
  weed: '/art/mat/weed.webp',
  cloth: '/art/mat/cloth.webp',
  fur: '/art/mat/fur.webp',
  vinyl: '/art/mat/vinyl.webp',
  bone: '/art/mat/bone.webp',
  peel: '/art/mat/peel.webp',
  bag: '/art/mat/bag.webp',
  card: '/art/mat/card.webp',
  tread: '/art/mat/tread.webp',
  wheel: '/art/mat/wheel.webp',
  boxlid: '/art/mat/boxlid.webp',
  solar: '/art/mat/solar.webp',
  sand: '/art/sand.webp',
} as const;
export type MatName = keyof typeof MAT;

/**
 * A material sheet set up to tile. Every call gets its own clone (the image itself is
 * shared), so one sheet can run at different scales on different shapes. Mirrored repeats
 * hide the joins of the sheets that were not painted seamless.
 */
export function useMat(name: MatName, rx = 1, ry = rx, mirror = true) {
  const base = useTexture(MAT[name]);
  return useMemo(() => {
    const t = base.clone();
    t.colorSpace = THREE.SRGBColorSpace;
    t.wrapS = t.wrapT = mirror ? THREE.MirroredRepeatWrapping : THREE.RepeatWrapping;
    t.repeat.set(rx, ry);
    t.anisotropy = 8;
    t.needsUpdate = true;
    return t;
  }, [base, rx, ry, mirror]);
}

const sheets = new Map<string, THREE.Texture>();
/**
 * The same as useMat, but one copy per sheet and scale for the whole scene. For the things that
 * come and go (the delivery game's customers), so that a new clone is not made every time one appears.
 */
export function useSheet(name: MatName, rx = 1, ry = rx, mirror = true) {
  const base = useTexture(MAT[name]);
  const key = `${name}:${rx}:${ry}:${mirror}`;
  let t = sheets.get(key);
  if (!t) {
    t = base.clone();
    t.colorSpace = THREE.SRGBColorSpace;
    t.wrapS = t.wrapT = mirror ? THREE.MirroredRepeatWrapping : THREE.RepeatWrapping;
    t.repeat.set(rx, ry);
    t.anisotropy = 8;
    t.needsUpdate = true;
    sheets.set(key, t);
  }
  return t;
}

/** A square top-down picture of a round thing, cropped a hair inside its rim, for a circleGeometry. */
export function useDisc(name: MatName, crop = 0.96) {
  const base = useTexture(MAT[name]);
  return useMemo(() => {
    const t = base.clone();
    t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = 8;
    t.center.set(0.5, 0.5);
    t.repeat.set(crop, crop);
    t.needsUpdate = true;
    return t;
  }, [base, crop]);
}

/** A flat picture (a decal or a plate), no tiling. */
export function usePicture(name: MatName) {
  const base = useTexture(MAT[name]);
  return useMemo(() => {
    const t = base.clone();
    t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = 8;
    t.needsUpdate = true;
    return t;
  }, [base]);
}

type TiledBoxProps = Omit<ThreeElements['mesh'], 'geometry'> & {
  size: [number, number, number];
  /** How many metres one repeat of the sheet covers, across and up. */
  tile: number | [number, number];
};

/**
 * A box whose UVs are laid out in metres, so a sheet keeps one physical scale on every
 * face instead of being squeezed onto the narrow ones.
 */
export function TiledBox({ size, tile, children, ...rest }: TiledBoxProps) {
  const [w, h, d] = size;
  const [tu, tv] = typeof tile === 'number' ? [tile, tile] : tile;
  const geo = useMemo(() => {
    const g = new THREE.BoxGeometry(w, h, d);
    const uv = g.attributes.uv;
    // face order: +x, -x, +y, -y, +z, -z; four vertices each
    const dims = [[d, h], [d, h], [w, d], [w, d], [w, h], [w, h]];
    for (let f = 0; f < 6; f++) {
      for (let i = 0; i < 4; i++) {
        const k = f * 4 + i;
        uv.setXY(k, (uv.getX(k) * dims[f][0]) / tu, (uv.getY(k) * dims[f][1]) / tv);
      }
    }
    uv.needsUpdate = true;
    return g;
  }, [w, h, d, tu, tv]);
  return <mesh geometry={geo} {...rest}>{children}</mesh>;
}

/** What the land, the cook and the game need. All else belongs to the first version of the hall: the rebuilt one brings its own. */
const SHARED: MatName[] = ['env', 'sand', 'road', 'scrub', 'strata', 'weed', 'cactus', 'pole', 'card', 'boxlid', 'dough'];
// one by one: a list is remembered as a list, and whoever asks for a single sheet of it would wait for it again
for (const sheet of NEW_CORNER ? SHARED : Object.keys(MAT) as MatName[]) useTexture.preload(MAT[sheet]);
