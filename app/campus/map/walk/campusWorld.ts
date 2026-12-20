import geometry from "./campus-geometry.json";
import { auditoriumFountain } from "./rotaryLayout";
import { auditoriumFireBayId } from "./auditoriumMarkings";
import { supplementalBuildings } from "./buildingsSupplement";
import { greenhouseMain } from "./greenhouseGeometry";
import { greenhouseNorthBuildings } from "./greenhouseNorthBuildings";
import { artDesignBuilding } from "./artDesignGeometry";
import { libraryBuilding, paulBuilding } from "./centralBuildingGeometry";
import { musicBuilding, samuelBuilding, smithBuilding, theologyBuilding } from "./westAcademicGeometry";
import { diningBuildingHeight, diningBuildingId, diningBuildingOutline, westMemorialBuildingId, westMemorialHeight, westMemorialOutline } from "./westBuildingGeometry";
import { solomonCenter } from "./plazaPaving";
import { eastGateStart } from "./eastGate";
import { centennialEntrance } from "./centennialEntrance";
import { centennialNorthEntrance } from "./centennialNorthEntrance";
import { centennialBuildingHeight, centennialBuildingId, centennialBuildingOutline } from "./centennialGeometry";
import { libraryEntrance } from "./libraryEntrance";
import { practiceBuilding, practiceEntranceStart, practiceEntranceDoor, practiceOtherApproaches } from "./practiceEntrance";
import { auditoriumEntrance } from "./auditoriumEntrance";
import { auditoriumBuilding } from "./auditoriumBuilding";
import { auditoriumEastEntrance } from "./auditoriumEastEntrance";
import { auditoriumWestEntrance } from "./auditoriumWestEntrance";
import { zionEntrance } from "./zionEntrance";
import { zionWestEntrance } from "./zionWestEntrance";
import { musicEntrance, musicRearEntrance } from "./musicEntrance";
import { multiHallEntrance, churchEntrance, churchEastEntrance } from "./westComplexEntrances";
import { residenceDiningEntrance } from "./residenceDiningEntrance";
import { edenEntrance } from "./edenEntrance";
import { salemEntrance } from "./salemEntrance";
import { edenAxisX, edenNorthNode, edenSouthNode } from "./edenRoad";
import { penielEntrance } from "./penielEntrance";
import { academicEntrances } from "./academicEntrances";
import { studentCenterBuilding } from "./studentCenterBuilding";
import { studentStoreEntrance } from "./studentStoreEntrance";
import { theologyBasementEntrance } from "./theologyBasementEntrance";
import { samuelRearRamp } from "./samuelRearRamp";
import { internationalEntrance } from "./internationalEntrance";
import { danielParkingEntrance } from "./danielParkingEntrance";
import { danielMainEntrance } from "./danielMainEntrance";
import { danielComplexIds, danielDeckHeight } from "./danielComplexRoof";
import { complexSunkenEntrance } from "./complexSunkenEntrance";
import { johnId, johnOutline, museumId, museumOutline } from "./southPassage";
import { museumEntrance } from "./museumEntrance";
import { paulNorthEntrance } from "./paulNorthEntrance";
import { scienceThreeBuilding, scienceThreeEntrance, scienceThreeUpperStair } from "./scienceThreeEntrance";
import { designBuilding, designEntrance, designSouthEntrance } from "./designEntrance";
import { animalLabBuildingFootprint, animalLabBuildingHeight, animalLabBuildingId, animalLabEntrance, woodshopApproach } from "./animalLabEntrance";
import { rodemA, rodemB, rodemEntrance } from "./rodemEntrance";
import { sayEntrance } from "./sayEntrance";
import { newStartBuilding, newStartEntrance } from "./newStartEntrance";
import { edenBuilding, facultyHousingBuildings, zionBuilding } from "./westernResidenceGeometry";
import { penielBuildingId, penielRoofHeight, salemBuildingId, salemRoofHeight } from "./westDormExteriors";
import { counselingEntrance } from "./counselingEntrance";
import { childcareArumEntrance, childcareDaeumEntrance } from "./childcareEntrances";
import { childcareLaneCenter, childcareLaneStart } from "./childcareLane";
import { foodLabFrontage } from "./foodLabFrontage";
import { educationBuilding, kindergartenEntrance, lifelongEntrance } from "./educationEntrances";
import { esraBuilding, esraEastEntrance, esraEntrance } from "./esraEntrance";
import { scienceOneBuilding, scienceOneCourtyardEntrance, scienceOneEntrance } from "./scienceOneEntrance";
import { facultyTennisEdge } from "./tennisLandscape";
import { scienceTwoBuilding, scienceTwoEntrance, scienceTwoWestEntrance } from "./scienceTwoEntrance";
import { scienceTwoAnnexEntrance, scienceTwoAnnexId } from "./scienceTwoAnnex";
import { artDesignEastEntrance, artDesignEntrance, artDesignWestEntrance, greenhouseEntrance, sportsBuilding, sportsEntrance } from "./surveyedEntrances";
import { futsalEntrance } from "./futsalEntrance";
import type { Destination } from "./stops";
export { destinations, type Destination } from "./stops";

