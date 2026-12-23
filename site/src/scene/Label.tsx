import type { ThreeElements } from '@react-three/fiber';
import { Text } from '@react-three/drei';
import { P } from '../lib/palette';

/** 3D text with the self-hosted fonts. Only the first version of the diner has any: it brings a library of its own with it. */
export function Label({
  children, font = 'righteous', size = 0.3, color = P.cream, ...rest
}: { children: string; font?: 'righteous' | 'vt323' | 'monoton'; size?: number; color?: string } & Omit<ThreeElements['mesh'], 'children'>) {
  const file = font === 'vt323' ? '/fonts/VT323.ttf' : font === 'monoton' ? '/fonts/Monoton.ttf' : '/fonts/Righteous.ttf';
  return (
    <Text font={file} fontSize={size} color={color} anchorX="center" anchorY="middle" {...(rest as object)}>
      {children}
    </Text>
  );
}
