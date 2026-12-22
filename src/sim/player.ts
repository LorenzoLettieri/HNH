import { raycastBoxes } from './raycast';
import { hasDrink, maxHealth, noDrinks, type DrinkId } from './drinks';
import type { InputCommand } from './command';
import { findWall, moveAndCollide, overlapsAny } from './collision';
import type { World } from './world';
import { ventUnder } from './props';
import { secondsToTicks, tuning } from './config';
import type { AmmoType, GearId, MeleeId, WeaponId } from './weapon';
import { applyHook, hooked, noHook, type HookState } from './lasso';
import type { SimEvent } from './events';
import { hasCard, noCards, type CardId } from './upgrades';
import type { WagerCurse } from './wager';
import { damageTakenScale, noRelics, type RelicId } from './relics';

// Pure data: no Three.js, no DOM. Can be copied, compared, sent over the network.
export interface PlayerState {
  /** Position of the feet, meters. */
  x: number;
  y: number;
  z: number;
  /** Velocity, meters per second. */
  vx: number;
  vy: number;
  vz: number;
  yaw: number;
  pitch: number;
  /** Standing on the ground (true) or airborne (false). */
  onGround: boolean;
  /**
   * The slope under your feet (meters up per meter along X and Z), 0 on flat
   * ground: a pitched roof (Box.rise). Downhill a slide speeds up.
   */
  slopeX: number;
  slopeZ: number;
  /** Was jump held during the previous tick? Used to detect a new press. */
  jumpHeld: boolean;
  /** Ticks left in which a jump is still allowed after leaving the ground. */
  coyoteTicks: number;
  /** Ticks left in which a recent jump press is still waiting to happen. */
  jumpBufferTicks: number;
  /** Crouched: shorter collision box, lower camera. Also true while sliding. */
  crouched: boolean;
  /** Sliding: low friction, keeps momentum. */
  sliding: boolean;
  /** Ticks left before a new slide can give a speed boost again. */
  slideCooldownTicks: number;
  /** Wall jumps still available before touching the ground. */
  wallJumpsLeft: number;
  /** Ticks left before another wall jump is allowed. */
  wallJumpCooldownTicks: number;
  /** Ticks spent on the ground since the last landing (big number = "long ago"). */
  groundTicks: number;
  /** Ticks spent in the air since leaving the ground (0 on the ground). */
  airTicks: number;

