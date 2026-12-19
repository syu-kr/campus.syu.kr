import { drawObservedCanopies } from "./observedCanopies";
import { drawObservedFixtures } from "./observedFixtures";
import { drawObservedPaving } from "./observedPaving";
import { drawEastGround } from "./eastGround";
import { drawWestGround, westGroundLabels } from "./westGround";
import { carriagewayEdges } from "./carriageway";
import { bounds, buildings, greenery, roads, type WorldPoint } from "./campusWorld";
import { frontFace, specialFacade } from "./campusLandmarks";
import { avenueCenterlineEnd, avenueLabels, drawAvenue } from "./avenue";
import { drawGateApron } from "./gateControl";
import { drawGate, gateLabels } from "./gate";
import { surveyedEntranceLabels } from "./surveyedEntrances";
import { drawEastGate, eastGateLabels, eastGateOuterLine, eastGateRoadId } from "./eastGate";
import { drawRouteSurvey } from "./routeSurvey";
import { drawWestSurvey, drawMusicSurveyWall, westSurveyLabels } from "./westSurvey";
import { drawScienceSurvey, scienceSurveyLabels } from "./scienceSurvey";
import { drawCoreSurvey, coreSurveyLabels } from "./coreSurvey";
import { drawEastGateBanks, eastGateStreetTrees } from "./eastGateBanks";
import { drawEastSupportLandscape, eastSupportLandscapeLabels } from "./eastSupportLandscape";
import { drawOutdoor } from "./walkOutdoor";
import { drawAthleticsPublicLandscape } from "./athleticsPublicLandscape";
import { promenadeLabels } from "./libraryPromenade";
import { drawLibraryRoad, libraryRoadLabels } from "./libraryRoad";
import { drawPlazaGrove } from "./plazaGrove";
import { drawPlazaFixtures } from "./plazaFixtures";
import { drawPaulPlazaFront, isPaulNorthEdge, isPaulPlazaEdge, paulHallId, paulPlazaLabels } from "./paulPlazaFront";
import { drawPaulSouthFacade, isPaulSouthEdge, paulSouthLabels } from "./paulSouthFacade";
import { drawPaulEastFacade, isPaulEastEdge, paulEastLabels } from "./paulEastFacade";
import { drawPaulEastPath } from "./paulEastPath";
import { auditoriumBuilding, drawAuditoriumBuilding } from "./auditoriumBuilding";
import { drawStudentCenterBuilding, studentCenterBuilding } from "./studentCenterBuilding";
import { musicBuilding, smithBuilding, theologyBuilding } from "./westAcademicGeometry";
import { drawWestAcademicRoof } from "./westAcademicRoofs";
import { pavingAlong } from "./pavementFinish";
import { lakeTrailColor, lakeTrailFinish, westLakeTrailPoints } from "./lakePaving";
import { lakeLandscapeLabels } from "./lakeLandscape";
import { drawPaulNorthPath } from "./paulNorthPath";
import { drawPaulNorthEastLandscape, paulNorthEastLandscapeLabels } from "./paulNorthEastLandscape";
import { drawSidewalks } from "./sidewalks";
import { drawShuttleStop, shuttleLabels, shuttleShadeTrees } from "./shuttleStop";
import { drawSupplementBuilding, drawSupplementDetails } from "./buildingsSupplement";
import { drawWayfinding, wayfindingLabels } from "./wayfinding";
import { eastShoreTrees, sceneTrees, seededRandom } from "./walkScenery";
import { drawCanopyBelts } from "./canopyBelts";
import { canopyShade } from "./canopyShape";
import { gateRoadsidePines } from "./gateLandscape";
import { frame, openRing, type Vertex, WorldMesh } from "./worldMesh";
import type { WorldLabel } from "./worldLabels";
import { terrainHeight } from "./terrain";
import { drawCentennialEntrance } from "./centennialEntrance";
import { centennialLandscapeLabels } from "./centennialLandscape";
import { drawCentennialNorthEntrance } from "./centennialNorthEntrance";
import { centennialComplexLabels, drawCentennialComplex } from "./centennialComplex";
import { centennialBuildingId } from "./centennialGeometry";
import { drawLibraryEntrance, libraryEntranceLabels, libraryShadeTree } from "./libraryEntrance";
import { isLibraryRecessWall } from "./libraryRecessWall";
import { drawLibrarySouthFacade, isLibrarySouthFacadeEdge, libraryBuildingId, librarySouthFacadeLabels, librarySouthStairs } from "./librarySouthFacade";
import { drawLibraryNorthLandscape, libraryNorthLandscapeLabels } from "./libraryNorthLandscape";
import { drawLibrarySouthPath } from "./librarySouthPath";
import { drawTheologyBasementEntrance, isTheologySouthwestWall } from "./theologyBasementEntrance";
import { drawTheologyLandscape, theologyLandscapeLabels } from "./theologyLandscape";
import { drawSmithOuterLandscape } from "./smithOuterLandscape";
import { drawSamuelRearRamp } from "./samuelRearRamp";
import { drawSamuelSayLandscape } from "./samuelSayLandscape";
import { drawPracticeEntrance, practiceBuilding, practiceEntranceLabels } from "./practiceEntrance";
import { drawPracticeBuilding } from "./practiceFacade";
import { drawAuditoriumEntrance, drawAuditoriumForecourt, auditoriumEntranceLabels } from "./auditoriumEntrance";
import { auditoriumFireBayId, drawFireBayMarkings, drawFountainMarkings, libraryFireBayId, solomonFireBayId } from "./auditoriumMarkings";
import { drawAuditoriumEastEntrance } from "./auditoriumEastEntrance";
import { drawAuditoriumWestEntrance } from "./auditoriumWestEntrance";
import { auditoriumNorthwestLandscapeLabels, drawAuditoriumNorthwestLandscape } from "./auditoriumLandscape";
import { drawZionEntrance, zionEntranceLabels } from "./zionEntrance";
import { drawZionWestEntrance } from "./zionWestEntrance";
import { drawMusicEntrance, musicEntranceLabels } from "./musicEntrance";
import { drawMusicParkingLandscape } from "./musicParkingLandscape";
import { drawWestComplexEntrances, westComplexEntranceLabels } from "./westComplexEntrances";
import { churchPenielLandscapeLabels, drawChurchPenielLandscape } from "./churchPenielLandscape";
import { drawResidenceDiningEntrance, residenceDiningEntranceLabels, residenceDiningTrees } from "./residenceDiningEntrance";
import { diningZionLandscapeLabels, drawDiningZionLandscape, drawDiningZionRearRoadBackdrop } from "./diningZionLandscape";
import { drawEdenEntrance, edenEntranceLabels } from "./edenEntrance";
import { drawSalemEntrance, salemEntranceLabels } from "./salemEntrance";
import { drawPenielEntrance, penielEntranceLabels } from "./penielEntrance";
import { academicEntranceLabels, drawAcademicEntrances } from "./academicEntrances";
import { drawStudentStore, studentStoreLabels } from "./studentStoreEntrance";
import { drawWestParking, westParkingTrees } from "./westParking";
import { drawEastParking } from "./eastParking";
import { drawEastStreetDetails, eastStreetLabels } from "./eastStreetDetails";
import { drawInternationalEntrance, internationalEntranceLabels } from "./internationalEntrance";
import { drawInternationalRearLandscape } from "./internationalRearLandscape";
import { drawDanielParkingEntrance } from "./danielParkingEntrance";
import { drawDanielMainEntrance } from "./danielMainEntrance";
import { drawComplexSunkenEntrance } from "./complexSunkenEntrance";
import { drawMuseumEntrance, museumEntranceLabels } from "./museumEntrance";
import { drawComplexPublicLandscape } from "./complexPublicLandscape";
import { drawPaulNorthEntrance, paulNorthEntranceLabels } from "./paulNorthEntrance";
import { rotaryCurbLetters } from "./scienceThreeParking";
import { drawScienceThreeEntrance, drawScienceThreePorticoWall, scienceThreeEntranceLabels } from "./scienceThreeEntrance";
import { designBuilding, designRoofEaveHeight, drawDesignEntrance, drawDesignRoof } from "./designEntrance";
import { drawSayEntrance, sayEntranceLabels } from "./sayEntrance";
import { drawNewStartEntrance, newStartBuilding, newStartEntranceLabels, newStartEntranceTrees, newStartRoofHeight } from "./newStartEntrance";
import { drawScienceNewStartLandscape } from "./scienceNewStartLandscape";
import { drawSchoolBoundaryLandscape, schoolBoundaryLandscapeLabels } from "./schoolBoundaryLandscape";
import { drawCounselingEntrance, counselingEntranceLabels } from "./counselingEntrance";
import { drawChildcareEntrances, childcareEntranceLabels } from "./childcareEntrances";
import { drawChildcareLane } from "./childcareLane";
import { drawFoodLabFrontage, foodLabLabels } from "./foodLabFrontage";
import { drawEducationBuilding, drawEducationEntrances, educationBuildingId, educationEntranceLabels } from "./educationEntrances";
import { drawEsraBuilding, drawEsraEntrance, esraBuildingId, esraEntranceLabels } from "./esraEntrance";
import { drawScienceOneBuilding, drawScienceOneEntrance, scienceOneBuildingId, scienceOneEntranceLabels } from "./scienceOneEntrance";
import { drawScienceTwoBuilding, drawScienceTwoEntrance, scienceTwoBuildingId, scienceTwoEntranceLabels } from "./scienceTwoEntrance";
import { drawScienceTwoAnnex, scienceTwoAnnexLabels } from "./scienceTwoAnnex";
import { scienceTwoGardenLabels } from "./scienceTwoGarden";
import { drawPracticeGreenhouseLandscape } from "./practiceGreenhouseLandscape";
import { drawScienceOneBendLandscape } from "./scienceOneBendLandscape";
import { animalLabBuildingId, animalLabEntranceLabels, drawAnimalLabEntrance } from "./animalLabEntrance";
import { drawRodemBuilding, drawRodemEntrance, drawRodemNorthBuilding, rodemB, rodemBuildingId, rodemEntranceLabels } from "./rodemEntrance";
import { drawRodemRoadsideLandscape } from "./rodemRoadsideLandscape";
import { drawFacultyResidence, facultyHousingBuildings } from "./westernResidenceGeometry";
import { drawFacultyHousingLandscape } from "./facultyHousingLandscape";

