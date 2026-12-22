// Events: things that HAPPENED during a tick, that the rest of the game may
// want to react to (sounds, visual effects, HUD). The simulation only
// appends them to a list; it doesn't know or care who listens.
// (On a future server, the same events would be sent to the clients.)

import type { MeleeId, SlotId, WeaponId } from './weapon';
import type { Entity } from './entities';
import type { MeleeTool } from './kick';
import type { PickupKind } from './pickups';
import type { PurchaseId } from './shop';
import type { ForgeRefusal } from './forge';
import type { StyleAward } from './style';
import type { Stats } from './stats';
import type { MapEventKind } from './mapEvents';
import type { WagerCurse } from './wager';
import type { BountyModifier } from './bounty';
import type { DrinkId, DrinkRefusal } from './drinks';
import type { CoffinRefusal, RelicId } from './relics';

/** What hit an enemy ('hit' events). */
export type HitSource = WeaponId | MeleeTool | 'dynamite';

/** Which explosion (explosion.ts): the card Ultimo colpo or a dynamite stick. */
export type ExplosionKind = 'lastShot' | 'dynamite' | 'holyDynamite' | 'bounty';

export type SimEvent =
  /** A weapon fired (sound, flash, recoil). For the shotgun, `barrel` is 0 = right, 1 = left. */
  /** `seconds` = time before it can fire again (the carbine's lever cycle follows it: cards can change it). */
  /**
   * `forged` = the gun reinforced at the Forge (akimbo revolvers: `barrel` 0 = right
   * gun, 1 = left; the pump-action: the pump is racked after the shot).
   */
  | { type: 'fire'; weapon: WeaponId; barrel: number; seconds: number; forged: boolean }
  /** You switched weapon: the new one is coming up. `forged`: its reinforced version (each gun is drawn its own way). */
  /** `melee`: not a real switch, the same gun coming back up after a melee swing (shovel, lasso). */
  /** `weapon` can be a melee weapon too: the shovel or the lasso put in your hands (key 5). */
  | { type: 'weaponSwitch'; weapon: SlotId; forged: boolean; melee?: boolean }
  /** One bullet or pellet: where it went and what it hit (impacts, blood). A shotgun blast is many of these. */
  | {
      type: 'shot';
      /** A shotgun pellet (smaller effects) rather than a revolver bullet. */
      pellet: boolean;
      /** Where the bullet started (the player's eye). */
      from: { x: number; y: number; z: number };
      /** Where it stopped: the hit point, or max range if it hit nothing. */
      to: { x: number; y: number; z: number };
      /** Normal of the surface hit, or null if it hit nothing. */
      normal: { x: number; y: number; z: number } | null;
      /** Id of the entity hit, if the bullet hit one (instead of the level). */
      entityId: number | null;
      /** What was hit, for the right effect: wall (hole + sparks), steel, or flesh (blood). */
      surface: 'level' | 'metal' | 'flesh' | null;
      headshot: boolean;
    }
  | {
      type: 'hit';
      entityId: number;
      damage: number;
      killed: boolean;
      surface: 'metal' | 'flesh';
      headshot: boolean;
      /** What hit it: a gun, your boot, the shovel or a dynamite stick (the style rewards some of them). */
      source: HitSource;
      /** How far it was from you, meters. */
      distance: number;
      /** What kind of entity it was (the eye-bat's pupil is a headshot, but it gets its own name). */
      target: Entity['type'];
    }
  | { type: 'playerHurt'; damage: number; fromX: number; fromZ: number }
  /** Card "Duellante": the carbine's next shot is ready to do double damage (the tic). */
  | { type: 'duelReady' }
  /** Card "Ricochet": a bullet bounced off a head toward another enemy (the ptiiing). From where. */
  | { type: 'ricochet'; x: number; y: number; z: number }
  /** The Tesla (the Forge's carbine): a chain of sparks, from the bullet's impact through every enemy it jolted, in order. */
  /** `entityIds` = every enemy jolted (the bullet's target first): the renderer makes them twitch while stunned. */
  | { type: 'teslaArc'; points: { x: number; y: number; z: number }[]; entityIds: number[] }
  /** Card "Ultimo colpo": the last round exploded. Where, and how big. */
  /** Something blew up (kind: what, the renderer draws them differently: a small pop or a big blast). */
  | { type: 'explosion'; kind: ExplosionKind; x: number; y: number; z: number; radius: number }
  /** A dynamite stick hit the floor or a wall hard enough to be heard (speed into the surface, m/s). */
  | { type: 'dynamiteBounce'; x: number; y: number; z: number; speed: number }
  /** A pool of holy fire lit on the floor (the Forge's dynamite, holyFire.ts). */
  | { type: 'holyFire'; x: number; y: number; z: number; radius: number }
  /** Drink "Bobby": your melee sent an enemy projectile back. */
  | { type: 'projectileBatted'; x: number; y: number; z: number }
  /** Drink "Ultimo respiro": a lethal hit left you at 1, and the enemies around were thrown away. */
  | { type: 'lastBreath'; x: number; y: number; z: number }
  /** Drink "Tequila del torero": a risky dodge healed you. */
  | { type: 'tequilaHeal'; amount: number }
  /** Drink "Contratto del becchino": clean kills paid off, your max health is now this. */
  | { type: 'contractPaid'; maxHealth: number }
  /** Drink "Sperone d'argento": a wall jump pushed a round into this gun. */
  | { type: 'spurRound'; weapon: WeaponId }
  /** Drink "Ali del corvo": a jump in mid-air, from where your feet are. */
  | { type: 'airJump'; x: number; y: number; z: number }
  /** Drink "Zoccolo del diavolo": a hard landing's shockwave, and how many enemies it threw. */
  | { type: 'hoofSlam'; x: number; y: number; z: number; radius: number; hits: number }
  /** You jumped off the ground. `hop` = right after landing (bunny hop), `slide` = out of a slide. */
  | { type: 'jump'; hop: boolean; slide: boolean }
  /**
   * You kicked off a wall. `left` = wall jumps still available before touching
   * the ground; `nx`, `nz` = the wall's normal, pointing away from it (toward
   * you): the renderer uses it to find the wall and which side it was on.
   */
  | { type: 'wallJump'; left: number; nx: number; nz: number }
  /** A steam vent launched you. */
  | { type: 'ventLaunch' }
  /** You touched the ground after `airTicks` ticks in the air. */
  | { type: 'land'; airTicks: number; drop: number }
  /** An enemy projectile flew past you, close, without hitting you. */
  | { type: 'nearMiss'; kind: 'fireball' | 'bullet' }
  /** A charging bull missed you: it ran past (it skids). `side` = how far to its side you were, meters. */
  | { type: 'bullMiss'; entityId: number; side: number }
  /** A stylish action gave you style points (the HUD lists them under the meter). */
  | { type: 'styleAward'; award: StyleAward; points: number; count?: number }
  /** You reached the top style rank: the HIGH NOON climax starts (bottomless guns for a few seconds). */
  | { type: 'highNoon' }
  /** The HIGH NOON climax is over: the style starts over from zero. */
  | { type: 'highNoonEnd' }
  /** Game over: how far you got and the game's statistics (stats.ts), for the end screen. */
  | { type: 'playerDied'; wave: number; stats: Stats }
  | { type: 'waveStart'; wave: number }
  | { type: 'waveEnd'; wave: number }
  /** A map event shows up at the start of this wave (mapEvents.ts): the announcement. */
  | { type: 'mapEventStart'; kind: MapEventKind; wave: number }
  /**
   * The map event is over: objective done (success) or the wave ended first; the fiches it gave (0 if it failed).
   * `declined` = never played (a wager nobody took, wager.ts): not a failure, nothing lost.
   */
  | { type: 'mapEventEnd'; kind: MapEventKind; success: boolean; declined: boolean; fiches: number }
  /** You walked to the Soul Well (soulWell.ts): it wakes up, and from now on the kills leave souls. Its mouth. */
  | { type: 'soulWellWake'; x: number; y: number; z: number }
  /** You caught a soul (worth `value`): you now carry `carried`. Where it was. */
  | { type: 'soulCollected'; x: number; y: number; z: number; value: number; carried: number }
  /** A soul on the ground went out before you caught it. Where it was. */
  | { type: 'soulFaded'; x: number; y: number; z: number }
  /** You dropped `souls` into the well: it now holds `total` of `goal`. */
  | { type: 'soulsDeposited'; souls: number; total: number; goal: number }
  /** You walked to the preacher of "Spettacolo Cruento" (sermon.ts): he wakes up, his circle opens. Where he stands. */
  | { type: 'sermonWake'; x: number; y: number; z: number }
  /** HIGH NOON started OUTSIDE the preacher's circle: it doesn't count for the show. */
  | { type: 'sermonMissed' }
  /** You took the devil's wager at the table (wager.ts): the next wave is played with this curse. */
  | { type: 'wagerAccepted'; curse: WagerCurse }
  /** The wave you bet on starts: the curse is on you until it ends. */
  | { type: 'wagerCurse'; curse: WagerCurse; wave: number }
  /** A bell of the bells event rang (bells.ts): the `index`-th of `count`, where it hangs, and whether it was the last one. */
  /** La Taglia (bounty.ts): the outlaw is in town, here. */
  | { type: 'bountySpawned'; entityId: number; modifier: BountyModifier; x: number; y: number; z: number }
  /** The shielded outlaw's shield broke (up = false) or is full again (up = true). Where its body is. */
  | { type: 'bountyShield'; entityId: number; up: boolean; x: number; y: number; z: number }
  /** The "Polveriera" outlaw lit a stick (the warning: bountyThrowWindup s), and threw it. Where its hand is. */
  | { type: 'bountyWindup'; entityId: number; x: number; y: number; z: number }
  | { type: 'bountyThrow'; entityId: number; x: number; y: number; z: number }
  /** The wave ended with the outlaw alive: it got away from here. */
  | { type: 'bountyEscaped'; entityId: number; x: number; y: number; z: number }
  | { type: 'bellRung'; index: number; count: number; x: number; y: number; z: number; last: boolean }
  /** You ran through a ring of the Pony Express (ponyExpress.ts): the `index`-th of `count`, where, and whether it was the last one. */
  | { type: 'ringPassed'; index: number; count: number; x: number; y: number; z: number; last: boolean }
  /** You touched the Ember Heart (emberHeart.ts): it wakes up and starts wandering. Where its middle is. */
  | { type: 'emberHeartWake'; x: number; y: number; z: number }
  /**
   * You killed an enemy while standing inside the heart's circle: its `souls` (its weight) fed the
   * heart, now at `total` of `goal`. From where the enemy died (the soul flies from there).
   */
  | { type: 'emberHeartFed'; fromX: number; fromY: number; fromZ: number; souls: number; total: number; goal: number }
  /** The jackal (jackal.ts) lost coins: you hit it. Where its sack is. */
  | { type: 'jackalCoins'; x: number; y: number; z: number; coins: number }
  /** The jackal got away (its time ran out, or the wave ended): it vanished in a puff of fire, here (its feet). */
  | { type: 'jackalEscaped'; x: number; y: number; z: number }
  | { type: 'ghoulAttack'; entityId: number }
  | { type: 'ghoulLunge'; entityId: number } // starts crouching for a pounce (the warning)
  /** A hound starts its ambush: the howl (the warning). */
  | { type: 'houndHowl'; entityId: number }
  /** A hound opens its jaws: the bite lands in houndBiteWindup seconds. */
  | { type: 'houndBite'; entityId: number }
  /** A bull stops to aim a charge: pawing and snorting (the warning). */
  | { type: 'bullAim'; entityId: number }
  /** A bull starts its charge (direction locked). */
  | { type: 'bullCharge'; entityId: number }
  /** A charging bull slams into a wall: dazed. */
  | { type: 'bullCrash'; entityId: number }
  /** The Damned Smith raises its hammer (the warning: the slam comes in smithSlamWindup). */
  | { type: 'smithWindup'; entityId: number }
  /** The hammer hits the ground at (x, y, z): a shockwave ring starts spreading from there. */
  | { type: 'smithSlam'; entityId: number; x: number; y: number; z: number }
  /** The Smith starts swinging its chain (the warning: the hook flies in smithHookWindup). */
  | { type: 'smithHookAim'; entityId: number }
  /** The hook leaves its hand. */
  | { type: 'smithHookThrow'; entityId: number }
  /** The hook bit you: the pull starts. */
  | { type: 'smithHookHit'; entityId: number }
  /** The hook missed (a wall, out of range) or the chain snapped: it comes back. */
  | { type: 'smithHookEnd'; entityId: number }
  /** A Damned Smith joined the wave (the announcement). first = the first of the wave's `total`. */
  | { type: 'smithArrived'; entityId: number; first: boolean; total: number }
  /** An eye-bat starts charging a shot (the warning: glow + whine). */
  | { type: 'eyebatCharge'; entityId: number }
  /** An eye-bat fires: a projectile leaves its eye. */
  | { type: 'eyebatShot'; entityId: number; projectileId: number }
  /** A sharpshooter starts aiming: the red laser lights up (the warning). */
  | { type: 'sharpshooterAim'; entityId: number }
  /** The laser stops following you: the shot comes in sharpshooterLockTime seconds. */
  | { type: 'sharpshooterLock'; entityId: number }
  /** A sharpshooter fires: a bullet leaves the rifle. */
  | { type: 'sharpshooterShot'; entityId: number; projectileId: number }
  /** A projectile hit the level or the player (where, and the surface normal). */
  | { type: 'projectileHit'; kind: 'fireball' | 'bullet'; x: number; y: number; z: number; nx: number; ny: number; nz: number; player: boolean }
  /** The melee attack starts (the leg or the shovel swings: whoosh). */
  /**
   * A melee attack starts. The lasso's also says what it's thrown at:
   * `targetId` = the entity it will catch (-1 = nothing in reach: it flies to
   * `to`, the end of its reach or the wall in the way). The loop flies there
   * during the wind-up (render/lassoRope.ts).
   */
  | { type: 'kickStart'; tool: MeleeTool; targetId?: number; to?: { x: number; y: number; z: number } }
  /**
   * The foot (or the blade) lands: how many things it hit (0 = hit the air),
   * and WHERE on each one (the side of its body facing you, at chest
   * height): sparks go there, and blood if it's `flesh` (not a steel target).
   */
  | {
      type: 'kickLand';
      tool: MeleeTool;
      hits: number;
      at: { x: number; y: number; z: number; flesh: boolean }[];
      /** Damage multiplier of this swing (card "Slancio"; 1 = a normal hit). */
      power: number;
    }
  /**
   * The lasso's grappling hook (lasso.ts): thrown toward (x, y, z) (`miss`:
   * nothing there, it'll come back empty), caught something (`entityId`: an
   * enemy, -1 = the level), and let go (released, too far, snagged, or arrived).
   */
  | { type: 'hookThrow'; x: number; y: number; z: number; miss: boolean }
  | { type: 'hookAttach'; x: number; y: number; z: number; entityId: number }
  | { type: 'hookRelease'; x: number; y: number; z: number; attached: boolean; sling: boolean }
  /** Card "Pogo": a shovel hit bounced you up. */
  | { type: 'pogo'; x: number; y: number; z: number }
  /** Card "Onda di slancio": a wave along the ground from (x, z) toward (dx, dz) (a unit vector), `length` long and `width` wide. */
  | { type: 'momentumWave'; x: number; y: number; z: number; dx: number; dz: number; length: number; width: number }
  /** Card "Schianto dal cielo": the dive started / the shockwave where you landed. */
  | { type: 'skyDive' }
  | { type: 'skySlam'; x: number; y: number; z: number; radius: number; hits: number }
  | { type: 'dryFire' } // pulled the trigger with an empty cylinder
  /**
   * A reload starts; `seconds` = how long it lasts (cards can change it: the
   * animation and the sounds follow). `forged` = the gun reinforced at the
   * Forge: the akimbo revolvers' reload is the spin (both guns twirled round
   * the finger), the pump-action's is one shell at a time.
   */
  | { type: 'reloadStart'; weapon: WeaponId; seconds: number; forged: boolean }
  /**
   * One round pushed into a gun: the carbine's or the pump-action's one-by-one
   * reload, or the revolver's "Ricarica in scivolata" card.
   */
  | { type: 'reloadRound'; weapon: WeaponId }
  /** A reload is over (done or stopped by a click). `forged`: the pump-action slams its fore-end shut now. */
  | { type: 'reloadEnd'; weapon: WeaponId; forged: boolean }
  /** You bought something at a shop (sound, the panel's thanks). */
  | { type: 'purchase'; item: PurchaseId; price: number }
  /** You carry one melee weapon: the other one (already bought) taken back from the counter, free (shop.ts). */
  | { type: 'meleeSwap'; item: MeleeId }
  /**
   * A purchase the simulation refused: not enough money, already yours, too far from the vendor,
   * or (a card) not on the counter / weapon not yours / weapon maxed out.
   */
  | { type: 'purchaseFailed'; item: PurchaseId; reason: 'money' | 'owned' | 'far' | 'unavailable' }
  /** A gun reinforced at the Forge (forge.ts): sound, the panel's line. */
  | { type: 'forged'; weapon: WeaponId; level: number }
  /** The Forge said no (forge.ts, ForgeRefusal). */
  | { type: 'forgeFailed'; weapon: WeaponId; reason: ForgeRefusal }
  /** A drink poured at the saloon (drinks.ts): which one and its new level. */
  | { type: 'drinkBought'; drink: DrinkId; level: number }
  | { type: 'drinkFailed'; drink: DrinkId; reason: DrinkRefusal }
  /** The undertaker's coffin (relics.ts): opened, and what came out (`count` = copies you have now, this one included). */
  | { type: 'coffinOpened'; relic: RelicId; count: number; price: number }
  | { type: 'coffinFailed'; reason: CoffinRefusal }
  /** You collected a pickup (sound, flash on the HUD). */
  | { type: 'pickup'; kind: PickupKind; x: number; y: number; z: number };