  // --- Weapons (see weapon.ts) ---
  /** The GUN in your hands (or, with a melee weapon drawn, the one that comes back up). */
  weapon: WeaponId;
  /**
   * The ONE melee weapon you carry (key 5 and F): the last one bought, or
   * swapped back at the armory (shop.ts); null = none (your boot). See MELEE in weapon.ts.
   */
  melee: MeleeId | null;
  /** That melee weapon is in your HANDS (key 5), instead of the gun: see heldItem in weapon.ts. */
  meleeDrawn: boolean;
  /** Ticks left before the weapon you just switched to is ready (0 = ready). */
  switchTicks: number;
  /**
   * Rounds IN each weapon (revolver's cylinder, shotgun's barrels, carbine's
   * magazine tube). A Record keyed by WeaponId (plain data, serializable):
   * adding a weapon = adding a key.
   */
  loaded: Record<WeaponId, number>;
  /**
   * Spare rounds in your pockets, per AMMO TYPE (the revolver and the
   * carbine share the bullets): the reload moves them into the gun.
   */
  reserve: Record<AmmoType, number>;
  /**
   * Aiming down the sights (the carbine): ticks spent raising the gun to the
   * eye, from 0 (from the hip) up to rifleAdsTime. See adsAmount in weapon.ts.
   */
  adsTicks: number;
  /**
   * Which weapons (and gear: the shovel) you own. You start with the
   * revolver; the rest is bought at the armory (shop.ts). Slots you don't
   * own are skipped; owning the shovel turns the kick into a shovel swing.
   */
  owned: Record<GearId, boolean>;
  /**
   * The vildenaro in your pocket: the game's money (coins dropped by the
   * enemies, spent in the shops). On the player, not in the game's stats:
   * in multiplayer every player has their own wallet.
   */
  money: number;
  /**
   * Upgrade cards bought for each weapon (upgrades.ts), in the order you
   * bought them: how many = the weapon's level. Lost when you die.
   */
  cards: Record<GearId, CardId[]>;
  /**
   * Seed of the cards drawn at the armory (upgrades.ts): rolled once per
   * game, so the counter shows the same cards until you buy one.
   */
  cardSeed: number;
  /**
   * Damned Iron in your inventory: dropped by the special enemy of waves
   * 9, 19, 29... (docs/DESIGN.md §6d), spent at the Forge. Lost when you die.
   */
  damnedIron: number;
  /**
   * Fiches: earned by completing a map event (mapEvents.ts), spent at the
   * saloon on the barman's drinks, the pacts (docs/DESIGN.md §5). Lost when you die.
   */
  fiches: number;
  /** The barman's drinks you've had: a level per drink, 0 = never (drinks.ts). Lost when you die. */
  drinks: Record<DrinkId, number>;
  /** The undertaker's relics: how many copies of each (relics.ts). Lost when you die. */
  relics: Record<RelicId, number>;
  /** Times you've opened the coffin this game: its price grows with it (coffinPrice in relics.ts). */
  coffinOpens: number;
  /** Relic "Sangue freddo": ticks toward the next bit of health (relics.ts stepRegen). */
  regenTicks: number;
  /**
   * Forge level of each gun: 0 = plain, 1 = reinforced (more damage, and
   * one day a new look: akimbo revolvers, a pump-action, a scope). Lost when you die.
   */
  forged: Record<WeaponId, number>;
  /** Ticks left before the next shot is allowed. */
  fireCooldownTicks: number;
  /** Ticks left in which a recent click is still waiting to fire. */
  fireBufferTicks: number;
  /** Was fire held during the previous tick? (semi-auto: one click = one shot) */
  fireHeld: boolean;
  /** Ticks left until the reload finishes (0 = not reloading). */
  reloadTicks: number;
  /** Was alternate fire held during the previous tick? (fanning starts on a new press) */
  altFireHeld: boolean;
  /** The buffered click was a right click: when the gun is ready, start fanning instead of one shot. */
  fanQueued: boolean;
  /** Shots still to fire in the fanning burst (0 = not fanning). See weapon.ts. */
  fanShotsLeft: number;
  /** Card "Ricarica in scivolata": ticks of sliding still needed for the next round (weapon.ts). */
  slideReloadTicks: number;
  /**
   * You wall-jumped and haven't fired or landed since: the card "Colpo da
   * cavaliere" makes that shot a critical hit (weapon.ts). Set without the
   * card too: it's just a fact about the jump, the weapon decides what it's worth.
   */
  wallJumpShot: boolean;
  /**
   * The damage factor of the shot being fired right now (set by stepWeapon
   * just before it fires): "Mano del morto" makes the last round ×3. The
   * dynamite stick takes it with it (game.ts), its blast comes later.
   */
  shotPower: number;
  /** "Cambio lampo": ticks left in which the next shot is a critical (0 = none). */
  quickDrawTicks: number;
  /** "Ali del corvo": jumps left in mid-air (refilled on landing). */
  airJumpsLeft: number;
  /** The highest point of the current flight (= your feet when on the ground): how far you fell, for "Zoccolo del diavolo". */
  peakY: number;
  /** "Scia di brace": meters slid since the last patch of fire. */
  emberTrailMeters: number;
  /** "Fondina calda": ticks toward the next round for each gun in the holster. */
  holsterTicks: Record<WeaponId, number>;
  /** "Ultimo respiro": already used in this wave; and "it just saved you this tick" (game.ts throws the enemies away). */
  lastBreathUsed: boolean;
  lastBreathNow: boolean;
  /** "Contratto del becchino": kills since you last took damage, and the max health they've earned so far. */
  cleanKills: number;
  contractHealth: number;
  /** "Mano del baro": max health lost to failed map events. */
  cardSharpPenalty: number;
  /**
   * The devil's wager (wager.ts): the curse you're playing this wave with,
   * null = none. Switched on and off by the event; read with hasCurse.
   */
  curse: WagerCurse | null;
  /**
   * Card "Volo di piombo": shells spent on shotgun jumps since you left the
   * ground. A kill before landing gives them back (refundLeadFlight in weapon.ts).
   */
  leadFlightShells: number;
  /** Ticks since you last fired any weapon (card "Duellante"). */
  quietTicks: number;
  /** Card "Dead Eye": critical hits stored toward the next lock-on burst. */
  deadEyeCharge: number;
  /** Card "Dead Eye": the enemies (ids) the burst in progress is locked onto, in order. */
  deadEyeTargets: number[];
  /** Card "Angelo della morte": a wall jump lit it; stays on until you touch the ground. */
  angelAir: boolean;
  /** Card "Detonatore": was the alternate fire held last tick (a press, not a hold, sets the sticks off). */
  detonatorPrev: boolean;
  /** Card "Catena aerea": shovel hits since you left the ground. */
  airChain: number;
  /** Card "Condanna": a counter that orders the marks (the oldest goes when a sixth comes). */
  markSeq: number;
  /** Ticks you've been holding the carbine's aim (0 = not aiming; card "Quickscope"). */
  aimHeldTicks: number;