function sky(mesh: WorldMesh) {
  mesh.batch("sky");
  const radius = 610, slices = 96;
  const rings = [[-0.3, 0xe7dcc3], [0.008, 0xede4d0], [0.13, 0xc8dfde],
    [0.36, 0xa4cad8], [0.78, 0x83b5cf], [1.571, 0x71a7c4]] as const;
  function shell(angle: number, altitude: number): Vertex {
    return [radius * Math.cos(altitude) * Math.sin(angle), radius * Math.sin(altitude), radius * Math.cos(altitude) * Math.cos(angle)];
  }
  for (let i = 0; i < slices; i++) {
    const a = Math.PI * 2 * i / slices, b = Math.PI * 2 * (i + 1) / slices;
    for (let band = 1; band < rings.length; band++) {
      const [lo, low] = rings[band - 1], [hi, high] = rings[band];
      const A = shell(a, lo), B = shell(b, lo), C = shell(b, hi), D = shell(a, hi);
      mesh.painted(A, B, C, [low, low, high]); mesh.painted(A, C, D, [low, high, high]);
    }
  }
  for (const [base, scale, offset, color] of [[0.033, 0.135, 0.5, 0xb0c3c2], [0.02, 0.115, 1.1, 0x829f8d]]) {
    function ridge(a: number) {
      const granite = Math.exp((Math.cos(a + 0.32) - 1) * 30);
      return base + scale * (0.53 + Math.sin(a * 4 + offset) * 0.19 + Math.cos(a * 7) * 0.12 +
        Math.sin(a * 11 - offset) * 0.08 + granite * (1.04 + 0.09 * Math.sin(a * 34)));
    }
    // The upper edge catches light above the shaded folds. Reuse each
    // vertex colour on both sides of the join, including the north seam.
    function crest(a: number) {
      const shade = Math.round((Math.sin(9 * a + offset) + 0.55 * Math.sin(23 * a)) * 8);
      return color + shade * 0x010101;
    }
    for (let i = 0; i < slices; i++) {
      const a = Math.PI * 2 * i / slices, b = Math.PI * 2 * (i + 1) / slices;
      const A = shell(a, -0.28), B = shell(b, -0.28), C = shell(b, ridge(b)), D = shell(a, ridge(a));
      const valley = color - 0x18140f;
      mesh.painted(A, B, C, [valley, valley, crest(b)]);
      mesh.painted(A, C, D, [valley, crest(b), crest(a)]);
    }
  }
}

