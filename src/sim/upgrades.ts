// Weapon upgrades (docs/DESIGN.md §6c): every weapon has TWO upgrade PATHS of
// up to three cards each. At the armory you see both in full; the first card
// you buy picks the path (the other is closed for the rest of the life), then
// you buy the path's cards in order, tier 1 → 2 → 3. They're yours until you
// die. Pure simulation, like the shop: one day the server decides what you
// bought.
//
// Nothing is random any more, and nothing about the path is stored: the path
// you took is DERIVED from the cards you own (the first card says which
// path it belongs to). Same idea as a URL hash or an ETag: derive it from the
// data instead of keeping a second copy that can go out of sync.
import { tuning } from './config';
import type { PlayerState } from './player';
import type { GearId } from './weapon';

/**
 * Every card of every deck. A card belongs to ONE weapon (see CARDS), so its
 * id alone is enough to buy it. To add a card: an id here, a row in CARDS,
 * its effect where the weapon reads it (hasCard), its name in shopMenu.ts.
 */
export type CardId =
  // Revolver
  | 'undertakerCylinder'
  | 'fastCylinder'
  | 'slideReload'
  | 'riderShot'
  | 'quickHand'
  | 'ricochet'
  | 'lastShot'
  | 'deadEye'
  | 'angel'
  // Shotgun
  | 'longBarrels'
  | 'dragonBreath'
  | 'mule'
  | 'leadStock'
  | 'pointBlankLuck'
  | 'doubleBang'
  | 'leadFlight'
  | 'bouncingPellets'
  | 'groupPush'
  | 'floorBlast'
  // Carbine
  | 'duelist'
  | 'gunslingerLever'
  | 'piercing'
  | 'hawkEye'
  | 'quickscope'
  | 'mark'
  | 'twoAtATime'
  | 'leverFlash'
  // Dynamite launcher
  | 'shortFuse'
  | 'powderKeg'
  | 'hellBounce'
  | 'sticky'
  | 'rocket'
  | 'cluster'
  | 'salvo'
  | 'guided'
  | 'detonator'
  // Shovel
  | 'momentum'
  | 'pogo'
  | 'skySlam'
  | 'parry'
  | 'slideSweep'
  | 'airChain'
  | 'momentumWave'
  // Lasso
  | 'longRope'
  | 'slingshot'
  | 'doubleLoop'
  | 'slamYank'
  | 'hotRope'
  | 'bootArrival'
  | 'napalmTrail';

export interface CardInfo {
  /** The weapon (or gear: the shovel) whose paths it's in. */
  weapon: GearId;
}

