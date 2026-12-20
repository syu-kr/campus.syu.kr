import { observedFixtureFootprints } from "./observedFixtures";
import { promenadeFootprints, promenadeTrunks } from "./libraryPromenade";
import { libraryIsland, libraryRoadPosts } from "./libraryRoad";
import { eastGroundFootprints } from "./eastGround";
import { westGroundFootprints } from "./westGround";
import { bounds, buildings, greenery, walkableBoundary } from "./campusWorld";
import { avenueFootprints, avenuePosts } from "./avenue";
import { pineVergeTrunks } from "./pineVerge";
import { gateFootprints } from "./gate";
import { gateRoadsidePines } from "./gateLandscape";
import { eastGateFootprints } from "./eastGate";
import { approachFixtures, eastGateBankFootprints, eastGateStreetTrees } from "./eastGateBanks";
import { eastSupportLandscapeFixtures, eastSupportLandscapeFootprints } from "./eastSupportLandscape";
import { createGroundMovement } from "./groundMovement";
import { eastShoreTrees, sceneTrees } from "./walkScenery";
import { plazaSeatBases, routeSurveyFixtures } from "./routeSurvey";
import { westSurveyFixtures } from "./westSurvey";
import { scienceSurveyFixtures } from "./scienceSurvey";
import { coreSurveyFixtures } from "./coreSurvey";
import { beltTrunks } from "./canopyBelts";
import { signPosts } from "./wayfinding";
import { outdoorFootprints, outdoorPosts } from "./walkOutdoor";
import { athleticsPublicLandscapeFixtures, athleticsPublicLandscapeFootprints } from "./athleticsPublicLandscape";
import { plazaGroveFootprints } from "./plazaGrove";
import { solomonFixtureFootprints, solomonFixturePosts } from "./plazaFixtures";
import { paulPlazaGlassFootprints } from "./paulPlazaFront";
import { paulSouthFootprints } from "./paulSouthFacade";
import { shuttleFootprints, shuttlePosts, shuttleShadeTrees, shuttleShrubs } from "./shuttleStop";
import { centennialBuildingFootprint, centennialEntranceFootprints } from "./centennialEntrance";
import { centennialLandscapeFootprints, centennialLandscapeTrunks } from "./centennialLandscape";
import { centennialNorthEntranceFootprints } from "./centennialNorthEntrance";
import { libraryEntranceFootprints } from "./libraryEntrance";
import { libraryNorthLandscapeFootprints } from "./libraryNorthLandscape";
import { librarySouthPathFootprints } from "./librarySouthPath";
import { practiceEntranceFootprints } from "./practiceEntrance";
import { canStepAtEntrance } from "./walkSurface";
import { auditoriumEntranceFootprints } from "./auditoriumEntrance";
import { auditoriumEastFootprints } from "./auditoriumEastEntrance";
import { auditoriumNorthwestLandscapeFootprints } from "./auditoriumLandscape";
import { zionEntranceFootprints } from "./zionEntrance";
import { zionWestFootprints } from "./zionWestEntrance";
import { musicEntranceFootprints } from "./musicEntrance";
import { musicParkingLandscapeFootprints, musicParkingLandscapeTrunks } from "./musicParkingLandscape";
import { diningBuildingFootprint, diningBuildingId, westMemorialBuildingId } from "./westBuildingGeometry";
import { westComplexBuildingFootprints, westComplexEntranceFootprints } from "./westComplexEntrances";
import { churchPenielLandscapeTrunks, gardenBedFootprints } from "./churchPenielLandscape";
import { residenceDiningEntranceFootprints, residenceDiningTrees } from "./residenceDiningEntrance";
import { diningZionLandscapeFixtures, diningZionLandscapeFootprints } from "./diningZionLandscape";
import { edenEntranceFootprints } from "./edenEntrance";
import { salemEntranceFootprints } from "./salemEntrance";
import { penielEntranceFootprints } from "./penielEntrance";
import { academicEntranceFootprints } from "./academicEntrances";
import { theologyBasementFootprints } from "./theologyBasementEntrance";
import { theologyLandscapeFixtures } from "./theologyLandscape";
import { smithOuterLandscapeFootprints, smithOuterLandscapeTrunks } from "./smithOuterLandscape";
import { samuelRearRampFootprints } from "./samuelRearRamp";
import { samuelGardenEdges, samuelSayLandscapeFixtures } from "./samuelSayLandscape";
import { studentStoreFootprints } from "./studentStoreEntrance";
import { westParkingFootprints, westParkingTrees } from "./westParking";
import { eastStreetFootprints } from "./eastStreetDetails";
import { internationalEntranceFootprints } from "./internationalEntrance";
import { internationalRearLandscapeFootprints, internationalRearLandscapeTrunks } from "./internationalRearLandscape";
import { danielParkingEntranceFootprints } from "./danielParkingEntrance";
import { complexSunkenEntranceFootprints } from "./complexSunkenEntrance";
import { museumBuildingFootprint, museumBuildingId } from "./museumEntrance";
import { complexPublicLandscapeFixtures, complexPublicLandscapeFootprints } from "./complexPublicLandscape";
import { animalLabEntranceFootprints } from "./animalLabEntrance";
import { rodemEntranceFootprints } from "./rodemEntrance";
import { rodemRoadsideLandscapeFixtures } from "./rodemRoadsideLandscape";
import { facultyHousingLandscapeFootprints, facultyHousingLandscapeTrunks } from "./facultyHousingLandscape";
import { paulNorthEntranceFootprints } from "./paulNorthEntrance";
import { paulNorthEastLandscapeFootprints } from "./paulNorthEastLandscape";
import { scienceThreeBuildingFootprint, scienceThreeEntranceFootprints } from "./scienceThreeEntrance";
import { designEntranceFootprints } from "./designEntrance";
import { sayEntranceFootprints } from "./sayEntrance";
import { newStartEntranceFootprints, newStartEntranceTrees } from "./newStartEntrance";
import { scienceNewStartLandscapeFixtures } from "./scienceNewStartLandscape";
import { schoolBoundaryLandscapeFixtures } from "./schoolBoundaryLandscape";
import { counselingBuildingFootprint, counselingBuildingId, counselingEntranceFootprints } from "./counselingEntrance";
import { childcareBuildingFootprints, childcareEntranceFootprints } from "./childcareEntrances";
import { childcareLaneBollards, childcareLaneFootprints } from "./childcareLane";
import { foodLabFootprints } from "./foodLabFrontage";
import { educationBuildingFootprint, educationBuildingId, educationEntranceFootprints } from "./educationEntrances";
import { esraEntranceFootprints } from "./esraEntrance";
import { scienceOneCourtyardFootprints, scienceOneEntranceFootprints } from "./scienceOneEntrance";
import { scienceTwoBuildingFootprints, scienceTwoCurbPosts, scienceTwoEntranceFootprints } from "./scienceTwoEntrance";
import { scienceTwoAnnexEntranceFootprints } from "./scienceTwoAnnex";
import { scienceTwoGardenFootprints, scienceTwoGardenTrunks } from "./scienceTwoGarden";
import { practiceGreenhouseLandscapeFootprints } from "./practiceGreenhouseLandscape";
import { scienceOneBendTrees } from "./scienceOneBendLandscape";
import { scienceTwoLanePosts } from "./scienceTwoSchoolRoad";
import { scienceThreeLanePosts } from "./scienceThreeParking";
import { surveyedEntranceFootprints } from "./surveyedEntrances";