function ribbon(mesh: WorldMesh, points: readonly WorldPoint[], width: number, y: number, color: number, roadId?: number) {
  const line = points.filter((p, i) => !i || p.x !== points[i - 1].x || p.z !== points[i - 1].z);
  if (line.length < 2) return;
  const closed = Math.hypot(line[0].x - line[line.length - 1].x, line[0].z - line[line.length - 1].z) < 0.05;
  const normals = line.slice(1).map((b, i) => {
    const a = line[i], length = Math.hypot(b.x - a.x, b.z - a.z);
    return { x: (b.z - a.z) / length, z: (a.x - b.x) / length };
  });
  const edges = line.map((p, i) => {
    const prev = normals[i - 1] ?? normals[closed ? normals.length - 1 : 0];
    const next = normals[i] ?? normals[closed ? 0 : normals.length - 1];
    const x = prev.x + next.x, z = prev.z + next.z;
    const divisor = Math.max(0.66, x * next.x + z * next.z);
    const [left, right] = roadId === undefined ? [width / 2, width / 2] : carriagewayEdges(roadId, p, width / 2);
    const l = left / divisor, r = right / divisor;
    return [[p.x - x * l, y, p.z - z * l], [p.x + x * r, y, p.z + z * r]] as const;
  });
  for (let i = 1; i < edges.length; i++) {
    const [a, d] = edges[i - 1], [b, c] = edges[i];
    mesh.quad([...a], [...b], [...c], [...d], color);
  }
}

function playingField(mesh: WorldMesh, points: readonly WorldPoint[], basketball: boolean) {
  const ring = openRing(points);
  if (ring.length !== 4) return;
  let i = 0;
  const length = (n: number) => Math.hypot(ring[n].x - ring[(n + 1) % 4].x, ring[n].z - ring[(n + 1) % 4].z);
  for (let j = 1; j < 4; j++) if (length(j) > length(i)) i = j;
  const [a, b, c, d] = [0, 1, 2, 3].map(n => ring[(i + n) % 4]);
  function mark(u: number, v: number) {
    return { x: (1 - v) * (a.x + u * (b.x - a.x)) + v * (d.x + u * (c.x - d.x)),
      z: (1 - v) * (a.z + u * (b.z - a.z)) + v * (d.z + u * (c.z - d.z)) };
  }
  const white = 0xf1eed5;
  function line(path: number[][]) { ribbon(mesh, path.map(([u, v]) => mark(u, v)), 0.15, 0.025, white); }
  line([[0.02, 0.035], [0.98, 0.035], [0.98, 0.965], [0.02, 0.965], [0.02, 0.035]]);
  line([[0.5, 0.035], [0.5, 0.965]]);
  line(Array.from({ length: 33 }, (_, n) => [0.5 + 0.08 * Math.cos(n * Math.PI / 16), 0.5 + 0.13 * Math.sin(n * Math.PI / 16)]));
  for (const side of [0, 1]) {
    const sign = side ? -1 : 1, outer = side + sign * 0.02, inner = side + sign * (basketball ? 0.22 : 0.16);
    line([[outer, 0.22], [inner, 0.22], [inner, 0.78], [outer, 0.78]]);
  }
}

const libraryFireAccess = greenery.find(area => area.id === libraryFireBayId);
const markedFireBays = greenery.filter(area => area.id === auditoriumFireBayId || area.id === solomonFireBayId);

function drawFireAccessMarkings(mesh: WorldMesh, points: readonly WorldPoint[], height: number) {
  ribbon(mesh, [...points, points[0]], 0.18, height, 0xeeba55);
  if (points.length === 4) {
    const [a, b, c, d] = points;
    ribbon(mesh, [a, c], 0.12, height, 0xeeba55);
    ribbon(mesh, [b, d], 0.12, height, 0xeeba55);
  }
}

