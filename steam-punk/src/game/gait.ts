/**
 * Procedural gait for the box people: walk, jog and run from one speed, with planted feet.
 *
 * The model and its numbers follow three-procedural-locomotion (MIT, (c) 2026 Pablo Mesquida,
 * github.com/PabloMesquida/three-procedural-locomotion), which tunes them against CMU motion capture.
 * That library drives skinned skeletons; this is a small re-derivation of its gait for our two-box
 * legs and arms, in the sagittal plane only.
 *
 * One cycle is a step of each foot. Each foot has its own phase (left 0, right 0.5); it is on the
 * ground for the first `duty` of its cycle and swings for the rest. Walking duty > 0.5 (double
 * support), running < 0.5 (flight). Walk turns into a jog above RUN_START and into a full run at
 * RUN_SPEED, gradually. During stance the foot moves back under the hip at exactly the body's speed,
 * so it stays put on the ground; the legs reach it by two-bone IK.
 */

const WALK_SPEED = 1.4, RUN_START = 1.9, RUN_TRANSITION = 0.8, JOG_SPEED = 3.2, RUN_SPEED = 6.5;
/** Steps per second (two steps per cycle). */
const STEP_F = 1.9, MIN_STEP_F = 1.4, JOG_STEP_F = 2.9, RUN_STEP_F = 3.3;
/** Longest step (m) walking, jogging and running: above this the cadence rises instead. */
const STEP_LEN = 0.85, JOG_STEP_LEN = 1.25, RUN_STEP_LEN = 1.9;
const DUTY = 0.61, JOG_DUTY = 0.36, RUN_DUTY = 0.3;

const clamp01 = (x: number): number => Math.min(1, Math.max(0, x));
const smooth = (x: number): number => { const t = clamp01(x); return t * t * (3 - 2 * t); };
const mix = (a: number, b: number, t: number): number => a + (b - a) * t;
const fract = (x: number): number => x - Math.floor(x);

/** 0 walking .. 1 running (any pace). */
export const runFactor = (v: number): number => smooth((v - RUN_START) / RUN_TRANSITION);
/** 0 jogging .. 1 full run. */
export const paceFactor = (v: number): number => smooth((v - JOG_SPEED) / (RUN_SPEED - JOG_SPEED));

/** Gait cycles per second at a speed (m/s). */
export function cycleRate(v: number): number {
  if (v <= 0.05) return 0;
  const walkF = (s: number): number => Math.max(MIN_STEP_F, STEP_F * Math.sqrt(Math.max(s, 0) / WALK_SPEED));
  const r = runFactor(v), p = paceFactor(v);
  const kJog = clamp01((v - RUN_START) / (JOG_SPEED - RUN_START));
  const jogF = mix(walkF(RUN_START), JOG_STEP_F, kJog);
  const runF = mix(jogF, RUN_STEP_F, p);
  const f = mix(walkF(v), runF, r);
  const maxStep = mix(STEP_LEN, mix(JOG_STEP_LEN, RUN_STEP_LEN, p), r);
  return Math.max(f, v / maxStep) / 2;
}

/** How fast `Char.anim` advances (radians of the gait cycle per second). */
export const strideRate = (v: number): number => cycleRate(v) * Math.PI * 2;

/** One frame's pose. Angles in radians; lengths in the body's model units (leg 0.82). */
export interface Pose {
  /** Thigh swing (+ forward) and knee bend (<= 0, the shin folding back), left then right. */
  hip: [number, number];
  knee: [number, number];
  /** Pelvis height change, sideways sway (+ right) and forward lean. */
  drop: number;
  sway: number;
  lean: number;
  /** Shoulders' counter-rotation against the hips. */
  twist: number;
  /** Arm swing (+ forward), elbow bend and how far the hands come in to the midline, left then right. */
  arm: [number, number];
  elbow: [number, number];
  inward: number;
  /** 0 walking .. 1 running. */
  run: number;
}

const THIGH = 0.4, SHIN = 0.42, LEG = THIGH + SHIN, HIP_Y = 0.82;

/** Two-bone IK in the leg's swing plane: the sole at (x forward, y up) from the hip. */
function legIK(x: number, y: number, out: Pose, i: number): void {
  // Out of reach at the ends of a stance: the heel lifts (or it lands on the heel) rather than the
  // foot sliding, so x is kept and the sole comes up.
  const far = LEG - 2e-3;
  x = Math.max(-far, Math.min(far, x));
  if (x * x + y * y > far * far) y = -Math.sqrt(far * far - x * x);
  const d = Math.min(Math.hypot(x, y), LEG - 1e-3);
  const c = (THIGH * THIGH + SHIN * SHIN - d * d) / (2 * THIGH * SHIN);
  const bend = Math.PI - Math.acos(Math.max(-1, Math.min(1, c)));
  const phi = Math.atan2(x, -y);
  out.hip[i] = phi + Math.atan2(SHIN * Math.sin(bend), THIGH + SHIN * Math.cos(bend));
  out.knee[i] = -bend;
}