  // --- Kick (see kick.ts) ---
  /** Ticks since the kick started (0 = not kicking). The foot lands at kickWindup. */
  kickTicks: number;
  /** Ticks left before the next kick is allowed. */
  kickCooldownTicks: number;
  /** Was kick held during the previous tick? (one press = one kick) */
  kickHeld: boolean;
  /** This melee attack put the gun away (it was in your hands): it comes back up at the end (kick.ts). */
  kickGunAway: boolean;
  /** The lasso's throw: the entity it's flying at (picked at the press, -1 = none: kick.ts). */
  lassoTargetId: number;
  /** Card "Schianto dal cielo": diving from the sky, the shockwave goes off where you land (kick.ts). */
  skyDive: boolean;
  /** Card "Scia Napalm": meters flown on the rope since the last patch of fire (game.ts). */
  napalmMeters: number;
  /** The lasso's grappling hook (the right button with the lasso in your hands: lasso.ts). */
  hook: HookState;

  // --- Health ---
  /** No regeneration: health comes back only from pickups (future). */
  health: number;
}

export function createPlayer(x = 0, y = 0, z = 0): PlayerState {
  return {
    x,
    y,
    z,
    vx: 0,
    vy: 0,
    vz: 0,
    yaw: 0,
    pitch: 0,
    onGround: true,
    slopeX: 0,
    slopeZ: 0,
    jumpHeld: false,
    coyoteTicks: 0,
    jumpBufferTicks: 0,
    crouched: false,
    sliding: false,
    slideCooldownTicks: 0,
    wallJumpsLeft: tuning.wallJumpsMax,
    wallJumpCooldownTicks: 0,
    groundTicks: 999,
    airTicks: 0,
    weapon: 'revolver',
    switchTicks: 0,
    loaded: fullWeapons(),
    reserve: startingReserve(),
    adsTicks: 0,
    owned: startingWeapons(),
    money: 0,
    cards: noCards(),
    cardSeed: 0,
    damnedIron: 0,
    fiches: 0,
    drinks: noDrinks(),
    relics: noRelics(),
    coffinOpens: 0,
    regenTicks: 0,
    forged: noForge(),
    fireCooldownTicks: 0,
    fireBufferTicks: 0,
    fireHeld: false,
    reloadTicks: 0,
    altFireHeld: false,
    fanQueued: false,
    fanShotsLeft: 0,
    slideReloadTicks: 0,
    wallJumpShot: false,
    shotPower: 1,
    quickDrawTicks: 0,
    airJumpsLeft: 0,
    peakY: y,
    emberTrailMeters: 0,
    holsterTicks: { revolver: 0, shotgun: 0, rifle: 0, dynamite: 0 },
    lastBreathUsed: false,
    lastBreathNow: false,
    cleanKills: 0,
    contractHealth: 0,
    cardSharpPenalty: 0,
    curse: null,
    leadFlightShells: 0,
    quietTicks: 0,
    deadEyeCharge: 0,
    deadEyeTargets: [],
    angelAir: false,
    detonatorPrev: false,
    airChain: 0,
    markSeq: 0,
    aimHeldTicks: 0,
    kickTicks: 0,
    kickCooldownTicks: 0,
    kickHeld: false,
    kickGunAway: false,
    lassoTargetId: -1,
    skyDive: false,
    napalmMeters: 0,
    hook: noHook(),
    melee: null,
    meleeDrawn: false,
    health: tuning.playerMaxHealth,
  };
}

export function copyPlayer(from: PlayerState, to: PlayerState): void {
  Object.assign(to, from); // copies numbers and booleans...
  // ...but `reserve` is an object: Object.assign would copy the REFERENCE, and
  // both players would share the same pockets. Copy it by value (a shallow
  // copy is enough: inside it there are only numbers).
  to.reserve = { ...from.reserve };
  to.loaded = { ...from.loaded };
  to.owned = { ...from.owned }; // same story
  to.forged = { ...from.forged };
  to.drinks = { ...from.drinks };
  to.relics = { ...from.relics };
  to.hook = { ...from.hook };
  // Arrays inside an object: one level deeper (each array copied too).
  to.cards = {
    revolver: [...from.cards.revolver],
    shotgun: [...from.cards.shotgun],
    rifle: [...from.cards.rifle],
    dynamite: [...from.cards.dynamite],
    shovel: [...from.cards.shovel],
    lasso: [...from.cards.lasso],
  };
}