export type WorldPoint = { x: number; z: number };

const point = ([x, z]: number[]): WorldPoint => ({ x, z });
const sourcePoint = ([, x, z]: number[]): WorldPoint => ({ x, z });

function facing(start: WorldPoint, target: WorldPoint, pitch: number) {
  return { ...start, yaw: Math.atan2(target.x - start.x, target.z - start.z), pitch };
}

// For buildings behind the first turn, start on the existing walk once
// the entrance clears the corner. Keep the complete road-to-door routes.
function afterTurn({ approach, door }: { approach: readonly WorldPoint[]; door: WorldPoint }, pitch: number) {
  const [, a, b] = approach;
  return facing({ x: (a.x + b.x) / 2, z: (a.z + b.z) / 2 }, door, pitch);
}

function entranceViewAlong(route: readonly WorldPoint[]) {
  const start = route[0], door = route[route.length - 1];
  return { door, start: facing(start, door, 0.045) };
}
const practiceSouth = entranceViewAlong(practiceOtherApproaches.south);
const practiceNorth = entranceViewAlong(practiceOtherApproaches.north);

// These map pins identify buildings; the outdoor destinations end on the visible approach.
function frontage(start: WorldPoint, stop: WorldPoint, building: WorldPoint) {
  return { stop, start: facing(start, building, 0.055) };
}
const frontages = {
  facultyHousing: frontage({ x: -465, z: 416.3 }, { x: -469, z: 416.7 }, { x: -473.4, z: 434.3 }),
  // Aim at the visible west wall along the lane, clear of the workyard shed.
  woodshop: frontage(woodshopApproach[1], woodshopApproach[2], { x: -86.33, z: 696.105 }),
  john: { start: facing({ x: 61.25, z: 406.15 }, { x: 45.3, z: 416.8 }, 0.24), stop: { x: 53.7, z: 408.6 } },
  basketball: frontage({ x: 94.7, z: 388.1 }, { x: 96.1, z: 383.9 }, { x: 79.4, z: 374.3 }),
};

