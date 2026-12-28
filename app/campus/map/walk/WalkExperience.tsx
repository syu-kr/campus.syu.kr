"use client";

import dynamic from "next/dynamic";
import Link from "next/link";
import { useCallback, useEffect, useRef, useState, type RefObject } from "react";
import { Button } from "@/app/components/Button";
import { Icon } from "@/app/components/Icon";
import { useDictionary, useLocale } from "@/app/components/LocaleContext";
import { localizePath } from "@/lib/i18n/routing";
import { startWalk, type WalkCheckpoint, type WalkPosition } from "./walkControls";
import { destinations, landmarks, startingView, walkableBoundary, type Destination } from "./campusWorld";
import { distanceToEdge } from "./groundMovement";
import { WalkJoystick } from "./WalkJoystick";
import { WalkMinimap } from "./WalkMinimap";
import { directories, mainStops, outdoorStops, referenceView } from "./stops";
import styles from "./walk.module.css";

const LandmarkDirectory = dynamic(() => import("./LandmarkDirectory"));
const directions = ["forward", "backward", "stepLeft", "stepRight", "turnLeft", "turnRight"] as const;

type Visit = Pick<WalkPosition, "near" | "visited">;

function revealScene(canvas: HTMLCanvasElement, resizing = false) {
  const box = canvas.getBoundingClientRect();
  const style = getComputedStyle(canvas);
  const top = parseFloat(style.scrollMarginTop);
  const bottom = window.innerHeight - parseFloat(style.scrollMarginBottom);
  if (resizing && (box.bottom <= top || box.top >= bottom)) return;
  if (box.top < top || box.bottom > bottom) {
    canvas.scrollIntoView({ block: "center", behavior: "instant" });
  }
}

