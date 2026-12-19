// Relative relief only, estimated from Kakao 1198344676 / 1212020369 and
// SYU VR A. These are not DEM readings. Leave the ring road and the Smith
// and Theology courts at zero. The small crest under the existing stone
// circle is level in both the triangulation and the camera height field.
const west = -380, south = 390, spacing = 10;
const heights = [
  // x: -380  -370 -360 -350 -340 -330 -320 -310 -300 -290
  [0, 0, 0,   0,   0,   0,   0,   0,   0,   0],
  [0, 0, 0,   0,   0,   0.6, 0.8, 0.5, 0,   0],
  [0, 0, 0,   1.2, 2.5, 2.9, 2.5, 1.9, 0.4, 0],
  [0, 0, 1.8, 4.6, 5.2, 5.0, 4.2, 2.8, 0.7, 0],
  [0, 0, 3.2, 7.0, 7.0, 6.2, 4.8, 2.5, 0,   0],
  [0, 0, 3.7, 7.0, 7.0, 7.0, 5.1, 1.9, 0,   0],
  [0, 0, 3.4, 7.0, 7.0, 7.0, 4.1, 1.3, 0,   0],
  [0, 0, 2.2, 4.8, 5.2, 4.8, 2.8, 1.0, 0,   0],
  [0, 0, 0.8, 1.9, 2.4, 2.0, 0.8, 0,   0,   0],
  [0, 0, 0,   0,   0,   0,   0,   0,   0,   0],
];

export const westRelief = {
  west, south, spacing, heights,
  east: west + spacing * (heights[0].length - 1),
  north: south + spacing * (heights.length - 1),
};
