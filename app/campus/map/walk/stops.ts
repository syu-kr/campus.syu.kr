export const mainStops = ["hall", "library", "practice", "eastGate"] as const;
// Searchable approaches end on public paths, before fences and parking controls.
const pathStops = [
  "studentTennisEdge", "lakePavilion", "libraryParking", "musicParking", "sportsParking",
  "scienceThreeParking", "samuelGrove", "samuelSayPath", "libraryDiagonal", "designPath", "labPath", "danielPlaza",
] as const;
export const outdoorStops = [
  "hallNorth",
  "solomon", "auditorium", "auditoriumEast", "auditoriumWest", "shuttle", "fountain", "zion", "zionWest", "music", "musicRear", "multiHall", "church", "dining",
  "eden", "salem", "peniel", "theology", "theologyBasement", "smith", "samuel", "samuelRamp", "student", "practiceSouth", "practiceNorth",
  "international", "churchEast", "danielMain", "danielParking", "complexSunken", "paulNorth", "esra", "esraEast", "scienceOne", "scienceOneCourtyard", "scienceTwo", "scienceTwoWest",
  "scienceTwoAnnex",
  "scienceThree", "scienceThreeUpper", "designEast", "designSouth",
  "say", "newStart", "counseling", "childcareArum", "childcareDaeum", "foodLab", "lifelong", "kindergarten",
  "lake", "courtyard", "sports", "basketball", "futsal", "facultyTennisEdge", "studentStore", "studentLounge",
  "facultyHousing", "rodem", "animalLab", "woodshop", "greenhouse", "artDesign", "artDesignEast", "artDesignWest", "john", "museum",
  ...pathStops,
] as const;
export const destinations = [...mainStops, ...outdoorStops] as const;
export type Destination = typeof destinations[number];

export function resolveWalkStart(from?: string | string[]) {
  return destinations.find(id => id === from);
}

const closeRangeStops = new Set<Destination>([
  ...pathStops,
  "hall", "hallNorth", "library", "practice", "auditorium", "auditoriumEast", "auditoriumWest", "zion", "zionWest", "music", "musicRear", "multiHall", "church", "dining", "eden", "salem", "peniel",
  "theology", "theologyBasement", "smith", "samuel", "samuelRamp", "student", "practiceSouth", "practiceNorth", "international", "churchEast",
  "danielMain", "danielParking", "complexSunken", "paulNorth", "scienceThree", "scienceThreeUpper", "designEast", "designSouth",
  "say", "newStart", "counseling", "childcareArum", "childcareDaeum", "foodLab",
  "lifelong", "kindergarten", "esra", "esraEast", "scienceOne", "scienceOneCourtyard", "scienceTwo", "scienceTwoWest", "scienceTwoAnnex",
  "sports", "facultyHousing", "rodem", "animalLab", "woodshop", "greenhouse", "artDesign", "artDesignEast", "artDesignWest", "john", "museum",
  "basketball", "futsal", "facultyTennisEdge", "studentStore", "studentLounge",
]);

export function arrivalRadius(place: Destination) {
  return closeRangeStops.has(place) ? 1.8 : 15;
}

const schoolPanorama = (id: string) =>
  "https://www.syu.ac.kr/wp-content/themes/syu-main/vrtour/panorama/" + id + "/tour.html";

const streetView = (id: number, pan: number) =>
  `https://map.kakao.com/?panoid=${id}&pan=${pan}&tilt=-7&zoom=0&map_type=TYPE_MAP&map_attribute=ROADVIEW`;

