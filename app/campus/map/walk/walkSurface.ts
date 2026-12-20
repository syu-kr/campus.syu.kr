import { eastGroundHeight } from "./eastGround";
import { westGroundHeight } from "./westGround";
import { eastGatePavementHeight } from "./eastGate";
import { sidewalkHeight } from "./sidewalks";
import { terrainHeight } from "./terrain";
import { labSideHeight } from "./labSidePath";
import { clockDiagonal, esraFrontWalk, outdoorSurfaceHeight, upperCourt } from "./walkOutdoor";
import { futsalEntranceHeight } from "./futsalEntrance";
import { centennialEntranceHeight } from "./centennialEntrance";
import { centennialNorthEntranceHeight } from "./centennialNorthEntrance";
import { libraryEntranceHeight } from "./libraryEntrance";
import { librarySouthPathHeight } from "./librarySouthPath";
import { practiceEntranceHeight } from "./practiceEntrance";
import { auditoriumEntranceHeight } from "./auditoriumEntrance";
import { auditoriumEastEntranceHeight } from "./auditoriumEastEntrance";
import { auditoriumWestEntranceHeight } from "./auditoriumWestEntrance";
import { zionEntranceHeight } from "./zionEntrance";
import { zionWestEntranceHeight } from "./zionWestEntrance";
import { musicEntranceHeight } from "./musicEntrance";
import { westComplexEntranceHeight } from "./westComplexEntrances";
import { residenceDiningEntranceHeight } from "./residenceDiningEntrance";
import { edenEntranceHeight } from "./edenEntrance";
import { salemEntranceHeight } from "./salemEntrance";
import { rearLaneHeight } from "./diningZionLandscape";
import { facultyLaneHeight } from "./tennisLandscape";
import { penielEntranceHeight } from "./penielEntrance";
import { academicEntranceHeight } from "./academicEntrances";
import { theologyBasementEntranceHeight } from "./theologyBasementEntrance";
import { samuelRearRampHeight } from "./samuelRearRamp";
import { samuelSayPavingHeight } from "./samuelSayLandscape";
import { studentStoreHeight } from "./studentStoreEntrance";
import { eastStreetPavementHeight } from "./eastStreetDetails";
import { internationalEntranceHeight } from "./internationalEntrance";
import { danielParkingEntranceHeight } from "./danielParkingEntrance";
import { danielMainEntranceHeight } from "./danielMainEntrance";
import { complexSunkenEntranceHeight } from "./complexSunkenEntrance";
import { museumEntranceHeight } from "./museumEntrance";
import { paulNorthEntranceHeight } from "./paulNorthEntrance";
import { scienceThreeEntranceHeight } from "./scienceThreeEntrance";
import { designEntranceHeight } from "./designEntrance";
import { sayEntranceHeight } from "./sayEntrance";
import { newStartEntranceHeight } from "./newStartEntrance";
import { counselingEntranceHeight } from "./counselingEntrance";
import { childcareEntranceHeight } from "./childcareEntrances";
import { childcareLaneHeight } from "./childcareLane";
import { foodLabFrontageHeight } from "./foodLabFrontage";
import { educationEntranceHeight } from "./educationEntrances";
import { esraEntranceHeight } from "./esraEntrance";
import { scienceOneEntranceHeight } from "./scienceOneEntrance";
import { scienceTwoEntranceHeight } from "./scienceTwoEntrance";
import { scienceTwoAnnexHeight } from "./scienceTwoAnnex";
import { artDesignEntranceHeight, greenhouseEntranceHeight, sportsEntranceHeight } from "./surveyedEntrances";
import { animalLabEntranceHeight } from "./animalLabEntrance";
import { rodemEntranceHeight } from "./rodemEntrance";
import { northCourtKerbHeight } from "./eastParking";
import { shuttleStopHeight } from "./shuttleStop";
import { solomonLaneMargin, solomonWestWalkHeight } from "./plazaPaving";
import { libraryBendHeight } from "./libraryRoad";
import { paulPlazaStepHeight } from "./paulPlazaFront";
import { paulSouthPorchHeight } from "./paulSouthFacade";
import { paulEastDoorHeight } from "./paulEastFacade";
import { paulEastPathHeight } from "./paulEastPath";
import { paulNorthPathHeight } from "./paulNorthPath";

