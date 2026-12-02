"use client";

import { useEffect, useRef } from "react";
import {
  FACE_AT,
  RESTING_SHAPE,
  STILL,
  VIEW_BOX,
  shapeCharacter,
} from "./character-rig";
import { reportStep } from "./character-steps";

// Far clicks and held keys are walked at full pace; the nearest clicks at a shuffle.
const WALK_SPEED_PX_PER_S = 300;
const SHUFFLE_SPEED_PX_PER_S = 90;
const SHUFFLE_WITHIN_PX = 30;
const FULL_PACE_BEYOND_PX = 320;
const SLOWEST_APPROACH_PX_PER_S = 50;
const SLOWING_TIME_S = 0.22;
// Steps get smaller and quicker as the pace drops.
const STEP_SIZE = { shuffle: 0.4, stride: 1 };
const STEP_RAD_PER_S = { shuffle: 20, stride: 12 };
const EDGE_MARGIN_PX = 16;
const GAZE_FULL_AT_PX = 180;

// Sway is how far the top of the head trails the feet, in viewBox units.
const SWAY_STIFFNESS = 140;
const SWAY_DAMPING = 9;
const SWAY_PER_PX_PER_S = 0.6;
const SWAY_LIMIT = 14;
const LEAN = 5;

type Direction = "up" | "down" | "left" | "right";

const KEY_TO_DIRECTION: Record<string, Direction> = {
  KeyW: "up",
  KeyA: "left",
  KeyS: "down",
  KeyD: "right",
};

const clamp = (value: number, min: number, max: number) =>
  Math.min(Math.max(value, min), max);

const mix = (from: number, to: number, t: number) => from + (to - from) * t;

