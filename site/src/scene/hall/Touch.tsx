/** A box that takes the pointer for a piece of furniture, which is all one mesh and cannot tell what was touched. */
export function Touch({ at, size, turn = 0 }: { at: [number, number, number]; size: [number, number, number]; turn?: number }) {
  return <mesh visible={false} position={at} rotation={[0, turn, 0]}><boxGeometry args={size} /><meshBasicMaterial /></mesh>;
}
