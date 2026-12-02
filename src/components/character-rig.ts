type Point = { x: number; y: number };

type RigPoint = Point & {
  side: 0 | 1;
  leg: number;
  // How much of the arm's bending the point takes on: 0 on the body, 1 once clear of the shoulder.
  arm: number;
  // Where the point sits on its arm: how far from the shoulder toward the hand, and how far off to the side of that line.
  along: number;
  across: number;
  sway: number;
};

// The line down the middle of a bent arm, from shoulder to hand: where it runs and how far it has curled round by there.
type Spine = (Point & { curl: number })[];

type Pose = {
  legSwing: number[];
  legLift: number[];
  arms: Spine[];
  roll: number;
  bob: number;
  stretch: number;
  swayX: number;
  swayY: number;
};

export type Motion = {
  stride: number;
  // How big the steps are: 0 standing, 1 a full stride.
  gait: number;
  // -1 walking left, 1 walking right, 0 straight up or down.
  sideways: number;
  swayX: number;
  swayY: number;
  // Where the eyes point, inside the unit circle: x runs -1 left to 1 right, y runs -1 up to 1 down.
  gazeX: number;
  gazeY: number;
  // 0 facing us, 1 turned right round by its right side, -1 right round by its left.
  turned: number;
  // 0 walking, 1 standing still.
  calm: number;
  seconds: number;
};

// How far an arm has curled round by the time it reaches the hand, in radians, and how fast that is changing.
// The hand keeps a curl of its own, which the arm takes on more and more of from shoulder to hand.
export type ArmSwing = {
  arm: number;
  armSpeed: number;
  hand: number;
  handSpeed: number;
};

const OUTLINE =
  "M61.752 0.155865C60.9441 0.258188 59.8864 0.441292 59.4017 0.563003C58.917 0.684715 57.6375 0.83874 56.5582 0.905519C47.5096 1.46022 39.9615 13.6261 38.5968 25.5V25.5C37.7558 32.8241 41.6404 39.7467 48.1142 43.2736C49.4014 43.9748 50.6174 44.686 51.5968 45.5C53.4882 47.0719 50.1353 49.9229 49.5968 51C46.8104 55.918 37.2514 64.9203 32.2472 68.2496C30.7877 69.2211 21.626 73.9453 7.70782 80.9054C1.43699 84.0408 -0.733352 88.2049 0.643171 94.4563C2.3956 102.411 8.29806 105.38 21.2522 104.823C28.1952 104.525 32.2138 102.862 39.607 97.2266C40.8445 96.2831 40.8273 96.1118 39.985 101.133C39.2634 105.428 38.8207 109.581 38.5029 115.03C38.378 117.176 38.1389 119.448 37.9709 120.078C37.5745 121.569 37.5626 125.226 37.9709 127.5C38.1507 128.504 38.3952 130.863 38.5029 131.5C38.6117 132.137 39.1481 136.575 39.607 137.5C45.3446 149.097 61.6863 143.342 60.0835 130.5C59.9101 129.115 59.9877 122.387 60.0835 120.33L60.1242 119.457C60.1824 118.204 61.2071 117.215 62.4607 117.2V117.2C63.9137 117.183 65.2547 117.03 66.2973 116.762V116.762C67.1409 116.546 67.9787 117.132 68.0635 117.999L68.151 118.892C69.3508 131.143 72.0123 140.24 75.2705 143.227C78.3704 146.068 80.6689 147.066 84.1533 147.08C88.0308 147.095 88.6405 146.759 90.6019 143.522V143.522C91.6032 141.871 92.1343 139.978 92.1378 138.047L92.1399 136.857C92.1443 134.359 92.0559 132.481 91.9181 132.123C91.2772 130.465 90.8841 127.342 90.8841 123.899C90.8841 121.567 90.7753 119.851 90.562 118.804C90.0536 116.317 88.5701 108.372 88.9999 106.5C89.1834 105.703 88.8738 99.8867 88.9941 99.0355C88.9977 99.0094 88.9999 98.9867 88.9999 98.9603V98.9603C88.9999 98.5954 89.4352 98.4063 89.7019 98.6553L96.4999 105C100.405 107.972 105.301 108.815 110.597 109C116.65 109.212 120.019 108.491 125 103C130.598 96.8283 121.662 88.1758 114.105 84.2379C111.599 82.9325 109.731 81.3664 100.741 73.0308C94.1503 66.9197 91.2911 63.6415 85.8973 55.516C84.3601 53.2003 82.8049 50.885 81.3776 48.5V48.5C80.6409 47.2689 79.6564 44.2735 81.3776 43.4065C88.4304 39.8553 92.7916 34.4817 93.7707 28.1355C95.9862 13.7865 89.1284 3.49269 75.4159 0.579159C73.0453 0.0761574 64.4942 -0.188805 61.752 0.155865Z";

