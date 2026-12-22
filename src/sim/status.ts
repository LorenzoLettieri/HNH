// Status effects on enemies, from the upgrade cards (docs/DESIGN.md §6c).
// Things that last a while after the shot, so they need a timer on the
// entity and a step every tick:
// - BURNING: damage every so often. Two fires: the card "Fiato di drago"
//   (dragonBurn*) and the HOLY blue fire of the Forge's dynamite (holyBurn*,
//   lit by the pools of holy fire, holyFire.ts);
// - SLAMMED (card "Calcio di piombo"): thrown by the shotgun, it takes damage
//   if it hits a wall while still flying.
// It runs right after your weapon in stepGame, so its kills count as YOUR
// kills (score, coins, style), like a shot.
import { moveAndCollide } from './collision';
import type { World } from './world';
import { secondsToTicks, tuning } from './config';
import { damage, isAlive, isEnemy, type Entity } from './entities';
import type { HitSource, SimEvent } from './events';
import type { PlayerState } from './player';
import { burnBlast, explode } from './explosion';
import { hitCenter } from './gunDamage';
import { hasCard } from './upgrades';

export function stepStatus(player: PlayerState, entities: Entity[], events: SimEvent[], world: World): void {
  for (const e of entities) {
    if (!isEnemy(e) || !isAlive(e)) {
      e.burnTicks = 0;
      e.slamTicks = 0;
      continue;
    }
    stepBurn(player, e, entities, world, events);
    stepSlam(player, e, entities, events);
  }
}

/**
 * Sets an enemy on fire (again: a new hit restarts the timer, it doesn't
 * stack). The holy fire wins over the ordinary one: a holy burn is never
 * turned back into a "Fiato di drago" burn.
 */
export function ignite(e: Entity, holy = false): void {
  if (!isEnemy(e)) return;
  if (e.burnHoly && e.burnTicks && !holy) return;
  if (!e.burnTicks) e.burnClock = 0; // a new fire: the first chunk comes after one interval
  e.burnHoly = holy;
  e.burnTicks = secondsToTicks(holy ? tuning.holyBurnTime : tuning.dragonBurnTime);
}

/** Drink "Zoccolo duro": hit by your boot or shovel, it's stunned for a moment. */
export function stun(e: Entity): void {
  if (!isEnemy(e) || !isAlive(e)) return;
  e.stunTicks = secondsToTicks(tuning.hardHoofStun);
}

/** The collider of each enemy that walks (the eye-bat flies: a stunned one just hangs in the air). */
function stunBody(e: Entity): { radius: number; height: number } | null {
  switch (e.type) {
    case 'ghoul': return { radius: tuning.ghoulRadius, height: tuning.ghoulHeight };
    case 'hound': return { radius: tuning.houndRadius, height: tuning.houndHeight };
    case 'bull': return { radius: tuning.bullRadius, height: tuning.bullHeight };
    case 'smith': return { radius: tuning.smithRadius, height: tuning.smithHeight };
    case 'sharpshooter': return { radius: tuning.sharpshooterRadius, height: tuning.sharpshooterHeight };
    case 'jackal': return { radius: tuning.jackalRadius, height: tuning.jackalHeight };
    default: return null;
  }
}

/**
 * A stunned enemy's tick, INSTEAD of its AI (game.ts skips the AI while
 * stunTicks > 0). Every AI is a different state machine; stopping them all
 * from outside is simpler than teaching each one to be stunned: no
 * thinking, no attacks, only the physics every body obeys (gravity, the
 * kick's push sliding out on the floor, the walls). Returns true while stunned.
 */
export function stepStunned(e: Entity, world: World, dt: number): boolean {
  if (!e.stunTicks || !isAlive(e)) return false;
  e.stunTicks--;
  const body = stunBody(e);
  if (body && 'vx' in e) {
    e.vy -= tuning.gravity * dt;
    const { landed } = moveAndCollide(e, body.radius, body.height, world.boxes, dt);
    if (landed) {
      // Friction on the ground: the push dies out in a fraction of a second.
      e.vx *= 0.85;
      e.vz *= 0.85;
    }
  }
  return true;
}

/**
 * Thrown by a "Calcio di piombo" blast (or yanked by the lasso with
 * "Strattone che schianta"): for a moment, a wall hurts. The lasso's slam
 * also hurts on another enemy: a body flying into a body.
 */
