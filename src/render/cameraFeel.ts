// Camera "feel": small visual effects that make movement read as fast and
// physical. Purely cosmetic: they never touch the simulation.
// - field of view widens with speed (the classic "sense of speed" trick);
// - the camera tilts (rolls) a little when strafing, more while sliding;
// - crouching lowers the eyes smoothly instead of snapping;
// - getting hit snaps the head away from the hit (a damped spring);
// - firing punches the view up, tilts it a little and widens the FOV for an
//   instant (shotKick: the gun's numbers are in weapons/recoil.ts);
// - aiming down the carbine's sights narrows the FOV: a zoom;
// - a wall jump throws the head AWAY from the wall (roll), a bit up, and
//   widens the FOV for an instant; a jump nods the view up a little
//   (moveKick: one more kicked spring, like the shot's punch);
// - a slide DROPS the eyes at once, past the crouched height and back up
//   (a kicked spring on the eye height), and the ground rumbles under you
//   while you slide (a small shake that grows with speed);
// - walking on the ground the head bobs (view bobbing): a dip at every
//   footfall, a sway from one foot to the other, a little roll and nod.
//
// THE BOB: one number, the STEP PHASE φ, grows while you move (faster when
// you go faster). Each footfall is a multiple of π. Everything is a wave of φ:
// - height: −h·(1 − |sin φ|). |sin| bounces off 0 with a sharp corner at
//   every kπ: the eyes drop and snap back up, like a foot hitting the
//   ground (a plain sine would be a smooth, floaty wave). The eyes only go
//   DOWN, never above their height: no peeking through a low ceiling;
// - sway: cos φ has a period of 2π = two steps, so the head goes to the left
//   foot and back to the right one;
// - roll and nod: the same waves, in degrees.
// How much of it you see (bobAmount, 0..1) follows your speed on the ground
// and fades out smoothly in the air and in a slide: a jump or a slide must
// feel smooth, the contrast with the steps is part of the effect.
// The gun's bob (weapons/viewmodel.ts) reads the same phase (stepPhase): its
// lowest point falls on the same footfall as the head's.
//
// THE ZOOM: a narrower field of view shows a smaller slice of the world on
// the same screen, so everything looks bigger. That's all a zoom is. But
// then the same mouse movement would sweep across MORE of the screen:
// lookScale() tells the controls how much to slow the mouse down so the
// aim "feels" the same under the zoom (main.ts passes it on).
import * as THREE from 'three';
import { tuning } from '../sim/config';
import type { PlayerState } from '../sim/player';
import type { SimEvent } from '../sim/events';
import { adsAmount } from '../sim/weapon';
import { ELASTIC_STEP, springKick } from './weapons/elastic';
import { videoSettings } from './videoSettings';

