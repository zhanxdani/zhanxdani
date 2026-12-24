import type { ZoneId } from '../../content';
import { LAB } from './desk';
import type { Place } from './head';

/** Where one can be in first person. */
export const PLACES: Partial<Record<ZoneId, Place>> = { datalab: LAB };