function buildingEntranceHeight(x: number, z: number) {
  return centennialEntranceHeight(x, z) ?? centennialNorthEntranceHeight(x, z) ?? libraryEntranceHeight(x, z) ?? practiceEntranceHeight(x, z) ??
    auditoriumEntranceHeight(x, z) ?? auditoriumEastEntranceHeight(x, z) ?? auditoriumWestEntranceHeight(x, z) ?? zionEntranceHeight(x, z) ??
    zionWestEntranceHeight(x, z) ?? musicEntranceHeight(x, z) ??
    westComplexEntranceHeight(x, z) ?? residenceDiningEntranceHeight(x, z) ?? edenEntranceHeight(x, z) ??
    salemEntranceHeight(x, z) ?? rearLaneHeight(x, z) ?? penielEntranceHeight(x, z) ?? academicEntranceHeight(x, z) ?? studentStoreHeight(x, z) ??
    theologyBasementEntranceHeight(x, z) ?? samuelRearRampHeight(x, z) ??
    internationalEntranceHeight(x, z) ?? complexSunkenEntranceHeight(x, z) ?? danielParkingEntranceHeight(x, z) ?? danielMainEntranceHeight(x, z) ??
    museumEntranceHeight(x, z) ?? paulNorthEntranceHeight(x, z) ?? paulPlazaStepHeight(x, z) ?? paulSouthPorchHeight(x, z) ?? paulEastDoorHeight(x, z) ??
    scienceThreeEntranceHeight(x, z) ?? designEntranceHeight(x, z) ?? sayEntranceHeight(x, z) ?? samuelSayPavingHeight(x, z) ??
    newStartEntranceHeight(x, z) ?? counselingEntranceHeight(x, z) ?? childcareEntranceHeight(x, z) ??
    educationEntranceHeight(x, z) ?? esraEntranceHeight(x, z) ?? scienceOneEntranceHeight(x, z) ?? scienceTwoEntranceHeight(x, z) ??
    scienceTwoAnnexHeight(x, z) ?? sportsEntranceHeight(x, z) ?? greenhouseEntranceHeight(x, z) ?? artDesignEntranceHeight(x, z) ??
    animalLabEntranceHeight(x, z) ?? labSideHeight(x, z) ?? rodemEntranceHeight(x, z) ?? futsalEntranceHeight(x, z) ??
    shuttleStopHeight(x, z) ?? westGroundHeight(x, z) ?? eastGroundHeight(x, z) ?? facultyLaneHeight(x, z);
}

function sidewalkSupport(x: number, z: number) {
  return foodLabFrontageHeight(x, z) ?? childcareLaneHeight(x, z) ??
    Math.max(clockDiagonal.contains(x, z) || esraFrontWalk.contains(x, z) ? clockDiagonal.height : 0,
      sidewalkHeight(x, z), eastGatePavementHeight(x, z), eastStreetPavementHeight(x, z),
      solomonLaneMargin.heightAt(x, z), libraryBendHeight(x, z), upperCourt.heightAt(x, z),
      northCourtKerbHeight(x, z), solomonWestWalkHeight(x, z), paulEastPathHeight(x, z), paulNorthPathHeight(x, z), librarySouthPathHeight(x, z));
}

export function pavementHeightAt(x: number, z: number) {
  return buildingEntranceHeight(x, z) ?? sidewalkSupport(x, z);
}

// Traverse treads and ramps, but treat the taller sides of their landings as
// retaining faces. Small movement substeps cannot skip a full tread.
export function canStepAtEntrance(x: number, z: number, nextX: number, nextZ: number) {
  const from = buildingEntranceHeight(x, z), to = buildingEntranceHeight(nextX, nextZ);
  if (from === undefined && to === undefined) return true;
  return Math.abs((to ?? sidewalkSupport(nextX, nextZ)) - (from ?? sidewalkSupport(x, z))) <= 0.27;
}

export function walkingGroundHeight(x: number, z: number, pavement = pavementHeightAt(x, z)) {
  return terrainHeight(x, z) + (outdoorSurfaceHeight(x, z) || pavement);
}