/** Mutable so the debug panel can change them. */
export const cameraFeelSettings = {
  /** Vertical field of view at normal speed, degrees. */
  baseFov: 75,
  /** Vertical FOV aimed down the carbine's sights, degrees (75 → 50 = a 1.6× zoom). */
  adsFov: 50,
  /**
   * The Forge's optic (a reinforced carbine): a much stronger zoom when aiming,
   * looking through the scope (75 → 24 ≈ 3.4×). The mouse slows down to match (lookScale).
   */
  opticAdsFov: 24,
  /** Extra degrees of FOV at full speed. */
  speedFovExtra: 12,
  /** Speed (m/s) where the FOV starts widening... */
  speedFovStart: 8.5,
  /** ...and the speed where it reaches the full extra. */
  speedFovFull: 16,
  /** Camera roll when strafing at run speed, degrees. */
  strafeRoll: 1.2,
  /** Extra roll while sliding, degrees. */
  slideRoll: 3,
  /** How fast the effects follow their target (higher = snappier). */
  fovRate: 6,
  rollRate: 10,
  eyeRate: 18,
  /** Head snap when you get hit by hurtKickDamage damage, degrees (bigger hits: more, up to 2×). */
  hurtKick: 7,
  hurtKickDamage: 20,
  /** The spring that brings the head back: stiffness and damping ratio (<1 = a small bounce). */
  hurtStiffness: 250,
  hurtDamping: 0.45,
  /** Shake on top of the snap: random jitter of the view at a hit of hurtKickDamage, degrees... */
  hurtShake: 1.5,
  /** ...and how fast it dies out (higher = shorter). */
  hurtShakeDecay: 10,
  /** A dynamite blast right next to you: the view rattles this much, degrees (less farther away; same decay). */
  blastShake: 2.5,
  /**
   * The SHOT's punch (shotKick): the spring that brings the view back after a
   * shot, stiffness and damping ratio (<1 = it dips past the rest and back),
   * and the share that happens in the very frame of the shot. How strong it
   * is depends on the gun: view, viewRoll, fov in weapons/recoil.ts.
   */
  shotStiffness: 900,
  shotDamping: 0.4,
  shotSnap: 0.5,
  /** View bob at full running speed: how far the eyes drop at every footfall, meters... */
  bobHeight: 0.035,
  /** ...how far the head sways toward the foot on the ground, meters... */
  bobSide: 0.02,
  /** ...the tilt toward that foot, degrees... */
  bobRoll: 0.35,
  /** ...and the nod down at every footfall, degrees (the "weight" of the step). */
  bobNod: 0.3,
  /** Step phase speed, radians per second: bobRate + bobRatePerSpeed × speed (a footfall every π). */
  bobRate: 4,
  bobRatePerSpeed: 0.9,
  /**
   * MOVE KICK (moveKick): a wall jump rolls the view away from the wall by
   * wallJumpRoll degrees (all of it with the wall right beside you, nothing
   * with the wall straight behind), pitches it up by wallJumpPitch and widens
   * the FOV by wallJumpFov degrees; a jump pitches it up by jumpPitch (a slide
   * jump by slideJumpPitch, a bunny hop by hopPitch: the hops come in a row,
   * they must not make the view seasick).
   */
  wallJumpRoll: 6,
  wallJumpPitch: 1.5,
  wallJumpFov: 3,
  jumpPitch: 0.7,
  hopPitch: 0.35,
  slideJumpPitch: 1.2,
  /** The spring that brings the view back: soft and bouncy (it overshoots a little the other way). */
  moveStiffness: 140,
  moveDamping: 0.4,
  /** The share of the kick in the very frame (1 = all at once, 0 = it eases in). */
  moveSnap: 0.35,
  /**
   * SLIDE: when it starts the eyes go down to the crouched height FAST
   * (slideEyeRate instead of eyeRate) and a spring throws them slideDrop
   * meters further, then back up with a small bounce (slideDropStiffness,
   * slideDropDamping): you hit the ground, you don't glide down to it.
   */
  slideEyeRate: 40,
  slideDrop: 0.12,
  slideDropStiffness: 220,
  slideDropDamping: 0.35,
  /** The rumble while sliding at slideRumbleSpeed m/s: the view shakes this many degrees (less when slower). */
  slideRumble: 0.25,
  slideRumbleSpeed: 12,
  /** Crouched, aiming: this share of the bob. */
  bobCrouched: 0.6,
  bobAimed: 0.3,
};

let fov = cameraFeelSettings.baseFov;
let ads = 0; // 0 = from the hip, 1 = aimed (smoothed between ticks)

/**
 * How much to scale the mouse right now: 1 normally, less when zoomed in.
 * The ratio of the tangents of the half-FOVs is the ratio of how big the
 * same angle looks on screen (the projection divides by the tangent).
 */
