import { useEffect, useRef } from "react";
import { bounds, buildings, greenery, landmarks, roads, walkableBoundary, type Destination, type WorldPoint } from "./campusWorld";
import type { WalkPosition } from "./walkControls";
import { eastGateCenterline, eastGateRoadId } from "./eastGate";
import { schoolRoadCenterline } from "./scienceTwoSchoolRoad";
import { courtSurfaces } from "./walkOutdoor";
import styles from "./walk.module.css";

const width = 264;
const height = Math.round(width * (bounds.maxZ - bounds.minZ) / (bounds.maxX - bounds.minX));
const inset = 10;
const scale = Math.min((width - inset * 2) / (bounds.maxX - bounds.minX),
  (height - inset * 2) / (bounds.maxZ - bounds.minZ));
const centerX = (bounds.minX + bounds.maxX) / 2;
const centerZ = (bounds.minZ + bounds.maxZ) / 2;
function pixel(point: WorldPoint) {
  return { x: width / 2 + (point.x - centerX) * scale, y: height / 2 - (point.z - centerZ) * scale };
}

export function WalkMinimap({ position, target, label }: {
  position: WalkPosition;
  target?: Destination;
  label: string;
}) {
  const canvas = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const ctx = canvas.current?.getContext("2d");
    if (!ctx) return;
    const trace = (points: WorldPoint[]) => {
      ctx.beginPath();
      points.forEach((point, index) => {
        const { x, y } = pixel(point);
        if (index === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      });
    };
    ctx.fillStyle = "#cbd1c8";
    ctx.fillRect(0, 0, width, height);
    trace(walkableBoundary);
    ctx.fillStyle = "#edf0e4";
    ctx.fill();
    for (const area of greenery) {
      if (area.id === 1484838183) continue;
      trace(area.points);
      ctx.fillStyle = area.kind === "water" || area.kind === "fountain" ? "#8cc0cd" :
        area.kind.includes("parking") ? "#cecac0" : "#cadbc8";
      ctx.fill();
    }
    for (const court of courtSurfaces) {
      trace(court.points);
      ctx.fillStyle = "#" + court.color.toString(16);
      ctx.fill();
    }
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    for (const road of roads) {
      trace(road.id === eastGateRoadId
        ? [...eastGateCenterline, ...schoolRoadCenterline.slice(1), road.points[road.points.length - 1]]
        : road.points);
      ctx.strokeStyle = road.width < 4 ? "#b7ae96" : "#fbfaf5";
      ctx.lineWidth = Math.max(1, road.width * scale);
      ctx.stroke();
    }
    for (const building of buildings) {
      trace(building.points);
      ctx.fillStyle = "#abb6b0";
      ctx.fill();
    }
    trace(walkableBoundary);
    ctx.closePath();
    ctx.lineWidth = 1.4;
    ctx.strokeStyle = "#65756b";
    ctx.setLineDash([3, 3]);
    ctx.stroke();
    ctx.setLineDash([]);
    for (const [id, point] of Object.entries(landmarks)) {
      const { x, y } = pixel(point);
      ctx.beginPath();
      ctx.arc(x, y, id === "gate" ? 3.4 : 2.9, 0, Math.PI * 2);
      ctx.fillStyle = id === "gate" ? "#316c50" : "#974d22";
      ctx.fill();
      ctx.strokeStyle = "#fff";
      ctx.lineWidth = 1.8;
      ctx.stroke();
    }
  }, []);
  const { x, y } = pixel(position);
  const goal = target && pixel(landmarks[target]);
  return (
    <div className={styles.minimap} role="img" aria-label={label}>
      <canvas ref={canvas} width={width} height={height} aria-hidden="true" />
      <span className={styles.north} aria-hidden="true">N</span>
      {goal && <span className={styles.mapGoal} style={{
        left: goal.x / width * 100 + "%", top: goal.y / height * 100 + "%",
      }} />}
      <span className={styles.mapPlayer} style={{
        left: x / width * 100 + "%", top: y / height * 100 + "%",
        transform: `translate(-50%, -50%) rotate(${position.yaw}rad)`,
      }} />
    </div>
  );
}
