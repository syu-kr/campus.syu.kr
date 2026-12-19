import type { WorldMesh } from "./worldMesh";

type Mesh = ReturnType<WorldMesh["finish"]>;
type RenderRange = Mesh["ranges"][number] & {
  vertexBase: number;
  elementOffset?: number;
  /** Absolute attribute origin for an UNSIGNED_BYTE draw within the position page. */
  byteBase?: number;
};

// Keep 0xffff unused (fixed primitive restart in WebGL 2).
const pageSize = 0xffff;
const canIndex = (count: number) => count > 3 && count <= pageSize;

// Distant terrain and sky need a third byte of coordinate remainders.
// Keep the campus on compact pages even when it fits beside the horizon.
function fitsCampusGrid(p: Float32Array, start: number, end: number) {
  for (let i = start; i < end; i += 3) {
    if (!(Math.abs(p[i]) < 1023 && Math.abs(p[i+1] - 22) < 63 && Math.abs(p[i+2]) < 1023)) return false;
  }
  return true;
}

// Keep the fixed-point grid (1/2048 m horizontal, 1/8192 m vertical).
// Campus pages fit 22/20/22 signed bits after recentering elevation, so
// the three remainders fit two bytes. Distant terrain and sky retain all
// 24 bits per axis. Pages follow the draw index bases, including culled runs.
export function encodeScenePositions(positions: Float32Array, ranges: readonly RenderRange[]) {
  const high = new Int16Array(positions.length);
  const low = new Uint8Array(positions.length);
  const pages = new Map<number, { offset: number; bytes: 2 | 3 }>();
  let offset = 0;
  for (let first = 0; first < ranges.length;) {
    const base = ranges[first].vertexBase;
    while (first < ranges.length && ranges[first].vertexBase === base) first++;
    const end = first < ranges.length ? ranges[first].vertexBase * 3 : positions.length;
    const compact = fitsCampusGrid(positions, base * 3, end);
    pages.set(base, { offset, bytes: compact ? 2 : 3 });
    for (let i = base * 3; i < end; i += 3) {
      const x = Math.round(positions[i] * 2048);
      const y = Math.round(positions[i + 1] * 8192);
      const z = Math.round(positions[i + 2] * 2048);
      if (compact) {
        high[i] = x >> 6;
        high[i + 1] = (y - 22 * 8192) >> 4;
        high[i + 2] = z >> 6;
        low[offset++] = (x & 63) | ((y & 3) << 6);
        low[offset++] = (z & 63) | ((y & 12) << 4);
      } else {
        if (!(Math.min(x, y, z) >= -0x800000 && Math.max(x, y, z) < 0x800000)) {
          throw new RangeError("Campus position out of range");
        }
        high[i] = x >> 8;
        high[i + 1] = y >> 8;
        high[i + 2] = z >> 8;
        low[offset++] = x & 255;
        low[offset++] = y & 255;
        low[offset++] = z & 255;
      }
    }
  }
  return { high, low: low.subarray(0, offset), pages };
}

// Fold narrow draws into the same element buffer. The write cursor can
// never overtake the unread shorts, even when aligning the next wide draw.
function compactElements(words: Uint16Array, ranges: RenderRange[]) {
  const bytes = new Uint8Array(words.buffer);
  let offset = 0, base = 0;
  for (const range of ranges) {
    if (range.elementOffset === undefined) continue;
    const first = range.elementOffset / 2, end = first + range.count;
    let min = pageSize, max = 0;
    for (let i = first; i < end && max - min < 255; i++) {
      min = Math.min(min, words[i]);
      max = Math.max(max, words[i]);
    }
    // 0xff is reserved for primitive restart, just like 0xffff.
    if (max - min < 255) {
      // Neighbouring draws can often keep the same attribute pointers.
      if (base < range.vertexBase || base > range.vertexBase + min || range.vertexBase + max - base >= 255) {
        base = range.vertexBase + min;
      }
      range.byteBase = base;
      range.elementOffset = offset;
      for (let i = first; i < end; i++) bytes[offset++] = words[i] + range.vertexBase - base;
    } else {
      base = range.vertexBase;
      if (offset % 2) bytes[offset++] = 0;
      range.elementOffset = offset;
      words.copyWithin(offset / 2, first, end);
      offset += range.count * 2;
    }
  }
  return bytes.subarray(0, offset);
}

