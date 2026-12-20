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

// Local pages have 19/18/19 bits on the original 2048/8192/2048 grid.
// Check rounded extrema so a span just below 256/32/256 m cannot wrap.
const horizontal = 1 << 19, vertical = 1 << 18;
function gridBounds(p: Float32Array, start: number, end: number) {
  let x0 = Infinity, y0 = Infinity, z0 = Infinity, x1 = -Infinity, y1 = -Infinity, z1 = -Infinity;
  for (let i = start * 3; i < end * 3; i += 3) {
    x0 = Math.min(x0, p[i]); x1 = Math.max(x1, p[i]);
    y0 = Math.min(y0, p[i + 1]); y1 = Math.max(y1, p[i + 1]);
    z0 = Math.min(z0, p[i + 2]); z1 = Math.max(z1, p[i + 2]);
  }
  return {
    x0: Math.round(x0 * 2048), x1: Math.round(x1 * 2048),
    y0: Math.round(y0 * 8192), y1: Math.round(y1 * 8192),
    z0: Math.round(z0 * 2048), z1: Math.round(z1 * 2048),
  };
}

type Bounds = ReturnType<typeof gridBounds>;
function fitsLocalGrid(b: Bounds) {
  return b.x1 - b.x0 < horizontal && b.y1 - b.y0 < vertical && b.z1 - b.z0 < horizontal;
}

// The shader adds the page origin in integer grid units before scaling.
// Larger draws (e.g. the horizon) still get all 24 bits per axis.
export function encodeScenePositions(positions: Float32Array, ranges: readonly RenderRange[]) {
  const high = new Int16Array(positions.length);
  const low = new Uint8Array(positions.length);
  const pages = new Map<number, { offset: number; bytes: 1 | 3; x: number; y: number; z: number }>();
  let offset = 0;
  for (let first = 0; first < ranges.length;) {
    const base = ranges[first].vertexBase;
    while (first < ranges.length && ranges[first].vertexBase === base) first++;
    const end = first < ranges.length ? ranges[first].vertexBase : positions.length / 3;
    const box = gridBounds(positions, base, end);
    if (!(Math.min(box.x0, box.y0, box.z0) >= -0x800000 && Math.max(box.x1, box.y1, box.z1) < 0x800000)) {
      throw new RangeError("Campus position out of range");
    }
    const compact = fitsLocalGrid(box);
    const page = compact
      ? { offset, bytes: 1 as const, x: box.x0 + horizontal / 2, y: box.y0 + vertical / 2, z: box.z0 + horizontal / 2 }
      : { offset, bytes: 3 as const, x: 0, y: 0, z: 0 };
    pages.set(base, page);
    for (let i = base * 3; i < end * 3; i += 3) {
      const x = Math.round(positions[i] * 2048) - page.x;
      const y = Math.round(positions[i + 1] * 8192) - page.y;
      const z = Math.round(positions[i + 2] * 2048) - page.z;
      if (compact) {
        high[i] = x >> 3;
        high[i + 1] = y >> 2;
        high[i + 2] = z >> 3;
        low[offset++] = (x & 7) | ((y & 3) << 3) | ((z & 7) << 5);
      } else {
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

// On ANGLE a one-byte vertex stride can trigger repeated conversions.
// Carry the first position byte in the unused alpha channel instead.
export function interleaveSceneColors(colors: Uint8Array, { low, pages }: ReturnType<typeof encodeScenePositions>) {
  const data = new Uint8Array(colors.length + low.length);
  const extraOffset = colors.length / 3 * 4;
  let first = 0, extra = extraOffset, bytes = 0;
  for (let i = 0; i < colors.length / 3; i++) {
    const page = pages.get(i);
    if (page) bytes = page.bytes;
    data[i * 4] = colors[i * 3];
    data[i * 4 + 1] = colors[i * 3 + 1];
    data[i * 4 + 2] = colors[i * 3 + 2];
    data[i * 4 + 3] = low[first++];
    if (bytes === 3) {
      data[extra++] = low[first++];
      data[extra++] = low[first++];
    }
  }
  return { data, extraOffset };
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

  let bounds: Bounds | undefined;
  for (const range of ranges) {
    const start = vertexCount;
    const end = range.start + range.count;
    const next = gridBounds(positions, range.start, end);
    const combined: Bounds = bounds ? {
      x0: Math.min(bounds.x0, next.x0), x1: Math.max(bounds.x1, next.x1),
      y0: Math.min(bounds.y0, next.y0), y1: Math.max(bounds.y1, next.y1),
      z0: Math.min(bounds.z0, next.z0), z1: Math.max(bounds.z1, next.z1),
    } : next;
    // Split only at existing draw boundaries. Keep consecutive wide runs together.
    const overflow = start + range.count - vertexBase > pageSize;
    const widen = bounds && !fitsLocalGrid(combined) && (fitsLocalGrid(bounds) || fitsLocalGrid(next));
    if (range.count <= pageSize && (overflow || widen)) {
      vertexBase = start;
      bounds = next;
    } else bounds = combined;
    // Larger future ranges can still use drawArrays without a WebGL extension.
    if (!canIndex(range.count)) {
      positions.copyWithin(start * 3, range.start * 3, end * 3);
      colors.copyWithin(start * 3, range.start * 3, end * 3);
      vertexCount += range.count;
      packedRanges.push({ ...range, start, vertexBase });
      continue;
    }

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