export const bounds = { minX: -790, maxX: 350, minZ: -50, maxZ: 755 };
// The approach keeps the entrance in frame on a phone and a straight first step in the open gateway.
export const entranceView = { x: -0.1, z: -32.2, yaw: 0.035, pitch: 0.045 };
export const walkableBoundary = geometry.boundary.map(point);
export const landmarks = {
  gate: { x: 0, z: 0 },
  hall: centennialEntrance.door,
  hallNorth: centennialNorthEntrance.door,
  library: libraryEntrance.door,
  practice: practiceEntranceDoor,
  practiceSouth: practiceSouth.door,
  practiceNorth: practiceNorth.door,
  eastGate: { x: 138.6, z: 574.8 },
  solomon: solomonCenter,
  auditorium: auditoriumEntrance.door,
  auditoriumEast: auditoriumEastEntrance.door,
  auditoriumWest: auditoriumWestEntrance.door,
  shuttle: { x: -186.39, z: 569.10 }, // Roadside approach in front of the sheltered queue.
  fountain: { x: -141, z: 540.4 },
  zion: zionEntrance.door,
  zionWest: zionWestEntrance.door,
  facultyTennisEdge: facultyTennisEdge.lookout,
  music: musicEntrance.door,
  musicRear: musicRearEntrance.door,
  multiHall: multiHallEntrance.door,
  church: churchEntrance.door,
  churchEast: churchEastEntrance.door,
  dining: residenceDiningEntrance.door,
  eden: edenEntrance.door,
  salem: salemEntrance.door,
  peniel: penielEntrance.door,
  theology: academicEntrances.theology.door,
  theologyBasement: theologyBasementEntrance.door,
  smith: academicEntrances.smith.door,
  samuel: academicEntrances.samuel.door,
  samuelRamp: samuelRearRamp.landing,
  student: academicEntrances.student.door,
  studentLounge: academicEntrances.studentLounge.door,
  studentStore: studentStoreEntrance.door,
  international: internationalEntrance.door,
  danielParking: danielParkingEntrance.door,
  danielMain: danielMainEntrance.door,
  complexSunken: complexSunkenEntrance.door,
  paulNorth: paulNorthEntrance.door,
  scienceThree: scienceThreeEntrance.door,
  scienceThreeUpper: scienceThreeUpperStair.stop,
  designEast: designEntrance.door,
  designSouth: designSouthEntrance.door,
  say: sayEntrance.door,
  newStart: newStartEntrance.door,
  counseling: counselingEntrance.door,
  childcareArum: childcareArumEntrance.door,
  childcareDaeum: childcareDaeumEntrance.door,
  foodLab: foodLabFrontage.stop,
  lifelong: lifelongEntrance.door,
  kindergarten: kindergartenEntrance.door,
  esra: esraEntrance.door,
  esraEast: esraEastEntrance.door,
  scienceOne: scienceOneEntrance.door,
  scienceOneCourtyard: scienceOneCourtyardEntrance.door,
  scienceTwo: scienceTwoEntrance.door,
  scienceTwoWest: scienceTwoWestEntrance.door,
  scienceTwoAnnex: scienceTwoAnnexEntrance.door,
  lake: { x: -676, z: 325.7 },
  courtyard: childcareLaneCenter,
  sports: sportsEntrance.door,
  greenhouse: greenhouseEntrance.door,
  facultyHousing: frontages.facultyHousing.stop, rodem: rodemEntrance.door,
  animalLab: animalLabEntrance.door, woodshop: frontages.woodshop.stop, artDesign: artDesignEntrance.door,
  artDesignEast: artDesignEastEntrance.door, artDesignWest: artDesignWestEntrance.door,
  john: frontages.john.stop, museum: museumEntrance.door,
  basketball: frontages.basketball.stop, futsal: futsalEntrance.landing,
  // Public viewing points on the tested paths, not entrances to restricted areas.
  studentTennisEdge: { x: 8.7, z: 606.3 },
  lakePavilion: { x: -769.97, z: 329.96 },
  libraryParking: { x: -111.44, z: 573.70 },
  musicParking: { x: -255.1, z: 606.5 },
  sportsParking: { x: -47, z: 364.75 },
  scienceThreeParking: { x: 90.45, z: 440.32 },
  samuelGrove: { x: -274.52, z: 490.44 },
  samuelSayPath: { x: -289.08, z: 539.71 },
  libraryDiagonal: { x: -26.05, z: 512.70 },
  designPath: { x: -118.4, z: 648 },
  labPath: { x: -108.4, z: 689.17 },
  danielPlaza: { x: 1, z: 428 },
} satisfies Record<string, WorldPoint>;