// Compact the upload-owned arrays in place. Keep every triangle and its draw
// order, including overlapping pavement markings and their material runs.
export function packSceneBuffers({ positions, colors, ranges }: Mesh) {
  const positionBits = new Uint32Array(positions.buffer, positions.byteOffset, positions.length);
  const indices = new Uint16Array(positions.length / 3);
  // Matching position and RGB can share an index across draw calls on one
  // page. Material, culling and draw order still belong to the range.
  // Keep the table at most half full, without clearing it per draw call:
  // absolute index + 1 at or below lookupBase is a stale entry.
  const largest = ranges.reduce((n, r) => canIndex(r.count) ? Math.max(n, r.count) : n, 1);
  const slots = new Uint32Array(2 ** Math.ceil(Math.log2(largest * 2)));
  const mask = slots.length - 1;
  const packedRanges: RenderRange[] = [];
  let vertexCount = 0, indexCount = 0, vertexBase = 0, lookupBase = 0;

  let widePage = false;
  for (const range of ranges) {
    const start = vertexCount;
    const end = range.start + range.count;
    const wide = !fitsCampusGrid(positions, range.start * 3, end * 3);
    if (wide !== widePage && range.count <= pageSize) vertexBase = start;
    widePage = wide;
    // Larger future ranges can still use drawArrays without a WebGL extension.
    if (!canIndex(range.count)) {
      positions.copyWithin(start * 3, range.start * 3, end * 3);
      colors.copyWithin(start * 3, range.start * 3, end * 3);
      vertexCount += range.count;
      packedRanges.push({ ...range, start, vertexBase });
      continue;
    }

    // Move both attribute pointers together before a range could wrap.
    if (start + range.count - vertexBase > pageSize) vertexBase = start;
    if (lookupBase < vertexBase || start + range.count - lookupBase > slots.length / 2) lookupBase = start;
    const elementOffset = indexCount * Uint16Array.BYTES_PER_ELEMENT;
    for (let vertex = range.start; vertex < end; vertex++) {
      const input = vertex * 3;
      const rgb = (colors[input] << 16) | (colors[input + 1] << 8) | colors[input + 2];
      const x = positionBits[input], y = positionBits[input + 1], z = positionBits[input + 2];
      const hash = Math.imul(x, 73856093) ^ Math.imul(y, 19349663) ^ Math.imul(z, 83492791) ^ rgb;
      let slot = (hash ^ (hash >>> 16)) & mask;
      while (slots[slot] > lookupBase) {
        const p = (slots[slot] - 1) * 3;
        if (positionBits[p] === x && positionBits[p + 1] === y && positionBits[p + 2] === z &&
            colors[p] === colors[input] && colors[p + 1] === colors[input + 1] && colors[p + 2] === colors[input + 2]) break;
        slot = (slot + 1) & mask;
      }
      if (slots[slot] <= lookupBase) {
        const output = vertexCount * 3;
        positions.copyWithin(output, input, input + 3);
        colors.copyWithin(output, input, input + 3);
        slots[slot] = ++vertexCount;
      }
      indices[indexCount++] = slots[slot] - 1 - vertexBase;
    }
    packedRanges.push({ ...range, start, vertexBase, elementOffset });
  }

  return { positions: positions.subarray(0, vertexCount * 3), colors: colors.subarray(0, vertexCount * 3),
    ranges: packedRanges, indices: compactElements(indices, packedRanges) };
}