// Keep camera updates local. The destination picker and facility panels only
// need to update on arrival, departure or reset.
function WalkScene({ canvasRef, controls, from, selected, target, onVisit }: {
  canvasRef: RefObject<HTMLCanvasElement | null>;
  controls: RefObject<ReturnType<typeof startWalk> | null>;
  from?: Destination;
  selected: Destination | null;
  target?: Destination;
  onVisit: (visit: Visit | null) => void;
}) {
  const text = useDictionary().pages.map.walk;
  const [attempt, setAttempt] = useState(0);
  const resume = useRef<WalkCheckpoint | undefined>(undefined);
  const [state, setState] = useState<"loading" | "ready" | "unavailable">("loading");
  const [position, setPosition] = useState<WalkPosition>(() => ({ ...startingView(from), near: null, visited: [] }));
  const ready = state === "ready";
  const current = position.near;
  const showCurrent = current && (!selected || selected === current);
  const guide = target && landmarks[target];
  const bearing = guide ? Math.atan2(guide.x - position.x, guide.z - position.z) - position.yaw : 0;
  const meters = guide ? Math.round(Math.hypot(guide.x - position.x, guide.z - position.z)) : 0;
  const atEdge = walkableBoundary.some((point, i) =>
    distanceToEdge(position, point, walkableBoundary[(i + 1) % walkableBoundary.length]) < 2);
  const moveStick = useCallback((right: number, forward: number) => {
    controls.current?.setStick(right, forward);
  }, [controls]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    function unavailable(event?: Event) {
      event?.preventDefault();
      // The controller knows the latest frame, even between UI reports.
      if (controls.current) resume.current = controls.current.checkpoint();
      controls.current?.dispose();
      controls.current = null;
      onVisit(null);
      setState("unavailable");
    }
    function restore() { setAttempt(value => value + 1); }
    canvas.addEventListener("webglcontextlost", unavailable);
    canvas.addEventListener("webglcontextrestored", restore);
    const onResize = () => revealScene(canvas, true);
    // Defer the heavy scene build until the viewport is mounted. A cancelled
    // mount (including the development effect replay) allocates no GPU resources.
    const pending = requestAnimationFrame(() => {
      try {
        let previous: Visit | undefined;
        controls.current = startWalk(canvas, next => {
          setPosition(next);
          if (!previous || next.near !== previous.near || next.visited !== previous.visited) {
            previous = { near: next.near, visited: next.visited };
            onVisit(previous);
          }
        }, from, resume.current);
        resume.current = undefined;
        setState("ready");
        revealScene(canvas);
        window.addEventListener("resize", onResize);
      } catch {
        unavailable();
      }
    });
    return () => {
      cancelAnimationFrame(pending);
      window.removeEventListener("resize", onResize);
      canvas.removeEventListener("webglcontextlost", unavailable);
      canvas.removeEventListener("webglcontextrestored", restore);
      controls.current?.dispose();
      controls.current = null;
    };
  }, [attempt, canvasRef, controls, from, onVisit]);

  return (
    <div className={styles.scene} data-walk-controls="" onBlur={event => {
      if (!event.currentTarget.contains(event.relatedTarget)) controls.current?.stopInput();
    }}>
      <canvas key={attempt} ref={canvasRef} tabIndex={ready ? 0 : -1}
        aria-label={text.viewport} aria-describedby="walk-instructions" className={styles.canvas} />
      {ready ? <>
        <div className={styles.destination}>
          {showCurrent || !target ? <Icon name={showCurrent ? "map-pin" : "map"} size={21} /> :
            <span aria-hidden="true" className={styles.bearing} style={{ transform: `rotate(${bearing}rad)` }} />}
          <div>
            <small>{showCurrent ? text.current : target ? text.destination : text.title}</small>
            <strong role="status">{showCurrent ? text[current] : target ? text[target] : text.freeWalk}</strong>
            {!showCurrent && target && <small>{text.straightLine} · {meters} m</small>}
          </div>
        </div>
        <WalkMinimap position={position} target={target} label={text.minimap} />
        <WalkJoystick label={text.joystick} onMove={moveStick} />
        <span className={styles.lookHint} aria-live="polite">{atEdge ? text.areaEdge : text.lookHint}</span>
      </> : <div className={styles.message} role="status">
        <Icon name="map" size={32} />
        <p>{state === "loading" ? text.loading : text.unavailable}</p>
        {state === "unavailable" && <Button variant="secondary" onClick={() => {
          setState("loading");
          setAttempt(value => value + 1);
        }}>{text.retry}</Button>}
      </div>}
    </div>
  );
}