const views = {
  hall: centennialEntrance.start,
  hallNorth: centennialNorthEntrance.start,
  library: libraryEntrance.start,
  practice: practiceEntranceStart,
  practiceSouth: practiceSouth.start,
  practiceNorth: practiceNorth.start,
  eastGate: eastGateStart,
  solomon: { x: -69, z: 447, yaw: -1.00, pitch: -0.14 },
  auditorium: auditoriumEntrance.start,
  auditoriumEast: auditoriumEastEntrance.start,
  auditoriumWest: auditoriumWestEntrance.start,
  // The June 2026 street view faces the shelter from the lane beside the auditorium.
  shuttle: { x: -178.36, z: 573.74, yaw: -115 * Math.PI / 180, pitch: -0.035 },
  fountain: {
    ...landmarks.fountain,
    yaw: Math.atan2(auditoriumFountain.x - landmarks.fountain.x, auditoriumFountain.z - landmarks.fountain.z),
    pitch: 0.045,
  },
  zion: zionEntrance.start,
  zionWest: zionWestEntrance.start,
  facultyTennisEdge: facultyTennisEdge.start,
  music: musicEntrance.start,
  musicRear: musicRearEntrance.start,
  multiHall: multiHallEntrance.start,
  church: churchEntrance.start,
  churchEast: churchEastEntrance.start,
  dining: residenceDiningEntrance.start,
  eden: edenEntrance.start,
  salem: salemEntrance.start,
  peniel: penielEntrance.start,
  theology: academicEntrances.theology.start,
  theologyBasement: theologyBasementEntrance.start,
  smith: academicEntrances.smith.start,
  samuel: academicEntrances.samuel.start,
  samuelRamp: samuelRearRamp.start,
  student: academicEntrances.student.start,
  studentLounge: academicEntrances.studentLounge.start,
  studentStore: studentStoreEntrance.start,
  international: internationalEntrance.start,
  danielParking: danielParkingEntrance.start,
  danielMain: danielMainEntrance.start,
  complexSunken: complexSunkenEntrance.start,
  paulNorth: paulNorthEntrance.start,
  scienceThree: scienceThreeEntrance.start,
  scienceThreeUpper: scienceThreeUpperStair.start,
  designEast: afterTurn(designEntrance, 0.157),
  designSouth: designSouthEntrance.start,
  say: sayEntrance.start,
  newStart: newStartEntrance.start,
  counseling: counselingEntrance.start,
  childcareArum: facing(childcareArumEntrance.approach[2], childcareArumEntrance.door, 0.018),
  childcareDaeum: childcareDaeumEntrance.start,
  foodLab: foodLabFrontage.start,
  lifelong: lifelongEntrance.start,
  kindergarten: kindergartenEntrance.start,
  esra: esraEntrance.start,
  esraEast: esraEastEntrance.start,
  scienceOne: facing(scienceOneEntrance.approach[2], scienceOneEntrance.door, 0.175),
  scienceOneCourtyard: scienceOneCourtyardEntrance.start,
  scienceTwo: scienceTwoEntrance.start,
  scienceTwoWest: scienceTwoWestEntrance.start,
  scienceTwoAnnex: scienceTwoAnnexEntrance.start,
  lake: { x: -675, z: 316.8, yaw: -1.07, pitch: -0.13 },
  courtyard: childcareLaneStart,
  sports: sportsEntrance.start,
  greenhouse: greenhouseEntrance.start,
  facultyHousing: frontages.facultyHousing.start, rodem: rodemEntrance.start,
  animalLab: afterTurn(animalLabEntrance, 0.018), woodshop: frontages.woodshop.start, artDesign: artDesignEntrance.start,
  artDesignEast: artDesignEastEntrance.start, artDesignWest: artDesignWestEntrance.start,
  john: frontages.john.start, museum: museumEntrance.start,
  basketball: frontages.basketball.start, futsal: futsalEntrance.start,
  // Student court west lane, west pavilion approach and parking aisles R19/R27/S7/968368430.
  studentTennisEdge: facing({ x: 7.7, z: 601.2 }, landmarks.studentTennisEdge, -0.06),
  lakePavilion: facing({ x: -773.6, z: 327.9 }, landmarks.lakePavilion, -0.04),
  libraryParking: facing({ x: -122.5, z: 569.7 }, landmarks.libraryParking, -0.10),
  musicParking: facing({ x: -264.83, z: 605.09 }, landmarks.musicParking, -0.12),
  sportsParking: facing({ x: -54, z: 365.65 }, landmarks.sportsParking, -0.08),
  scienceThreeParking: facing({ x: 82.82, z: 434.81 }, landmarks.scienceThreeParking, -0.08),
  // Samuel grove, SAY link, library paving and shortcut survey segments S9, S10, S16.
  samuelGrove: facing({ x: -285.96, z: 499.02 }, landmarks.samuelGrove, -0.04),
  samuelSayPath: facing({ x: -286.48, z: 531.71 }, landmarks.samuelSayPath, -0.06),
  libraryDiagonal: facing({ x: -37.15, z: 508.58 }, landmarks.libraryDiagonal, -0.045),
  designPath: facing({ x: -130, z: 646 }, landmarks.designPath, -0.06),
  labPath: facing({ x: -96.46, z: 690.95 }, landmarks.labPath, -0.06),
  danielPlaza: facing({ x: -10, z: 427 }, landmarks.danielPlaza, -0.04),
};

