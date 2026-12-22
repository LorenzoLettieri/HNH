// Shops (docs/DESIGN.md §5, "Economia"): where the vildenaro gets spent.
// The simulation side is only two things:
// - "is the player close enough to a vendor to trade?" (shopInReach);
// - what each shop sells and for how much (shopCatalog).
// They live here, not in the UI, because one day the SERVER will have to say
// yes or no to a purchase: a client could claim to be next to the vendor
// from the other side of the map. Same rule as everything in src/sim: no DOM.
import { canAfford } from './drinks';
import type { InputCommand } from './command';
import { tuning } from './config';
import type { SimEvent } from './events';
import type { PlayerState } from './player';
import { CARDS, upgradeOffer, upgradePrice, type CardId } from './upgrades';
import { drawMelee, isMelee, switchWeapon, type GearId, type MeleeId } from './weapon';
import { hasCurse } from './wager';
import { reserveMax } from './relics';
import type { ShopSpawn, World } from './world';

/**
 * Everything on the armory's list: the weapons and the shovel, so an item id
 * IS a gear id. The revolver is listed too (always yours: you start with
 * it), because the list is also where you choose which weapon to upgrade.
 */
export type ShopItemId = GearId;

/**
 * Anything the command can ask to buy: a weapon from the catalog, or an
 * upgrade card from a weapon's paths (upgrades.ts). The ids never overlap.
 */
export type PurchaseId = ShopItemId | CardId;

function isCard(id: PurchaseId): id is CardId {
  return id in CARDS;
}

export interface ShopItem {
  id: ShopItemId;
  /** Price in vildenaro (read from tuning when asked: the debug panel can change it). */
  price: number;
}

/** What a kind of shop sells. One list per kind: the armory sells weapons. */
export function shopCatalog(kind: ShopSpawn['kind']): ShopItem[] {
  switch (kind) {
    case 'weapons':
      return [
        { id: 'revolver', price: 0 }, // never bought: you always have it
        { id: 'shotgun', price: tuning.shotgunPrice },
        { id: 'rifle', price: tuning.riflePrice },
        { id: 'dynamite', price: tuning.dynamitePrice },
        { id: 'shovel', price: tuning.shovelPrice },
        { id: 'lasso', price: tuning.lassoPrice },
      ];
    case 'forge':
      return []; // nothing for vildenaro: the Forge takes Damned Iron (forge.ts)
    case 'saloon':
      return []; // nothing for vildenaro: the barman takes fiches
  }
}

/**
 * The shop whose vendor is within reach, or null. "Within reach" = close
 * horizontally (a cylinder around the vendor, like the pickups) and on the
 * same floor: standing on the roof above him doesn't count.
 */
export function shopInReach(p: PlayerState, world: World): ShopSpawn | null {
  for (const shop of world.shops ?? []) {
    const near = Math.hypot(p.x - shop.x, p.z - shop.z) < tuning.shopReach;
    const sameFloor = Math.abs(p.y - shop.y) < tuning.shopReachHeight;
    if (near && sameFloor) return shop;
  }
  return null;
}

/** Do you already have it? */
export function ownsItem(p: PlayerState, id: ShopItemId): boolean {
  return p.owned[id];
}

/**
 * One tick of shopping: if the command asks to buy something, check
 * everything (a vendor within reach that sells it, not already yours, enough
 * vildenaro), then take the money and hand it over. Either way an event says
 * how it went: the UI only finds out from the events, it never guesses.
 */
export function stepShop(p: PlayerState, cmd: InputCommand, world: World, events: SimEvent[]): void {
  if (!cmd.buy) return;
  if (isCard(cmd.buy)) return buyCard(p, cmd.buy, world, events);
  const id = cmd.buy;
  const shop = shopInReach(p, world);
  const item = shop ? shopCatalog(shop.kind).find((i) => i.id === id) : undefined;
  if (!item) return void events.push({ type: 'purchaseFailed', item: id, reason: 'far' });
  // A melee weapon you bought before but left at the counter: swapped back for free.
  if (isMelee(id) && ownsItem(p, id) && p.melee !== id) return swapMelee(p, id, events);
  if (ownsItem(p, id)) return void events.push({ type: 'purchaseFailed', item: id, reason: 'owned' });
  if (!canAfford(p, item.price)) return void events.push({ type: 'purchaseFailed', item: id, reason: 'money' });

  p.money -= item.price;
  p.owned[id] = true;
  if (isMelee(id)) {
    // Not a gun: nothing to load. You carry ONE melee weapon: the new one
    // takes the old one's place (which stays yours, at the counter: swapMelee).
    // From now on the melee key swings it (kick.ts), and it goes to your hands.
    p.melee = id;
    if (!hasCurse(p, 'oneGun')) drawMelee(p, id, events);
    return void events.push({ type: 'purchase', item: id, price: item.price });
  }
  // A new weapon comes loaded, with the starting spare rounds, and goes
  // straight to your hands (you bought it to use it, right now).
  if (id === 'shotgun') {
    p.loaded.shotgun = tuning.shotgunAmmo;
    p.reserve.shells = Math.max(p.reserve.shells, tuning.shotgunReserveStart);
  }
  if (id === 'rifle') {
    // The carbine shoots the revolver's bullets: a box of them comes with it.
    p.loaded.rifle = tuning.rifleAmmo;
    p.reserve.bullets = Math.min(reserveMax(p, 'bullets'), p.reserve.bullets + tuning.rifleBuyBullets);
  }
  if (id === 'dynamite') {
    p.loaded.dynamite = tuning.dynamiteAmmo;
    p.reserve.sticks = Math.max(p.reserve.sticks, tuning.dynamiteReserveStart);
  }
  // (Not with the wager's "one gun" curse: it's yours, but it stays in the holster until the wave is over.)
  if (!hasCurse(p, 'oneGun')) switchWeapon(p, id, events);
  events.push({ type: 'purchase', item: id, price: item.price });
}

/**
 * You carry one melee weapon at a time. Once you've bought both, the vendor
 * keeps the other one for you: asking for it (cmd.buy, the same click as a
 * purchase) swaps them, free. Its cards stay with it (p.cards is per weapon).
 * If the old one was in your hands, the new one is (a draw, like a switch).
 */
function swapMelee(p: PlayerState, id: MeleeId, events: SimEvent[]): void {
  const inHands = p.meleeDrawn;
  p.melee = id;
  if (inHands) drawMelee(p, id, events);
  events.push({ type: 'meleeSwap', item: id });
}

/**
 * Buying an upgrade card. Same checks as a weapon, plus the card-specific
 * ones: the weapon must be yours, and the card must be BUYABLE right now
 * (the first card of a path if you haven't chosen, else the next of your path).
 * Otherwise a client could ask for any card it likes: "is it in the offer?"
 * is the server's question, not the panel's.
 */
function buyCard(p: PlayerState, id: CardId, world: World, events: SimEvent[]): void {
  const weapon = CARDS[id].weapon;
  const shop = shopInReach(p, world);
  if (shop?.kind !== 'weapons') return void events.push({ type: 'purchaseFailed', item: id, reason: 'far' });
  const price = upgradePrice(p, weapon);
  if (!p.owned[weapon] || price === null || !upgradeOffer(p, weapon).includes(id)) {
    return void events.push({ type: 'purchaseFailed', item: id, reason: 'unavailable' });
  }
  if (!canAfford(p, price)) return void events.push({ type: 'purchaseFailed', item: id, reason: 'money' });

  p.money -= price;
  p.cards[weapon].push(id); // the level goes up, and with it the next card of the path
  events.push({ type: 'purchase', item: id, price });
}