export const CARDS: Record<CardId, CardInfo> = {
  /** Tamburo del becchino: 8 rounds in the cylinder instead of 6 (magazineSize in weapon.ts). */
  undertakerCylinder: { weapon: 'revolver' },
  /** Tamburo veloce: the reload takes fastCylinderReloadScale of the time (reloadTime in weapon.ts). */
  fastCylinder: { weapon: 'revolver' },
  /** Ricarica in scivolata: sliding pushes a round into the cylinder every slideReloadInterval (stepSlideReload). */
  slideReload: { weapon: 'revolver' },
  /** Colpo da cavaliere: the first shot after a wall jump is a critical hit (wallJumpShot in player.ts). */
  riderShot: { weapon: 'revolver' },
  /** Mano lesta: tighter, faster fanning; every kill during the burst adds a free shot to it (stepWeapon). */
  quickHand: { weapon: 'revolver' },
  /** Ricochet: after a critical hit the bullet bounces into the body of the nearest enemy (ricochet in weapon.ts). */
  ricochet: { weapon: 'revolver' },
  /** Ultimo colpo: the cylinder's last round explodes where it lands (explode in weapon.ts). */
  lastShot: { weapon: 'revolver' },
  /** Dead Eye: 5 critical hits fill a meter; the next fanning burst locks onto up to 8 enemies in view, one head shot each. */
  deadEye: { weapon: 'revolver' },
  /** Angelo della morte: after a wall jump, until you land, every shot is critical and the cylinder never empties. */
  angel: { weapon: 'revolver' },

  /** Canne lunghe: tighter spread, full damage farther away (fireShotgun). */
  longBarrels: { weapon: 'shotgun' },
  /** Fiato di drago: the pellets set enemies on fire (burnTicks, see status.ts). */
  dragonBreath: { weapon: 'shotgun' },
  /** Mulo: double recoil on you, a huge shotgun jump. Can't live with Calcio di piombo (no recoil). */
  mule: { weapon: 'shotgun' },
  /** Calcio di piombo: no recoil, double knockback; thrown into a wall, an enemy takes damage (status.ts). */
  leadStock: { weapon: 'shotgun' },
  /** Bruciapelo fortunato: a point-blank kill puts the shell back in the barrel. */
  pointBlankLuck: { weapon: 'shotgun' },
  /** Doppio botto: with both barrels loaded, the first shot fires both together. */
  doubleBang: { weapon: 'shotgun' },
  /** Volo di piombo: a shotgun jump gives the shell back if you kill something before landing (refundLeadFlight). */
  leadFlight: { weapon: 'shotgun' },
  /** Pallini rimbalzanti: pellets hitting the floor bounce once. */
  bouncingPellets: { weapon: 'shotgun' },
  /** Spinta di gruppo: the point-blank knockback also throws whoever is right behind the enemy. */
  groupPush: { weapon: 'shotgun' },
  /** Rampa di piombo: a shot that hits the floor close to you blows up (radius 3 m, 100 damage, nothing to you). */
  floorBlast: { weapon: 'shotgun' },

  /** Duellante: after duelistTime seconds without shooting, the next shot does double damage (quietTicks). */
  duelist: { weapon: 'rifle' },
  /** Leva da pistolero: no hip-fire spread, and the lever is faster (fireInterval). */
  gunslingerLever: { weapon: 'rifle' },
  /** Perforante: the bullet goes through every enemy in a line (fireRifle). */
  piercing: { weapon: 'rifle' },
  /** Occhio di falco (it was "Cannocchiale", until the Forge's optic took the zoom): critical ×scopeCritMultiplier when fully aimed. */
  hawkEye: { weapon: 'rifle' },
  /** Quickscope: a shot within quickscopeWindow of starting to aim is a critical hit (aimHeldTicks). */
  quickscope: { weapon: 'rifle' },
  /** Marchio: a hit marks the enemy; the next hit on it does double damage (Entity.marked). */
  mark: { weapon: 'rifle' },
  /** Due alla volta: the reload pushes in two rounds at a time. */
  twoAtATime: { weapon: 'rifle' },
  /** Leva lampo: a kill resets the lever, so you fire again at once. */
  leverFlash: { weapon: 'rifle' },

  /** Miccia corta: the fuse burns in shortFuseScale of the time (throwDynamite in dynamite.ts). */
  shortFuse: { weapon: 'dynamite' },
  /** Botte di polvere: a bigger blast, × powderKegRadiusScale (the stick's `radius`). */
  powderKeg: { weapon: 'dynamite' },
  /** Rimbalzo infernale: every bounce adds hellBounceBonus to the blast's damage, up to hellBounceMax bounces. */
  hellBounce: { weapon: 'dynamite' },
  /** Appiccicosa: the stick sticks where it first touches the level, and waits for its fuse (stepDynamite). */
  sticky: { weapon: 'dynamite' },
  /** Razzo: flies straight and fast for rocketTime, blows up on ANY contact (floor too); a stronger dynamite jump. */
  rocket: { weapon: 'dynamite' },
  /** A grappolo: the blast throws clusterCount mini sticks around, which blow up a moment later (stepDynamite). */
  cluster: { weapon: 'dynamite' },
  /** Salva: a rocket shot is three rockets in a fan (one stick of ammo). Needs Razzo (same path). */
  salvo: { weapon: 'dynamite' },
  /** Razzo guidato: hold the alternate fire and the rocket steers toward your aim. */
  guided: { weapon: 'dynamite' },
  /** Detonatore: the alternate fire sets off every stuck stick. */
  detonator: { weapon: 'dynamite' },

  /** Slancio: the faster you run, the harder it hits, in whole steps (momentumMultiplier in kick.ts). */
  momentum: { weapon: 'shovel' },
  /** Pogo: a swing that hits something while you're in the air bounces you up (landKick). */
  pogo: { weapon: 'shovel' },
  /** Schianto dal cielo: a swing in the air looking down dives you to the ground, a shockwave where you land (stepSkySlam). */
  skySlam: { weapon: 'shovel' },
  /** Parata: the swing bats the enemy projectiles back, like the drink "Bobby" (batProjectiles). */
  parry: { weapon: 'shovel' },
  /** Spazzata in scivolata: sliding, the swing is a wide, longer arc that knocks everyone down (landKick). */
  slideSweep: { weapon: 'shovel' },
  /** Catena aerea: each shovel hit in the same flight makes the next one hit harder; the Sky slam grows with the chain. */
  airChain: { weapon: 'shovel' },
  /** Onda di slancio: at the maximum momentum the swing sends a wave along the ground. */
  momentumWave: { weapon: 'shovel' },

  /** Rampino lungo: the hook reaches farther and reels faster (hookRange, reelAccel, reelMaxSpeed in lasso.ts). */
  longRope: { weapon: 'lasso' },
  /** Fionda: letting go of the rope in mid-air throws you forward, along where you were going (release). */
  slingshot: { weapon: 'lasso' },
  /** Laccio doppio: the loop also catches the enemy nearest to the first (landLasso). */
  doubleLoop: { weapon: 'lasso' },
  /** Strattone che schianta: a yanked enemy hurts itself and whoever it flies into (markSlam, status.ts). */
  slamYank: { weapon: 'lasso' },
  /** Corda rovente: whatever the loop or the hook catches catches fire (ignite). */
  hotRope: { weapon: 'lasso' },
  /** Arrivo di stivale: hooked onto an enemy, you arrive with a kick that stuns it (bootArrival in lasso.ts). */
  bootArrival: { weapon: 'lasso' },
  /** Scia Napalm (the user's idea): flying on the rope you leave patches of fire on the floor below (stepNapalmTrail in game.ts). */
  napalmTrail: { weapon: 'lasso' },
};