const VIEW = { width: 127, height: 148 };
// Room around the character's box for the body to lean, stretch and swing into.
// Safari cuts off whatever an SVG paints outside its own element once it is moving.
const ROOM = 32;
export const VIEW_BOX = `${-ROOM} ${-ROOM} ${VIEW.width + 2 * ROOM} ${VIEW.height + 2 * ROOM}`;
// The same room, as a fraction of the character's box.
export const ROOM_AT: Point = {
  x: ROOM / VIEW.width,
  y: ROOM / VIEW.height,
};

const FACE: Point = { x: 66.2, y: 24 };
// Where the face sits, as a fraction of the character's box.
export const FACE_AT: Point = {
  x: FACE.x / VIEW.width,
  y: FACE.y / VIEW.height,
};
// The eyes ride on the head as if it were a ball: turning it slides them across the face and out of sight round the back.
const HEAD_RADIUS = 28;
const EYE_RADIUS = 5.625;
const EYE_LEVEL = 24.625;
const EYE_APART_RAD = 0.34;
// How far the head turns to look fully left or right.
const GLANCE_RAD = 0.32;
// An eye sits a little higher as it rounds the side of the head.
const EYE_SIDE_RISE = 5.4;
// How far the eyes move up or down the face to look up or down.
const EYE_RISE = 7;

// How the body departs from the drawn outline: arms hang lower and larger, legs are shorter.
const ARM_LOWER_RAD = 0.14;
const ARM_GROWTH = 0.12;
const LEG_SHORTEN = 0.28;
// Where each arm leaves the body and where its fingertips end, as x in the drawn outline.
const ARM_SPANS = [
  { from: 40, to: 0 },
  { from: 90, to: 127 },
];
// The arm has all of its lowered, larger shape by this far out along it.
const ARM_RESHAPED_BY = 0.7;
// The arm joins the body along a wide base, which stays put; by this far out it bends freely.
const ARM_FREE_BY = 0.4;

// Joints are in viewBox units, listed left then right.
const HIP_Y = 117;
const DRAWN_GROUND_Y = 147;
const GROUND_Y = HIP_Y + (DRAWN_GROUND_Y - HIP_Y) * (1 - LEG_SHORTEN);
const PELVIS: Point = { x: 64, y: 118 };
const HIPS: Point[] = [
  { x: 49, y: HIP_Y },
  { x: 80, y: HIP_Y },
];
const SHOULDERS: Point[] = [
  { x: 44, y: 74 },
  { x: 86, y: 74 },
];

// All measured at a full stride.
const LEG_SWING_RAD = 0.48;
const LEG_LIFT = 0.42;
const LEG_LIFT_BULGE = 0.4;
const ROLL_RAD = 0.084;
const BOB = 4.2;
const STRETCH = 0.049;
const ARM_SWING_RAD = 0.22;
const ARM_DROOP_RAD = 0.1;
const ARM_FLOP = 1.1;
// The arm is a spring pulled toward the curl the walk would give it, and the hand a spring pulled
// toward the arm: a swing overshoots, wobbles, and runs down the arm to the fingertips.
const ARM_SPRING = { stiffness: 280, damping: 9 };
const HAND_SPRING = { stiffness: 500, damping: 14 };
// An arm gives less and less as it nears these curls. Inward it soon comes up against the body.
const ARM_CURL_LIMIT_RAD = { inward: 0.35, outward: 0.8 };
// The bent arm is worked out at this many places along its length.
const ARM_PIECES = 16;
// Short steps still pick the feet up, so a shuffle reads as stepping and not sliding.
const SHORT_STEP_PICKUP = 0.36;

const BREATH_PERIOD_S = 3.6;
const BREATH_STRETCH = 0.015;
const BREATH_ARM_RAD = 0.035;
const SHIFT_PERIOD_S = 5.3;
const SHIFT_ROLL_RAD = 0.015;
const SHIFT_SWAY = 1.8;

const clamp = (value: number, min: number, max: number) =>
  Math.min(Math.max(value, min), max);

const clamp01 = (value: number) => clamp(value, 0, 1);

const mix = (from: number, to: number, t: number) => from + (to - from) * t;

const smoothstep = (from: number, to: number, value: number) => {
  const t = clamp01((value - from) / (to - from));
  return t * t * (3 - 2 * t);
};