function surfaces(mesh: WorldMesh) {
  mesh.batch("ground");
  const pad = 1350;
  mesh.withFinish("lawn", () => mesh.quad([bounds.minX - pad, -0.12, bounds.minZ - pad], [bounds.minX - pad, -0.12, bounds.maxZ + pad],
    [bounds.maxX + pad, -0.12, bounds.maxZ + pad], [bounds.maxX + pad, -0.12, bounds.minZ - pad], 0xafbc90));
  const greenColors: Record<string, number> = { wood: 0x8fa887, forest: 0x8fa887, scrub: 0x9daf86, pitch: 0x87aa81,
    basketball: 0xc39c86, grass: 0xb4c493, garden: 0xa1b98b, park: 0xacbd90, water: 0x87b2b0, parking: 0xb3b1a3 };
  for (const area of greenery) {
    // The 2022 conversion split the court use. The outdoor layer draws both surveyed surfaces.
    if (area.kind === "tree_row" || area.id === 1484838183) continue;
    const fill = () => mesh.floor(area.points, 0.006, greenColors[area.kind] ?? 0xacbd90);
    if (["wood", "forest", "scrub", "grass", "garden", "park"].includes(area.kind)) mesh.withFinish("lawn", fill);
    else fill();
    if (area.kind === "pitch" || area.kind === "basketball") playingField(mesh, area.points, area.kind === "basketball");
  }
  for (const b of buildings) specialFacade(b)?.paving(mesh);
  const foot = ["footway", "path", "pedestrian", "steps", "crossing", "cycleway"];
  const roadPalette = (kind: string) => kind === "path" ? 0xae9471 : foot.includes(kind) ? (kind === "steps" ? 0xc4bcab : 0xd7cbb5) :
    kind === "track" ? 0xc3b294 : kind === "service" || kind === "primary_link" ? 0x707574 : 0x777d7b;
  const sorted = roads.map(road => road.id === 1124331473 ? { ...road, points: westLakeTrailPoints(road.points) } : road)
    .sort((a, b) => Number(foot.includes(b.kind)) - Number(foot.includes(a.kind)) || a.width - b.width);
  drawGateApron(mesh);
  for (const road of sorted) if (["path", "track"].includes(road.kind)) {
    ribbon(mesh, road.points, road.width + 0.22, 0.015, 0xb7a38a);
  }
  for (const road of sorted) if (road.kind !== "crossing") {
    const lines = road.id === eastGateRoadId ? [eastGateOuterLine] : [road.points];
    for (const points of lines) {
      if (road.id === 478968062 || road.id === 1124331473) {
        mesh.withPaving(lakeTrailFinish, () => ribbon(mesh, points, road.width, 0.023, lakeTrailColor));
        continue;
      }
      const draw = () => ribbon(mesh, points, road.width, 0.023, road.id === 1524803658 ? 0x719883 : roadPalette(road.kind), road.id);
      if (road.kind === "service" || road.kind === "primary_link" || road.kind === "residential") mesh.withPaving(pavingAlong("asphalt", points[0]), draw);
      else draw();
    }
  }
  drawAuditoriumForecourt(mesh);
  for (const road of sorted) {
    const crossing = road.kind === "crossing", steps = road.kind === "steps";
    // At the library the two one-way centre lines leave a narrow gap. The
    // marked crossing has continuous pavement between both lowered kerbs.
    if (crossing) {
      const draw = () => ribbon(mesh, road.points, road.width, 0.029, 0x707574);
      if (road.id === 1483392086) mesh.withPaving(pavingAlong("asphalt", road.points[0]), draw);
      else draw();
    }
    if (road.id === 968368470) {
      // Resume the centre stripe beyond the last rotary zebra, towards Paul Hall.
      const [a,b] = road.points;
      ribbon(mesh, [{ x: a.x + (b.x-a.x)*0.29, z: a.z + (b.z-a.z)*0.29 }, { x: -117.64, z: 454.9 }], 0.14, 0.035, 0xe8b54d);
    }
    if (road.id === 1485896230) ribbon(mesh, [...road.points.slice(0, -1), avenueCenterlineEnd], 0.14, 0.035, 0xe8b54d);
    const avenue = road.id === 845732274;
    if (!crossing && !steps && !avenue) continue;
    let length = 0, nextStripe = avenue ? 5 : 0.4;
    for (let i = 1; i < road.points.length; i++) {
      const a = road.points[i - 1], b = road.points[i], dx = b.x - a.x, dz = b.z - a.z;
      const part = Math.hypot(dx, dz);
      if (!part) continue;
      while (nextStripe < length + part) {
        const t = (nextStripe - length) / part, at = frame(a.x + dx * t, a.z + dz * t, Math.atan2(dx, dz));
        const half = avenue ? 0.075 : road.width * 0.43, depth = avenue ? Math.min(3.5, length + part - nextStripe) : steps ? 0.085 : 0.4;
        mesh.quad(at(-half, 0.035, 0), at(-half, 0.035, depth), at(half, 0.035, depth), at(half, 0.035, 0),
          steps ? 0x9e9d8f : 0xece8dc);
        nextStripe += avenue ? 9.5 : steps ? 0.52 : 0.85;
      }
      length += part;
    }
  }
  gateMarkings(mesh);
  for (const area of greenery.filter(a => a.kind === "emergency_parking")) {
    // The fire access markings sit on top of the road surface.
    if (area !== libraryFireAccess && !markedFireBays.includes(area)) drawFireAccessMarkings(mesh, area.points, 0.039);
  }
}

function gateMarkings(mesh: WorldMesh) {
  // The two incoming lanes merge across a painted taper, photographed from outside the gate.
  const taper = [{ x: 1.5, z: -9.1 }, { x: 2.5, z: -17.1 }, { x: 9.2, z: -16.3 }];
  mesh.floor(taper, 0.036, 0x898d8a);
  ribbon(mesh, [...taper, taper[0]], 0.13, 0.038, 0xe4bd53);
  for (let i = 1; i < 5; i++) {
    const t = i / 5, { x, z } = taper[0];
    ribbon(mesh, taper.slice(1).map(p => ({ x: x + (p.x - x) * t, z: z + (p.z - z) * t })), 0.16, 0.039, 0xe4bd53);
  }
  const at = frame(0, 6.8, 0.06), left = -10, right = 1.46, front = -2.94, back = -1.48;
  mesh.quad(at(left, 0.04, front), at(left, 0.04, back), at(right, 0.04, back), at(right, 0.04, front), 0xf3eee1);
  for (let x = left - 0.8; x < right; x += 1.35) {
    const edge = (v: number) => Math.min(right, Math.max(left, v));
    mesh.quad(at(edge(x), 0.043, front), at(edge(x + 0.8), 0.043, back),
      at(edge(x + 1.47), 0.043, back), at(edge(x + 0.67), 0.043, front), 0xe4bd53);
  }
  const arrow = frame(0.15, -13.3, -0.12);
  mesh.quad(arrow(-0.13, 0.04, -1.5), arrow(-0.13, 0.04, 0.5), arrow(0.13, 0.04, 0.5), arrow(0.13, 0.04, -1.5), 0xf7f3e6);
  mesh.triangle(arrow(-0.56, 0.04, 0.48), arrow(0, 0.04, 1.6), arrow(0.56, 0.04, 0.48), 0xf7f3e6);
}