const referenceViews: Record<Destination, string> = {
  studentTennisEdge: streetView(1212021108, 83), lakePavilion: schoolPanorama("B"),
  libraryParking: streetView(1212021240, 80), musicParking: streetView(1212020576, 100),
  sportsParking: streetView(1212020743, 105), scienceThreeParking: streetView(1212020859, 54),
  samuelGrove: schoolPanorama("06"), samuelSayPath: streetView(1212020567, 178),
  libraryDiagonal: schoolPanorama("24"), designPath: streetView(1212021276, 260),
  labPath: streetView(1212021288, 270), danielPlaza: schoolPanorama("35"),
  hall: schoolPanorama("01"), library: schoolPanorama("24"), practice: schoolPanorama("18"),
  hallNorth: "https://map.naver.com/p?c=17.00,0,0,0,adh&p=qZJA8coGuH0GudNPqwMckQ,160,-4,75,Float",
  solomon: schoolPanorama("F"), auditorium: schoolPanorama("17"), fountain: schoolPanorama("04"),
  auditoriumEast: "https://map.kakao.com/?panoid=1212021252&pan=260&tilt=9&zoom=1&map_type=TYPE_MAP&map_attribute=ROADVIEW&urlX=523372&urlY=1151206",
  auditoriumWest: "https://map.kakao.com/?panoid=1212020604&pan=83&zoom=3&map_type=TYPE_MAP&map_attribute=ROADVIEW&urlX=523193&urlY=1151227&tilt=-5",
  zion: schoolPanorama("15"), music: schoolPanorama("16"), multiHall: schoolPanorama("11"),
  zionWest: "https://map.naver.com/p?c=17.00,0,0,0,adh&p=bIFUK1MTsldJP8yaoYImWg,16,-6,50,Float",
  musicRear: "https://map.kakao.com/?panoid=1212020596&pan=221&zoom=1&map_attribute=ROADVIEW&urlX=523145&urlY=1151213&tilt=-5",
  church: schoolPanorama("12"), dining: schoolPanorama("14"), eden: schoolPanorama("07"),
  theology: schoolPanorama("02"), smith: schoolPanorama("03"), samuel: schoolPanorama("06"),
  samuelRamp: "https://map.naver.com/p?c=20.00,0,0,0,adh&p=tmR40Pah0G7461g4qJZSsw,106,-3,54,Float",
  theologyBasement: "https://map.kakao.com/?panoid=1212020347&pan=0&tilt=-8&zoom=0&map_attribute=ROADVIEW",
  student: schoolPanorama("37"), paulNorth: schoolPanorama("36"), lake: schoolPanorama("B"),
  studentLounge: "https://map.kakao.com/?panoid=1212020673&pan=75&zoom=1&map_attribute=ROADVIEW&urlX=523564&urlY=1150670&tilt=-8",
  studentStore: "https://map.kakao.com/?panoid=1212020653&pan=303&tilt=-9&zoom=1&map_type=TYPE_MAP&map_attribute=ROADVIEW&urlX=523678&urlY=1150667",
  courtyard: schoolPanorama("282930"),
  basketball: "https://map.kakao.com/?panoid=1212020822&pan=240&zoom=0&map_type=TYPE_MAP&map_attribute=ROADVIEW&urlX=523986&urlY=1150566",
  futsal: "https://map.kakao.com/?panoid=1212020817&pan=255&zoom=0&map_type=TYPE_MAP&map_attribute=ROADVIEW&urlX=523997&urlY=1150544&tilt=-4",
  facultyTennisEdge: "https://map.kakao.com/?panoid=1212021419&pan=360&zoom=0&map_type=TYPE_MAP&map_attribute=ROADVIEW&urlX=523021&urlY=1151420&tilt=-4",
  sports: "https://map.kakao.com/?panoid=1198345641&pan=166&tilt=-4&zoom=0&map_type=TYPE_MAP&map_attribute=ROADVIEW&urlX=523506&urlY=1150609",
  greenhouse: "https://map.kakao.com/?panoid=1212021272&map_type=TYPE_MAP&map_attribute=ROADVIEW&urlX=523497&urlY=1151318&pan=38&zoom=2&tilt=-13",
  facultyHousing: schoolPanorama("08"),
  rodem: "https://map.kakao.com/?panoid=1212021606&pan=268&zoom=0&map_type=TYPE_MAP&map_attribute=ROADVIEW&urlX=522546&urlY=1150938&tilt=-4",
  animalLab: "https://map.kakao.com/?panoid=1212021288&pan=333&zoom=3&tilt=-16&map_attribute=ROADVIEW",
  woodshop: schoolPanorama("21"),
  artDesign: "https://map.kakao.com/?panoid=1212021169&map_type=TYPE_MAP&map_attribute=ROADVIEW&urlX=523403&urlY=1151223&pan=18&zoom=1&tilt=-13",
  artDesignEast: "https://map.kakao.com/?panoid=1212021268&map_type=TYPE_MAP&map_attribute=ROADVIEW&urlX=523490&urlY=1151295&pan=235&zoom=1&tilt=-9",
  artDesignWest: "https://map.kakao.com/?panoid=1212021169&map_type=TYPE_MAP&map_attribute=ROADVIEW&urlX=523403&urlY=1151223&pan=337&zoom=1&tilt=-10",
  john: "https://map.kakao.com/?panoid=1212020638&pan=355&tilt=-8&zoom=0&map_type=TYPE_MAP&map_attribute=ROADVIEW&urlX=523773&urlY=1150698",
  museum: "https://map.kakao.com/?panoid=1212020650&pan=30&tilt=-8&zoom=0&map_type=TYPE_MAP&map_attribute=ROADVIEW&urlX=523701&urlY=1150676",
  eastGate: "https://map.kakao.com/?panoid=1212020988&pan=250&zoom=0&map_type=TYPE_MAP&map_attribute=ROADVIEW&urlX=524093.0&urlY=1151156.0&tilt=-7",
  shuttle: "https://map.kakao.com/?panoid=1212021346&pan=245&zoom=0&map_type=TYPE_MAP&map_attribute=ROADVIEW&urlX=523257&urlY=1151130",
  practiceSouth: "https://map.kakao.com/?panoid=1212021260&pan=331&zoom=0&map_type=TYPE_MAP&map_attribute=ROADVIEW&urlX=523347&urlY=1151249",
  practiceNorth: "https://map.kakao.com/?panoid=1212021387&pan=105&zoom=0&map_type=TYPE_MAP&map_attribute=ROADVIEW&urlX=523179&urlY=1151366",
  international: "https://map.kakao.com/?panoid=1212021212&pan=243&tilt=-5&zoom=0&map_type=TYPE_MAP&map_attribute=ROADVIEW&urlX=523380&urlY=1151067",
  churchEast: "https://map.kakao.com/?panoid=1212020538&pan=262&zoom=0&map_type=TYPE_MAP&map_attribute=ROADVIEW&urlX=522805&urlY=1151152",
  danielParking: "https://map.kakao.com/?panoid=1212020880&pan=218&zoom=0&map_type=TYPE_MAP&map_attribute=ROADVIEW&urlX=523832&urlY=1150876&tilt=-8",
  danielMain: schoolPanorama("35"),
  complexSunken: schoolPanorama("35"),
  scienceThree: "https://map.kakao.com/?panoid=1212020868&pan=46&tilt=-6&zoom=0&map_type=TYPE_MAP&map_attribute=ROADVIEW&urlX=523877&urlY=1150816",
  scienceThreeUpper: "https://map.kakao.com/?panoid=1212020868&pan=52&tilt=0&zoom=2&map_type=TYPE_MAP&map_attribute=ROADVIEW&urlX=523877&urlY=1150816",
  designEast: "https://map.kakao.com/?panoid=1212021272&pan=317&tilt=-6&zoom=0&map_type=TYPE_MAP&map_attribute=ROADVIEW&urlX=523497&urlY=1151318",
  designSouth: "https://map.kakao.com/?panoid=1212021268&map_type=TYPE_MAP&map_attribute=ROADVIEW&urlX=523490&urlY=1151295&pan=325&zoom=0&tilt=-6",
  say: "https://map.kakao.com/?panoid=1212020567&pan=178&zoom=0&map_type=TYPE_MAP&map_attribute=ROADVIEW&urlX=522971&urlY=1151186&tilt=-5",
  newStart: "https://map.kakao.com/?panoid=1212020822&pan=60&zoom=1&urlX=523986.0&urlY=1150566.0&tilt=-8",
  counseling: "https://map.kakao.com/?panoid=1198345671&pan=308&zoom=0&map_type=TYPE_MAP&map_attribute=ROADVIEW&urlX=523891&urlY=1151108",
  childcareArum: "https://map.kakao.com/?panoid=1198345671&pan=264&zoom=1&map_type=TYPE_MAP&map_attribute=ROADVIEW&urlX=523891&urlY=1151108",
  childcareDaeum: "https://map.kakao.com/?panoid=1198345666&pan=2&zoom=1&map_type=TYPE_MAP&map_attribute=ROADVIEW&urlX=523905&urlY=1151087",
  foodLab: "https://map.kakao.com/?panoid=1198345671&pan=321&tilt=-8&zoom=2&map_type=TYPE_MAP&map_attribute=ROADVIEW&urlX=523891&urlY=1151108",
  lifelong: schoolPanorama("32"),
  kindergarten: "https://map.kakao.com/?panoid=1212020946&pan=140&tilt=-5&zoom=0&map_type=TYPE_MAP&map_attribute=ROADVIEW&urlX=523871&urlY=1151045",
  esra: schoolPanorama("25"), scienceOne: schoolPanorama("26"), scienceOneCourtyard: schoolPanorama("26"),
  esraEast: "https://map.kakao.com/?panoid=1212021096&pan=220&tilt=-5&zoom=0&map_type=TYPE_MAP&map_attribute=ROADVIEW&urlX=523694&urlY=1151176",
  scienceTwo: "https://map.kakao.com/?panoid=1212020907&pan=6&tilt=-5&zoom=0&map_type=TYPE_MAP&map_attribute=ROADVIEW&urlX=523742&urlY=1150986",
  scienceTwoWest: "https://map.kakao.com/?panoid=1212021081&pan=82&tilt=-5&zoom=0&map_type=TYPE_MAP&map_attribute=ROADVIEW&urlX=523707&urlY=1151082",
  scienceTwoAnnex: "https://map.kakao.com/?panoid=1212021088&pan=52&tilt=-12&zoom=1&map_type=TYPE_MAP&map_attribute=ROADVIEW&urlX=523691&urlY=1151130",
  // The school's Salem panorama is unavailable and its Peniel panorama predates the replacement dormitory.
  salem: "https://map.kakao.com/?panoid=1212021476&pan=323&zoom=1&map_type=TYPE_MAP&map_attribute=ROADVIEW&urlX=522739&urlY=1151281",
  peniel: "https://map.kakao.com/?panoid=1212021522&pan=265&zoom=1&map_type=TYPE_MAP&map_attribute=ROADVIEW&urlX=522609&urlY=1151112&tilt=-2",
};

