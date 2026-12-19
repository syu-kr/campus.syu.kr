"use client";

import { useCallback, useEffect, useRef, type PointerEvent } from "react";
import styles from "./walk.module.css";

export function WalkJoystick({ label, onMove }: {
  label: string;
  onMove: (right: number, forward: number) => void;
}) {
  const stick = useRef<HTMLDivElement>(null);
  const touch = useRef<{ id: number; x: number; y: number; radius: number } | null>(null);

  const center = useCallback(() => {
    touch.current = null;
    stick.current?.style.removeProperty("--thumb-x");
    stick.current?.style.removeProperty("--thumb-y");
    onMove(0, 0);
  }, [onMove]);

  useEffect(() => {
    window.addEventListener("blur", center);
    document.addEventListener("visibilitychange", center);
    return () => {
      window.removeEventListener("blur", center);
      document.removeEventListener("visibilitychange", center);
      onMove(0, 0);
    };
  }, [center, onMove]);

  function move(event: PointerEvent<HTMLDivElement>) {
    const active = touch.current;
    if (!active || active.id !== event.pointerId) return;
    const dx = (event.clientX - active.x) / active.radius;
    const dy = (event.clientY - active.y) / active.radius;
    const length = Math.hypot(dx, dy);
    const scale = 1 / Math.max(1, length);
    event.currentTarget.style.setProperty("--thumb-x", dx * scale * active.radius + "px");
    event.currentTarget.style.setProperty("--thumb-y", dy * scale * active.radius + "px");
    const speed = length > 0.1 ? (Math.min(length, 1) - 0.1) / (0.9 * length) : 0;
    onMove(dx * speed, -dy * speed);
  }

  function release(event: PointerEvent<HTMLDivElement>) {
    if (event.pointerId === touch.current?.id) center();
  }

  return (
    <div ref={stick} role="group" aria-label={label} className={styles.joystick}
      onContextMenu={event => event.preventDefault()}
      onPointerDown={event => {
        if (touch.current || event.button !== 0) return;
        event.preventDefault();
        const box = event.currentTarget.getBoundingClientRect();
        touch.current = { id: event.pointerId, x: box.left + box.width / 2,
          y: box.top + box.height / 2, radius: box.width * 0.32 };
        event.currentTarget.setPointerCapture(event.pointerId);
        move(event);
      }}
      onPointerMove={move} onPointerUp={release} onPointerCancel={release} onLostPointerCapture={release}>
      <span className={styles.knob} />
    </div>
  );
}