const turn = (x: number, y: number, angle: number): Point => {
  const cos = Math.cos(angle);
  const sin = Math.sin(angle);
  return { x: x * cos - y * sin, y: x * sin + y * cos };
};

// Every segment becomes a cubic so the whole outline bends the same way.
function toCubicPoints(d: string): Point[] {
  const tokens = d.match(/[MCLVZ]|-?[\d.]+/g) ?? [];
  const points: Point[] = [];
  let at: Point = { x: 0, y: 0 };
  let i = 0;
  const read = () => Number(tokens[i++]);

  while (i < tokens.length) {
    const command = tokens[i++];
    if (command === "M") {
      at = { x: read(), y: read() };
      points.push(at);
    } else if (command === "C") {
      const c1 = { x: read(), y: read() };
      const c2 = { x: read(), y: read() };
      at = { x: read(), y: read() };
      points.push(c1, c2, at);
    } else if (command === "L" || command === "V") {
      const from = at;
      const to = { x: command === "L" ? read() : from.x, y: read() };
      if (to.x === from.x && to.y === from.y) continue;
      const along = (t: number) => ({
        x: from.x + (to.x - from.x) * t,
        y: from.y + (to.y - from.y) * t,
      });
      at = to;
      points.push(along(1 / 3), along(2 / 3), at);
    }
  }
  return points;
}

// A curve bends as one stiff piece, so where the body flexes across a long curve the bend
// would gather into a corner at its end. Short pieces spread it along the limb instead.
const LONGEST_PIECE = 5;

function cutShort(points: Point[]): Point[] {
  const between = (from: Point, to: Point, t: number) => ({
    x: mix(from.x, to.x, t),
    y: mix(from.y, to.y, t),
  });
  const short = [points[0]];
  for (let i = 1; i < points.length; i += 3) {
    let [a, b, c] = [points[i - 1], points[i], points[i + 1]];
    const d = points[i + 2];
    const length =
      Math.hypot(b.x - a.x, b.y - a.y) +
      Math.hypot(c.x - b.x, c.y - b.y) +
      Math.hypot(d.x - c.x, d.y - c.y);
    for (let left = Math.ceil(length / LONGEST_PIECE); left > 1; left--) {
      // Splits the first of the remaining equal pieces off the front of the curve.
      const t = 1 / left;
      const ab = between(a, b, t);
      const bc = between(b, c, t);
      const cd = between(c, d, t);
      const abc = between(ab, bc, t);
      const bcd = between(bc, cd, t);
      const cut = between(abc, bcd, t);
      short.push(ab, abc, cut);
      [a, b, c] = [cut, bcd, cd];
    }
    short.push(b, c, d);
  }
  return short;
}

// Moves a point of the drawn outline to where the body has it at rest.
function reshape(point: Point) {
  const side: 0 | 1 = point.x < PELVIS.x ? 0 : 1;
  const span = ARM_SPANS[side];
  const inArmBand = point.y > 48 && point.y < 112;
  // How far out along its arm the point is: 0 on the body, 1 at the fingertips.
  const out = inArmBand
    ? clamp01((point.x - span.from) / (span.to - span.from))
    : 0;

  const shoulder = SHOULDERS[side];
  const reshaped = smoothstep(0, ARM_RESHAPED_BY, out);
  const reach = 1 + ARM_GROWTH * reshaped;
  const lowered = turn(
    (point.x - shoulder.x) * reach,
    (point.y - shoulder.y) * reach,
    (side === 0 ? -1 : 1) * ARM_LOWER_RAD * reshaped
  );
  const x = shoulder.x + lowered.x;
  const y =
    point.y > HIP_Y
      ? HIP_Y + (point.y - HIP_Y) * (1 - LEG_SHORTEN)
      : shoulder.y + lowered.y;

  return { x, y, side, out };
}

// Each arm runs in a straight line from its shoulder to the middle of its hand.
const ARMS = [
  { x: 10, y: 93 },
  { x: 116, y: 97 },
].map((drawnHand, i) => {
  const hand = reshape(drawnHand);
  const dx = hand.x - SHOULDERS[i].x;
  const dy = hand.y - SHOULDERS[i].y;
  const length = Math.hypot(dx, dy);
  return { dirX: dx / length, dirY: dy / length, length };
});