/** Height of the player's collision box right now (shorter when crouched). */
export function currentHeight(p: PlayerState): number {
  return p.crouched ? tuning.crouchHeight : tuning.playerHeight;
}

/** Height of the eyes above the feet (lower when crouched). Bullets start here. */
export function currentEyeHeight(p: PlayerState): number {
  return p.crouched ? tuning.crouchEyeHeight : tuning.eyeHeight;
}

/** Horizontal speed (ignores vertical velocity), m/s. */
export function horizontalSpeed(p: PlayerState): number {
  return Math.hypot(p.vx, p.vz);
}

/** Advances the player by exactly one tick of `dt` seconds. */
export function stepPlayer(p: PlayerState, cmd: InputCommand, world: World, dt: number, events: SimEvent[]): void {
  p.yaw = cmd.yaw;
  p.pitch = cmd.pitch;

  // 1. Where does the player WANT to go? (unit vector on the ground plane, or zero)
  const fwdX = -Math.sin(p.yaw);
  const fwdZ = -Math.cos(p.yaw);
  const rightX = Math.cos(p.yaw);
  const rightZ = -Math.sin(p.yaw);

  let wishX = fwdX * cmd.forward + rightX * cmd.strafe;
  let wishZ = fwdZ * cmd.forward + rightZ * cmd.strafe;
  const len = Math.hypot(wishX, wishZ);
  if (len > 0) {
    wishX /= len;
    wishZ /= len;
  }

  // 2. Crouch and slide (see the function for the rules).
  updateCrouchAndSlide(p, cmd.crouch, world);

  // 3. Steam vents: standing on one launches you (keeping your horizontal speed).
  if (p.onGround) {
    const vent = ventUnder(world.props, p.x, p.y, p.z);
    if (vent) {
      events.push({ type: 'ventLaunch' });
      p.vy = vent.up;
      p.vx += vent.pushX ?? 0;
      p.vz += vent.pushZ ?? 0;
      p.onGround = false;
      p.sliding = false;
      p.coyoteTicks = 0; // a jump press this tick must not override the launch
    }
  }

  // 4. Jump.
  // A "press" is a new press (or every tick while held, with tuning.autoBhop).
  // Pressing doesn't jump directly: it fills the buffer, which stays "armed"
  // for a few ticks. So a press slightly before landing isn't lost.
  const jumpPressed = cmd.jump && (tuning.autoBhop || !p.jumpHeld);
  p.jumpHeld = cmd.jump;
  if (jumpPressed) p.jumpBufferTicks = secondsToTicks(tuning.jumpBufferTime);

  // On the ground the coyote timer is kept full; in the air it runs out.
  if (p.onGround) p.coyoteTicks = secondsToTicks(tuning.coyoteTime);

  const canJump = p.onGround || p.coyoteTicks > 0;
  if (p.jumpBufferTicks > 0 && canJump) {
    // A "hop": jumping again shortly after landing. Reward it with a bit of speed.
    const isHop = p.onGround && p.groundTicks <= secondsToTicks(tuning.bhopGraceTime);
    if (isHop) addSpeedAlongVelocity(p, tuning.bhopBoost);
    events.push({ type: 'jump', hop: isHop, slide: p.sliding });
    // Running UP a slope you already rise (vy > 0, the slope's speed): the
    // jump adds to it, a ramp jump. On flat ground vy is 0 here.
    p.vy = tuning.jumpSpeed + (p.onGround ? Math.max(0, p.vy) : 0);
    p.onGround = false;
    p.sliding = false; // slide-jump: the slide ends, its speed stays with you
    p.jumpBufferTicks = 0;
    p.coyoteTicks = 0; // no double jump through coyote time
    // Note: we skip ground friction on the jump tick. If you jump the instant
    // you land, friction never touches you and you keep all your speed:
    // that's what makes bunny hopping (and slide-hopping) work.
  } else if (p.jumpBufferTicks > 0 && !p.onGround) {
    // In the air: a wall jump if there's a wall, otherwise (drink "Ali del
    // corvo") a jump off nothing. The wall comes first: it's free, the
    // crow's jump is kept for when there's no wall.
    const wall = p.wallJumpsLeft > 0 && p.wallJumpCooldownTicks === 0 && tryWallJump(p, world);
    if (wall) {
      events.push({ type: 'wallJump', left: p.wallJumpsLeft, nx: wall.nx, nz: wall.nz });
      p.wallJumpShot = true;
      p.angelAir = hasCard(p, 'angel'); // card "Angelo della morte"
    } else if (p.airJumpsLeft > 0 && jumpPressed && !landingSoon(p, world)) {
      // Only a NEW press, and not just before landing: that's the bunny
      // hopper's early press, the buffer turns it into a hop on landing.
      // Spending the crow's jump on it would kill the hop.
      p.airJumpsLeft--;
      // A fresh jump: the fall so far is forgotten (max, not +=: jumping
      // while going up fast, like off a vent, must not slow you down).
      p.vy = Math.max(p.vy, tuning.crowJumpSpeed);
      p.jumpBufferTicks = 0;
      events.push({ type: 'airJump', x: p.x, y: p.y, z: p.z });
    }
  }

  // Both timers count down by one each tick.
  if (p.jumpBufferTicks > 0) p.jumpBufferTicks--;
  if (!p.onGround && p.coyoteTicks > 0) p.coyoteTicks--;
  if (p.slideCooldownTicks > 0) p.slideCooldownTicks--;
  if (p.wallJumpCooldownTicks > 0) p.wallJumpCooldownTicks--;

  // 5. Movement, depending on the state we're in.
  if (p.sliding) {
    // Sliding: very little friction, and only a bit of steering (like in the air).
    applyFriction(p, tuning.slideFriction, dt);
    accelerate(p, wishX, wishZ, tuning.maxGroundSpeed, tuning.airSpeedCap, tuning.slideSteer, dt);
    slideDownhill(p, dt);
  } else if (p.onGround && !hooked(p)) {
    // On foot (standing or crouch-walking): friction + ground acceleration.
    // (Not while the lasso's rope pulls you: friction would eat the pull.
    // Hooked, your boots steer like in the air.)
    // Right after landing there's a grace window with no friction: a hop
    // within it keeps all your speed (forgiving bunny hopping).
    const maxSpeed = p.crouched ? tuning.crouchSpeed : tuning.maxGroundSpeed;
    if (p.groundTicks >= secondsToTicks(tuning.bhopGraceTime)) {
      applyFriction(p, tuning.groundFriction, dt);
    }
    accelerate(p, wishX, wishZ, maxSpeed, maxSpeed, tuning.groundAccel, dt);
  } else {
    // In the air: Quake air acceleration (air-strafing) + air control.
    // (No extra "air brake" needed: Quake's acceleration already slows you
    // down hard when you hold the opposite direction.)
    accelerate(p, wishX, wishZ, tuning.maxGroundSpeed, tuning.airSpeedCap, tuning.airAccel, dt);
    airSteer(p, wishX, wishZ, dt);
  }

  // Gravity applies ALWAYS, even on the ground: every tick it pushes us a tiny
  // bit into the floor, the collision pushes us back up and says "landed".
  // That's how we know we're still standing on something (and not on air,
  // e.g. after walking off a ledge).
  p.vy -= tuning.gravity * dt;
  // The lasso's grappling hook, if it holds something (lasso.ts).
  applyHook(p, dt);

  // 6. Move, colliding with the level.
  const wasOnGround = p.onGround;
  const { landed, slopeX, slopeZ } = moveAndCollide(p, tuning.playerRadius, currentHeight(p), world.boxes, dt);
  p.onGround = landed;
  p.slopeX = slopeX;
  p.slopeZ = slopeZ;
  // Count ticks on the ground: 0 on the landing tick, then 1, 2, ...
  p.groundTicks = landed ? (wasOnGround ? p.groundTicks + 1 : 0) : 0;
  // Landing after a flight: say how long it was (the style rewards long ones).
  if (landed && !wasOnGround && p.airTicks > 0) events.push({ type: 'land', airTicks: p.airTicks, drop: p.peakY - p.y });
  p.airTicks = landed ? 0 : p.airTicks + 1;
  // The flight's highest point: on the ground it follows your feet.
  p.peakY = landed ? p.y : Math.max(p.peakY, p.y);
  if (landed) {
    p.airJumpsLeft = hasDrink(p, 'crowWings') ? tuning.crowJumps : 0; // drink: Ali del corvo
    p.wallJumpsLeft = tuning.wallJumpsMax; // touching ground recharges wall jumps
    p.wallJumpShot = false; // ...and the wall jump's shot was missed
    p.angelAir = false;
    // Card "Catena aerea": the chain ends one tick AFTER landing (the Sky slam, read on the landing tick, still counts it).
    if (wasOnGround) p.airChain = 0;
    p.leadFlightShells = 0; // ...and the shotgun jump's shells are spent for good
  }
  if (!landed) p.sliding = false; // slid off a ledge: now we're just falling

  // 7. Fell off the world (or asked to): back to the spawn point.
  if (p.y < tuning.killY || cmd.respawn) respawn(p, world);
}