/**
 * A path: up to three cards, bought in order (tier 1, 2, 3). `null` = a
 * card that's planned but not written yet: the panel shows "IN ARRIVO" and
 * the path stops there (every path is complete now: the slot is kept for the next ones). (Names and descriptions are the UI's words:
 * PATH_TEXT and CARD_TEXT in shopMenu.ts.)
 */
export interface UpgradePath {
  cards: readonly (CardId | null)[];
}

/**
 * The two paths of every weapon (docs/DESIGN.md §6c). Cards that are in no
 * path can't be bought any more (they're still in CARDS, so their effect
 * code keeps compiling, until we delete them for good).
 */
export const PATHS: Record<GearId, readonly [UpgradePath, UpgradePath]> = {
  revolver: [
    { cards: ['quickHand', 'deadEye', 'lastShot'] }, // Dead Eye
    { cards: ['riderShot', 'ricochet', 'angel'] }, // Cavaliere
  ],
  shotgun: [
    { cards: ['mule', 'doubleBang', 'floorBlast'] }, // Mulo
    { cards: ['leadStock', 'groupPush', 'dragonBreath'] }, // Spazzaneve
  ],
  rifle: [
    { cards: ['hawkEye', 'mark', 'duelist'] }, // Cecchino
    { cards: ['gunslingerLever', 'piercing', 'leverFlash'] }, // Leva
  ],
  dynamite: [
    { cards: ['rocket', 'salvo', 'guided'] }, // Razzo
    { cards: ['sticky', 'detonator', 'cluster'] }, // Mina
  ],
  shovel: [
    { cards: ['pogo', 'skySlam', 'airChain'] }, // Cielo
    { cards: ['momentum', 'slideSweep', 'momentumWave'] }, // Terra
  ],
  lasso: [
    { cards: ['slingshot', 'bootArrival', 'napalmTrail'] }, // Rampino
    { cards: ['doubleLoop', 'slamYank', 'hotRope'] }, // Cappio
  ],
};

/** Every weapon with no cards: the starting state (and after death). */
export function noCards(): Record<GearId, CardId[]> {
  return { revolver: [], shotgun: [], rifle: [], dynamite: [], shovel: [], lasso: [] };
}

/** Do you have this card? (The weapons ask this to change how they work.) */
export function hasCard(p: PlayerState, id: CardId): boolean {
  return p.cards[CARDS[id].weapon].includes(id);
}

/** Level of a weapon = how many cards it has. */
export function upgradeLevel(p: PlayerState, weapon: GearId): number {
  return p.cards[weapon].length;
}

/**
 * The path you took on this weapon (0 or 1), or null if you haven't bought
 * anything yet. Derived: the path that holds your first card.
 */
export function chosenPath(p: PlayerState, weapon: GearId): 0 | 1 | null {
  const first = p.cards[weapon][0];
  if (first === undefined) return null;
  return PATHS[weapon][0].cards.includes(first) ? 0 : 1;
}

/** Price of the card you buy when the weapon is at `level` (Pack-a-Punch style: base × growth^level). */
export function upgradePriceAt(level: number): number {
  return Math.round(tuning.upgradeBasePrice * Math.pow(tuning.upgradePriceGrowth, level));
}

/** Price of the NEXT card of a weapon, or null if it can't take more. */
export function upgradePrice(p: PlayerState, weapon: GearId): number | null {
  const level = upgradeLevel(p, weapon);
  if (level >= tuning.upgradeMaxLevel) return null;
  return upgradePriceAt(level);
}

/**
 * The cards you can buy RIGHT NOW on a weapon (shop.ts refuses anything else):
 * - nothing bought yet: the first card of each path (that's the choice);
 * - a path taken: the next card of that path, if it's written;
 * - nothing when the weapon is maxed out.
 */
export function upgradeOffer(p: PlayerState, weapon: GearId): CardId[] {
  if (upgradePrice(p, weapon) === null) return [];
  const chosen = chosenPath(p, weapon);
  const level = upgradeLevel(p, weapon);
  const next = (path: UpgradePath, tier: number): CardId[] => {
    const card = path.cards[tier];
    return card ? [card] : [];
  };
  if (chosen === null) return PATHS[weapon].flatMap((path) => next(path, 0));
  return next(PATHS[weapon][chosen], level);
}
