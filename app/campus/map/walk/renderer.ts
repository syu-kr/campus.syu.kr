import { canopyGrid, reflectionHeights } from "./canopyHeights";
import { makeSurfaceTile, surfaceSize } from "./surfaceTile";
import { createScene } from "./scene";
import { encodeScenePositions, interleaveSceneColors, packSceneBuffers } from "./sceneBuffers";
import { buildings, type WorldPoint } from "./campusWorld";
import { complexSunkenOpening } from "./complexSunkenEntrance";
import { danielParkingOpening } from "./danielParkingEntrance";
import { theologyBasementOpening } from "./theologyBasementEntrance";
import { insideRing } from "./groundMovement";
import { createLabelAtlas } from "./worldLabels";
import { paulLandingDepth, paulStairs } from "./walkOutdoor";
import { walkingGroundHeight } from "./walkSurface";

const vertexSource = `
  attribute vec3 position;
  attribute vec2 remainder;
  uniform vec4 pageOrigin;
  uniform bool lettering;
  vec3 worldPosition;
  attribute vec4 color;
  attribute vec2 texCoord;
  uniform vec3 eye;
  uniform vec4 direction;
  uniform vec2 focal;
  uniform float backdrop;
  uniform lowp int openingPass;
  uniform vec2 openingCenter;
  uniform vec4 openingAxes;
  uniform lowp int garagePass;
  uniform vec2 garageOrigin;
  uniform lowp int theologyCourtPass;
  uniform vec2 theologyCourtOrigin;
  uniform lowp int complexCourtPass;
  uniform vec2 complexCourtOrigin;
  uniform vec4 pavingFrame;
  varying mediump vec3 surfaceColor;
  varying mediump float viewDepth;
  varying PAVING_PRECISION vec4 detailPoint;
  varying mediump vec4 openingRay;
  varying mediump vec4 garageRay;
  varying mediump vec4 theologyCourtRay;
  varying mediump vec4 complexCourtRay;
  varying PAVING_PRECISION vec2 pavingPoint;

  vec2 openingCoordinates(vec2 world) {
    vec2 offset = world - openingCenter;
    return vec2(dot(offset, openingAxes.xy), dot(offset, openingAxes.zw));
  }

  vec4 courtRay(int pass, vec2 origin) {
    if (pass == 1) return vec4(worldPosition.xz - origin, 1.0, 0.0);
    if (pass == 2) return vec4(eye.y * (worldPosition.xz - origin) - worldPosition.y * (eye.xz - origin),
                              eye.y - worldPosition.y, worldPosition.y);
    return vec4(0.0, 0.0, 0.0, worldPosition.y);
  }

  void main() {
    float lowByte = floor(color.a * 255.0 + 0.5);
    // Labels use their original XYZ/UV float buffer, including sub-centimetre sign offsets.
    if (lettering) {
      worldPosition = position;
    } else if (pageOrigin.w > 0.0) {
      // One byte supplies the bottom 3/2/3 bits of local X/Y/Z.
      float yz = floor(lowByte / 8.0);
      float z = floor(lowByte / 32.0);
      vec3 fine = vec3(lowByte - yz * 8.0, yz - z * 4.0, z);
      worldPosition = pageOrigin.xyz + position * vec3(8.0, 4.0, 8.0) + fine;
      worldPosition /= vec3(2048.0, 8192.0, 2048.0);
    } else {
      worldPosition = (position * 256.0 + vec3(lowByte, remainder)) / vec3(2048.0, 8192.0, 2048.0);
    }
    vec3 point = worldPosition - eye * (1.0 - backdrop);
    // The camera uses projected east (+x) and north (+z) metres.
    float right = point.x * direction.y - point.z * direction.x;
    float forward = point.x * direction.x + point.z * direction.y;
    float up = point.y * direction.w - forward * direction.z;
    float cameraDepth = point.y * direction.z + forward * direction.w;
    const float near = 0.2;
    const float far = 1250.0;
    float depth = ((far + near) * cameraDepth - 2.0 * near * far) / (far - near);
    gl_Position = vec4(right * focal.x, up * focal.y, depth, cameraDepth);
    viewDepth = cameraDepth * (1.0 - backdrop);
    surfaceColor = color.rgb;
    detailPoint = lettering ? vec4(texCoord, 0.0, 0.0) : vec4(worldPosition, point.y);
    vec2 pavingOffset = worldPosition.xz - pavingFrame.xy;
    vec2 pavingRight = pavingFrame.zw;
    pavingPoint = vec2(dot(pavingOffset, pavingRight), dot(pavingOffset, vec2(-pavingRight.y, pavingRight.x)));
    if (openingPass == 1) {
      // The eye-to-surface ray meets ground level at the weighted sum of its
      // endpoints. Keep the denominator separate for perspective interpolation.
      openingRay = vec4(eye.y * openingCoordinates(worldPosition.xz) - worldPosition.y * openingCoordinates(eye.xz),
                        eye.y - worldPosition.y, worldPosition.y);
    } else if (openingPass == 2) {
      openingRay = vec4(openingCoordinates(worldPosition.xz), 1.0, 0.0);
    } else if (openingPass == 3) {
      openingRay = vec4(0.0, 0.0, 0.0, worldPosition.y);
    }
    if (garagePass == 1) {
      garageRay = vec4(worldPosition.xz - garageOrigin, 1.0, 0.0);
    } else if (garagePass == 2) {
      garageRay = vec4(eye.y * (worldPosition.xz - garageOrigin) - worldPosition.y * (eye.xz - garageOrigin),
                       eye.y - worldPosition.y, worldPosition.y);
    } else if (garagePass == 3) {
      garageRay = vec4(0.0, 0.0, 0.0, worldPosition.y);
    }
    theologyCourtRay = courtRay(theologyCourtPass, theologyCourtOrigin);
    complexCourtRay = courtRay(complexCourtPass, complexCourtOrigin);
  }
`;