export function markSlam(e: Entity, source: 'shotgun' | 'lasso' = 'shotgun'): void {
  // Only the bodies a blast really throws (the bull doesn't budge, the
  // eye-bat flies: its own steering changes its speed all the time).
  if (e.type !== 'ghoul' && e.type !== 'hound' && e.type !== 'sharpshooter' && e.type !== 'jackal') return;
  const lasso = source === 'lasso';
  e.slamTicks = secondsToTicks(lasso ? tuning.slamYankTime : tuning.leadStockSlamTime);
  e.slamSpeed = Math.hypot(e.vx, e.vz);
  e.slamDamage = lasso ? tuning.slamYankDamage : tuning.leadStockSlamDamage;
  e.slamSource = source;
}

/**
 * Burning: a chunk of damage every interval (not a sliver every tick: each
 * chunk is a 'hit' event, so a hitmarker and a sound, and 60 of them a second
 * would be noise). HOW LONG it burns (burnTicks) and WHEN it hurts
 * (burnClock) are two separate counters: standing in a pool of holy fire
 * relights the enemy every tick, restarting burnTicks; if the chunks were
 * timed on burnTicks, they would never come.
 */
function stepBurn(player: PlayerState, e: Entity, entities: Entity[], world: World, events: SimEvent[]): void {
  if (!e.burnTicks) return;
  e.burnTicks--;
  e.burnClock = (e.burnClock ?? 0) + 1;
  const holy = !!e.burnHoly;
  const interval = Math.max(1, secondsToTicks(holy ? tuning.holyBurnInterval : tuning.dragonBurnInterval));
  if (e.burnClock < interval) return;
  e.burnClock = 0;
  const killed = hurt(player, e, holy ? tuning.holyBurnDamage : tuning.dragonBurnDamage, events, holy ? 'dynamite' : 'shotgun');
  // Card "Rosata ardente": an enemy that dies of the ordinary fire blows up and
  // sets fire to everyone in the blast (their own deaths will do the same: a chain).
  if (killed && !holy && hasCard(player, 'dragonBreath')) {
    const c = hitCenter(e);
    explode(player, c, burnBlast(), world, entities, events);
    for (const o of entities) {
      if (o === e || !isEnemy(o) || !isAlive(o)) continue;
      const oc = hitCenter(o);
      if (Math.hypot(oc.x - c.x, oc.y - c.y, oc.z - c.z) <= tuning.burnBlastRadius) ignite(o);
    }
  }
}

/**
 * Slammed into a wall? There's no "collision" event from the enemies' AI,
 * so we look at the speed: the collisions zero the velocity into a wall,
 * while the ground friction only takes ~13% a tick. If more than half of
 * the speed vanished in one tick, it hit something.
 */
function stepSlam(player: PlayerState, e: Entity, entities: Entity[], events: SimEvent[]): void {
  if (!e.slamTicks || !('vx' in e)) return;
  e.slamTicks--;
  const speed = Math.hypot(e.vx, e.vz);
  const before = e.slamSpeed ?? 0;
  e.slamSpeed = speed;
  const amount = e.slamDamage ?? tuning.leadStockSlamDamage;
  const source = e.slamSource ?? 'shotgun';
  if (before > 3 && speed < before * 0.5) {
    e.slamTicks = 0; // once per throw
    hurt(player, e, amount, events, source);
    return;
  }
  // The lasso's slam: flying into another enemy hurts both (the first one in the way, once).
  if (source !== 'lasso' || speed < 3) return;
  for (const o of entities) {
    if (o === e || !isEnemy(o) || !isAlive(o)) continue;
    if (Math.hypot(o.x - e.x, o.z - e.z) > tuning.slamYankReach || Math.abs(o.y - e.y) > 1.5) continue;
    e.slamTicks = 0;
    hurt(player, e, amount, events, source);
    hurt(player, o, amount, events, source);
    return;
  }
}

/** Damage from a status, reported as a hit of the gun that caused it (score, coins, style count it as yours). */
function hurt(player: PlayerState, e: Entity, amount: number, events: SimEvent[], source: HitSource = 'shotgun'): boolean {
  const killed = damage(e, amount);
  events.push({
    type: 'hit',
    entityId: e.id,
    damage: amount,
    killed,
    surface: 'flesh',
    headshot: false,
    source,
    distance: Math.hypot(e.x - player.x, e.z - player.z),
    target: e.type,
  });
  return killed;
}
