// Footsteps, and every other time a boot meets the world: a step sound every
// time the view bob's foot touches the ground, the push-off of a jump, the
// kick of a wall jump, the landing.
//
// THE SYNC: we don't run a separate timer for the steps. The camera feel
// already has the STEP PHASE φ (cameraFeel.ts: a footfall every π, the
// moment the eyes bottom out and snap back up). Every frame we look at which
// half-turn φ is in, floor(φ / π): when it changes, φ has just crossed a
// multiple of π, so a foot has just landed. Ears and eyes read the same
// number, so the sound can't drift away from the bob. (Like deriving two
// things from one piece of state instead of keeping two copies in sync.)
//
// THE SURFACE: which box are you standing on? The highest one whose top is
// at your feet (surfaceAt of world.ts, slopes included). If it's the plain
// ground, the patches painted on it (streets, squares, boardwalks, rails,
// World.ground) decide. The box's `look` (its texture) becomes one of four
// sounds: dirt, stone, wood, metal (SURFACE_OF below).
//
// THE SLIDE: not an event but a STATE (player.sliding). We watch it change:
// false → true = the slide starts (a drop and a whoosh, then the looped scrape
// starts), true → false = it ends (the loop fades out). In between, every frame,
// the loop gets the speed (brighter when faster) and the surface under you.
//
// THE WALL of a wall jump: the event carries the wall's normal (nx, nz,
// pointing at you). A point just behind you along −normal, at chest height,
// is inside the wall's box: that box's look is the material. The same normal
// says which SIDE the kick comes from: dot product with the view's "right"
// (+1 = the wall was on your right, the sound comes from the right).
//
// Purely cosmetic: it reads the world and the player, it changes nothing.
import type { SimEvent } from '../sim/events';
import type { PlayerState } from '../sim/player';
import type { Box, World } from '../sim/world';
import { surfaceAt } from '../sim/world';
import { TICK_DT, tuning } from '../sim/config';
import { playFootstep, playJump, playSlideLoop, playSlideStart, playWallJump, type FootSurface, type SlideSound } from '../audio/sfx';
import { alignStep, stepPhase } from './cameraFeel';

/** Below this ground speed (m/s) no steps: standing, or just nudging. */
const MIN_SPEED = 1;
/** Volume at run speed (the quietest step is MIN_VOLUME of it); steps mustn't cover the fight. */
const STEP_VOLUME = 0.55;
const MIN_VOLUME = 0.35;
/** Crouched: this share of the volume (sneaking). */
const CROUCHED_VOLUME = 0.45;
/** A landing after at least this long in the air (s) is a step too (both feet)... */
const LAND_MIN_AIR = 0.12;
/** ...and a HEAVY one (louder, deeper) after a fall of at least this many meters: a bhop's landings stay light. */
const HEAVY_DROP = 1.5;
/** Left foot a bit to the left, right foot a bit to the right (stereo pan, -1..1). */
const FOOT_PAN = 0.15;
/** How far above or below the feet a box's top still counts as "under you", meters. */
const FEET_REACH = 0.15;
/**
 * A jump: the event comes one tick (or a few, in a long frame) after you left
 * the ground, so the floor can already be this far below the feet, meters.
 */
const JUMP_REACH = 0.6;
/** Jump and wall jump volumes (a wall jump is a kick: louder than a step). */
const JUMP_VOLUME = 0.6;
const WALL_JUMP_VOLUME = 0.85;
/** The slide: the drop at its start, and the scrape's level. */
const SLIDE_START_VOLUME = 0.6;
const SLIDE_VOLUME = 0.5;
/** The scrape's speed scale: at this speed (m/s) it's at its brightest. */
const SLIDE_FULL_SPEED = 14;
/** How far to the side the wall kick sounds (-1..1 at most). */
const WALL_PAN = 0.6;
/**
 * Where to look for the wall: these distances behind the body's edge (the wall
 * can be up to wallJumpReach away, and the kick has already pushed you a few
 * cm off it), at these heights above the feet, meters. Nearest first.
 */
const WALL_PROBE = [0.1, 0.3, 0.5, 0.7];
const WALL_PROBE_HEIGHT = [1.0, 0.4, 1.5];

/** Which sound each texture makes under a boot. */
const SURFACE_OF: Record<NonNullable<Box['look']>, FootSurface> = {
  dirt: 'dirt',
  road: 'dirt',
  railway: 'dirt',
  paving: 'stone',
  stone: 'stone',
  brick: 'stone',
  adobe: 'stone',
  rock: 'stone',
  tiles: 'stone',
  clapboard: 'wood',
  clapboardRed: 'wood',
  clapboardOchre: 'wood',
  boards: 'wood',
  planks: 'wood',
  timber: 'wood',
  crate: 'wood',
  roof: 'wood',
  tin: 'metal',
  tinRoof: 'metal',
  metal: 'metal',
};