export function referenceView(place: Destination) {
  return referenceViews[place];
}

export const directories: Partial<Record<Destination, string>> = {
  hall: "baekjuyeon", hallNorth: "baekjuyeon", library: "central-library", practice: "practice-center-1",
  auditorium: "grand-auditorium", auditoriumEast: "grand-auditorium", auditoriumWest: "grand-auditorium", zion: "zion", zionWest: "zion", sports: "sports-center",
  music: "music", musicRear: "music", multiHall: "multipurpose", church: "university-church", dining: "manna-house",
  eden: "eden", salem: "salem", peniel: "beniuel",
  theology: "theology", smith: "smith", samuel: "samuel", student: "student-association",
  theologyBasement: "theology",
  studentStore: "student-association", studentLounge: "student-association",
  practiceSouth: "practice-center-1", practiceNorth: "practice-center-1", international: "international-education",
  churchEast: "university-church", danielMain: "daniel", danielParking: "daniel", paulNorth: "paul",
  esra: "esra", esraEast: "esra", scienceOne: "science-1", scienceOneCourtyard: "science-1",
  scienceTwo: "science-2", scienceTwoWest: "science-2", scienceTwoAnnex: "science-2",
  scienceThree: "science-3", designEast: "design", designSouth: "design",
  scienceThreeParking: "science-3",
  say: "say-annex", newStart: "newstart-center", counseling: "counseling-center",
  childcareArum: "childcare-arum", childcareDaeum: "childcare-daeum", foodLab: "food-nutrition-room",
  lifelong: "lifelong-education", kindergarten: "lifelong-education",
  facultyHousing: "foreign-professor-residence", rodem: "rodem", animalLab: "experimental-animal", woodshop: "woodworking",
  greenhouse: "greenhouse", artDesign: "art-design", artDesignEast: "art-design", artDesignWest: "art-design", john: "john", museum: "museum",
};

// A building with several entrances opens at its first listed approach.
const buildingStops = new Map<string, Destination>(
  [...destinations].reverse().flatMap(place => {
    const id = directories[place];
    return id ? [[id, place] as const] : [];
  }),
);

export function walkFromBuilding(id?: string) {
  return id ? buildingStops.get(id) : undefined;
}