export default function WalkExperience({ from }: { from?: Destination }) {
  const text = useDictionary().pages.map.walk;
  const locale = useLocale();
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const controls = useRef<ReturnType<typeof startWalk> | null>(null);
  const [visit, setVisit] = useState<Visit | null>(null);
  const [selected, setSelected] = useState<Destination | null>(from ?? null);
  const ready = visit !== null;
  const current = visit?.near;
  const visited = visit?.visited ?? [];
  const target = selected ?? destinations.find(place => !visited.includes(place));
  const reference = selected ?? current;

  return (
    <div className={styles.walk}>
      <Link href={localizePath("/campus/map", locale)} className={styles.back}>
        <Icon name="chevron-right" size={16} className={styles.left} />{text.back}
      </Link>
      <header className={styles.heading}>
        <h1>{text.title}</h1>
        <details className={styles.alternative}>
          <summary>{text.suggestedRoute}</summary>
          <p>{text.route}</p>
        </details>
      </header>
      <section aria-label={text.viewport} className={styles.card}>
        <WalkScene canvasRef={canvasRef} controls={controls} from={from} selected={selected}
          target={target} onVisit={setVisit} />
        <div className={styles.itinerary}>
          <div className={styles.destinations} role="group" aria-label={text.destination}>
            <strong>{text.destination}</strong>
            {mainStops.map(place => <button key={place} type="button" disabled={!ready}
              aria-pressed={target === place} onClick={() => {
                setSelected(place);
                canvasRef.current?.focus({ preventScroll: true });
              }}>
              <Icon name={visited.includes(place) ? "check-circle" : "map-pin"} size={16} />
              {text[place]}{visited.includes(place) && <span className="sr-only"> · {text.visited}</span>}
            </button>)}
            <select aria-label={text.moreStops} disabled={!ready}
              value={outdoorStops.find(id => id === target) ?? ""}
              onChange={event => {
                const place = outdoorStops.find(id => id === event.target.value);
                if (place) setSelected(place);
              }}>
              <option value="" disabled>{text.moreStops}</option>
              {outdoorStops.map(place => <option key={place} value={place}>
                {text[place]}{visited.includes(place) ? " · " + text.visited : ""}
              </option>)}
            </select>
          </div>
          <div className={styles.stopActions}>
            {selected && selected !== current && <Link scroll={false}
              href={localizePath("/campus/map/walk", locale) + "?from=" + selected}
              onClick={() => {
                if (selected === from) {
                  controls.current?.reset();
                  if (canvasRef.current) revealScene(canvasRef.current);
                }
              }}>
              {text[selected]} · {text.startHere}
            </Link>}
            {reference && <a href={referenceView(reference)} target="_blank" rel="noreferrer">
              {text[reference]} · {text.viewPlace}
            </a>}
          </div>
        </div>
      </section>
      <div className={styles.footer}>
        <p id="walk-instructions">
          <span className={styles.touchInstructions}>{text.touchInstructions}</span>
          <span className={styles.keyboardInstructions}>{text.keyboardInstructions}</span>
        </p>
        <Button variant="ghost" disabled={!ready} onClick={() => {
          setSelected(from ?? null);
          controls.current?.reset();
          canvasRef.current?.focus({ preventScroll: true });
          if (canvasRef.current) revealScene(canvasRef.current);
        }}>
          <Icon name="rotate-ccw" size={16} />{text.reset}
        </Button>
      </div>
      {ready && <details className={styles.alternative}>
        <summary>{text.stepControls}</summary>
        <div className={styles.stepControls}>{directions.map(action => <Button key={action} variant="secondary"
          onClick={() => controls.current?.step(action)}>{text[action]}</Button>)}</div>
      </details>}
      <p className={styles.note}>{text.disclaimer}</p>
      <a className={styles.source} href="https://www.openstreetmap.org/copyright">
        © OpenStreetMap contributors · ODbL
      </a>
      <details className={styles.alternative}>
        <summary>{text.sources}</summary>
        <p className={styles.stopActions}>
          <a href="https://map.naver.com/p/search/삼육대학교%20정문?c=15.00,0,0,0,adh&p=DEbg5ddey5SIU4MZkFpkiA,-79,10,80,Float" target="_blank" rel="noreferrer">{text.actualGate}</a>
          <a href={referenceView("practice")} target="_blank" rel="noreferrer">{text.practiceVr}</a>
          <a href={referenceView("eastGate")} target="_blank" rel="noreferrer">{text.eastView}</a>
          <a href="https://www.syu.ac.kr/about-sahmyook/college-guide/vr-campus-tour/" target="_blank" rel="noreferrer">{text.campusVr}</a>
        </p>
        <ul className={styles.sources}>
          <li>
            <a className={styles.source} href="https://docs.overturemaps.org/attribution/#buildings">© Overture Maps Foundation</a>
          </li>
          <li>
            <a className={styles.source} href="https://zenodo.org/records/8174931">East Asian Buildings · Qian Shi et al.</a>
            <a className={styles.source} href="https://creativecommons.org/licenses/by/4.0/">CC BY 4.0</a>
          </li>
          <li>
            <a className={styles.source} href="https://registry.opendata.aws/terrain-tiles/">Mapzen Terrain Tiles · USGS</a>
          </li>
        </ul>
      </details>
      {ready && visited.map(place => {
        const buildingId = directories[place];
        return buildingId && <LandmarkDirectory key={place} place={place} buildingId={buildingId} />;
      })}
    </div>
  );
}
