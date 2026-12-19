import type { WorldPoint } from "./campusWorld";

const point = ([x, z]: number[]): WorldPoint => ({ x, z });

// VWorld GIS building outline dated 2026-11-06. Heights are approximate fits
// to the LoD4 view and June street views. IF-101 identifies the three entrances.
export const artDesignBodyHeight = 11.2;
export const artDesignBuilding = {
  id: 382309965,
  height: 13.2,
  points: [
    [-117.87,641.69],[-116.54,641.11],[-105.09,645.29],[-103.14,640.16],
    [-102.51,640.36],[-102.77,641.36],[-99.26,642.63],[-97.20,636.22],
    [-100.23,635.10],[-100.50,635.57],[-101.46,635.25],[-100.17,632.14],
    [-127.86,622.18],[-129.02,624.93],[-133.22,623.35],[-136.03,631.46],
    [-131.91,633.10],[-132.54,635.36],[-121.01,639.68],[-120.47,640.74],
  ].map(point),
};

const artPoints = artDesignBuilding.points;
export const artDesignSouthWall = [artPoints[12], artPoints[11]] as const;
export const artDesignEastWall = [artPoints[7], artPoints[6]] as const;
export const artDesignSouthwestWall = [artPoints[14], artPoints[13]] as const;
