// 2025 C-02, registered to Eden's long wall. The two former OSM centres
// drift east of the paved strip, especially at the multipurpose hall end.
// x is east, z is north. The parking stripe is measured from the west curb.
export const edenGrade = 0.1214;
export const edenCurbX = (z: number) => -387.04 - (z - 530.69) * edenGrade;
export const edenParkingX = (z: number) => edenCurbX(z) + 3.48;
export const edenAxisX = (z: number) => edenCurbX(z) + 2.8 * Math.hypot(1, edenGrade);
export const edenSouthNode = 8958925383;
export const edenNorthNode = 8958925384;