export const moveOnCampus = createGroundMovement(bounds, walkableBoundary,
  [...buildings.filter(({ id }) => id !== westMemorialBuildingId).map(building => {
    if (building.id === 381133968) return centennialBuildingFootprint;
    if (building.id === diningBuildingId) return diningBuildingFootprint;
    if (building.id === 382309978) return scienceThreeBuildingFootprint;
    if (building.id === museumBuildingId) return museumBuildingFootprint;
    if (building.id === counselingBuildingId) return counselingBuildingFootprint;
    if (building.id === educationBuildingId) return educationBuildingFootprint;
    return scienceTwoBuildingFootprints.get(building.id) ?? childcareBuildingFootprints.get(building.id) ?? building;
  }), ...westComplexBuildingFootprints,
    ...greenery.filter(area => area.kind === "water"), ...gateFootprints, ...eastGroundFootprints, ...westGroundFootprints, ...eastGateFootprints,
    ...eastGateBankFootprints, ...eastSupportLandscapeFootprints, ...avenueFootprints,
    ...outdoorFootprints, ...athleticsPublicLandscapeFootprints, ...observedFixtureFootprints, ...shuttleFootprints,
    ...plazaGroveFootprints, ...solomonFixtureFootprints, libraryIsland, ...promenadeFootprints, ...paulPlazaGlassFootprints, ...paulSouthFootprints,
    ...centennialEntranceFootprints, ...centennialLandscapeFootprints, ...centennialNorthEntranceFootprints,
    ...libraryEntranceFootprints, ...libraryNorthLandscapeFootprints, ...librarySouthPathFootprints,
    ...practiceEntranceFootprints, ...practiceGreenhouseLandscapeFootprints,
    ...auditoriumEntranceFootprints, ...auditoriumEastFootprints, ...auditoriumNorthwestLandscapeFootprints,
    ...zionEntranceFootprints, ...zionWestFootprints, ...musicEntranceFootprints, ...musicParkingLandscapeFootprints,
    ...westComplexEntranceFootprints, ...residenceDiningEntranceFootprints, ...diningZionLandscapeFootprints, ...gardenBedFootprints,
    ...edenEntranceFootprints, ...salemEntranceFootprints, ...penielEntranceFootprints,
    ...academicEntranceFootprints, ...smithOuterLandscapeFootprints, ...studentStoreFootprints, ...westParkingFootprints, ...eastStreetFootprints,
    ...theologyBasementFootprints, ...samuelRearRampFootprints, ...samuelGardenEdges,
    ...internationalEntranceFootprints, ...internationalRearLandscapeFootprints, ...danielParkingEntranceFootprints,
    ...complexSunkenEntranceFootprints, ...complexPublicLandscapeFootprints, ...plazaSeatBases, ...paulNorthEntranceFootprints, ...paulNorthEastLandscapeFootprints,
    ...scienceThreeEntranceFootprints, ...designEntranceFootprints, ...sayEntranceFootprints, ...newStartEntranceFootprints,
    ...counselingEntranceFootprints, ...childcareEntranceFootprints, ...childcareLaneFootprints, ...foodLabFootprints,
    ...educationEntranceFootprints, ...esraEntranceFootprints, ...scienceOneEntranceFootprints, ...scienceOneCourtyardFootprints,
    ...scienceTwoEntranceFootprints,
    ...scienceTwoAnnexEntranceFootprints, ...scienceTwoGardenFootprints, ...surveyedEntranceFootprints,
    ...animalLabEntranceFootprints, ...rodemEntranceFootprints, ...facultyHousingLandscapeFootprints],
  [...sceneTrees, ...gateRoadsidePines, ...pineVergeTrunks, ...eastShoreTrees, ...shuttleShadeTrees, ...eastGateStreetTrees, ...approachFixtures, ...residenceDiningTrees, ...westParkingTrees,
    ...newStartEntranceTrees, ...signPosts, ...avenuePosts, ...outdoorPosts, ...shuttlePosts, ...shuttleShrubs, ...solomonFixturePosts, ...libraryRoadPosts, ...promenadeTrunks,
    ...scienceTwoLanePosts, ...scienceTwoCurbPosts, ...scienceThreeLanePosts, ...scienceTwoGardenTrunks,
    ...scienceOneBendTrees, ...centennialLandscapeTrunks,
    ...internationalRearLandscapeTrunks, ...theologyLandscapeFixtures, ...smithOuterLandscapeTrunks,
    ...musicParkingLandscapeTrunks, ...samuelSayLandscapeFixtures, ...childcareLaneBollards,
    ...rodemRoadsideLandscapeFixtures, ...facultyHousingLandscapeTrunks, ...diningZionLandscapeFixtures, ...churchPenielLandscapeTrunks,
    ...eastSupportLandscapeFixtures, ...complexPublicLandscapeFixtures, ...athleticsPublicLandscapeFixtures,
    ...scienceNewStartLandscapeFixtures, ...schoolBoundaryLandscapeFixtures, ...beltTrunks,
    ...routeSurveyFixtures, ...westSurveyFixtures, ...scienceSurveyFixtures, ...coreSurveyFixtures],
  canStepAtEntrance);