export function lookScale(camera: THREE.PerspectiveCamera): number {
  const half = (deg: number) => Math.tan(THREE.MathUtils.degToRad(deg) / 2);
  // (Not counting the shot's FOV kick: the mouse mustn't change speed for an instant at every shot.)
  return half(camera.fov - fovPunch) / half(cameraFeelSettings.baseFov);
}
let roll = 0;
let eyeHeight = tuning.eyeHeight;
// Hit snap: one damped spring per axis (angle in radians and its speed).
const snap = { pitch: 0, pitchVel: 0, roll: 0, rollVel: 0 };
let shake = 0; // current shake amplitude, radians
// Shot punch: the same kind of spring, for pitch, roll (radians) and FOV (degrees).
const shot = { pitch: 0, pitchVel: 0, roll: 0, rollVel: 0, fov: 0, fovVel: 0 };
let fovPunch = 0; // degrees the shot (and the wall jump) add to the FOV right now
// Move kick: the same kind of spring, for pitch, roll (radians) and FOV (degrees).
const move = { pitch: 0, pitchVel: 0, roll: 0, rollVel: 0, fov: 0, fovVel: 0 };
// Slide: the eyes' extra drop (meters, its spring speed), the state a frame ago, the rumble's clock.
const drop = { y: 0, vel: 0 };
let wasSliding = false;
let rumbleTime = 0;
let bobPhase = 0; // the step phase φ: a footfall every π
let bobAmount = 0; // 0 = no bob, 1 = running at full speed (smoothed)

/** The step phase (a footfall every π): the gun's bob and the footsteps (footsteps.ts) follow it. */
export function stepPhase(): number {
  return bobPhase;
}

/**
 * A foot touched the ground NOW (a landing): the step phase jumps to the next
 * footfall (the next multiple of π), so the next step comes one whole step
 * later instead of a few hundredths of a second after the landing (a
 * "double" step). Invisible: in the air the bob had already faded out.
 */
export function alignStep(): void {
  bobPhase = Math.ceil(bobPhase / Math.PI) * Math.PI;
  if (bobPhase >= 2 * Math.PI) bobPhase -= 2 * Math.PI;
}

/**
 * A shot: the view is punched UP by `up` radians, tilted by `roll` radians
 * to a random side and the FOV widened by `fov` degrees, all at the peak of
 * a kicked spring (elastic.ts springKick): most of it in this very frame,
 * then back with a small dip past the rest. Shots in a row add up.
 */
export function shotKick(up: number, roll: number, fov: number): void {
  const s = cameraFeelSettings;
  const { jump, speed } = springKick(s.shotStiffness, s.shotDamping, s.shotSnap);
  const side = Math.random() < 0.5 ? -1 : 1;
  // The menu's "Scossoni della vista" (videoSettings.ts) scales every shake.
  up *= videoSettings.shake;
  roll *= videoSettings.shake;
  fov *= videoSettings.shake;
  shot.pitch += up * jump;
  shot.pitchVel += up * speed;
  shot.roll += side * roll * jump;
  shot.rollVel += side * roll * speed;
  shot.fov += fov * jump;
  shot.fovVel += fov * speed;
}

/**
 * A movement "punch" on the view: kicks the move spring so that it peaks at
 * `pitch`, `roll` (radians) and `fov` (degrees), then it springs back.
 */
function kickMove(pitch: number, roll: number, fov: number): void {
  const s = cameraFeelSettings;
  const { jump, speed } = springKick(s.moveStiffness, s.moveDamping, s.moveSnap);
  // The menu: "Scossoni della vista" scales it all, "Inclinazione della vista" switches the roll off.
  pitch *= videoSettings.shake;
  roll *= videoSettings.viewRoll ? videoSettings.shake : 0;
  fov *= videoSettings.shake;
  move.pitch += pitch * jump;
  move.pitchVel += pitch * speed;
  move.roll += roll * jump;
  move.rollVel += roll * speed;
  move.fov += fov * jump;
  move.fovVel += fov * speed;
}