function architecture(mesh: WorldMesh) {
  const labels: WorldLabel[] = [];
  const materials = [0xd2c5af, 0xc89a81, 0xc6baa5, 0xd4c6b7, 0xa88775, 0xcabc9e];
  for (const building of buildings) {
    const ring = openRing(building.points);
    if (ring.length < 3) continue;
    const isDesign = building.id === designBuilding.id;
    const h = isDesign ? designRoofEaveHeight :
      building.id === newStartBuilding.id ? newStartRoofHeight : building.height;
    const facade = specialFacade(building), seed = Number(building.id);
    const schoolBrick = [1535572131, 382309981, 382309980, 1535572128].includes(building.id);
    const wall = schoolBrick ? (building.id === 1535572131 ? 0xaf7350 : 0x8b6051) : building.id === paulHallId ? 0xa57263 :
      facade ? (facade.hall ? 0xe5dfd3 : 0xb5826e) : materials[seed % materials.length];
    const shade = { x: h * 0.4, z: h * 0.28 };
    mesh.batch("shadow", ring[0]);
    mesh.floor(ring.map(p => ({ x: p.x + shade.x, z: p.z + shade.z })), 0.03, 0x323f36);
    mesh.batch("solid", ring[0]);
    const base = terrainHeight(ring[0].x, ring[0].z);
    // Keep level floors on sloping sites. Continue the plinth below the lowest
    // point of each wall so the downhill edge never floats over the terrain.
    for (let i = 0; i < ring.length; i++) {
      const a = ring[i], b = ring[(i + 1) % ring.length];
      const samples = Math.max(1, Math.ceil(Math.hypot(b.x - a.x, b.z - a.z) / 8));
      let floor = 0;
      for (let j = 0; j <= samples; j++) {
        const t = j / samples;
        floor = Math.min(floor, terrainHeight(a.x + (b.x - a.x) * t, a.z + (b.z - a.z) * t) - base);
      }
      if (floor < -0.02) {
        mesh.quad([a.x, floor - 0.15, a.z], [a.x, 0, a.z], [b.x, 0, b.z], [b.x, floor - 0.15, b.z], 0xa8a395);
      }
    }
    if (building.id === animalLabBuildingId) {
      drawAnimalLabEntrance(mesh);
      continue;
    }
    if (building.id === rodemBuildingId) {
      drawRodemBuilding(mesh);
      continue;
    }
    if (building.id === rodemB.id) {
      drawRodemNorthBuilding(mesh);
      continue;
    }
    const faculty = facultyHousingBuildings.find(({ id }) => id === building.id);
    if (faculty) {
      drawFacultyResidence(mesh, faculty);
      continue;
    }
    if (drawSupplementBuilding(mesh, building)) continue;
    if (building.id === educationBuildingId) {
      drawEducationBuilding(mesh);
      continue;
    }
    if (building.id === esraBuildingId) {
      drawEsraBuilding(mesh);
      continue;
    }
    if (building.id === scienceOneBuildingId) {
      drawScienceOneBuilding(mesh);
      continue;
    }
    if (building.id === scienceTwoBuildingId) {
      drawScienceTwoBuilding(mesh);
      drawScienceTwoAnnex(mesh);
      continue;
    }
    if (building.id === auditoriumBuilding.id) {
      drawAuditoriumBuilding(mesh);
      continue;
    }
    if (building.id === studentCenterBuilding.id) {
      drawStudentCenterBuilding(mesh);
      continue;
    }
    if (building.id === practiceBuilding.id) {
      drawPracticeBuilding(mesh);
      continue;
    }
    if (building.id === centennialBuildingId) {
      drawCentennialComplex(mesh);
      labels.push(...centennialComplexLabels);
      continue;
    }
    const levels = building.id === musicBuilding.id ? 3 : Math.max(1, Math.min(8, Math.round((h - 0.6) / 3.55)));
    const roof = facade?.hall ? ring.map(facade.roof) : ring;
    const isLibrary = building.id === libraryBuildingId;
    if (isDesign) drawDesignRoof(mesh);
    else mesh.floor(roof, h, building.id === paulHallId || isLibrary ? 0x699e87 : facade?.hall ? 0xb7bab2 : facade ? 0x82a294 : 0xb3b7aa);
    drawWestAcademicRoof(mesh, building.id);
    if (isLibrary) drawLibrarySouthFacade(mesh);
    for (let i = 0; i < ring.length; i++) {
      const a = ring[i], b = ring[(i + 1) % ring.length];
      if (facade?.face(a, b)) continue;
      if (isLibrary && (isLibraryRecessWall(a, b) || isLibrarySouthFacadeEdge(a, b))) continue;
      if (building.id === theologyBuilding.id && isTheologySouthwestWall(a, b)) continue;
      if (building.id === 382309978 && drawScienceThreePorticoWall(mesh, a, b)) continue;
      if (building.id === musicBuilding.id && drawMusicSurveyWall(mesh, a, b)) continue;
      const dx = b.x - a.x, dz = b.z - a.z, w = Math.hypot(dx, dz);
      const at = frame(a.x, a.z, -Math.atan2(dz, dx));
      if (building.id === paulHallId && isPaulPlazaEdge(a, b)) {
        drawPaulPlazaFront(mesh);
        continue;
      }
      if (building.id === paulHallId && isPaulSouthEdge(a, b)) {
        drawPaulSouthFacade(mesh);
        continue;
      }
      if (building.id === paulHallId && isPaulEastEdge(a, b)) {
        drawPaulEastFacade(mesh);
        continue;
      }
      if (building.id === paulHallId && isPaulNorthEdge(a, b)) continue;
      frontFace(at, mesh, 0, w, 0, h, 0, wall);
      frontFace(at, mesh, 0, w, 0, Math.min(0.68, h * 0.12), -0.025, 0xa8a395);
      frontFace(at, mesh, 0, w, h - 0.32, h, -0.035, facade?.hall ? 0xf0e9dc : 0xd4cdbd);
      if (w < 3 || h < 4.3 && building.id !== smithBuilding.id) continue;
      // The views across the two east forks show separate window bays in
      // brick, not the default ribbon glazing. Retain the mapped envelopes.
      if (schoolBrick) {
        const columns = Math.max(1, Math.floor(w / 3.55)), moduleWidth = w / columns;
        for (let row = 0; row < levels; row++) {
          const bottom = h * row / levels + 0.92, top = bottom + 1.65;
          for (let col = 0; col < columns; col++) {
            const mid = moduleWidth * (col + 0.5), half = moduleWidth * 0.34;
            frontFace(at, mesh, mid - half, mid + half, bottom, top, -0.05, 0x4f666e);
            frontFace(at, mesh, mid - half, mid + half, top - 0.48, top, -0.07, 0x8fabb1);
            frontFace(at, mesh, mid - 0.045, mid + 0.045, bottom, top, -0.09, 0xafa9a1);
          }
        }
        continue;
      }
      const cols = Math.max(1, Math.floor(w / 3.2)), bay = (w - 1.1) / cols;
      for (let row = 0; row < levels; row++) {
        const base = h * row / levels + 0.9, top = Math.min(h - 0.62, base + h / levels * 0.48);
        frontFace(at, mesh, 0.56, w - 0.56, base, top, -0.054, 0x516e71);
        frontFace(at, mesh, 0.56, w - 0.56, base + (top - base) * 0.53, top, -0.069, 0x8fa5a0);
        frontFace(at, mesh, 0.45, w - 0.45, base - 0.13, base, -0.088, 0xd4d0bc);
        for (let col = 1; col < cols; col++) {
          const x = 0.55 + bay * col, pier = col % 4 === 0 ? 0.43 : 0.11;
          frontFace(at, mesh, x - pier, x + pier, base, top, -0.096, col % 4 === 0 ? wall : 0x50696a);
        }
      }
    }
    facade?.decorate(mesh);
    if (facade?.inscription) labels.push(facade.inscription);
  }
  return labels;
}

