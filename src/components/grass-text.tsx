"use client";

import { Fragment, useEffect, useRef, useState } from "react";
import { type Step, followCharacter } from "./character-steps";

// Rows lower on the screen are closer, so each is set this many times the size of the row above it.
const ROW_GROWTH = 1.08;

// The body's outline in px at its drawn size, measured from the middle of its box: a narrow trunk with wide arms.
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

// Fills each row with the words that fit, given that every row down is set larger and so holds less.
// Widths are at the first row's size. Returns the word each row starts with.
function breakIntoRows(
  wordWidths: number[],
  spaceWidth: number,
  available: number
) {
  const starts = [0];
  let rowWidth = 0;
  wordWidths.forEach((wordWidth, i) => {
    const size = ROW_GROWTH ** (starts.length - 1);
    const widened =
      rowWidth === 0 ? wordWidth : rowWidth + spaceWidth + wordWidth;
    if (rowWidth > 0 && widened * size > available) {
      starts.push(i);
      rowWidth = wordWidth;
    } else {
      rowWidth = widened;
    }
  });
  return starts;
}

export function GrassText({ text }: { text: string }) {
  const rootRef = useRef<HTMLParagraphElement>(null);
  const spaceRef = useRef<HTMLSpanElement>(null);
  const words = text.split(" ");
  // The word each row starts with. Until the words have been measured the browser wraps them itself.
  const [rowStarts, setRowStarts] = useState<number[] | null>(null);
  const rows = rowStarts?.join();

  useEffect(() => {
    const root = rootRef.current;
    const space = spaceRef.current;
    if (!root || !space) return;
    let fittedFor = "";

    const fit = () => {
      const fontSize = parseFloat(getComputedStyle(root).fontSize);
      // Rows only need refitting when the room, the type size or the loaded fonts change.
      const fitting = `${root.clientWidth} ${fontSize} ${document.fonts.status}`;
      if (fitting === fittedFor) return;
      fittedFor = fitting;

      // Words already sit in rows of different sizes, so each is measured back at the first row's size.
      const wordWidths = Array.from(
        root.querySelectorAll<HTMLElement>("[data-word]"),
        (word) =>
          (word.getBoundingClientRect().width * fontSize) /
          parseFloat(getComputedStyle(word).fontSize)
      );
      const starts = breakIntoRows(
        wordWidths,
        space.getBoundingClientRect().width,
        root.clientWidth
      );
      setRowStarts((current) =>
        current?.join() === starts.join() ? current : starts
      );
    };

    fit();
    const resizes = new ResizeObserver(fit);
    resizes.observe(root);
    document.fonts.ready.then(fit);
    return () => resizes.disconnect();
  }, [text]);

  // The letters are different elements whenever the rows change, so this starts over with them.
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

    const sway = ({ x, y, size, dt }: Step) => {
      const origin = root.getBoundingClientRect();
      const bodyX = x - origin.left;
      const bodyY = y - origin.top;

      for (const blade of blades) {
        const dx = blade.x - bodyX;
        const room = roomNeeded((blade.y - bodyY) / size) * size;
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
  }, [rows]);

  const renderWords = (from: number, to: number) =>
    words.slice(from, to).map((word, w) => (
      <Fragment key={w}>
        {w > 0 && " "}
        <span data-word className="inline-block whitespace-nowrap">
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
    ));

  return (
    <p ref={rootRef} className="relative">
      <span className="sr-only">{text}</span>
      <span
        ref={spaceRef}
        aria-hidden
        className="invisible absolute whitespace-pre"
      >
        {" "}
      </span>
      <span aria-hidden>
        {rowStarts
          ? rowStarts.map((from, r) => (
              <span
                key={r}
                className="flex justify-center"
                style={{ fontSize: `${ROW_GROWTH ** r}em` }}
              >
                <span className="whitespace-nowrap">
                  {renderWords(from, rowStarts[r + 1] ?? words.length)}
                </span>
              </span>
            ))
          : renderWords(0, words.length)}
      </span>
    </p>
  );
}