/**
 * The crouch/slide rules, as a small state machine:
 * - crouch held, on the ground, fast enough → SLIDE (with a boost, if off cooldown);
 * - sliding and too slow                    → CROUCH (crouch-walking);
 * - crouch released                         → STAND UP, but only if there's room
 *                                             above (you might be under a beam).
 * In the AIR nothing changes: you keep the stance you jumped with until you
 * land. Crouching keeps the feet where they are and lowers the head, so
 * toggling it mid-air (crouch going up, stand going down) moved the camera
 * against gravity: the view barely dipped and you seemed to glide.
 * Holding crouch before landing still works: it applies on the first tick
 * on the ground (land → slide).
 */
function updateCrouchAndSlide(p: PlayerState, crouchHeld: boolean, world: World): void {
  if (!p.onGround) return;
  if (crouchHeld) {
    p.crouched = true;
    const speed = horizontalSpeed(p);
    if (!p.sliding && p.onGround && speed >= tuning.slideStartSpeed) {
      p.sliding = true;
      if (p.slideCooldownTicks === 0 && speed < tuning.slideBoostMaxSpeed) {
        // Boost along the current direction, without exceeding the cap.
        const boosted = Math.min(speed + tuning.slideBoost, tuning.slideBoostMaxSpeed);
        p.vx *= boosted / speed;
        p.vz *= boosted / speed;
        p.slideCooldownTicks = secondsToTicks(tuning.slideBoostCooldown);
      }
    }
    if (p.sliding && speed < tuning.slideStopSpeed) p.sliding = false;
  } else {
    p.sliding = false;
    // Stand up only if a full-height body fits here.
    if (p.crouched && !overlapsAny(p.x, p.y, p.z, tuning.playerRadius, tuning.playerHeight, world.boxes)) {
      p.crouched = false;
    }
  }
}

