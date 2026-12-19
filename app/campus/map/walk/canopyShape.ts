// Approximate the silhouette of the upper limbs on the ground. The offset
// follows the crown, while the common light direction stays fixed. Reuse the
// existing perimeter count, including the simplified distant trees.
export function canopyShade(x: number, z: number, rx: number, rz: number, phase: number, sides: number) {
  const ca = Math.cos(phase), sa = Math.sin(phase);
  return Array.from({ length: sides }, (_, i) => {
    const a = i * (2 * Math.PI / sides);
    const r = 1 + 0.14 * Math.sin(3 * a + phase) + 0.07 * Math.cos(2 * a - phase);
    const u = rx * Math.cos(a) * r, v = rz * Math.sin(a) * r;
    return { x: x + ca * u - sa * v, z: z + sa * u + ca * v };
  });
}