/**
 * Reads this frame's movement events and kicks the view (main.ts calls it).
 * WALL JUMP: the event carries the wall's normal (nx, nz, pointing at you).
 * Which side was the wall? The dot product of the direction TO the wall (−n)
 * with the view's "right" (cos yaw, −sin yaw): +1 = on your right, −1 = on
 * your left, 0 = in front or behind. The head is thrown away from it: wall on
 * the right → the head tilts left, a positive roll (rotation.z > 0 turns the
 * camera counterclockwise: the horizon tilts as if your head leaned left).
 * Pitch: positive rotation.x = looking up.
 */
export function handleMoveEvents(events: SimEvent[], yaw: number): void {
  const s = cameraFeelSettings;
  const deg = THREE.MathUtils.degToRad;
  for (const e of events) {
    if (e.type === 'wallJump') {
      const side = -e.nx * Math.cos(yaw) + e.nz * Math.sin(yaw);
      kickMove(deg(s.wallJumpPitch), deg(s.wallJumpRoll) * side, s.wallJumpFov);
    } else if (e.type === 'jump') {
      kickMove(deg(e.slide ? s.slideJumpPitch : e.hop ? s.hopPitch : s.jumpPitch), 0, 0);
    }
  }
}

/**
 * The player got hit from `angle` (screen angle: 0 = in front, +π/2 = right,
 * ±π = behind; see damageIndicator.ts). The head is pushed AWAY from the hit:
 * from the front it snaps back (looks up), from the right it tilts left.
 * We don't set the angle, we give the spring a kick in SPEED: the spring then
 * moves the head out and back by itself, with a natural curve.
 */
export function hurtKick(angle: number, damage: number): void {
  const s = cameraFeelSettings;
  const size = THREE.MathUtils.degToRad(s.hurtKick) * Math.min(2, damage / s.hurtKickDamage) * videoSettings.shake;
  // For a damped spring kicked with speed v the head goes out by about v/ω × peak
  // (ω = sqrt(stiffness), peak ≈ 0.57 with damping 0.45): solve for v.
  const omega = Math.sqrt(s.hurtStiffness);
  const v = (size * omega) / 0.57;
  snap.pitchVel += Math.cos(angle) * v;
  snap.rollVel += Math.sin(angle) * v;
  // Shake: the snap is one smooth movement, the shake adds the "rattle".
  shake = Math.max(shake, THREE.MathUtils.degToRad(s.hurtShake) * Math.min(2, damage / s.hurtKickDamage) * videoSettings.shake);
}

/**
 * A big explosion nearby: the view RATTLES (the same jitter as a hit, no
 * direction). `amount` 0..1 (1 = right on top of you); it doesn't weaken a
 * stronger shake already going on.
 */
export function blastShake(amount: number): void {
  const s = cameraFeelSettings;
  shake = Math.max(shake, THREE.MathUtils.degToRad(s.blastShake) * Math.min(1, amount) * videoSettings.shake);
}

/**
 * One step of a damped spring: the force pulls toward 0 (stiffness × angle)
 * and the damping resists the speed. Semi-implicit Euler: update the speed
 * first, then move with the NEW speed (more stable than the other order).
 */
function stepSpring(angle: number, vel: number, dt: number): [number, number] {
  const k = cameraFeelSettings.hurtStiffness;
  const c = 2 * cameraFeelSettings.hurtDamping * Math.sqrt(k);
  vel += (-k * angle - c * vel) * dt;
  return [angle + vel * dt, vel];
}

/**
 * Moves `current` toward `target` by a fraction that depends on the frame
 * time: fast at first, then easing in. Same result at any frame rate
 * (the same exponential decay used by the landing dip).
 */
function approach(current: number, target: number, rate: number, dt: number): number {
  return target + (current - target) * Math.exp(-rate * dt);
}

/** Where to put the eyes, from updateCameraFeel. */
export interface EyeOffset {
  /** Height above the feet, meters (crouch and the bob's dip included). */
  height: number;
  /** Sideways along the view's right direction, meters (the bob's sway). */
  side: number;
}

