import { useEffect, useRef, useState, type PointerEvent } from "react";
import { createRotation, wrap } from "../lib/dressRotation";

type Drag = { id: number; x: number; time: number; step: number; velocity: number };

export function useDressRotation() {
  const canvas = useRef<HTMLCanvasElement>(null);
  const drag = useRef<Drag | null>(null);
  const [index, setIndex] = useState(0);
  const [failed, setFailed] = useState(false);
  const motion = useRef({
    position: 0, target: 0, velocity: 0, frame: 0, draw: null as ((position: number) => void) | null,
  });

  useEffect(() => {
    const state = motion.current;
    const photo = new Image();
    photo.onload = () => {
      if (!canvas.current) return;
      state.draw = createRotation(canvas.current, photo);
      state.draw(state.position);
    };
    photo.onerror = () => setFailed(true);
    photo.src = "/assets/ao-dai-hoa-xam-360.png";
    return () => {
      photo.onload = photo.onerror = null;
      cancelAnimationFrame(state.frame);
      state.draw = null;
    };
  }, []);

  function paint(position: number) {
    const state = motion.current;
    if (Math.round(state.position) !== Math.round(position)) setIndex(wrap(Math.round(position)));
    state.position = position;
    state.draw?.(position);
  }

  function glide(target: number) {
    const state = motion.current;
    cancelAnimationFrame(state.frame);
    state.target = target;
    const distance = state.position - target;
    if (Math.abs(distance) < 0.001 || window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      state.velocity = 0;
      paint(target);
      return;
    }
    // A critically damped spring keeps its velocity across successive clicks.
    // Use elapsed time so the motion stays consistent at different refresh rates.
    const rate = 0.022 / Math.sqrt(Math.max(1, Math.abs(distance)));
    const slope = state.velocity + rate * distance;
    const begin = performance.now();
    function tick(now: number) {
      const t = Math.max(0, now - begin);
      const decay = Math.exp(-rate * t);
      const offset = (distance + slope * t) * decay;
      state.velocity = slope * decay - rate * offset;
      if (Math.abs(offset) < 0.002 && Math.abs(state.velocity) < 0.0001) {
        state.velocity = 0;
        paint(target);
        return;
      }
      paint(target + offset);
      state.frame = requestAnimationFrame(tick);
    }
    state.frame = requestAnimationFrame(tick);
  }

  function turn(direction: number) {
    if (!drag.current) glide(motion.current.target + direction);
  }

  function start(event: PointerEvent<HTMLDivElement>) {
    if (!event.isPrimary || event.button !== 0 || drag.current) return;
    event.currentTarget.setPointerCapture(event.pointerId);
    const state = motion.current;
    cancelAnimationFrame(state.frame);
    state.frame = 0;
    state.velocity = 0;
    state.target = state.position;
    drag.current = {
      id: event.pointerId, x: event.clientX, time: event.timeStamp,
      step: Math.min(90, event.currentTarget.clientWidth / 5), velocity: 0,
    };
  }

  function move(event: PointerEvent<HTMLDivElement>) {
    const grip = drag.current;
    if (!grip || grip.id !== event.pointerId) return;
    const state = motion.current;
    const delta = (grip.x - event.clientX) / grip.step;
    const dt = Math.max(1, event.timeStamp - grip.time);
    grip.velocity += (delta / dt - grip.velocity) * (1 - Math.exp(-dt / 42));
    grip.time = event.timeStamp;
    grip.x = event.clientX;
    state.target += delta;
    if (!state.frame) state.frame = requestAnimationFrame(() => {
      state.frame = 0;
      paint(state.target);
    });
  }

  function release(event: PointerEvent<HTMLDivElement>) {
    const grip = drag.current;
    if (!grip || grip.id !== event.pointerId) return;
    drag.current = null;
    const coast = event.type === "pointerup" && event.timeStamp - grip.time < 80
      ? Math.max(-2.5, Math.min(2.5, grip.velocity * 130)) : 0;
    motion.current.velocity = coast / 130;
    glide(Math.round(motion.current.target + coast));
  }

  return { canvas, index, failed, turn, start, move, release };
}
