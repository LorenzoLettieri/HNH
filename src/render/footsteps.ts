// Footsteps: a step sound every time the view bob's foot touches the ground.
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
// Purely cosmetic: it reads the world and the player, it changes nothing.
import type { SimEvent } from '../sim/events';
import type { PlayerState } from '../sim/player';
import type { Box, World } from '../sim/world';
import { surfaceAt } from '../sim/world';
import { TICK_DT, tuning } from '../sim/config';
import { playFootstep, type FootSurface } from '../audio/sfx';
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

  /** The sound of what's under the player's feet. */
  function surfaceUnder(p: PlayerState): FootSurface {
    const r = tuning.playerRadius;
    let best: Box | null = null;
    let bestTop = -Infinity;
    for (const b of world.boxes) {
      if (p.x < b.minX - r || p.x > b.maxX + r || p.z < b.minZ - r || p.z > b.maxZ + r) continue;
      const top = surfaceAt(b, p.x, p.z, r);
      if (Math.abs(top - p.y) <= FEET_REACH && top > bestTop) {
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
    update(events: SimEvent[], p: PlayerState): void {
      // A landing: both feet at once, and the steps restart from here.
      for (const e of events) {
        if (e.type === 'land' && e.airTicks * TICK_DT >= LAND_MIN_AIR) {
          alignStep();
          step(p, e.drop >= HEAVY_DROP);
        }
      }
      const half = Math.floor(stepPhase() / Math.PI);
      const crossed = half !== lastHalf; // φ passed a multiple of π: a foot just landed
      lastHalf = half;
      const walking = p.onGround && !p.sliding && Math.hypot(p.vx, p.vz) > MIN_SPEED;
      if (crossed && walking) step(p, false);
    },
  };
}