/**
 * Apex-style wall jump: a strong kick UP, a small push away from the wall,
 * and a speed boost ALONG the wall in the direction you're looking.
 * Run along a wall, jump, and you're launched forward and up.
 * Returns the wall's normal (null = no wall in reach, no jump).
 */
function tryWallJump(p: PlayerState, world: World): { nx: number; nz: number } | null {
  const wall = findWall(p, tuning.playerRadius, currentHeight(p), tuning.wallJumpReach, world.boxes);
  if (!wall) return null;

  // 1. Remove the part of our velocity going INTO the wall (dot product with
  //    the normal): we keep only the motion parallel to the wall.
  const into = p.vx * wall.nx + p.vz * wall.nz;
  if (into < 0) {
    p.vx -= into * wall.nx;
    p.vz -= into * wall.nz;
  }

  // 2. Boost along the wall, toward where we're looking. "Along the wall" =
  //    the look direction with its into-the-wall part removed (projection
  //    onto the wall plane). Looking straight at the wall → no boost, just up.
  const fwdX = -Math.sin(p.yaw);
  const fwdZ = -Math.cos(p.yaw);
  const dot = fwdX * wall.nx + fwdZ * wall.nz;
  let tx = fwdX - dot * wall.nx;
  let tz = fwdZ - dot * wall.nz;
  const tLen = Math.hypot(tx, tz);
  if (tLen > 0.3) {
    tx /= tLen;
    tz /= tLen;
    const boost = boostAt(horizontalSpeed(p), tuning.wallJumpBoost);
    p.vx += tx * boost;
    p.vz += tz * boost;
  }

  // 3. A small push off the wall (so you don't scrape along it) and the kick up.
  p.vx += wall.nx * tuning.wallJumpPush;
  p.vz += wall.nz * tuning.wallJumpPush;
  p.vy = tuning.wallJumpUp;
  p.wallJumpsLeft--;
  p.wallJumpCooldownTicks = secondsToTicks(tuning.wallJumpCooldown);
  p.jumpBufferTicks = 0;
  return wall;
}