/**
 * The pose at gait angle `anim` and speed `v` (m/s). `sx` is the body's forward scale (world metres per
 * model unit), so a planted foot moves back at exactly the ground speed. `calm` (0..1) shrinks the
 * swing for old people; `seed` varies the arms a little from person to person.
 */
export function gaitPose(out: Pose, anim: number, v: number, sx: number, calm: number, seed: number): Pose {
  const f = cycleRate(v);
  const go = smooth(v / 0.7);
  const r = runFactor(v), p = paceFactor(v);
  const duty = mix(DUTY, mix(JOG_DUTY, RUN_DUTY, p), r);
  const phase = fract(anim / (Math.PI * 2));
  // Ground covered in one cycle, in model units; the foot spends `duty` of it on the ground.
  const stride = f > 0 ? v / f / sx : 0;
  const span = stride * duty;
  // It lands a little ahead of the hip walking, nearly under it running.
  const land = span * mix(0.56, 0.5, r);
  const stepH = mix(0.045, mix(0.14, 0.27, p), r) * (1 - 0.5 * calm);
  const peak = mix(0.25, 0.38, r);
  const k = Math.log(0.5) / Math.log(peak);

  // Pelvis: walking it rides over the stance leg (an inverted pendulum, highest mid-stance); running it
  // sits lower and bounces, lowest mid-stance and highest in the flight.
  const fx: number[] = [0, 0], fy: number[] = [0, 0];
  let reach = HIP_Y;
  for (let i = 0; i < 2; i++) {
    const q = fract(phase + i * 0.5);
    if (q < duty) {
      fx[i] = land - (q / duty) * span;
      reach = Math.min(reach, Math.sqrt(Math.max(0, (LEG * 0.995) ** 2 - fx[i] * fx[i])));
    } else {
      const t = (q - duty) / (1 - duty);
      fx[i] = land - span + span * mix(t * t * (3 - 2 * t), smooth((t - 0.08) / 0.84), r * (1 - p));
      fy[i] = stepH * Math.sin(Math.PI * Math.pow(t, k)) + 0.01;
    }
  }
  const walkDrop = Math.max(-0.035, reach - HIP_Y);
  const u = fract(phase * 2);
  const runDrop = -0.06 * (0.5 + 0.5 * p) - 0.028 * Math.cos(Math.PI * 2 * (u - duty));
  out.drop = mix(walkDrop, runDrop, r) * go;
  const hipY = HIP_Y + out.drop;
  for (let i = 0; i < 2; i++) legIK(fx[i] * go, (fy[i] * go) - hipY, out, i);

  // Weight shifts over the stance foot (left foot is i = 0, on the -z side).
  const weightL = Math.sin(Math.PI * 2 * (phase - duty * 0.5 + 0.25));
  out.sway = -weightL * mix(0.022, 0.008, r) * go;

  out.run = r * go;
  out.lean = mix(0.02, mix(0.17, 0.24, p), r) * go;

  // Arms: pendulums opposite the legs, a touch behind them; bigger and more bent running, the hands
  // crossing in towards the midline on the way forward.
  const vary = 0.85 + 0.3 * fract(seed * 0.618);
  const swing = mix(0.26, mix(0.44, 0.7, p), r) * go * vary * (1 - 0.5 * calm);
  const bend = mix(mix(0.22, 0.38, go), mix(1.45, 1.75, p), r * go) + 0.1 * vary;
  for (let i = 0; i < 2; i++) {
    const q = fract(phase + i * 0.5 - duty - 0.04);
    const a = Math.cos(Math.PI * 2 * q);
    out.arm[i] = swing * a;
    out.elbow[i] = bend + mix(0.2, 0.17, r) * go * Math.max(0, a);
  }
  // The shoulders turn with the arms (right shoulder forward with the right arm), against the hips.
  out.twist = (out.arm[1] - out.arm[0]) * 0.5 * (swing > 0 ? mix(0.07, 0.13, r) * go / swing : 0);
  out.inward = mix(0.05, 0.5, r) * go;
  return out;
}

export const newPose = (): Pose => ({ hip: [0, 0], knee: [0, 0], drop: 0, sway: 0, lean: 0, twist: 0, arm: [0, 0], elbow: [0, 0], inward: 0, run: 0 });
