// One repeatable 128² tile for the campus. Mipmaps suppress shimmer along
// sightlines down the avenue. Each channel is an independent monochrome mask.
export const surfaceSize = 128;

export function makeSurfaceTile() {
  const size = surfaceSize;
  const pixels = new Uint8ClampedArray(size * size * 4);
  let seed = 637;
  const samples = Float32Array.from({ length: size * size }, () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296 - 0.5;
  });
  const sample = (x: number, y: number) => samples[(x & (size - 1)) + (y & (size - 1)) * size];
  // Interpolate on a wrapping grid to avoid seams at every octave.
  function noise(x: number, y: number, stride: number) {
    const u = x % stride, v = y % stride;
    const a = x - u, b = y - v;
    const lo = sample(a, b) * (stride - u) + sample(a + stride, b) * u;
    const hi = sample(a, b + stride) * (stride - u) + sample(a + stride, b + stride) * u;
    return (lo * (stride - v) + hi * v) / (stride * stride);
  }
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const i = (x + size * y) * 4;
      const grit = sample(x, y), fleck = noise(x, y, 2);
      const tuft = noise(x, y, 4), clump = noise(x + 51, y + 13, 8), patch = noise(x, y, 16);
      // Aggregate and fine pores in concrete and road dressing.
      pixels[i] = 128 + 165 * grit + 53 * fleck + 28 * tuft;
      // Branch tips share the same tonal distribution as their cast shadows.
      pixels[i + 1] = 128 + 79 * grit + 87 * fleck + 87 * tuft + 89 * clump + 95 * patch;
      // Four stretcher bricks per row, joints offset by half a brick.
      const row = y >> 4, shift = (row & 1) * 16, u = (x + shift) % 32, v = y % 16;
      const brick = sample(((x + shift) >> 5) % 4 + 21, row + 70);
      const face = 121 + 63 * brick + 30 * grit + 22 * tuft;
      pixels[i + 2] = u < 2 || v < 2 ? 174 + grit * 29 : face + (v === 2 ? 22 : v === 15 ? -28 : 0);
      // Broader matte variation breaks up long stretches between paving joints.
      pixels[i + 3] = 128 + 52 * tuft + 85 * clump + 120 * patch + 66 * noise(x + 67, y + 45, 32);
    }
  }
  return new Uint8Array(pixels.buffer);
}
