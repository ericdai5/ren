"use client";

import { Fragment, useEffect, useRef } from "react";
import { type Step, followCharacter } from "./character-steps";

// The body's outline in px, measured from the middle of its box: a narrow trunk with wide arms.
const TRUNK_HALF_WIDTH_PX = 20;
const ARM_REACH_PX = 27;
const ARM_LEVEL_PX = 6;
const ARM_HEIGHT_PX = 34;
const ROWS_TOUCHED_PX = { from: -66, fullFrom: -52, fullTo: 46, to: 60 };
const GAP_PX = 8;

// Letters make room over a stretch this many times wider than the room they give.
const SPREAD = 4;
const CENTER_SOFTNESS_PX = 6;
const TILT_DEG_PER_PX = 0.7;
const FLATTEN = 0.5;

type Blade = {
  element: HTMLElement;
  x: number;
  y: number;
  stiffness: number;
  damping: number;
  shift: number;
  shiftSpeed: number;
  press: number;
  pressSpeed: number;
  bent: boolean;
};

const variety = (seed: number) => {
  const wave = Math.sin(seed * 127.1) * 43758.5453;
  return wave - Math.floor(wave);
};

const clamp01 = (value: number) => Math.min(Math.max(value, 0), 1);

const smoothstep = (from: number, to: number, value: number) => {
  const t = clamp01((value - from) / (to - from));
  return t * t * (3 - 2 * t);
};

// How far a letter level with this part of the body has to move to clear it, in px.
function roomNeeded(dy: number) {
  const { from, fullFrom, fullTo, to } = ROWS_TOUCHED_PX;
  const beside = smoothstep(from, fullFrom, dy) * smoothstep(to, fullTo, dy);
  const arms =
    Math.max(0, 1 - ((dy - ARM_LEVEL_PX) / ARM_HEIGHT_PX) ** 2) ** 2;
  return beside * (TRUNK_HALF_WIDTH_PX + GAP_PX) + ARM_REACH_PX * arms;
}

export function GrassText({ text }: { text: string }) {
  const rootRef = useRef<HTMLParagraphElement>(null);

  useEffect(() => {
    const root = rootRef.current;
    if (!root) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

    const blades: Blade[] = Array.from(
      root.querySelectorAll<HTMLElement>("[data-blade]"),
      (element, i) => {
        const stiffness = 70 + 50 * variety(i);
        const springiness = 0.42 + 0.1 * variety(i + 0.5);
        return {
          element,
          x: 0,
          y: 0,
          stiffness,
          damping: 2 * springiness * Math.sqrt(stiffness),
          shift: 0,
          shiftSpeed: 0,
          press: 0,
          pressSpeed: 0,
          bent: false,
        };
      }
    );

    const measure = () => {
      for (const blade of blades) {
        const { offsetLeft, offsetTop, offsetWidth, offsetHeight } =
          blade.element;
        blade.x = offsetLeft + offsetWidth / 2;
        blade.y = offsetTop + offsetHeight / 2;
      }
    };

    const sway = ({ x, y, dt }: Step) => {
      const origin = root.getBoundingClientRect();
      const bodyX = x - origin.left;
      const bodyY = y - origin.top;

      for (const blade of blades) {
        const dx = blade.x - bodyX;
        const room = roomNeeded(blade.y - bodyY);
        const distance = Math.abs(dx);
        const give =
          distance < room * SPREAD
            ? room * (1 - distance / (room * SPREAD)) ** 1.5
            : 0;
        if (give === 0 && !blade.bent) continue;

        // Letters to either side are pushed away; letters right under the body are pressed flat.
        const shiftGoal = (give * dx) / Math.hypot(dx, CENTER_SOFTNESS_PX);
        const pressGoal = give > 0 ? clamp01(1 - distance / (room * 0.7)) : 0;
        blade.shiftSpeed +=
          (blade.stiffness * (shiftGoal - blade.shift) -
            blade.damping * blade.shiftSpeed) *
          dt;
        blade.shift += blade.shiftSpeed * dt;
        blade.pressSpeed +=
          (blade.stiffness * (pressGoal - blade.press) -
            blade.damping * blade.pressSpeed) *
          dt;
        blade.press += blade.pressSpeed * dt;

        const upright =
          give === 0 &&
          Math.abs(blade.shift) < 0.05 &&
          Math.abs(blade.shiftSpeed) < 0.5 &&
          Math.abs(blade.press) < 0.002 &&
          Math.abs(blade.pressSpeed) < 0.02;
        if (upright) {
          blade.shift = blade.shiftSpeed = blade.press = blade.pressSpeed = 0;
          blade.bent = false;
          blade.element.style.transform = "";
          continue;
        }

        blade.bent = true;
        const tilt = (blade.shift * TILT_DEG_PER_PX).toFixed(2);
        const height = (1 - blade.press * FLATTEN).toFixed(3);
        blade.element.style.transform = `translateX(${blade.shift.toFixed(2)}px) rotate(${tilt}deg) scaleY(${height})`;
      }
    };

    measure();
    const resizes = new ResizeObserver(measure);
    resizes.observe(root);
    document.fonts.ready.then(measure);
    const unfollow = followCharacter(sway);

    return () => {
      unfollow();
      resizes.disconnect();
      for (const blade of blades) blade.element.style.transform = "";
    };
  }, []);

  return (
    <p ref={rootRef} className="relative">
      <span className="sr-only">{text}</span>
      <span aria-hidden>
        {text.split(" ").map((word, w) => (
          <Fragment key={w}>
            {w > 0 && " "}
            <span className="inline-block whitespace-nowrap">
              {Array.from(word, (letter, l) => (
                <span
                  key={l}
                  data-blade
                  className="inline-block origin-[50%_85%]"
                >
                  {letter}
                </span>
              ))}
            </span>
          </Fragment>
        ))}
      </span>
    </p>
  );
}