const fragmentSource = `
  precision mediump float;
  varying mediump vec3 surfaceColor;
  varying mediump float viewDepth;
  varying PAVING_PRECISION vec4 detailPoint;
  varying mediump vec4 openingRay;
  varying mediump vec4 garageRay;
  varying mediump vec4 theologyCourtRay;
  varying mediump vec4 complexCourtRay;
  varying PAVING_PRECISION vec2 pavingPoint;
  uniform vec3 sky;
  uniform float opacity;
  uniform bool lettering;
  uniform lowp int openingPass;
  uniform lowp int garagePass;
  uniform vec4 garageCorners[8];
  uniform vec4 garageBounds;
  uniform lowp int theologyCourtPass;
  uniform vec4 theologyCourtCorners[4];
  uniform vec4 theologyCourtBounds;
  uniform lowp int complexCourtPass;
  uniform vec4 complexCourtCorners[4];
  uniform vec4 complexCourtBounds;
  uniform sampler2D atlas;
  uniform sampler2D surfaceTile;
  uniform sampler2D crownMap;
  uniform PAVING_PRECISION vec4 canopyFrame;
  uniform PAVING_PRECISION vec2 viewerXZ;
  uniform lowp int finishKind;
  uniform lowp int pavingPattern;

  float grain(PAVING_PRECISION vec2 cell) {
    PAVING_PRECISION vec3 q = fract(vec3(cell.xyx) * vec3(0.1031, 0.1137, 0.1379));
    q += dot(q, q.yzx + 7.17);
    return fract((q.x + q.y) * q.z);
  }

  // Project the eye ray back out of the pane. The sampled crowns stay fixed
  // in campus coordinates when turning and shift across the glass when walking.
  vec2 reflectedSkyline(PAVING_PRECISION vec3 at, float detail) {
    PAVING_PRECISION vec2 uv = (at.xz - canopyFrame.xy) * canopyFrame.zw;
    vec2 level = texture2D(crownMap, uv).ra * 127.5 - 16.0;
    return smoothstep(vec2(-1.25), vec2(1.25), level - at.y + vec2(0.0, detail));
  }

  vec3 glazing(vec3 tint, PAVING_PRECISION vec3 p, vec3 face) {
    vec3 ray = normalize(vec3(p.x - viewerXZ.x, detailPoint.w, p.z - viewerXZ.y));
    vec3 bounce = reflect(ray, face);
    float angle = 1.0 - abs(dot(ray, face));
    PAVING_PRECISION vec2 reflected = vec2(dot(p.xz + 21.0 * bounce.xz, vec2(-face.z, face.x)),
      p.y + bounce.y * 21.0);
    vec4 silhouette = texture2D(surfaceTile, reflected * 0.093);
    float twig = (silhouette.g - 0.5) * 7.0 + (silhouette.a - 0.5) * 3.5;
    vec2 nearHit = reflectedSkyline(p + 10.0 * bounce, twig);
    vec2 midHit = reflectedSkyline(p + 23.0 * bounce, twig);
    vec2 farHit = reflectedSkyline(p + 43.0 * bounce, twig);
    // Across the Science II rotary the opposite roof is beyond the third
    // sample. Resolve the open span without a second scene render.
    vec2 across = reflectedSkyline(p + 74.0 * bounce, twig);
    float buildings = max(max(nearHit.x, midHit.x), max(farHit.x, across.x));
    float leaves = max(nearHit.y, (1.0-nearHit.x)*max(midHit.y,
      (1.0-midHit.x)*max(farHit.y, (1.0-farHit.x)*across.y)));
    float skyward = smoothstep(-0.12, 0.14, bounce.y);
    vec3 skyTone = mix(vec3(0.81, 0.91, 0.96), vec3(0.33, 0.66, 0.86), smoothstep(0.07, 0.82, bounce.y));
    vec3 ground = vec3(0.33, 0.32, 0.28) + 0.13 * silhouette.a;
    vec3 landscape = mix(ground, skyTone, skyward);
    // Broad floor bands on the opposite silhouette fade at grazing angles.
    float distanceToWall = mix(mix(mix(74.0,43.0,farHit.x),23.0,midHit.x),10.0,nearHit.x);
    PAVING_PRECISION vec3 hit = p + bounce * distanceToWall;
    float band = fract(hit.y * 0.26);
    float bay = abs(fract(dot(hit.xz,vec2(-face.z,face.x)) * 0.31) - 0.5);
    float window = smoothstep(0.18,0.32,band)*(1.0-smoothstep(0.72,0.87,band))*
      (1.0-smoothstep(0.28,0.44,bay)*(1.0-angle));
    vec3 opposite = mix(vec3(0.36,0.37,0.35), vec3(0.15,0.23,0.26),window);
    landscape = mix(landscape, opposite, buildings * smoothstep(-0.16,0.015,bounce.y) * 0.94);
    vec3 canopy = vec3(0.09, 0.20, 0.18) + vec3(0.24, 0.29, 0.18) * silhouette.g;
    landscape = mix(landscape, canopy, leaves * smoothstep(-0.06, 0.12, bounce.y) * (0.82 + twig * 0.046));
    // Retain the green/blue tint and the darker interior at the doorway.
    float intensity = 0.22 + 0.36 * skyward + 0.26 * angle * angle;
    return mix(tint * vec3(0.64, 0.74, 0.83), landscape * (0.42 + 1.01 * tint), intensity);
  }

  // World coordinates stay fixed through camera motion and across mesh pages.
  // Use one projection for the entire crown so neighbouring facets meet.
  vec3 finishColor(out float coverage) {
    coverage = 1.0;
    vec3 base = surfaceColor;
    if (finishKind == 0) return base;
    PAVING_PRECISION vec3 p = detailPoint.xyz;
    if (finishKind == 1) {
      vec4 fine = texture2D(surfaceTile, p.xz * 0.72);
      float clumps = texture2D(surfaceTile, p.xz * 0.083).a - 0.5;
      return base * vec3(0.93, 0.97, 0.89) * (1.0 + (fine.g - 0.5) * 0.47 + clumps * 0.37);
    }
    if (finishKind == 2) {
      if (opacity < 1.0) return base;
      // Blend the three world projections by the facet normal. This avoids
      // dragging the fine grain into long streaks on steeply inclined faces.
      vec3 weight = vec3(0.33333);
#ifdef PAVING_DERIVATIVES
      PAVING_PRECISION vec3 face = abs(cross(dFdx(p), dFdy(p)));
      weight = face / max(0.000001, face.x + face.y + face.z);
      weight *= weight;
      weight /= max(0.01, weight.x + weight.y + weight.z);
#endif
      vec2 yz = texture2D(surfaceTile, p.yz * 0.29).ga;
      vec2 zx = texture2D(surfaceTile, p.zx * 0.34).ga;
      vec2 xy = texture2D(surfaceTile, p.xy * 0.31).ga;
      vec2 detail = yz * weight.x + zx * weight.y + xy * weight.z - 0.5;
      if (base.r > base.g) {
        vec4 bark = texture2D(surfaceTile, vec2(p.x + p.z * 0.68, p.y * 0.13));
        return base * (0.87 + (bark.g - 0.5) * 0.54 + detail.y * 0.22);
      }
      float leaves = detail.x * 1.31 + detail.y * 0.30;
      // A few small openings in the crown, fading before the leaf scale
      // becomes sub-pixel. Distant canopy belts retain a solid silhouette.
      coverage = step(-0.43 - smoothstep(9.0, 38.0, viewDepth), leaves);
      return base * (vec3(0.84, 0.94, 0.88) + vec3(1.05, 1.0, 0.80) * leaves);
    }
    if (opacity < 1.0) return base;
    // Keep the existing wall palette and all the modelled window frames.
    PAVING_PRECISION vec2 wall = vec2(p.x + 0.68 * p.z, p.y);
    vec3 face = vec3(0.0, 0.0, 1.0);
    float light = 1.0;
#ifdef PAVING_DERIVATIVES
    PAVING_PRECISION vec3 normal = cross(dFdx(p), dFdy(p));
    if (abs(normal.y) > length(normal.xz)) return base;
    face = normalize(normal);
    if (abs(normal.x) > abs(normal.z)) wall.x = p.z;
    else wall.x = p.x;
    light = 0.94 + 0.12 * dot(face.xz, vec2(-0.84, -0.54));
#endif
    vec4 fine = texture2D(surfaceTile, wall * 0.89);
    float weather = texture2D(surfaceTile, wall * 0.093).a - 0.5;
    if (finishKind == 5) {
      // White perforated skin above the plinth at John Hall. Fade the
      // staggered slots when a row would be smaller than two pixels.
      PAVING_PRECISION vec2 holes = wall / vec2(0.13, 0.072);
      holes.x += 0.5 * mod(floor(holes.y), 2.0);
      float slot = length((fract(holes)-0.5) * vec2(1.0,1.45));
      return base * light * (0.99 - 0.23 * (1.0-smoothstep(0.16,0.32,slot)) *
        (1.0-smoothstep(11.0,22.0,viewDepth)));
    }
    if (finishKind == 4) {
      // Split-face stone at the shuttle corner. The masonry courses and
      // window reveals are separate geometry and must stay legible.
      float chip = texture2D(surfaceTile, wall * vec2(0.39, 0.92)).g - 0.5;
      return base * light * (1.0 + chip * 0.62 + (fine.r - 0.5) * 0.24 + weather * 0.4);
    }
    if (base.r > base.g * 1.23 && base.g > base.b && base.r > 0.28) {
      float course = texture2D(surfaceTile, wall * vec2(1.25, 1.5625)).b;
      vec3 clay = base * vec3(0.95, 1.01, 1.05) * (0.98 + (course - 0.5) * 1.18 + weather * 0.27);
      // Pale mortar is less saturated than the surrounding fired clay.
      return light * mix(clay, vec3(0.79, 0.76, 0.71), 0.32 * smoothstep(0.58, 0.70, course));
    }
    if (base.g > base.r * 1.12 && base.b > base.r * 1.10 && base.g < 0.73) {
      return glazing(base, p, face);
    }
    return base * light * (1.0 + (fine.r - 0.5) * 0.13 + weather * 0.078);
  }

  float pavingTint(float pixelWidth) {
    // Keep mipmapped samples outside depth-dependent branches (ANGLE/D3D11).
    if (pavingPattern == 0) return 1.0;
    float close = (1.0 - smoothstep(4.0, 15.0, viewDepth)) *
      (1.0 - smoothstep(0.014, 0.048, pixelWidth));
    float gentle = 1.0 - smoothstep(12.0, 38.0, viewDepth);
    PAVING_PRECISION vec2 meters = pavingPoint;
    // Roads meet with different local frames. Sample in world metres so a
    // change of segment never restarts the asphalt aggregate or weathering.
    PAVING_PRECISION vec2 ground = detailPoint.xz;
    vec4 aggregate = texture2D(surfaceTile, ground * 0.86);
    float wear = texture2D(surfaceTile, ground * 0.091).a - 0.5;
    if (pavingPattern == 1 || pavingPattern == 2) {
      float coarse = aggregate.a - 0.5;
      // Keep the fine aggregate continuous across the road and its apron,
      // with the paler worn patches most visible in the rotary approaches.
      float faded = smoothstep(0.07,0.30,wear + coarse * 0.27);
      float mottling = (0.17 * coarse + 0.20 * wear + 0.09 * faded) * gentle;
      float stone = (aggregate.r - 0.5) * close;
      return 1.0 + (pavingPattern == 1 ? 0.38 : 0.22) * stone + mottling;
    }
    if (pavingPattern == 8) {
      float pebbles = texture2D(surfaceTile, ground * 0.31).r - 0.5;
      return 1.0 + pebbles * 0.74 * close + (aggregate.a * 0.33 - 0.165 + wear * 0.26) * gentle;
    }
    if (pavingPattern == 5 || pavingPattern == 6) {
      PAVING_PRECISION vec2 cell = fract(meters / 0.058) - 0.5;
      float edge = pavingPattern == 5 ? length(cell) : abs(cell.x);
      float shape = 1.0 - smoothstep(0.23, 0.42, edge);
      return 1.0 + (shape * (0.21 + cell.x * 0.49) - 0.062 + (aggregate.r - 0.5) * 0.08) * close;
    }
    // Square precast courses in the museum passage have continuous
    // cross-joints instead of the running bond of the red footways.
    vec2 size = pavingPattern == 9 ? vec2(0.235) :
      (pavingPattern == 3 || pavingPattern == 10) ? vec2(0.20, 0.10) : vec2(0.42, 0.32);
    PAVING_PRECISION vec2 unit = meters / size;
    if (pavingPattern == 7) {
      // Whole bricks per course keep the joint continuous across the atan seam.
      size = vec2(0.10, 0.20);
      unit.y = length(meters) / size.y;
      PAVING_PRECISION float course = floor(unit.y);
      PAVING_PRECISION float count = floor((course + 0.5) * 12.5663706 + 0.5);
      PAVING_PRECISION float turn = unit.y > 0.0 ? atan(meters.y, meters.x) / 6.2831853 + 0.5 : 0.0;
      unit.x = turn * count + 0.5 * mod(course, 2.0);
    }
    if (pavingPattern == 3) unit.x += 0.5 * mod(floor(unit.y), 2.0);
    if (pavingPattern == 10) {
      // University VR 03 and 06. Bend the shared joints on a 10 cm grid,
      // then rotate alternate pairs of blocks within each square course.
      unit.x *= 2.0;
      vec2 profile = abs(fract(unit.yx) - 0.5);
      unit += 0.12 * (smoothstep(vec2(0.18), vec2(0.32), profile) - 0.5);
      if (mod(dot(floor(unit * 0.5), vec2(1.0)), 2.0) > 0.5) unit = unit.yx;
      unit.x *= 0.5;
    }
    vec2 tile = fract(unit);
    vec2 edge = min(tile, 1.0 - tile) * size;
    float joint = 1.0 - smoothstep(0.002, 0.009 + viewDepth * 0.0005, min(edge.x, edge.y));
    float individual = grain(floor(unit)) - 0.5;
    float stain = max(0.0, -wear - 0.06);
    joint *= 0.85 + min(0.45, stain*2.6);
    float grit = aggregate.r - 0.5;
    // The two edges of a bevel catch opposite amounts of light.
    vec2 bevel = 1.0 - smoothstep(vec2(0.003), vec2(0.012), edge);
    float rim = dot(bevel, sign(tile - 0.5) * vec2(0.09, 0.12));
    float tileVisibility = 1.0 - smoothstep(size.y * 0.27, size.y * 0.84, pixelWidth);
    return 1.0 + ((individual * (pavingPattern == 9 ? 0.095 : 0.22) - 0.28 * joint) * tileVisibility + wear * 0.21 - stain * 0.15) * gentle + (grit * 0.15 + rim) * close;
  }

  bool crossesGarageEdge(vec2 world, vec2 a, vec2 b) {
    if ((a.y > world.y) == (b.y > world.y)) return false;
    return world.x < a.x + (b.x - a.x) * (world.y - a.y) / (b.y - a.y);
  }

  bool inGarageOpening(vec2 world) {
    if (any(lessThan(world, garageBounds.xy)) || any(greaterThan(world, garageBounds.zw))) return false;
    bool inside = false;
    vec2 previous = garageCorners[7].zw;
    for (int i = 0; i < 8; i++) {
      vec4 pair = garageCorners[i];
      inside = inside != crossesGarageEdge(world, previous, pair.xy);
      inside = inside != crossesGarageEdge(world, pair.xy, pair.zw);
      previous = pair.zw;
    }
    return inside;
  }

  bool inCourtOpening(vec2 world, bool complex) {
    vec4 bounds = complex ? complexCourtBounds : theologyCourtBounds;
    if (any(lessThan(world, bounds.xy)) || any(greaterThan(world, bounds.zw))) return false;
    bool inside = false;
    vec2 previous = complex ? complexCourtCorners[3].zw : theologyCourtCorners[3].zw;
    for (int i = 0; i < 4; i++) {
      vec4 pair = complex ? complexCourtCorners[i] : theologyCourtCorners[i];
      inside = inside != crossesGarageEdge(world, previous, pair.xy);
      inside = inside != crossesGarageEdge(world, pair.xy, pair.zw);
      previous = pair.zw;
    }
    return inside;
  }

  bool hideCourtFragment(int pass, vec4 ray, bool complex) {
    bool hidden = false;
    if (pass == 1) hidden = inCourtOpening(ray.xy, complex);
    else if (pass == 2 && ray.w < 0.0) hidden = !inCourtOpening(ray.xy / ray.z, complex);
    else if (pass == 3) hidden = ray.w < 0.0;
    return hidden;
  }

  void main() {
    float pavingPixelWidth = 0.0;
#ifdef PAVING_DERIVATIVES
    // Damp joints and grain that are smaller than a screen pixel at grazing angles.
    if (pavingPattern != 0) {
      PAVING_PRECISION vec2 projected = fwidth(pavingPoint);
      pavingPixelWidth = max(projected.x, projected.y);
    }
#endif
    if (openingPass == 1 && openingRay.w < 0.0 && any(greaterThan(abs(openingRay.xy), vec2(openingRay.z)))) discard;
    if (openingPass == 2 && all(lessThanEqual(abs(openingRay.xy), vec2(1.0)))) discard;
    if (openingPass == 3 && openingRay.w < 0.0) discard;
    if (garagePass == 1 && inGarageOpening(garageRay.xy)) discard;
    if (garagePass == 2 && garageRay.w < 0.0 && !inGarageOpening(garageRay.xy / garageRay.z)) discard;
    if (garagePass == 3 && garageRay.w < 0.0) discard;
    if (hideCourtFragment(theologyCourtPass, theologyCourtRay, false)) discard;
    if (hideCourtFragment(complexCourtPass, complexCourtRay, true)) discard;
    float haze = smoothstep(100.0, 620.0, viewDepth) * 0.85;
    float coverage;
    vec4 ink = vec4(finishColor(coverage) * pavingTint(pavingPixelWidth), opacity);
    if (finishKind == 2 && opacity < 1.0) {
      // Keep each existing canopy shadow footprint, with broken sunlight inside.
      float shade = texture2D(surfaceTile, detailPoint.xz * 0.24).g;
      ink.a *= 0.28 + 2.15 * smoothstep(0.25, 0.67, shade);
    }
    // Some of the paved approaches sit above the old ground shadows.
    // Pick up the irregular edge of nearby crowns there too. Leave paint,
    // tactile paving and lettering at their original contrast.
    if (finishKind == 1 || (pavingPattern > 0 && pavingPattern <= 4) || pavingPattern == 9) {
      PAVING_PRECISION vec2 under = (detailPoint.xz - vec2(1.6, 1.0) - canopyFrame.xy) * canopyFrame.zw;
      float overhead = texture2D(crownMap, under).a * 127.5 - 16.0 - detailPoint.y;
      float dappling = texture2D(surfaceTile, detailPoint.xz * 0.17).g;
      ink.rgb *= 1.0 - smoothstep(1.5, 8.5, overhead) * smoothstep(0.17, 0.72, dappling) * 0.29;
    }
    if (lettering) {
      ink = texture2D(atlas, detailPoint.xy);
      if (ink.a < 0.06) discard;
    }
    if (coverage < 0.5) discard;
    gl_FragColor = vec4(mix(ink.rgb, sky, haze), ink.a);
  }
`;