/**
 * How much of a boost to give at the current speed. Full boost up to
 * bhopBoostFalloff, then it shrinks with the square of the speed:
 * at 2× the falloff speed you get 1/4 of it, at 3× 1/9... No hard cap, but
 * each extra m/s costs more and more hops: no 1000 km/h after two jumps.
 */
function boostAt(speed: number, boost: number): number {
  const ratio = tuning.bhopBoostFalloff / Math.max(speed, tuning.bhopBoostFalloff);
  return boost * ratio * ratio;
}

/** Adds speed in the direction we're already moving (horizontally). */
function addSpeedAlongVelocity(p: PlayerState, boost: number): void {
  const speed = horizontalSpeed(p);
  if (speed < 1) return; // standing still: no direction to boost
  const newSpeed = speed + boostAt(speed, boost);
  p.vx *= newSpeed / speed;
  p.vz *= newSpeed / speed;
}

/**
 * Air control (our addition to Quake's air movement): holding a direction
 * roughly where you're going turns your velocity toward it, keeping the same
 * speed. Precise landings, no "greasy" drift.
 * The effect scales with dot² (how aligned wish and velocity are): pure
 * strafing (A/D, wish perpendicular to velocity) is untouched, so
 * air-strafing still works exactly as before.
 */
function airSteer(p: PlayerState, wishX: number, wishZ: number, dt: number): void {
  if (wishX === 0 && wishZ === 0) return;
  const speed = horizontalSpeed(p);
  if (speed < 0.1) return;
  const dirX = p.vx / speed;
  const dirZ = p.vz / speed;
  const dot = dirX * wishX + dirZ * wishZ;

  if (dot > 0) {
    const k = Math.min(1, tuning.airControl * dot * dot * dt);
    let nx = dirX + (wishX - dirX) * k;
    let nz = dirZ + (wishZ - dirZ) * k;
    const len = Math.hypot(nx, nz);
    nx /= len;
    nz /= len;
    p.vx = nx * speed;
    p.vz = nz * speed;
  }
}

/** Spare rounds at the start: only for the weapons you start with (the shotgun's come when you buy it). */
function startingReserve(): Record<AmmoType, number> {
  return { bullets: tuning.revolverReserveStart, shells: 0, sticks: 0 };
}

/** Every weapon full (the ones you don't own too: they come loaded when you buy them). */
function fullWeapons(): Record<WeaponId, number> {
  return { revolver: tuning.revolverAmmo, shotgun: tuning.shotgunAmmo, rifle: tuning.rifleAmmo, dynamite: tuning.dynamiteAmmo };
}

/** You start with the revolver only (and your boots: no shovel). */
/** Every gun at forge level 0. */
function noForge(): Record<WeaponId, number> {
  return { revolver: 0, shotgun: 0, rifle: 0, dynamite: 0 };
}

function startingWeapons(): Record<GearId, boolean> {
  return { revolver: true, shotgun: false, rifle: false, dynamite: false, shovel: false, lasso: false };
}

export function respawn(p: PlayerState, world: World): void {
  p.airTicks = 0;
  p.x = world.spawn.x;
  p.y = world.spawn.y;
  p.z = world.spawn.z;
  p.vx = p.vy = p.vz = 0;
  p.crouched = false;
  p.sliding = false;
  p.contractHealth = 0; // (before the max health is read below)
  p.cardSharpPenalty = 0;
  p.curse = null;
  p.drinks = noDrinks(); // before the health: dead = no more drinks, back to the plain max
  p.relics = noRelics(); // ...and no more relics (a bigger heart included)
  p.coffinOpens = 0;
  p.regenTicks = 0;
  p.health = maxHealth(p);
  p.loaded = fullWeapons();
  p.reserve = startingReserve();
  p.adsTicks = 0;
  p.owned = startingWeapons(); // dead = start over: what you bought is gone
  p.weapon = 'revolver';
  p.melee = null; // back to your boots
  p.meleeDrawn = false;
  p.hook = noHook();
  p.lassoTargetId = -1;
  p.skyDive = false;
  p.kickGunAway = false;
  p.money = 0; // dead = the game starts over: empty pockets
  p.cards = noCards(); // ...and plain weapons
  p.damnedIron = 0;
  p.fiches = 0;
  p.lastBreathUsed = false;
  p.lastBreathNow = false;
  p.cleanKills = 0;
  p.contractHealth = 0;
  p.cardSharpPenalty = 0;
  p.forged = noForge();
  p.reloadTicks = 0;
  p.fanShotsLeft = 0;
  p.fanQueued = false;
  p.slideReloadTicks = 0;
  p.wallJumpShot = false;
  p.leadFlightShells = 0;
  p.quietTicks = 0;
  p.deadEyeCharge = 0;
  p.deadEyeTargets = [];
  p.angelAir = false;
  p.airChain = 0;
  p.aimHeldTicks = 0;
  p.switchTicks = 0;
  p.kickTicks = 0;
  p.kickCooldownTicks = 0;
}

