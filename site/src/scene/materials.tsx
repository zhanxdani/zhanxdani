import { useMemo } from 'react';
import * as THREE from 'three';
import { fetchTexture, useTexture } from './picture';

/**
 * Material sheets generated for the land, the cook and the game (see the README, "Artwork"). The diner itself
 * brings its own, painted in Blender.
 */
export const MAT = {
  cactus: '/art/mat/cactus.webp',
  pole: '/art/mat/pole.webp',
  dough: '/art/mat/dough.webp',
  env: '/art/mat/env.webp',
  road: '/art/mat/road.webp',
  strata: '/art/mat/strata.webp',
  scrub: '/art/mat/scrub.webp',
  weed: '/art/mat/weed.webp',
  card: '/art/mat/card.webp',
  boxlid: '/art/mat/boxlid.webp',
  sand: '/art/sand.webp',
  /** These three are pictures of their own and not sheets. Nothing shows the house's pizza larger than its small picture is (scripts/hall/pack.py small). */
  sky: '/art/sky.webp',
  emblem: '/art/emblem.webp',
  pizza: '/art/small/pizza-house.webp',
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

/** All of them. */
export const sheetsCome = Promise.all(Object.values(MAT).map(fetchTexture));
sheetsCome.catch(() => { /* said again to whoever draws with them */ });