function rig(point: Point): RigPoint {
  const { x, y, side, out } = reshape(point);
  const { dirX, dirY } = ARMS[side];
  const fromShoulderX = x - SHOULDERS[side].x;
  const fromShoulderY = y - SHOULDERS[side].y;

  return {
    x,
    y,
    side,
    leg: smoothstep(118, 134, point.y),
    arm: smoothstep(0, ARM_FREE_BY, out),
    along: fromShoulderX * dirX + fromShoulderY * dirY,
    across: fromShoulderY * dirX - fromShoulderX * dirY,
    sway: clamp01((GROUND_Y - y) / GROUND_Y) ** 1.5,
  };
}

const OUTLINE_RIG = cutShort(toCubicPoints(OUTLINE)).map(rig);

// Bends an arm into an even curve that has curled round by `armCurl` at the hand, or by `handCurl`
// there when the hand is behind or ahead of the rest of the arm.
function bendArm(side: number, armCurl: number, handCurl: number): Spine {
  const { dirX, dirY, length } = ARMS[side];
  // A positive curl turns the right arm in toward the body and the left arm out from it.
  const limited = (angle: number) => {
    const inward = side === 0 ? angle < 0 : angle > 0;
    const limit = inward
      ? ARM_CURL_LIMIT_RAD.inward
      : ARM_CURL_LIMIT_RAD.outward;
    return limit * Math.tanh(angle / limit);
  };
  const curlAt = (t: number) =>
    mix(limited(armCurl), limited(handCurl), t) * t;
  const spine: Spine = [{ ...SHOULDERS[side], curl: 0 }];
  for (let piece = 1; piece <= ARM_PIECES; piece++) {
    const from = spine[piece - 1];
    const heading = turn(dirX, dirY, curlAt((piece - 0.5) / ARM_PIECES));
    spine.push({
      x: from.x + (heading.x * length) / ARM_PIECES,
      y: from.y + (heading.y * length) / ARM_PIECES,
      curl: curlAt(piece / ARM_PIECES),
    });
  }
  return spine;
}

function place(point: RigPoint, pose: Pose): Point {
  let { x, y } = point;

  if (point.leg > 0) {
    const hip = HIPS[point.side];
    const lift = pose.legLift[point.side] * point.leg;
    const leg = turn(
      (x - hip.x) * (1 + lift * LEG_LIFT_BULGE),
      (y - hip.y) * (1 - lift),
      -pose.legSwing[point.side] * point.leg
    );
    x = hip.x + leg.x;
    y = hip.y + leg.y;
  }

  if (point.arm > 0) {
    const { dirX, dirY, length } = ARMS[point.side];
    const spine = pose.arms[point.side];
    // The point keeps its place along the arm's middle line and its distance to the side of it,
    // so the arm stays as thick as it was however it curves.
    const onSpine = clamp(point.along, 0, length);
    const at = (onSpine / length) * ARM_PIECES;
    const piece = Math.min(Math.floor(at), ARM_PIECES - 1);
    const from = spine[piece];
    const to = spine[piece + 1];
    const heading = turn(dirX, dirY, mix(from.curl, to.curl, at - piece));
    // Past the middle of the hand the line runs straight on, which keeps the hand's shape.
    const past = point.along - onSpine;
    const bentX =
      mix(from.x, to.x, at - piece) + heading.x * past - heading.y * point.across;
    const bentY =
      mix(from.y, to.y, at - piece) + heading.y * past + heading.x * point.across;
    x = mix(x, bentX, point.arm);
    y = mix(y, bentY, point.arm);
  }

  // Feet stay planted while everything above the hips rocks and bobs.
  const upper = 1 - point.leg;
  const rolled = turn(x - PELVIS.x, y - PELVIS.y, pose.roll * upper);
  x = PELVIS.x + rolled.x;
  y = PELVIS.y + rolled.y + pose.bob * upper;

  x = PELVIS.x + (x - PELVIS.x) * (1 - pose.stretch * 0.6);
  y = GROUND_Y + (y - GROUND_Y) * (1 + pose.stretch);

  return {
    x: x + pose.swayX * point.sway,
    y: y + pose.swayY * point.sway,
  };
}

const format = (value: number) => value.toFixed(2);

// Long strides throw the body around; short steps leave it almost steady.
const heaveOf = ({ gait }: Motion) => gait * gait;

const breathOf = ({ seconds }: Motion) =>
  (seconds / BREATH_PERIOD_S) * 2 * Math.PI;

const shiftOf = ({ seconds }: Motion) =>
  (seconds / SHIFT_PERIOD_S) * 2 * Math.PI;

// Standing still, the body keeps shifting its weight from side to side.
const leanOf = (motion: Motion) =>
  motion.swayX + SHIFT_SWAY * motion.calm * Math.sin(shiftOf(motion) - 0.5);

