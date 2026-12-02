"use client";

import { useEffect, useRef } from "react";
import {
  FACE_AT,
  RESTING_SHAPE,
  ROOM_AT,
  STILL,
  VIEW_BOX,
  hangingArms,
  shapeCharacter,
  swingArms,
} from "./character-rig";
import { reportStep } from "./character-steps";

// Speeds are for the character at its drawn size; far away it is smaller and covers less of the screen.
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
// The drawing is wider and taller than the character's box by the rig's room on every side.
const DRAWING_INSET = `${-ROOM_AT.y * 100}% ${-ROOM_AT.x * 100}%`;

// The screen is ground seen from the front: up is farther away, down is closer.
// The character is its drawn size where the layout puts it, and grows by this much per screen height walked down.
const GROWTH_PER_SCREEN = 0.7;
const SIZE_LIMITS = { min: 0.65, max: 1.5 };
// Walking up is walking away: the character turns its back once this much of its movement is upward.
const AWAY_ABOVE = 0.35;
const TURN_TIME_S = 0.4;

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
    // 0 facing us, 1 turned right round by its right side, -1 right round by its left.
    let turned = 0;
    let turnSide = 1;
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
    const arms = hangingArms();
    let cruise = WALK_SPEED_PX_PER_S;
    let frame = 0;
    let lastTime = 0;

    const sizeAt = (offsetY: number) =>
      clamp(
        1 +
          (GROWTH_PER_SCREEN * offsetY) /
            document.documentElement.clientHeight,
        SIZE_LIMITS.min,
        SIZE_LIMITS.max
      );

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
      const restX = rest.left + rest.width / 2;
      const restY = rest.top + rest.height / 2;
      // The character's box, at the size it has there, stays a margin inside the viewport.
      const top = EDGE_MARGIN_PX - restY;
      const bottom = viewport.clientHeight - EDGE_MARGIN_PX - restY;
      const minY = top + (rest.height / 2) * sizeAt(top);
      const maxY = bottom - (rest.height / 2) * sizeAt(bottom);
      const sidesAt = (offsetY: number) => {
        const reach = EDGE_MARGIN_PX + (rest.width / 2) * sizeAt(offsetY);
        return {
          min: reach - restX,
          max: viewport.clientWidth - reach - restX,
        };
      };

      const fromX = x;
      const fromY = y;
      const fromSize = sizeAt(y);
      const keyX = Number(held.has("right")) - Number(held.has("left"));
      const keyY = Number(held.has("down")) - Number(held.has("up"));
      let vx = 0;
      let vy = 0;

      if (keyX || keyY) {
        destination = null;
        const speed = (WALK_SPEED_PX_PER_S * fromSize) / Math.hypot(keyX, keyY);
        vx = keyX * speed;
        vy = keyY * speed;
      } else if (destination) {
        const goalY = clamp(destination.y, minY, maxY);
        const goalSides = sidesAt(goalY);
        const dx = clamp(destination.x, goalSides.min, goalSides.max) - x;
        const dy = goalY - y;
        const distance = Math.hypot(dx, dy);
        const speed =
          fromSize *
          Math.max(
            Math.min(SLOWEST_APPROACH_PX_PER_S, cruise),
            cruise *
              Math.min(1, distance / fromSize / (cruise * SLOWING_TIME_S))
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

      y = clamp(y + vy * dt, minY, maxY);
      const size = sizeAt(y);
      const sides = sidesAt(y);
      x = clamp(x + vx * dt, sides.min, sides.max);

      // The body's own motion is measured at its drawn size, so it walks the same near and far.
      const movedVx = (x - fromX) / dt / size;
      const movedVy = (y - fromY) / dt / size;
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
        const faceX = restX + x + (FACE_AT.x - 0.5) * rest.width * size;
        const faceY = restY + y + (FACE_AT.y - 0.5) * rest.height * size;
        const lookX = pointer.x - faceX;
        const lookY = pointer.y - faceY;
        const distance = Math.hypot(lookX, lookY);
        const pull = Math.min(1, distance / GAZE_FULL_AT_PX) / (distance || 1);
        gazeGoalX = lookX * pull;
        gazeGoalY = lookY * pull;
      }
      const glance = reduceMotion ? 1 : Math.min(1, dt * 12);
      gazeX += (gazeGoalX - gazeX) * glance;
      gazeY += (gazeGoalY - gazeY) * glance;

      // The head turns right round by whichever side the character is already heading or looking.
      const away = speed > 0 && -movedVy / speed > AWAY_ABOVE;
      if (away && turned === 0) {
        turnSide =
          Math.abs(movedVx) > 1 ? Math.sign(movedVx) : gazeX < 0 ? -1 : 1;
      }
      const turnStep = reduceMotion ? 1 : dt / TURN_TIME_S;
      turned += clamp((away ? turnSide : 0) - turned, -turnStep, turnStep);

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

      mover.style.transform = `translate3d(${x}px, ${y}px, 0) scale(${size})`;

      if (reduceMotion) {
        draw(shapeCharacter({ ...STILL, gazeX, gazeY, turned }));
        frame = vx === 0 && vy === 0 ? 0 : requestAnimationFrame(tick);
        return;
      }

      reportStep({ x: restX + x, y: restY + y, size, dt });
      const motion = {
        stride,
        gait,
        sideways,
        swayX,
        swayY,
        gazeX,
        gazeY,
        turned,
        calm,
        seconds: now / 1000,
      };
      swingArms(arms, motion, dt);
      draw(shapeCharacter(motion, arms));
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
      const trip =
        Math.hypot(destination.x - x, destination.y - y) / sizeAt(y);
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
        className="absolute z-10 will-change-transform"
        style={{ inset: DRAWING_INSET }}
      >
        <svg
          ref={spriteRef}
          role="img"
          aria-label="Ren Logo"
          viewBox={VIEW_BOX}
          className="block h-full w-full"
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