export function startingView(place?: Destination) {
  return place ? views[place] : entranceView;
}

export const roads = geometry.roads.map(({ nodes, ...road }) => ({
  ...road, points: nodes.map(node => {
    const [id, , z] = node;
    if (road.id === 968368474 && (id === edenNorthNode || id === edenSouthNode)) return { x: edenAxisX(z), z };
    return sourcePoint(node);
  }),
}));

const buildingOverrides = new Map<number, { height: number; points?: WorldPoint[] }>(
  [
    greenhouseMain, designBuilding, artDesignBuilding, esraBuilding, scienceOneBuilding, scienceTwoBuilding, practiceBuilding,
    libraryBuilding, paulBuilding, auditoriumBuilding, scienceThreeBuilding, sportsBuilding, studentCenterBuilding,
    theologyBuilding, smithBuilding, samuelBuilding, musicBuilding, educationBuilding, newStartBuilding,
    ...Array.from(danielComplexIds, id => ({ id, height: danielDeckHeight,
      points: id === johnId ? johnOutline : id === museumId ? museumOutline : undefined })),
    edenBuilding, zionBuilding, facultyHousingBuildings[0], rodemA, rodemB,
    { id: penielBuildingId, height: penielRoofHeight }, { id: salemBuildingId, height: salemRoofHeight },
    { id: westMemorialBuildingId, height: westMemorialHeight, points: westMemorialOutline },
    { id: diningBuildingId, height: diningBuildingHeight, points: diningBuildingOutline },
    { id: centennialBuildingId, height: centennialBuildingHeight, points: centennialBuildingOutline },
    ...greenhouseNorthBuildings,
    { id: animalLabBuildingId, height: animalLabBuildingHeight, points: animalLabBuildingFootprint.points },
  ].map(building => [building.id, building] as const),
);

// The science building's surveyed footprint includes the former separate OSM annex.
export const buildings = [...geometry.buildings.filter(({ id }) => id !== scienceTwoAnnexId).map(({ nodes, ...building }) => {
  const override = buildingOverrides.get(building.id);
  return {
    ...building,
    height: override?.height ?? building.height,
    points: override?.points ?? nodes.map(sourcePoint),
  };
}), ...supplementalBuildings, ...facultyHousingBuildings.slice(1)];

export const greenery = geometry.greenery.map(({ nodes, ...area }) => {
  const points = nodes.map(sourcePoint);
  // Both images put the fire bay further west along the stair foot. Match
  // the model's facade angle so the upper border stays below the first tread.
  if (area.id === auditoriumFireBayId) {
    for (const p of points) {
      p.x -= 2.1;
      p.z -= 1.0;
    }
  }
  return { ...area, points };
});

// Individual pine positions are illustrative and follow the mapped road edges.
export const trees = geometry.pineTrees.map(point);