// The curl the walk and the body's lean would hold each arm in if it had no spring to it.
function armPulls(motion: Motion) {
  const heave = heaveOf(motion);
  const leanX = leanOf(motion);
  const follow = -ARM_SWING_RAD * heave * Math.cos(motion.stride - 1);
  const droop =
    ARM_DROOP_RAD * heave * Math.cos(2 * motion.stride - 1) -
    BREATH_ARM_RAD * motion.calm * Math.sin(breathOf(motion) - 0.6);
  return ARMS.map(
    (arm, i) =>
      follow +
      (i === 0 ? -droop : droop) +
      (ARM_FLOP * (arm.dirX * motion.swayY - arm.dirY * leanX)) / arm.length
  );
}

export const hangingArms = (): ArmSwing[] =>
  ARMS.map(() => ({ arm: 0, armSpeed: 0, hand: 0, handSpeed: 0 }));

// Moves each arm on by dt seconds: the arm springs toward its pull, and the hand toward the arm.
export function swingArms(swings: ArmSwing[], motion: Motion, dt: number) {
  armPulls(motion).forEach((pull, i) => {
    const swing = swings[i];
    swing.armSpeed +=
      (ARM_SPRING.stiffness * (pull - swing.arm) -
        ARM_SPRING.damping * swing.armSpeed) *
      dt;
    swing.arm += swing.armSpeed * dt;
    swing.handSpeed +=
      (HAND_SPRING.stiffness * (swing.arm - swing.hand) -
        HAND_SPRING.damping * swing.handSpeed) *
      dt;
    swing.hand += swing.handSpeed * dt;
  });
}

// Without swings the arms are held exactly where the motion pulls them.
export function shapeCharacter(motion: Motion, swings?: ArmSwing[]) {
  const { stride, gait, sideways, swayY, gazeX, gazeY, turned, calm } = motion;
  const swing = Math.sin(stride);
  const rise = Math.cos(stride);
  const pickup = (gait * (1 + SHORT_STEP_PICKUP)) / (gait + SHORT_STEP_PICKUP);
  const heave = heaveOf(motion);
  const breath = breathOf(motion);
  const shift = shiftOf(motion);
  const leanX = leanOf(motion);

  const pose: Pose = {
    legSwing: [-swing, swing].map(
      (leg) => LEG_SWING_RAD * gait * sideways * leg
    ),
    legLift: [-rise, rise].map(
      (leg) => LEG_LIFT * pickup * Math.max(0, leg)
    ),
    arms: armPulls(motion).map((pull, i) =>
      bendArm(i, swings ? swings[i].arm : pull, swings ? swings[i].hand : pull)
    ),
    roll:
      -ROLL_RAD * heave * (1 - 0.4 * Math.abs(sideways)) * rise +
      SHIFT_ROLL_RAD * calm * Math.sin(shift),
    bob: -BOB * heave * rise * rise,
    stretch:
      STRETCH * heave * Math.cos(2 * stride - 0.6) +
      BREATH_STRETCH * calm * Math.sin(breath),
    swayX: leanX,
    swayY,
  };

  const [start, ...rest] = OUTLINE_RIG.map((point) => place(point, pose));
  let outline = `M${format(start.x)} ${format(start.y)}`;
  for (let i = 0; i < rest.length; i += 3) {
    outline += `C${rest
      .slice(i, i + 3)
      .map((point) => `${format(point.x)} ${format(point.y)}`)
      .join(" ")}`;
  }

  // The head turns a little to follow the gaze, and right round when the character walks away.
  const yaw = mix(
    gazeX * GLANCE_RAD,
    Math.sign(turned) * Math.PI,
    smoothstep(0, 1, Math.abs(turned))
  );
  const eyes = [-1, 1].map((side) => {
    const angle = yaw + side * EYE_APART_RAD;
    const facing = Math.max(0, Math.cos(angle));
    const center = place(
      rig({
        x: FACE.x + HEAD_RADIUS * Math.sin(angle),
        y: EYE_LEVEL - EYE_SIDE_RISE * (1 - facing) + gazeY * EYE_RISE,
      }),
      pose
    );
    return { ...center, r: EYE_RADIUS * facing };
  });

  return { outline: `${outline}Z`, eyes };
}

export const STILL: Motion = {
  stride: 0,
  gait: 0,
  sideways: 0,
  swayX: 0,
  swayY: 0,
  gazeX: 1,
  gazeY: 0,
  turned: 0,
  calm: 0,
  seconds: 0,
};

export const RESTING_SHAPE = shapeCharacter(STILL);
