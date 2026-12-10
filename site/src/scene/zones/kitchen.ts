/**
 * What the kitchen is doing just now. The robot chef runs the cycle and writes it here every
 * frame; the oven, the steam and the customers at the counter read it. Plain numbers outside
 * React, like the clock in daylight.ts.
 */
export const kitchen = {
  /** Seconds into the cook's round (RobotChef.tsx has the timetable). */
  at: 0,
  /** 0..1: a pizza is in the oven. */
  bake: 0,
  /** 0..1: a pizza fresh from the oven is on the counter, steaming. */
  served: 0,
  /** Where on the counter it is put down (world x, z). */
  spot: [-1.85, 0.82] as [number, number],
};

if (import.meta.env.DEV && typeof window !== 'undefined') (window as unknown as { __kitchen: typeof kitchen }).__kitchen = kitchen;