// June 2026 entrance views show deciduous trees beside the playing field and
// flattened, high pine crowns on leaning trunks above the upper avenue.
const avenueLeans = new Map([
  ...gateRoadsidePines.map(tree => [tree.z, tree.lean] as const),
  [245.1, [2.8, 0.8]], [264.5, [3.6, 1.2]], [319, [-3.7, -1.5]],
  [328.7, [-2.6, -0.9]], [348.3, [-4.2, -1.7]], [362.9, [4.0, 1.6]],
]);

// The two rows follow the bend in R33. Use the local road normal for the
// leaning crowns, including the first bend before the straight pine avenue.
const pineLane = roads.find(r => r.id === 1485896230)!.points;
function laneNormal(x: number, z: number) {
  const i = pineLane.findIndex(p => p.z >= z);
  if (i < 1) return;
  const a = pineLane[i - 1], b = pineLane[i];
  const dx = b.x - a.x, dz = b.z - a.z, length = Math.hypot(dx, dz);
  const offset = ((x - a.x) * dz - (z - a.z) * dx) / length;
  if (Math.abs(offset) > 10) return;
  const sign = offset < 0 ? 1 : -1;
  return { x: sign * dz / length, z: -sign * dx / length };
}

function vegetation(mesh: WorldMesh) {
  const random = seededRandom(5344);
  const pineColors = [0x4f7e5b, 0x528765, 0x6b9569, 0x52815f], leafColors = [0x8ea672, 0x71956a, 0x9bb47f, 0x7da280];
  function crown(x: number, y: number, z: number, r: number, h: number, color: number, sides: number) {
    const edges: Vertex[] = [], upper: Vertex[] = [], phase = random() * 5;
    for (let i = 0; i < 7; i++) {
      const a = i * Math.PI * 2 / sides + phase, k = 0.82 + random() * 0.29;
      const edgeY = y + random() * h * 0.24, upperY = y + h * (0.68 + random() * 0.24);
      // Keep the original sequence of samples so later trees retain their silhouettes.
      if (i >= sides) continue;
      edges.push([x + r * k * Math.cos(a), edgeY, z + r * k * Math.sin(a)]);
      upper.push([x + 0.55 * r * Math.cos(a + 0.19), upperY, z + 0.55 * r * Math.sin(a + 0.19)]);
    }
    // Neighbouring triangles share their edge colours as well as their positions.
    const tone = (k: number) => (Math.round((color >> 16) * k) << 16)
      | (Math.round(((color >> 8) & 255) * k) << 8) | Math.round((color & 255) * k);
    const peak: Vertex = [x - 0.12 * r, y + h, z], bottom: Vertex = [x + r * 0.11, y - h * 0.19, z];
    const rim = edges.map((_, i) => tone(0.76 + 0.11 * Math.cos(phase + i * 2 * Math.PI / sides)));
    const light = upper.map((_, i) => tone(0.91 + 0.08 * Math.cos(phase + i * 2 * Math.PI / sides)));
    const shade = tone(0.55);
    for (let i = 0; i < sides; i++) {
      const j = (i + 1) % sides;
      mesh.painted(edges[i], upper[i], upper[j], [rim[i], light[i], light[j]]);
      mesh.painted(edges[i], upper[j], edges[j], [rim[i], light[j], rim[j]]);
      mesh.painted(upper[i], peak, upper[j], [light[i], color, light[j]]);
      mesh.painted(edges[j], bottom, edges[i], [rim[j], shade, rim[i]]);
    }
  }
  const allTrees = [...sceneTrees, ...shuttleShadeTrees, ...eastGateStreetTrees, ...residenceDiningTrees,
    ...westParkingTrees, ...newStartEntranceTrees, ...eastShoreTrees, libraryShadeTree, ...gateRoadsidePines];
  for (const [index, tree] of allTrees.entries()) {
    const { x, z, height, radius, pine } = tree;
    const inAvenue = index < sceneTrees.length && pine;
    const gateSample = index >= allTrees.length - gateRoadsidePines.length;
    const normal = inAvenue && z >= 125 && z < 375 ? laneNormal(x, z) : undefined;
    const avenuePine = !!normal || gateSample;
    const fieldTree = inAvenue && x > 4 && z > 26 && z < 125;
    const needleCrown = pine && !fieldTree;
    const h = avenuePine ? height * 1.1 : height;
    // The procedurally placed forest belt uses coarser facets. Trees positioned
    // from campus photos and the foreground pine silhouettes keep their detail.
    const forest = index < sceneTrees.length && x < -600 && !pine;
    const leanSample = random() - 0.5, tiltSample = random() - 0.5;
    // 1212020183 and 1212020231 show mostly clear lower stems and
    // irregular upper forks reaching across the verge above traffic.
    const reachIn = h * (0.225 + leanSample * 0.19);
    const [lean, tilt] = avenuePine && avenueLeans.has(z) ? avenueLeans.get(z)! :
      normal ? [normal.x * reachIn - normal.z * tiltSample, normal.z * reachIn + normal.x * tiltSample] :
      [leanSample * h * 0.13, tiltSample * h * 0.1];
    const bend: Vertex = [x + lean * (avenuePine ? 0.43 : 0.28), h * 0.5, z + tilt * (avenuePine ? 0.37 : -0.12)];
    const top: Vertex = [x + lean, h * 0.82, z + tilt];
    // 1212020231 and 1212020400 show open, spreading pine branches and
    // deeper, interlocking foliage on the west path. Keep the same tree seed.
    const phase = random() * 6, breadth = 1 + 0.14 * Math.cos(phase * 2);
    mesh.batch("shadow", tree);
    mesh.floor(canopyShade(x + 0.16 * h + 0.77 * lean, z + 0.1 * h + 0.77 * tilt,
      h * (needleCrown ? 0.4 : 0.35) * breadth, h * (needleCrown ? 0.26 : 0.29),
      phase, x < -650 ? 6 : 8), 0.037, 0x425342);
    mesh.batch("solid", tree);
    // Trunk joints and branch tips are covered by the adjoining wood or canopy.
    const trunkSides = forest ? 4 : avenuePine ? 5 : 6;
    if (normal) {
      const stem: Vertex = [x + lean * 0.055, 2.3, z + tilt * 0.055];
      mesh.column([x, 0, z], stem, radius, radius * 0.89, 0x78563e, trunkSides, false);
      mesh.column(stem, bend, radius * 0.89, radius * 0.72, 0x996e54, trunkSides, false);
    } else mesh.column([x, 0, z], bend, radius, radius * 0.72, avenuePine ? 0x996e54 : 0x91775f, trunkSides, false);
    mesh.column(bend, top, radius * 0.72, radius * 0.26, avenuePine ? 0x98634a : 0x89735c, trunkSides, false);
    const colors = needleCrown ? pineColors : leafColors, limbs = pine && !gateSample ? 4 : 3;
    // Use a simpler mesh on secondary crowns in the generated lakeside belt.
    const branchSides = forest ? 3 : avenuePine || fieldTree || (x < -650 && !pine) ? 4 : 6;
    for (let i = 0; i < limbs; i++) {
      const f = i / limbs;
      const variation = Math.sin(phase * 3 + i * 1.79);
      const a = normal && i === 2 ? Math.atan2(normal.z, normal.x) + tiltSample :
        phase + i * 2.399 + 0.29 * variation;
      const reach = h * (normal ? (i === 2 ? 0.32 : 0.27 - f * 0.1) : 0.24 - f * 0.1) *
        (1 + 0.19 * variation);
      const cx = x + lean * (0.38 + 0.62 * f) + reach * Math.cos(a);
      const cz = z + tilt * (normal ? 0.38 + 0.62 * f : f) + reach * Math.sin(a);
      const y = h * ((avenuePine ? 0.56 + f * 0.28 : 0.48 + f * 0.35) + 0.042 * variation);
      const branch: Vertex = [x + lean * (0.24 + f * 0.58), y - h * 0.08, z + tilt * f];
      const tip: Vertex = [cx, y + 0.4, cz];
      const branchRadius = radius * 0.43;
      if (forest && x < -730) {
        // Two crossed faces retain the fine branch in the higher, generated forest belt.
        // The branch ends enter the crowns. Trunks and foliage retain their geometry.
        const [bx, by, bz] = branch;
        mesh.triangle([bx - branchRadius, by, bz], tip, [bx + branchRadius, by, bz], 0x89735c);
        mesh.triangle([bx, by, bz - branchRadius], tip, [bx, by, bz + branchRadius], 0x89735c);
      } else {
        mesh.column(branch, tip, branchRadius, radius * 0.18, 0x89735c, 3, false);
      }
      const spread = h * ((normal ? 0.285 : fieldTree ? 0.27 : 0.24) - f * 0.05) * breadth;
      crown(cx, y, cz, spread, h * (avenuePine ? 0.095 : needleCrown ? 0.15 : 0.26) * (1 - 0.19 * variation),
        colors[Math.floor(random() * colors.length)], branchSides);
    }
    crown(top[0], h * 0.82, top[2], h * 0.19 * breadth, h * (avenuePine ? 0.14 : 0.18),
      colors[Math.floor(phase / 1.5)], forest ? 4 : avenuePine ? 6 : 7);
  }
}