export function createFootsteps(world: World) {
  let lastHalf = Math.floor(stepPhase() / Math.PI);
  let slide: SlideSound | null = null; // the looped scrape, while you slide

  /**
   * The sound of what's under the player's feet: the highest top from `below`
   * meters under the feet to FEET_REACH above them.
   */
  function surfaceUnder(p: PlayerState, below = FEET_REACH): FootSurface {
    const r = tuning.playerRadius;
    let best: Box | null = null;
    let bestTop = -Infinity;
    for (const b of world.boxes) {
      if (p.x < b.minX - r || p.x > b.maxX + r || p.z < b.minZ - r || p.z > b.maxZ + r) continue;
      const top = surfaceAt(b, p.x, p.z, r);
      if (top >= p.y - below && top <= p.y + FEET_REACH && top > bestTop) {
        best = b;
        bestTop = top;
      }
    }
    // No look = an invisible collider: a prop's box (barrels, crates, signs) is mostly wood.
    if (!best) return 'dirt';
    if (!best.look) return 'wood';
    if (best.look === 'dirt') {
      // The plain ground: a street or a boardwalk may be painted on it here.
      for (const g of world.ground ?? []) {
        if (p.x >= g.minX && p.x <= g.maxX && p.z >= g.minZ && p.z <= g.maxZ) return SURFACE_OF[g.look];
      }
    }
    return SURFACE_OF[best.look];
  }

  /** The sound of the wall behind −normal (the one you just kicked off). */
  function wallSurface(p: PlayerState, nx: number, nz: number): FootSurface {
    // A few depths and heights: the wall may be a low fence or a tall house with a window cut in it.
    for (const depth of WALL_PROBE) {
      const x = p.x - nx * (tuning.playerRadius + depth);
      const z = p.z - nz * (tuning.playerRadius + depth);
      for (const h of WALL_PROBE_HEIGHT) {
        const y = p.y + h;
        for (const b of world.boxes) {
          if (x >= b.minX && x <= b.maxX && y >= b.minY && y <= b.maxY && z >= b.minZ && z <= b.maxZ) {
            return b.look ? SURFACE_OF[b.look] : 'wood';
          }
        }
      }
    }
    return 'wood';
  }

  function step(p: PlayerState, heavy: boolean): void {
    const speed = Math.hypot(p.vx, p.vz);
    let volume = STEP_VOLUME * Math.max(MIN_VOLUME, Math.min(1, speed / tuning.maxGroundSpeed));
    if (heavy) volume = STEP_VOLUME; // a big fall is always a full thud
    if (p.crouched) volume *= CROUCHED_VOLUME;
    // Which foot: cos φ is +1 on one footfall and -1 on the next (the bob's sway).
    const pan = Math.cos(stepPhase()) * FOOT_PAN;
    playFootstep(surfaceUnder(p), volume, pan, heavy);
  }

  return {
    /** Every frame, after updateCameraFeel (the phase has moved on). */
    update(events: SimEvent[], p: PlayerState, yaw: number): void {
      // A landing: both feet at once, and the steps restart from here.
      for (const e of events) {
        if (e.type === 'jump') {
          playJump(surfaceUnder(p, JUMP_REACH), e.slide ? 'slide' : e.hop ? 'hop' : 'jump', JUMP_VOLUME);
        }
        if (e.type === 'wallJump') {
          // The wall is on the side of −normal; "right" of the view = (cos yaw, −sin yaw).
          const side = -e.nx * Math.cos(yaw) + e.nz * Math.sin(yaw);
          playWallJump(wallSurface(p, e.nx, e.nz), side * WALL_PAN, WALL_JUMP_VOLUME);
        }
        if (e.type === 'land' && e.airTicks * TICK_DT >= LAND_MIN_AIR) {
          alignStep();
          step(p, e.drop >= HEAVY_DROP);
        }
      }
      // The slide: start, drive, stop.
      if (p.sliding && !slide) {
        const surface = surfaceUnder(p, JUMP_REACH);
        playSlideStart(surface, SLIDE_START_VOLUME);
        slide = playSlideLoop(surface);
      } else if (!p.sliding && slide) {
        slide.stop();
        slide = null;
      }
      if (slide) {
        // Off a ledge mid-slide: silent for a moment, not stopped (it lands still sliding).
        const speed = Math.hypot(p.vx, p.vz) / SLIDE_FULL_SPEED;
        slide.set(speed, surfaceUnder(p), p.onGround ? SLIDE_VOLUME : 0);
      }

      const half = Math.floor(stepPhase() / Math.PI);
      const crossed = half !== lastHalf; // φ passed a multiple of π: a foot just landed
      lastHalf = half;
      const walking = p.onGround && !p.sliding && Math.hypot(p.vx, p.vz) > MIN_SPEED;
      if (crossed && walking) step(p, false);
    },
  };
}