export function Character() {
  const homeRef = useRef<HTMLDivElement>(null);
  const moverRef = useRef<HTMLDivElement>(null);
  const spriteRef = useRef<SVGSVGElement>(null);

  useEffect(() => {
    const home = homeRef.current;
    const mover = moverRef.current;
    const sprite = spriteRef.current;
    const outline = sprite?.querySelector("path");
    if (!home || !mover || !sprite || !outline) return;
    const eyes = Array.from(sprite.querySelectorAll("circle"));

    const reduceMotion = window.matchMedia(
      "(prefers-reduced-motion: reduce)"
    ).matches;
    const held = new Set<Direction>();

    // x, y and destination are offsets from the character's resting spot in the layout.
    let x = 0;
    let y = 0;
    let destination: { x: number; y: number } | null = null;
    let pointer: { x: number; y: number } | null = null;
    let walkingToward = 1;
    let gazeX = 1;
    let gazeY = 0;
    let gait = 0;
    let stride = 0;
    let sideways = 0;
    let calm = 0;
    let lastVx = 0;
    let lastVy = 0;
    let swayX = 0;
    let swayY = 0;
    let swayVx = 0;
    let swayVy = 0;
    let cruise = WALK_SPEED_PX_PER_S;
    let frame = 0;
    let lastTime = 0;

    const draw = (shape: typeof RESTING_SHAPE) => {
      outline.setAttribute("d", shape.outline);
      eyes.forEach((eye, i) => {
        eye.setAttribute("cx", shape.eyes[i].x.toFixed(2));
        eye.setAttribute("cy", shape.eyes[i].y.toFixed(2));
        eye.setAttribute("r", shape.eyes[i].r.toFixed(2));
      });
    };

    const tick = (now: number) => {
      const dt = lastTime
        ? clamp((now - lastTime) / 1000, 0.001, 0.05)
        : 1 / 60;
      lastTime = now;

      const rest = home.getBoundingClientRect();
      const viewport = document.documentElement;
      const minX = EDGE_MARGIN_PX - rest.left;
      const maxX = viewport.clientWidth - EDGE_MARGIN_PX - rest.right;
      const minY = EDGE_MARGIN_PX - rest.top;
      const maxY = viewport.clientHeight - EDGE_MARGIN_PX - rest.bottom;

      const fromX = x;
      const fromY = y;
      const keyX = Number(held.has("right")) - Number(held.has("left"));
      const keyY = Number(held.has("down")) - Number(held.has("up"));
      let vx = 0;
      let vy = 0;

      if (keyX || keyY) {
        destination = null;
        const length = Math.hypot(keyX, keyY);
        vx = (keyX / length) * WALK_SPEED_PX_PER_S;
        vy = (keyY / length) * WALK_SPEED_PX_PER_S;
      } else if (destination) {
        const dx = clamp(destination.x, minX, maxX) - x;
        const dy = clamp(destination.y, minY, maxY) - y;
        const distance = Math.hypot(dx, dy);
        const speed = Math.max(
          Math.min(SLOWEST_APPROACH_PX_PER_S, cruise),
          cruise * Math.min(1, distance / (cruise * SLOWING_TIME_S))
        );
        if (speed * dt >= distance) {
          x += dx;
          y += dy;
          destination = null;
        } else {
          vx = (dx / distance) * speed;
          vy = (dy / distance) * speed;
        }
      }

      x = clamp(x + vx * dt, minX, maxX);
      y = clamp(y + vy * dt, minY, maxY);

      const movedVx = (x - fromX) / dt;
      const movedVy = (y - fromY) / dt;
      const speed = Math.hypot(movedVx, movedVy);
      const pace = clamp(
        (speed - SHUFFLE_SPEED_PX_PER_S) /
          (WALK_SPEED_PX_PER_S - SHUFFLE_SPEED_PX_PER_S),
        0,
        1
      );
      const stepSize =
        speed > 0 ? mix(STEP_SIZE.shuffle, STEP_SIZE.stride, pace) : 0;

      // The eyes watch the pointer; until one shows up they look the way the character walks.
      if (Math.abs(vx) > 1) walkingToward = vx < 0 ? -1 : 1;
      let gazeGoalX = walkingToward;
      let gazeGoalY = 0;
      if (pointer) {
        const lookX = pointer.x - (rest.left + x + rest.width * FACE_AT.x);
        const lookY = pointer.y - (rest.top + y + rest.height * FACE_AT.y);
        const distance = Math.hypot(lookX, lookY);
        const pull = Math.min(1, distance / GAZE_FULL_AT_PX) / (distance || 1);
        gazeGoalX = lookX * pull;
        gazeGoalY = lookY * pull;
      }
      const glance = reduceMotion ? 1 : Math.min(1, dt * 12);
      gazeX += (gazeGoalX - gazeX) * glance;
      gazeY += (gazeGoalY - gazeY) * glance;
      gait += (stepSize - gait) * Math.min(1, dt * (stepSize > gait ? 20 : 10));
      calm += ((speed > 0 ? 0 : 1) - calm) * Math.min(1, dt * 3);
      if (speed > 0) {
        stride +=
          dt * mix(STEP_RAD_PER_S.shuffle, STEP_RAD_PER_S.stride, pace);
        sideways += (movedVx / speed - sideways) * Math.min(1, dt * 8);
      }

      // Every change of pace kicks the sway the opposite way, so the body trails and then catches up.
      swayVx -= (movedVx - lastVx) * SWAY_PER_PX_PER_S;
      swayVy -= (movedVy - lastVy) * SWAY_PER_PX_PER_S;
      lastVx = movedVx;
      lastVy = movedVy;
      const lean = (movedVx / WALK_SPEED_PX_PER_S) * LEAN;
      swayVx +=
        (SWAY_STIFFNESS * (lean - swayX) - SWAY_DAMPING * swayVx) * dt;
      swayVy += (-SWAY_STIFFNESS * swayY - SWAY_DAMPING * swayVy) * dt;
      swayX += swayVx * dt;
      swayY += swayVy * dt;
      const reach = Math.hypot(swayX, swayY);
      if (reach > SWAY_LIMIT) {
        swayX *= SWAY_LIMIT / reach;
        swayY *= SWAY_LIMIT / reach;
      }

      mover.style.transform = `translate3d(${x}px, ${y}px, 0)`;

      if (reduceMotion) {
        draw(shapeCharacter({ ...STILL, gazeX, gazeY }));
        frame = vx === 0 && vy === 0 ? 0 : requestAnimationFrame(tick);
        return;
      }

      reportStep({
        x: rest.left + x + rest.width / 2,
        y: rest.top + y + rest.height / 2,
        dt,
      });
      draw(
        shapeCharacter({
          stride,
          gait,
          sideways,
          swayX,
          swayY,
          gazeX,
          gazeY,
          calm,
          seconds: now / 1000,
        })
      );
      frame = requestAnimationFrame(tick);
    };

    const wake = () => {
      if (frame) return;
      lastTime = 0;
      frame = requestAnimationFrame(tick);
    };

    const onKeyDown = (event: KeyboardEvent) => {
      const direction = KEY_TO_DIRECTION[event.code];
      if (!direction || event.metaKey || event.ctrlKey || event.altKey) return;
      held.add(direction);
      wake();
    };

    const onKeyUp = (event: KeyboardEvent) => {
      const direction = KEY_TO_DIRECTION[event.code];
      if (direction) held.delete(direction);
    };

    const onBlur = () => held.clear();

    const watchPointer = (event: PointerEvent) => {
      pointer = { x: event.clientX, y: event.clientY };
      if (reduceMotion) wake();
    };

    const onPointerDown = (event: PointerEvent) => {
      watchPointer(event);
      if (event.button !== 0) return;
      const rest = home.getBoundingClientRect();
      destination = {
        x: event.clientX - (rest.left + rest.width / 2),
        y: event.clientY - (rest.top + rest.height / 2),
      };
      const trip = Math.hypot(destination.x - x, destination.y - y);
      cruise = mix(
        SHUFFLE_SPEED_PX_PER_S,
        WALK_SPEED_PX_PER_S,
        clamp(
          (trip - SHUFFLE_WITHIN_PX) /
            (FULL_PACE_BEYOND_PX - SHUFFLE_WITHIN_PX),
          0,
          1
        )
      );
      wake();
    };

    window.addEventListener("keydown", onKeyDown);
    window.addEventListener("keyup", onKeyUp);
    window.addEventListener("blur", onBlur);
    window.addEventListener("pointermove", watchPointer);
    window.addEventListener("pointerdown", onPointerDown);
    window.addEventListener("resize", wake);
    if (!reduceMotion) wake();

    return () => {
      window.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("keyup", onKeyUp);
      window.removeEventListener("blur", onBlur);
      window.removeEventListener("pointermove", watchPointer);
      window.removeEventListener("pointerdown", onPointerDown);
      window.removeEventListener("resize", wake);
      cancelAnimationFrame(frame);
      mover.style.transform = "";
      draw(RESTING_SHAPE);
    };
  }, []);

  return (
    <div ref={homeRef} className="relative h-[100px] w-[86px]">
      <div
        ref={moverRef}
        className="absolute inset-0 z-10 will-change-transform"
      >
        <svg
          ref={spriteRef}
          role="img"
          aria-label="Ren Logo"
          viewBox={VIEW_BOX}
          className="h-full w-full overflow-visible"
        >
          <path className="fill-foreground" d={RESTING_SHAPE.outline} />
          {RESTING_SHAPE.eyes.map((eye, i) => (
            <circle
              key={i}
              className="fill-background"
              cx={eye.x.toFixed(2)}
              cy={eye.y.toFixed(2)}
              r={eye.r.toFixed(2)}
            />
          ))}
        </svg>
      </div>
    </div>
  );
}