export function createScene() {
  const mesh = new WorldMesh();
  sky(mesh);
  surfaces(mesh);
  drawDiningZionRearRoadBackdrop(mesh);
  drawEastParking(mesh);
  drawSidewalks(mesh);
  drawOutdoor(mesh);
  for (const bay of markedFireBays) drawFireBayMarkings(mesh, bay);
  drawPaulEastPath(mesh);
  drawPaulNorthPath(mesh);
  drawLibrarySouthPath(mesh);
  if (libraryFireAccess) drawFireBayMarkings(mesh, libraryFireAccess, librarySouthStairs.base.height + 0.006);
  drawChildcareLane(mesh);
  drawShuttleStop(mesh);
  drawPlazaGrove(mesh);
  drawPlazaFixtures(mesh);
  drawLibraryRoad(mesh);
  const buildingLabels = mesh.withFinish("walls", () => architecture(mesh));
  mesh.withFinish("walls", () => {
    drawCentennialEntrance(mesh);
    drawCentennialNorthEntrance(mesh);
    drawLibraryEntrance(mesh);
    drawPracticeEntrance(mesh);
    drawAuditoriumEntrance(mesh);
    drawAuditoriumEastEntrance(mesh);
    drawAuditoriumWestEntrance(mesh);
  });
  drawAuditoriumNorthwestLandscape(mesh);
  mesh.withFinish("walls", () => {
    drawZionEntrance(mesh);
    drawZionWestEntrance(mesh);
    drawMusicEntrance(mesh);
  });
  drawMusicParkingLandscape(mesh);
  mesh.withFinish("walls", () => {
    drawWestComplexEntrances(mesh);
    drawResidenceDiningEntrance(mesh);
  });
  drawDiningZionLandscape(mesh);
  mesh.withFinish("walls", () => {
    drawEdenEntrance(mesh);
    drawSalemEntrance(mesh);
    drawPenielEntrance(mesh);
  });
  drawChurchPenielLandscape(mesh);
  drawWestParking(mesh);
  mesh.withFinish("walls", () => {
    drawAcademicEntrances(mesh);
    drawTheologyBasementEntrance(mesh);
  });
  drawTheologyLandscape(mesh);
  drawSmithOuterLandscape(mesh);
  drawSamuelRearRamp(mesh);
  mesh.withFinish("walls", () => {
    drawStudentStore(mesh);
  });
  drawAthleticsPublicLandscape(mesh);
  drawEastStreetDetails(mesh);
  drawLibraryNorthLandscape(mesh);
  mesh.withFinish("walls", () => {
    drawSupplementDetails(mesh);
    drawInternationalEntrance(mesh);
  });
  // The southwest hatching extends onto the asphalt at the foot of this ramp.
  drawFountainMarkings(mesh);
  drawInternationalRearLandscape(mesh);
  mesh.withFinish("walls", () => {
    drawDanielParkingEntrance(mesh);
    drawDanielMainEntrance(mesh);
    drawComplexSunkenEntrance(mesh);
    drawMuseumEntrance(mesh);
  });
  drawComplexPublicLandscape(mesh);
  mesh.withFinish("walls", () => {
    drawRodemEntrance(mesh);
  });
  drawRodemRoadsideLandscape(mesh);
  drawFacultyHousingLandscape(mesh);
  mesh.withFinish("walls", () => {
    drawPaulNorthEntrance(mesh);
  });
  drawPaulNorthEastLandscape(mesh);
  mesh.withFinish("walls", () => {
    drawScienceThreeEntrance(mesh);
    drawDesignEntrance(mesh);
    drawSayEntrance(mesh);
  });
  drawSamuelSayLandscape(mesh);
  mesh.withFinish("walls", () => {
    drawNewStartEntrance(mesh);
  });
  drawScienceNewStartLandscape(mesh);
  mesh.withFinish("walls", () => {
    drawCounselingEntrance(mesh);
    drawFoodLabFrontage(mesh);
    drawChildcareEntrances(mesh);
    drawEducationEntrances(mesh);
    drawEsraEntrance(mesh);
    drawScienceOneEntrance(mesh);
    drawScienceTwoEntrance(mesh);
  });
  drawPracticeGreenhouseLandscape(mesh);
  drawScienceOneBendLandscape(mesh);
  mesh.withFinish("greenery", () => {
    vegetation(mesh);
    drawCanopyBelts(mesh);
  });
  drawGate(mesh);
  drawEastGate(mesh);
  drawEastGateBanks(mesh);
  drawWestSurvey(mesh);
  drawScienceSurvey(mesh);
  drawCoreSurvey(mesh);
  drawRouteSurvey(mesh);
  drawEastSupportLandscape(mesh);
  drawSchoolBoundaryLandscape(mesh);
  drawAvenue(mesh);
  drawWestGround(mesh);
  drawEastGround(mesh);
  drawWayfinding(mesh);
  drawObservedCanopies(mesh);
  drawObservedFixtures(mesh);
  drawObservedPaving(mesh);
  return { ...mesh.finish(), labels: [
    ...gateLabels, ...westGroundLabels, ...eastGateLabels, ...westSurveyLabels, ...scienceSurveyLabels, ...coreSurveyLabels,
    ...avenueLabels, ...wayfindingLabels, ...shuttleLabels, ...paulPlazaLabels, ...paulSouthLabels,
    ...paulEastLabels, ...lakeLandscapeLabels,
    ...buildingLabels, ...centennialLandscapeLabels, ...libraryEntranceLabels, ...libraryRoadLabels, ...promenadeLabels, ...librarySouthFacadeLabels, ...libraryNorthLandscapeLabels,
    ...practiceEntranceLabels, ...auditoriumEntranceLabels, ...auditoriumNorthwestLandscapeLabels, ...zionEntranceLabels,
    ...musicEntranceLabels, ...westComplexEntranceLabels, ...residenceDiningEntranceLabels, ...diningZionLandscapeLabels, ...edenEntranceLabels,
    ...salemEntranceLabels, ...penielEntranceLabels, ...churchPenielLandscapeLabels, ...academicEntranceLabels, ...theologyLandscapeLabels,
    ...studentStoreLabels, ...eastStreetLabels, ...museumEntranceLabels,
    ...internationalEntranceLabels, ...paulNorthEntranceLabels, ...paulNorthEastLandscapeLabels, ...scienceThreeEntranceLabels, ...rotaryCurbLetters,
    ...sayEntranceLabels, ...newStartEntranceLabels, ...counselingEntranceLabels, ...childcareEntranceLabels, ...foodLabLabels,
    ...educationEntranceLabels, ...eastSupportLandscapeLabels, ...schoolBoundaryLandscapeLabels,
    ...esraEntranceLabels, ...scienceOneEntranceLabels, ...scienceTwoEntranceLabels, ...scienceTwoAnnexLabels,
    ...scienceTwoGardenLabels,
    ...surveyedEntranceLabels, ...animalLabEntranceLabels, ...rodemEntranceLabels,
  ] };
}
