import { createContext, type RefObject } from 'react';
import type * as THREE from 'three';

/** How a customer is dressed, and the limb the scene swings to make them wave. */
export type Arm = RefObject<THREE.Group | null>;
export type Look = { coat: string; skin: string; glow: boolean; arm: Arm };

export const COATS = ['#3f8f86', '#c9762c', '#6a4c93', '#2f6f9f', '#8a9a3a'];
export const SKINS = ['#e2b48c', '#c98f62', '#f0c9a4', '#8d5a3b', '#d9a67c'];
/** The visitor from out of town dresses louder than the locals. */
export const LOUD = ['#e0527a', '#e8a13a', '#3a8fd0', '#b05fd0', '#e06a3a'];
export const GOLD = '#ffcf4a';

/** True under a figure that is sitting down (the diner's stools): whoever has knees bends them. */
export const Seated = createContext(false);