export function createWalkRenderer(canvas: HTMLCanvasElement) {
  const gl = canvas.getContext("webgl", { alpha: false, antialias: true });
  if (!gl) throw new Error("WebGL is unavailable");

  const program = gl.createProgram();
  const buffer = gl.createBuffer();
  const indexBuffer = gl.createBuffer();
  const labelBuffer = gl.createBuffer();
  const texture = gl.createTexture();
  const materials = gl.createTexture();
  const crowns = gl.createTexture();

  const dispose = () => {
    gl.useProgram(null);
    gl.bindBuffer(gl.ARRAY_BUFFER, null);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, null);
    gl.deleteBuffer(buffer);
    gl.deleteBuffer(indexBuffer);
    gl.deleteBuffer(labelBuffer);
    gl.deleteTexture(texture);
    gl.deleteTexture(materials);
    gl.deleteTexture(crowns);
    gl.deleteProgram(program);
  };

  try {
    if (!program || !buffer || !indexBuffer || !labelBuffer || !texture || !materials || !crowns) throw new Error("Unable to allocate campus renderer");
    const pavingPrecision = gl.getShaderPrecisionFormat(gl.FRAGMENT_SHADER, gl.HIGH_FLOAT)?.precision ? "highp" : "mediump";
    const derivativeHeader = gl.getExtension("OES_standard_derivatives")
      ? "#extension GL_OES_standard_derivatives : enable\n#define PAVING_DERIVATIVES\n"
      : "";
    // Coarse detail still works on WebGL 1 devices without fragment highp.
    for (const [type, source] of [[gl.VERTEX_SHADER, vertexSource], [gl.FRAGMENT_SHADER, derivativeHeader + fragmentSource]] as const) {
      const shader = gl.createShader(type);
      if (!shader) throw new Error("Unable to allocate campus shader");
      gl.shaderSource(shader, source.replaceAll("PAVING_PRECISION", pavingPrecision));
      gl.compileShader(shader);
      gl.attachShader(program, shader);
      gl.deleteShader(shader);
    }
    gl.linkProgram(program);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
      throw new Error(gl.getProgramInfoLog(program) || "Unable to link campus shaders");
    }
    gl.useProgram(program);

    const scene = createScene();
    // packSceneBuffers rewrites positions/colors in place. The original
    // material ranges only refer to the vertices before that compaction.
    const skyline = reflectionHeights(scene, buildings);
    const { positions, colors, ranges, indices } = packSceneBuffers(scene);
    const { labels } = scene;
    const atlas = createLabelAtlas(labels, gl.getParameter(gl.MAX_TEXTURE_SIZE));
    const grid = canopyGrid;
    gl.activeTexture(gl.TEXTURE2);
    gl.bindTexture(gl.TEXTURE_2D, crowns);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.LUMINANCE_ALPHA, grid.width, grid.height, 0, gl.LUMINANCE_ALPHA, gl.UNSIGNED_BYTE, skyline);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.uniform1i(gl.getUniformLocation(program, "crownMap"), 2);
    gl.uniform4f(gl.getUniformLocation(program, "canopyFrame"),
      grid.west, grid.south, 1 / (grid.step * grid.width), 1 / (grid.step * grid.height));
    const viewerXZ = gl.getUniformLocation(program, "viewerXZ");
    gl.activeTexture(gl.TEXTURE1);
    gl.bindTexture(gl.TEXTURE_2D, materials);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, surfaceSize, surfaceSize, 0, gl.RGBA, gl.UNSIGNED_BYTE, makeSurfaceTile());
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    gl.generateMipmap(gl.TEXTURE_2D);
    gl.uniform1i(gl.getUniformLocation(program, "surfaceTile"), 1);
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, texture);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, atlas.canvas);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.generateMipmap(gl.TEXTURE_2D);
    gl.uniform1i(gl.getUniformLocation(program, "atlas"), 0);
    gl.bindBuffer(gl.ARRAY_BUFFER, labelBuffer);
    gl.bufferData(gl.ARRAY_BUFFER, atlas.vertices, gl.STATIC_DRAW);
    gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
    const encoded = encodeScenePositions(positions, ranges);
    const { high, pages } = encoded;
    const { data, extraOffset } = interleaveSceneColors(colors, encoded);
    const pageOrigin = gl.getUniformLocation(program, "pageOrigin");
    // Keep only the numeric offset alive in the draw callback after upload.
    const positionOffset = data.byteLength;
    gl.bufferData(gl.ARRAY_BUFFER, high.byteLength + positionOffset, gl.STATIC_DRAW);
    // RGBA starts on a four-byte boundary. Wide-page pairs and shorts need only two.
    gl.bufferSubData(gl.ARRAY_BUFFER, 0, data);
    gl.bufferSubData(gl.ARRAY_BUFFER, positionOffset, high);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, indexBuffer);
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, indices, gl.STATIC_DRAW);
    const fine = gl.getAttribLocation(program, "remainder");
    const pos = gl.getAttribLocation(program, "position"), rgb = gl.getAttribLocation(program, "color");
    const uv = gl.getAttribLocation(program, "texCoord");
    const lettering = gl.getUniformLocation(program, "lettering");
    const finishKind = gl.getUniformLocation(program, "finishKind");
    const pavingPattern = gl.getUniformLocation(program, "pavingPattern");
    const pavingFrame = gl.getUniformLocation(program, "pavingFrame");
    const labelCount = atlas.vertices.length / 5;
    gl.enableVertexAttribArray(pos);
    const eye = gl.getUniformLocation(program, "eye");
    const direction = gl.getUniformLocation(program, "direction");
    const focal = gl.getUniformLocation(program, "focal");
    const backdrop = gl.getUniformLocation(program, "backdrop");
    const opacity = gl.getUniformLocation(program, "opacity");
    const openingPass = gl.getUniformLocation(program, "openingPass");
    const garagePass = gl.getUniformLocation(program, "garagePass");
    const garageOrigin = danielParkingOpening[0];
    gl.uniform2f(gl.getUniformLocation(program, "garageOrigin"), garageOrigin.x, garageOrigin.z);
    // Repeat the first vertex so unused slots add only zero-length edges.
    const garageCorners = Array.from({ length: 16 }, (_, i) => danielParkingOpening[i] ?? garageOrigin);
    const garageX = garageCorners.map(point => point.x - garageOrigin.x);
    const garageZ = garageCorners.map(point => point.z - garageOrigin.z);
    gl.uniform4fv(gl.getUniformLocation(program, "garageCorners[0]"), garageX.flatMap((x, i) => [x, garageZ[i]]));
    gl.uniform4f(gl.getUniformLocation(program, "garageBounds"),
      Math.min(...garageX), Math.min(...garageZ), Math.max(...garageX), Math.max(...garageZ));
    const courts = [
      { layer: "theologyCourt", outline: theologyBasementOpening, uniform: "theologyCourt" },
      { layer: "complexSunken", outline: complexSunkenOpening, uniform: "complexCourt" },
    ].map(({ layer, outline, uniform }) => {
      const origin = outline[0];
      const corners = Array.from({ length: 8 }, (_, i): WorldPoint => outline[i] ?? origin);
      const localX = corners.map(p => p.x - origin.x), localZ = corners.map(p => p.z - origin.z);
      gl.uniform2f(gl.getUniformLocation(program, uniform + "Origin"), origin.x, origin.z);
      gl.uniform4fv(gl.getUniformLocation(program, uniform + "Corners[0]"), localX.flatMap((x, i) => [x, localZ[i]]));
      gl.uniform4f(gl.getUniformLocation(program, uniform + "Bounds"),
        Math.min(...localX), Math.min(...localZ), Math.max(...localX), Math.max(...localZ));
      return { layer, outline, pass: gl.getUniformLocation(program, uniform + "Pass") };
    });
    const halfRun = (paulStairs.run + paulLandingDepth) / 2, halfWidth = paulStairs.width / 2;
    const stairSin = Math.sin(paulStairs.yaw), stairCos = Math.cos(paulStairs.yaw);
    gl.uniform2f(gl.getUniformLocation(program, "openingCenter"),
      paulStairs.at[0] + stairSin * halfRun, paulStairs.at[1] + stairCos * halfRun);
    gl.uniform4f(gl.getUniformLocation(program, "openingAxes"),
      stairCos / halfWidth, -stairSin / halfWidth, stairSin / halfRun, stairCos / halfRun);
    const sky = [0.83, 0.87, 0.82] as const;
    gl.uniform3f(gl.getUniformLocation(program, "sky"), ...sky);
    gl.clearColor(...sky, 1);
    gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);

    return {
      draw({ x, z, yaw, pitch, pavement }: { x: number; z: number; yaw: number; pitch: number; pavement?: number }) {
        const cssWidth = Math.max(1, canvas.clientWidth);
        const cssHeight = Math.max(1, canvas.clientHeight);
        const scale = Math.min(window.devicePixelRatio || 1, 1.75, Math.sqrt(2_000_000 / (cssWidth * cssHeight)));
        const width = Math.max(1, Math.round(cssWidth * scale));
        const height = Math.max(1, Math.round(cssHeight * scale));
        if (canvas.width !== width || canvas.height !== height) {
          canvas.width = width;
          canvas.height = height;
        }
        gl.viewport(0, 0, gl.drawingBufferWidth, gl.drawingBufferHeight);
        const aspect = cssWidth / cssHeight;
        // Keep both gate structures in portrait and cap peripheral stretch on wide displays.
        const focalY = aspect < 1 ? Math.min(1.12, aspect / Math.tan(39 * Math.PI / 180)) :
          Math.max(1.55, aspect / Math.tan(43 * Math.PI / 180));
        gl.uniform2f(focal, focalY / aspect, focalY);
        const eyeHeight = 1.8 + walkingGroundHeight(x, z, pavement);
        const stairX = x - paulStairs.at[0], stairZ = z - paulStairs.at[1];
        const inStairwell = Math.abs(stairX * stairCos - stairZ * stairSin) <= halfWidth &&
          Math.abs(stairX * stairSin + stairZ * stairCos - halfRun) <= halfRun;
        const inGarage = insideRing(x, z, danielParkingOpening);
        const cameraCourts = courts.map(({ pass, layer, outline }) => ({ pass, layer, inside: insideRing(x, z, outline) }));
        gl.uniform3f(eye, x, eyeHeight, z);
        gl.uniform2f(viewerXZ, x, z);
        const sin = Math.sin(yaw), cos = Math.cos(yaw);
        gl.uniform4f(direction, sin, cos, Math.sin(pitch), Math.cos(pitch));
        gl.depthMask(true);
        gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
        gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
        gl.enableVertexAttribArray(rgb);
        let activeBase = -1, activePage = -1;
        gl.disableVertexAttribArray(uv);
        gl.uniform1i(lettering, 0);
        let previousLayer = "";
        let previousPaving;
        let previousFinish = 0;
        gl.uniform1i(finishKind, 0);
        gl.uniform1i(pavingPattern, 0);
        for (const batch of ranges) {
          const solid = batch.layer === "solid" || batch.layer === "stairwell" || batch.layer === "garage" ||
            batch.layer === "theologyCourt" || batch.layer === "complexSunken";
          if (solid || batch.layer === "shadow" || batch.layer === "terrainShadow") {
            const dx = batch.x - x, dz = batch.z - z;
            const forward = dx * sin + dz * cos, side = Math.abs(dx * cos - dz * sin);
            const spread = aspect / focalY;
            // Include a margin for tall roofs and trees when the user looks up or down.
            const radius = batch.radius + 50;
            if (forward < -radius || forward > 690 + radius || side > Math.max(0, forward) * spread + radius * (1 + spread)) continue;
          }
          if (batch.layer !== previousLayer) {
            const surface = solid || batch.layer === "terrain";
            const shadow = batch.layer === "shadow" || batch.layer === "terrainShadow";
            // Retain painter order for overlapping flat markings, but record the
            // last surface's depth. Otherwise a rising grass cell can be drawn
            // through the road at a flat/slope seam (e.g. the faculty bend).
            // Keep the underside of the datum out of subgrade sight lines.
            const flat = batch.layer === "ground" && eyeHeight > 0.2;
            if (surface || flat || batch.layer === "terrainShadow") gl.enable(gl.DEPTH_TEST);
            else gl.disable(gl.DEPTH_TEST);
            gl.depthFunc(flat ? gl.ALWAYS : gl.LESS);
            gl.depthMask(surface || flat);
            if (shadow) gl.enable(gl.BLEND); else gl.disable(gl.BLEND);
            gl.uniform1f(opacity, shadow ? 0.21 : 1);
            gl.uniform1f(backdrop, batch.layer === "sky" ? 1 : 0);
            let opening = 0;
            if (batch.layer === "stairwell" && eyeHeight > 0) opening = 1;
            // From the lower pine avenue, a ray to a subgrade wall never enters the stair opening.
            if (batch.layer === "stairwell" && eyeHeight <= 0 && !inStairwell) opening = 3;
            // From below ground the lawn's underside would otherwise cover the sky
            // even through the stair opening. Its flat pavement and shadows share this cut.
            if (inStairwell && eyeHeight < 0.12 && (batch.layer === "ground" || batch.layer === "shadow")) opening = 2;
            gl.uniform1i(openingPass, opening);
            // Keep the approach visible through its road-level opening, including
            // when the viewer is down on the ramp and looking back toward the road.
            const ground = batch.layer === "ground" || batch.layer === "terrain" || shadow;
            const garage = batch.layer === "garage";
            gl.uniform1i(garagePass, ground ? 1 : garage && eyeHeight > 0 ? 2 : garage && !inGarage ? 3 : 0);
            for (const court of cameraCourts) {
              const site = batch.layer === court.layer;
              gl.uniform1i(court.pass, ground ? 1 : site && eyeHeight > 0 ? 2 : site && !court.inside ? 3 : 0);
            }
            previousLayer = batch.layer;
          }
          const finish = batch.finish === "greenery" ? 2 : batch.finish === "lawn" ? 1 :
            batch.finish === "screen" && solid ? 5 : batch.finish === "walls" && solid ? 3 : batch.finish === "splitStone" && solid ? 4 : 0;
          if (finish !== previousFinish) {
            previousFinish = finish;
            gl.uniform1i(finishKind, finish);
          }
          if (batch.paving !== previousPaving) {
            previousPaving = batch.paving;
            gl.uniform1i(pavingPattern, previousPaving?.pattern ?? 0);
            if (previousPaving) gl.uniform4f(pavingFrame, ...previousPaving.frame);
          }
          const attributeBase = batch.byteBase ?? batch.vertexBase;
          if (attributeBase !== activeBase) {
            activeBase = attributeBase;
            gl.vertexAttribPointer(pos, 3, gl.SHORT, false, 0, positionOffset + activeBase * 3 * Int16Array.BYTES_PER_ELEMENT);
            const page = pages.get(batch.vertexBase)!;
            if (activePage !== batch.vertexBase) {
              activePage = batch.vertexBase;
              gl.uniform4f(pageOrigin, page.x, page.y, page.z, page.bytes === 1 ? 1 : 0);
              if (page.bytes === 1) gl.disableVertexAttribArray(fine);
              else gl.enableVertexAttribArray(fine);
            }
            // Each preceding vertex has already moved one byte to RGBA.
            if (page.bytes === 3) gl.vertexAttribPointer(fine, 2, gl.UNSIGNED_BYTE, false, 0,
              extraOffset + page.offset - batch.vertexBase + (activeBase - batch.vertexBase) * 2);
            gl.vertexAttribPointer(rgb, 4, gl.UNSIGNED_BYTE, true, 0, activeBase * 4);
          }
          if (batch.elementOffset === undefined) gl.drawArrays(gl.TRIANGLES, batch.start - activeBase, batch.count);
          else gl.drawElements(gl.TRIANGLES, batch.count,
            batch.byteBase === undefined ? gl.UNSIGNED_SHORT : gl.UNSIGNED_BYTE, batch.elementOffset);
        }
        gl.bindBuffer(gl.ARRAY_BUFFER, labelBuffer);
        gl.vertexAttribPointer(pos, 3, gl.FLOAT, false, 20, 0);
        gl.disableVertexAttribArray(fine);
        gl.disableVertexAttribArray(rgb);
        gl.enableVertexAttribArray(uv);
        gl.vertexAttribPointer(uv, 2, gl.FLOAT, false, 20, 12);
        gl.uniform1i(lettering, 1);
        gl.uniform1i(finishKind, 0);
        gl.uniform1i(pavingPattern, 0);
        gl.uniform1i(openingPass, 0);
        gl.uniform1i(garagePass, 0);
        for (const court of courts) gl.uniform1i(court.pass, 0);
        gl.enable(gl.CULL_FACE);
        gl.enable(gl.BLEND);
        gl.drawArrays(gl.TRIANGLES, 0, labelCount);
        gl.disable(gl.CULL_FACE);
        gl.disable(gl.BLEND);
      },
      dispose,
    };
  } catch (error) {
    dispose();
    throw error;
  }
}