/** Call every frame. Returns where to put the eyes; updates FOV and roll on the camera. */
export function updateCameraFeel(
  camera: THREE.PerspectiveCamera,
  player: PlayerState,
  dt: number,
): EyeOffset {
  const s = cameraFeelSettings;
  const speed = Math.hypot(player.vx, player.vz);

  // 1. Speed FOV: 0 below speedFovStart, 1 at speedFovFull, linear in between.
  const t = THREE.MathUtils.clamp((speed - s.speedFovStart) / (s.speedFovFull - s.speedFovStart), 0, 1);
  // (Off in the menu: "FOV con la velocità", videoSettings.ts.)
  fov = approach(fov, s.baseFov + (videoSettings.speedFov ? s.speedFovExtra * t : 0), s.fovRate, dt);
  // The zoom goes on top, faster than the speed FOV: aiming must be snappy.
  ads = approach(ads, adsAmount(player), 30, dt);
  const target = player.forged.rifle > 0 ? s.opticAdsFov : s.adsFov;
  const zoomed = fov + (target - fov) * ads * ads * (3 - 2 * ads); // smoothstep
  // The shot's punch: one more spring per axis, at fixed small steps.
  const k = s.shotStiffness;
  const c = 2 * s.shotDamping * Math.sqrt(k);
  for (let left = Math.min(dt, 0.1); left > 0; left -= ELASTIC_STEP) {
    const h = Math.min(left, ELASTIC_STEP);
    shot.pitchVel += (-k * shot.pitch - c * shot.pitchVel) * h;
    shot.pitch += shot.pitchVel * h;
    shot.rollVel += (-k * shot.roll - c * shot.rollVel) * h;
    shot.roll += shot.rollVel * h;
    shot.fovVel += (-k * shot.fov - c * shot.fovVel) * h;
    shot.fov += shot.fovVel * h;
  }
  // The move kick: the same steps with its own, softer spring.
  const mk = s.moveStiffness;
  const mc = 2 * s.moveDamping * Math.sqrt(mk);
  for (let left = Math.min(dt, 0.1); left > 0; left -= ELASTIC_STEP) {
    const h = Math.min(left, ELASTIC_STEP);
    move.pitchVel += (-mk * move.pitch - mc * move.pitchVel) * h;
    move.pitch += move.pitchVel * h;
    move.rollVel += (-mk * move.roll - mc * move.rollVel) * h;
    move.roll += move.rollVel * h;
    move.fovVel += (-mk * move.fov - mc * move.fovVel) * h;
    move.fov += move.fovVel * h;
  }
  // The slide's drop: kicked when the slide starts, then the same kind of spring.
  if (player.sliding && !wasSliding && player.onGround) {
    const { jump, speed } = springKick(s.slideDropStiffness, s.slideDropDamping, 0.3);
    drop.y += s.slideDrop * jump * videoSettings.shake;
    drop.vel += s.slideDrop * speed * videoSettings.shake;
  }
  wasSliding = player.sliding;
  const dk = s.slideDropStiffness;
  const dc = 2 * s.slideDropDamping * Math.sqrt(dk);
  for (let left = Math.min(dt, 0.1); left > 0; left -= ELASTIC_STEP) {
    const h = Math.min(left, ELASTIC_STEP);
    drop.vel += (-dk * drop.y - dc * drop.vel) * h;
    drop.y += drop.vel * h;
  }
  // (Looking through the scope a widening FOV would read as the zoom slipping: much less of it.)
  fovPunch = (shot.fov + move.fov) * (1 - 0.8 * ads);
  const punched = zoomed + fovPunch;
  if (Math.abs(camera.fov - punched) > 0.01) {
    camera.fov = punched;
    camera.updateProjectionMatrix(); // the projection matrix depends on the FOV
  }

  // 2. Roll. How much of our velocity goes sideways relative to the view?
  //    Dot product with the "right" direction (yes, the dot product again).
  const rightX = Math.cos(player.yaw);
  const rightZ = -Math.sin(player.yaw);
  const sideways = (player.vx * rightX + player.vz * rightZ) / tuning.maxGroundSpeed;
  let targetRoll = -THREE.MathUtils.clamp(sideways, -1, 1) * s.strafeRoll;
  if (player.sliding) targetRoll -= s.slideRoll * (sideways >= 0 ? 1 : -1);
  if (!videoSettings.viewRoll) targetRoll = 0; // the menu's "Inclinazione della vista"
  roll = approach(roll, THREE.MathUtils.degToRad(targetRoll), s.rollRate, dt);
  // Hit snap, on top of the view and the roll: only visual, aim is unaffected.
  // Small substeps: a stiff spring with a long frame (a hitch) could explode.
  for (let left = Math.min(dt, 0.1); left > 0; left -= 1 / 120) {
    const h = Math.min(left, 1 / 120);
    [snap.pitch, snap.pitchVel] = stepSpring(snap.pitch, snap.pitchVel, h);
    [snap.roll, snap.rollVel] = stepSpring(snap.roll, snap.rollVel, h);
  }
  // Shake: a new random offset every frame, smaller and smaller (exponential decay).
  shake *= Math.exp(-s.hurtShakeDecay * dt);
  const jitter = () => (Math.random() * 2 - 1) * shake;

  // 3. View bob. Only on the ground, never in a slide; up to full at run speed.
  let running = player.onGround && !player.sliding ? Math.min(speed / tuning.maxGroundSpeed, 1) : 0;
  if (player.crouched) running *= s.bobCrouched;
  running *= 1 - (1 - s.bobAimed) * ads; // steady when aiming
  if (!videoSettings.viewBob) running = 0; // the menu's "Ondeggiamento della vista"
  bobAmount = approach(bobAmount, running, 8, dt);
  bobPhase += dt * (s.bobRate + s.bobRatePerSpeed * speed);
  if (bobPhase > 2 * Math.PI) bobPhase -= 2 * Math.PI; // the same wave, smaller numbers
  const footfall = 1 - Math.abs(Math.sin(bobPhase)); // 1 on a footfall, 0 between two
  const foot = Math.cos(bobPhase); // +1 on one foot, −1 on the other
  const bobRoll = THREE.MathUtils.degToRad(s.bobRoll) * foot * bobAmount;
  const bobNod = -THREE.MathUtils.degToRad(s.bobNod) * footfall * bobAmount;

  // The slide's rumble: not random every frame (at 144 fps that's a buzz, not a
  // rumble) but a sum of two sines at unrelated rates, 17 and 29 Hz: a fast,
  // irregular shake, as strong as you are fast, only with the boots on the ground.
  rumbleTime += dt;
  const sliding = player.sliding && player.onGround ? Math.min(speed / s.slideRumbleSpeed, 1) : 0;
  const rumble = THREE.MathUtils.degToRad(s.slideRumble) * sliding * videoSettings.shake;
  const rumbleX = rumble * (0.6 * Math.sin(rumbleTime * 2 * Math.PI * 17) + 0.4 * Math.sin(rumbleTime * 2 * Math.PI * 29 + 1.3));
  const rumbleZ = rumble * (0.6 * Math.sin(rumbleTime * 2 * Math.PI * 23 + 0.7) + 0.4 * Math.sin(rumbleTime * 2 * Math.PI * 31));

  camera.rotation.z = roll + snap.roll + shot.roll + move.roll + bobRoll + rumbleZ + jitter();
  camera.rotation.x += snap.pitch + shot.pitch + move.pitch + bobNod + rumbleX + jitter();
  camera.rotation.y += jitter();

  // 4. Eye height: glide toward standing or crouched height, minus the bob's dip.
  const targetEye = player.crouched ? tuning.crouchEyeHeight : tuning.eyeHeight;
  eyeHeight = approach(eyeHeight, targetEye, player.sliding ? s.slideEyeRate : s.eyeRate, dt);
  return {
    height: eyeHeight - drop.y - s.bobHeight * footfall * bobAmount,
    side: s.bobSide * foot * bobAmount,
  };
}