/** Quake's friction: removes a slice of speed every tick, keeping the direction. */
function applyFriction(p: PlayerState, friction: number, dt: number): void {
  const speed = horizontalSpeed(p);
  if (speed < 0.001) {
    p.vx = 0;
    p.vz = 0;
    return;
  }
  const control = Math.max(speed, tuning.stopSpeed);
  const drop = control * friction * dt;
  const newSpeed = Math.max(speed - drop, 0);
  const scale = newSpeed / speed;
  p.vx *= scale;
  p.vz *= scale;
}

/**
 * Quake's acceleration. Key detail: it limits the speed ALONG wishdir
 * (dot product), not the total speed. This quirk is what makes
 * air-strafing and bunny hopping possible.
 *
 * - wishSpeed: how hard we push (scales the acceleration).
 * - speedCap:  the max speed we may reach ALONG wishdir. On the ground it's
 *              the run speed; in the air it's tiny (tuning.airSpeedCap).
 */
function accelerate(
  p: PlayerState,
  wishX: number,
  wishZ: number,
  wishSpeed: number,
  speedCap: number,
  accel: number,
  dt: number,
): void {
  if (wishX === 0 && wishZ === 0) return;
  // How fast are we already going in the wished direction?
  const currentSpeed = p.vx * wishX + p.vz * wishZ;
  const addSpeed = speedCap - currentSpeed;
  if (addSpeed <= 0) return;

  const accelSpeed = Math.min(accel * wishSpeed * dt, addSpeed);
  p.vx += accelSpeed * wishX;
  p.vz += accelSpeed * wishZ;
}

/**
 * Sliding down a slope: gravity pulls you along it. On a plane of gradient
 * G (= tan θ) the pull along the surface is g·sin θ; its horizontal part is
 * g·sin θ·cos θ = g·G / (1 + G²), pointing downhill (against the gradient
 * vector). × tuning.slopeSlideGravity: 1 = a frictionless sled. Sliding up a
 * slope it's the same force, slowing you down.
 */
function slideDownhill(p: PlayerState, dt: number): void {
  const G2 = p.slopeX * p.slopeX + p.slopeZ * p.slopeZ;
  if (G2 === 0) return;
  const pull = (tuning.gravity * tuning.slopeSlideGravity) / (1 + G2);
  p.vx -= p.slopeX * pull * dt;
  p.vz -= p.slopeZ * pull * dt;
}

/**
 * "Ali del corvo": is the floor about to come (within the jump buffer's
 * time, at this falling speed)? A ray straight down from your feet, as long
 * as the fall during the buffer plus a little.
 */
function landingSoon(p: PlayerState, world: World): boolean {
  if (p.vy > 0) return false; // still going up
  const reach = -p.vy * tuning.jumpBufferTime + 0.15;
  return raycastBoxes(p.x, p.y + 0.01, p.z, 0, -1, 0, reach, world.boxes) !== null;
}

/** Damages the player and pushes them away from (fromX, fromZ). */
export function hurtPlayer(p: PlayerState, amount: number, fromX: number, fromZ: number, push: number): void {
  // Relic "Pelle conciata": every hit is a bit softer (it multiplies whatever the caller already scaled).
  amount *= damageTakenScale(p);
  const after = p.health - amount;
  if (amount > 0) p.cleanKills = 0; // "Contratto del becchino": the clean streak is over
  // Drink "Ultimo respiro": once per wave, a lethal hit leaves you at 1.
  if (after <= 0 && p.health > 0 && hasDrink(p, 'lastBreath') && !p.lastBreathUsed) {
    p.health = 1;
    p.lastBreathUsed = true;
    p.lastBreathNow = true;
  } else {
    p.health = Math.max(0, after);
  }
  const dx = p.x - fromX;
  const dz = p.z - fromZ;
  const d = Math.hypot(dx, dz) || 1;
  p.vx += (dx / d) * push;
  p.vz += (dz / d) * push;
  p.vy = Math.max(p.vy, 2); // a little hop: the hit lifts you off your feet
  p.onGround = false;
}
