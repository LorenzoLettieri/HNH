// The shop on screen: the "E · COMMERCIA" prompt when you're next to a vendor,
// and the panel that opens over the game (docs/DESIGN.md: the menu does NOT
// pause, the horde keeps coming; the mouse is free to click, so meanwhile you
// can't aim, but you can still move with WASD).
//
// This file only DRAWS: what's for sale, prices and "is the vendor within
// reach" come from the simulation (src/sim/shop.ts, src/sim/upgrades.ts).
//
// Two panels:
// - the MAIN one (right): every weapon. One you don't own has its price and is
//   bought with TWO clicks on its box: the first turns it into "CONFERMA", the
//   second buys (a misclick in a hurry, with the horde at the door, shouldn't
//   cost 800). One you own says "POTENZIA": a click opens...
// - ...the UPGRADE panel, to the left of the main one: the weapon's TWO PATHS
//   side by side, every card of both in full (src/sim/upgrades.ts). Bought:
//   gold. The next one: a box you buy with the same double click. The rest:
//   dimmed, but readable, with its price, so you can plan. Once you take a
//   path the other one is shown closed. A click on the same weapon again
//   closes the panel.
// A purchase click doesn't buy anything by itself: it queues a request
// (queueBuy in controls.ts) that the next tick carries to the simulation, and
// the answer comes back as an event ('purchase' / 'purchaseFailed', see onEvents).
// Opening and closing (E, Esc, walking away) are wired in main.ts.
// Markup and CSS in index.html (#shop, #shop-upgrades, #shop-prompt, #grab-hint).
import { canAfford } from '../sim/drinks';
import { mainKeyName, onKeybindsChange } from '../keybinds';
import { playMeleeSwap, playPurchase, playPurchaseDenied } from '../audio/sfx';
import { queueBuy } from '../controls';
import { tuning } from '../sim/config';
import type { SimEvent } from '../sim/events';
import type { PlayerState } from '../sim/player';
import { ownsItem, shopCatalog, type PurchaseId, type ShopItemId } from '../sim/shop';
import { chosenPath, PATHS, upgradeLevel, upgradeOffer, upgradePrice, upgradePriceAt, type CardId } from '../sim/upgrades';
import { isMelee, type GearId } from '../sim/weapon';
import type { ShopSpawn } from '../sim/world';
import { createForgeRows, FORGE_GREETING } from './forgeMenu';
import { BAR_GREETING, createBarRows } from './barMenu';
import './fonts';

/** Name and one line of description for each item: the UI's words, not the simulation's. */
const ITEM_TEXT: Record<ShopItemId, { name: string; desc: string }> = {
  revolver: {
    name: 'Revolver',
    desc: 'Sei colpi, preciso, in testa fa male. Tasto destro: il fanning svuota il tamburo in un attimo.',
  },
  shotgun: {
    name: 'Doppietta a canne mozze',
    desc: 'Due colpi, rosata larga. Da vicino non perdona, e a bruciapelo li manda a gambe all’aria.',
  },
  rifle: {
    name: 'Carabina a leva',
    desc: 'Otto colpi, stesse cartucce del revolver. Lenta, ma da lontano e in testa non sbaglia. Tasto destro per mirare.',
  },
  dynamite: {
    name: 'Lancia-dinamite',
    desc: 'Cinque candelotti nel tamburo. Rimbalzano e scoppiano dopo un attimo, o subito se toccano qualcuno. Ai tuoi piedi: un salto fino ai tetti.',
  },
  shovel: {
    name: 'Badile da becchino',
    desc: 'Arma melee (tasto 5, ed è anche il tuo F). Più lungo dello stivale, più largo, tre volte il danno. Se ne porta una: comprate tutte e due, qui le scambi gratis.',
  },
  lasso: {
    name: 'Lazo del mandriano',
    desc: 'Arma melee (tasto 5, e F). Sinistro: il cappio prende un nemico a nove metri e te lo trascina davanti. Destro: rampino, ti aggrappi dove guardi e voli. Se ne porta una sola.',
  },
};

/** The upgrade cards' words (docs/DESIGN.md §6c). Every card needs one: a missing one is a compile error. */
const CARD_TEXT: Record<CardId, { name: string; desc: string }> = {
  undertakerCylinder: {
    name: 'Tamburo del becchino',
    desc: 'Otto colpi nel tamburo invece di sei. Il fanning li svuota tutti.',
  },
  fastCylinder: {
    name: 'Tamburo veloce',
    desc: 'Ricarichi in due terzi del tempo. Le dita sanno già dove andare.',
  },
  slideReload: {
    name: 'Ricarica in scivolata',
    desc: 'Mentre scivoli col revolver in mano, un colpo entra nel tamburo ogni 0,3 secondi.',
  },
  riderShot: {
    name: 'Colpo da cavaliere',
    desc: 'Il primo colpo dopo un salto sul muro è sempre critico, ovunque colpisca. Finché non tocchi terra.',
  },
  angel: {
    name: 'Angelo della morte',
    desc: 'Dopo un salto sul muro, finché non tocchi terra: ogni colpo è critico e il tamburo non si svuota mai.',
  },
  quickHand: {
    name: 'Mano lesta',
    desc: 'Il fanning è più stretto e più veloce. Ogni uccisione durante la raffica le aggiunge un colpo, gratis.',
  },
  ricochet: {
    name: 'Ricochet a catena',
    desc: 'Un colpo critico non si ferma: il proiettile rimbalza di corpo in corpo, fino a quattro nemici, mai due volte sullo stesso.',
  },
  lastShot: {
    name: 'Ultimo colpo',
    desc: 'L’ultimo proiettile del tamburo esplode dove colpisce. Buono contro i gruppi.',
  },
  deadEye: {
    name: 'Dead Eye',
    desc: 'Cinque colpi critici caricano il mirino (un tic). La prossima raffica si aggancia: un proiettile alla testa di ognuno dei nemici che vedi, fino a otto.',
  },
  longBarrels: {
    name: 'Canne lunghe',
    desc: 'Rosata più stretta, e il danno pieno arriva due metri più lontano.',
  },
  dragonBreath: {
    name: 'Rosata ardente',
    desc: 'I pallini incendiari ora fanno di più: un nemico che muore bruciando esplode e dà fuoco a chi gli sta intorno. Una catena di roghi.',
  },
  mule: {
    name: 'Mulo',
    desc: 'Il doppio del contraccolpo. Sparati ai piedi e vola. Non va d’accordo col Calcio di piombo.',
  },
  leadStock: {
    name: 'Calcio di piombo',
    desc: 'Nessun contraccolpo, il doppio della spinta. Chi sbatte contro un muro si fa male. Non va d’accordo col Mulo.',
  },
  pointBlankLuck: {
    name: 'Bruciapelo fortunato',
    desc: 'Un’uccisione a bruciapelo ti rimette la cartuccia nella canna.',
  },
  doubleBang: {
    name: 'Doppio botto',
    desc: 'Con tutte e due le canne cariche, il primo colpo le spara insieme.',
  },
  leadFlight: {
    name: 'Volo di piombo',
    desc: 'Se in volo dopo uno shotgun jump uccidi qualcuno, la cartuccia ti torna indietro.',
  },
  bouncingPellets: {
    name: 'Pallini rimbalzanti',
    desc: 'I pallini che colpiscono il pavimento rimbalzano una volta.',
  },
  groupPush: {
    name: 'Spinta di gruppo',
    desc: 'La spinta a bruciapelo travolge anche chi sta dietro al primo nemico.',
  },
  floorBlast: {
    name: 'Rampa di piombo',
    desc: 'Se un pallino colpisce il pavimento vicino a te (tre metri), la rosata esplode. A te non fa niente: il contraccolpo ti lancia più su.',
  },
  duelist: {
    name: 'Colpo del boia',
    desc: 'Dopo un secondo e mezzo senza sparare, il colpo dopo fa il doppio, passa attraverso tutti i nemici in fila e, se uccide, la leva è già pronta. Un tic ti dice quando.',
  },
  gunslingerLever: {
    name: 'Leva da pistolero',
    desc: 'Precisa anche dall’anca, e la leva gira più veloce.',
  },
  piercing: {
    name: 'Perforante',
    desc: 'Il proiettile attraversa tutti i nemici in fila e anche i muri sottili: assi, persiane, casse (fino a tre).',
  },
  hawkEye: {
    name: 'Occhio di falco',
    desc: 'Mirando fino in fondo il critico vale sei volte invece di quattro. E un colpo sparato appena alzi il mirino (0,2 secondi) è sempre critico.',
  },
  quickscope: {
    name: 'Quickscope',
    desc: 'Un colpo sparato appena alzi il mirino (entro 0,2 secondi) è sempre critico.',
  },
  mark: {
    name: 'Condanna',
    desc: 'Il colpo marchia il nemico (fino a cinque insieme). Colpire un marchiato fa il doppio e metà di quel danno va a tutti gli altri marchiati.',
  },
  twoAtATime: {
    name: 'Due alla volta',
    desc: 'La ricarica infila due colpi per volta.',
  },
  leverFlash: {
    name: 'Leva lampo',
    desc: 'Un\'uccisione azzera la leva: spari subito il colpo dopo. In fila, la carabina diventa una mitragliatrice per i bersagli deboli.',
  },
  shortFuse: {
    name: 'Miccia corta',
    desc: 'La miccia brucia in metà tempo. Meno rimbalzi, più precisione: scoppia dove la vuoi.',
  },
  powderKeg: {
    name: 'Botte di polvere',
    desc: 'Più polvere in ogni candelotto: l’esplosione è larga il 40% in più.',
  },
  sticky: {
    name: 'Appiccicosa',
    desc: 'Il candelotto si incolla dove tocca: muro, pavimento e anche i nemici, che se lo portano dietro. Lì aspetta la miccia.',
  },
  rocket: {
    name: 'Razzo',
    desc: 'Vola dritto e veloce per mezzo secondo e scoppia al primo contatto, anche col terreno. Ai tuoi piedi: un salto molto più alto.',
  },
  salvo: {
    name: 'Salva',
    desc: 'Un colpo di razzo sono tre razzi a ventaglio, per un candelotto solo. Ai piedi: tre botti, un salto da record.',
  },
  guided: {
    name: 'Razzo guidato',
    desc: 'Il razzo brucia tre volte più a lungo e, tenendo premuto il tasto destro, curva verso dove guardi. Mira il mirino, non il bersaglio.',
  },
  detonator: {
    name: 'Detonatore',
    desc: 'Il tasto destro fa scoppiare tutti i tuoi candelotti incollati, uno dopo l\'altro. Minefield, poi la tua scelta.',
  },
  momentum: {
    name: 'Slancio',
    desc: 'Più corri, più fa male. Da nove metri al secondo il colpo vale doppio, poi triplo, fino al quadruplo: scivola o fai bhop e i ghoul volano via in un colpo.',
  },
  pogo: {
    name: 'Pogo',
    desc: 'Colpisci qualcosa mentre sei in aria e rimbalzi in su: di testa in testa, senza toccare terra.',
  },
  skySlam: {
    name: 'Schianto dal cielo',
    desc: 'Colpisci in aria guardando in basso e piombi giù: dove atterri parte un\'onda d\'urto, più larga e più forte quanto più in alto eri.',
  },
  airChain: {
    name: 'Catena aerea',
    desc: 'In aria ogni colpo di badile nello stesso volo vale di più (x2, x3, x4), e lo Schianto dal cielo cresce con la catena.',
  },
  parry: {
    name: 'Parata',
    desc: 'Il colpo rimanda indietro palle di fuoco e proiettili del tiratore, dove guardi, più veloci. Ora fanno male a loro.',
  },
  slideSweep: {
    name: 'Spazzata in scivolata',
    desc: 'In scivolata il colpo diventa un arco larghissimo e più lungo, e chi prende resta a terra un attimo.',
  },
  momentumWave: {
    name: 'Onda di slancio',
    desc: 'Al massimo dello slancio il colpo lancia un\'onda lungo il terreno: dodici metri, tre di larghezza, cento di danno e una spinta.',
  },
  longRope: {
    name: 'Rampino lungo',
    desc: 'Il rampino arriva una volta e mezza più lontano e ti tira più forte.',
  },
  slingshot: {
    name: 'Fionda',
    desc: 'Molla la corda in aria e la corda ti lancia: più velocità, nella direzione in cui stavi andando.',
  },
  doubleLoop: {
    name: 'Laccio multiplo',
    desc: 'Il cappio prende anche il nemico più vicino al primo, e quello più vicino al secondo: fino a quattro alla volta.',
  },
  slamYank: {
    name: 'Strattone che schianta',
    desc: 'Chi trascini e sbatte contro un muro o contro un altro nemico si fa male, e fa male anche all\'altro.',
  },
  hotRope: {
    name: 'Corda rovente',
    desc: 'Chi finisce nel cappio, o sotto il rampino, prende fuoco.',
  },
  bootArrival: {
    name: 'Arrivo di stivale',
    desc: 'Agganciato a un nemico col rampino, arrivi con un calcio in faccia: lo spinge via e lo stordisce. Se lo uccide, il rampino è subito pronto.',
  },
  napalmTrail: {
    name: 'Scia Napalm',
    desc: 'Mentre voli appeso alla corda lasci sul terreno sotto di te una scia di fuoco.',
  },
  cluster: {
    name: 'Reazione a catena',
    desc: 'Quando un tuo candelotto esplode, tutti gli altri tuoi candelotti nel raggio di quattro metri scoppiano un attimo dopo. Semina e fai crollare tutto.',
  },
  hellBounce: {
    name: 'Rimbalzo infernale',
    desc: 'Ogni rimbalzo fa più male: +25% di danno a rimbalzo, fino a quattro. I tiri di sponda pagano.',
  },
};

/** Weapon names in the upgrade panel's title. */
const WEAPON_NAMES: Record<GearId, string> = {
  revolver: 'Revolver',
  shotgun: 'Doppietta',
  rifle: 'Carabina',
  dynamite: 'Lancia-dinamite',
  shovel: 'Badile',
  lasso: 'Lazo',
};

/** The paths' names: [path A, path B] for each weapon (the cards are in PATHS, upgrades.ts). */
const PATH_TEXT: Record<GearId, readonly [{ name: string; tagline: string }, { name: string; tagline: string }]> = {
  revolver: [
    { name: 'Dead Eye', tagline: 'Raffiche che non perdonano' },
    { name: 'Cavaliere', tagline: 'Spara a mezz’aria, rimbalza' },
  ],
  shotgun: [
    { name: 'Mulo', tagline: 'Il contraccolpo è un trampolino' },
    { name: 'Spazzaneve', tagline: 'Spingi, sbatti, brucia' },
  ],
  rifle: [
    { name: 'Cecchino', tagline: 'Un colpo, un morto' },
    { name: 'Leva', tagline: 'Cadenza, fori nei muri' },
  ],
  dynamite: [
    { name: 'Razzo', tagline: 'Fuoco dritto e veloce' },
    { name: 'Mina', tagline: 'Piazza e fai saltare' },
  ],
  shovel: [
    { name: 'Cielo', tagline: 'Colpi in aria e schianti' },
    { name: 'Terra', tagline: 'Più corri, più fa male' },
  ],
  lasso: [
    { name: 'Rampino', tagline: 'Voli di corda in corda' },
    { name: 'Cappio', tagline: 'Prendi, strattona, schianta' },
  ],
};

const ROMAN = ['I', 'II', 'III'];

/** What he says after a purchase, and when you can't pay. */
const THANKS = '“Affare fatto. Trattala bene, e lei tratterà bene te.”';
const CARD_THANKS = '“Ora sì che ragiona. Torna quando vuoi altro ferro buono.”';
/** When he swaps your melee weapons. */
const SWAP_LINE = '“Te lo tengo io, l’altro. Un uomo porta un ferro solo per le mani.”';
const NO_MONEY = '“Con quei quattro spiccioli? Torna quando avrai il vildenaro, straniero.”';
/** The upgrade panel's note: nothing bought yet / on a path / maxed out. */
const NOTE_CHOOSE = 'Scegli un sentiero. Il primo che compri chiude l’altro, fino alla morte.';
const NOTE_NEXT = 'Il prossimo costerà di più.';
const MAXED = 'Al massimo. Nemmeno il diavolo sa fare di meglio.';
const NOTE_SOON = 'Il resto del sentiero non è ancora pronto.';

/** Seconds the "CONFERMA" stays up waiting for the second click, then the box goes back to normal. */
const CONFIRM_TIME = 3;

/** What the vendor says when you open the shop (one at random). */
const GREETINGS = [
  '“Benvenuto, straniero. Qui si paga in vildenaro, niente credito.”',
  '“Fa’ in fretta: i tuoi amici morti non aspettano.”',
  '“Roba buona, prezzi onesti. Beh, prezzi.”',
];

export interface ShopMenu {
  readonly isOpen: boolean;
  open(kind: ShopSpawn['kind']): void;
  close(): void;
  /**
   * Every frame. `inReach` = the shop within reach right now (null = none): it drives the prompt.
   * `wager` = the devil's table is within reach (wager.ts): the same prompt says "SCOMMETTI".
   * `coffin` = the price of the undertaker's coffin, if it's within reach (relics.ts), else null: "APRI LA BARA · 300".
   */
  update(player: PlayerState, inReach: ShopSpawn | null, paused: boolean, wager: boolean, coffin: number | null): void;
  /** The simulation's answers to the purchases (sounds, the vendor's line). */
  onEvents(events: SimEvent[]): void;
  /** "Clicca per riprendere la mira": the shop closed but the browser didn't give the mouse back. */
  setGrabHint(visible: boolean): void;
}

/**
 * A clicked button keeps the keyboard FOCUS, and a focused button "clicks"
 * itself when you press Space or Enter. With the shop open you still move
 * and jump: Space would buy the shotgun (or confirm it) behind your back!
 * Cancelling the mousedown's default action stops the button from taking
 * the focus; the click still happens.
 */
function noFocus(el: HTMLElement): void {
  el.addEventListener('mousedown', (e) => e.preventDefault());
}

/** One clickable box: a weapon in the main panel or a card in the upgrade panel. */
interface Row {
  id: PurchaseId;
  /** The weapon this row is about (a card's weapon, for a card). */
  weapon: GearId;
  /** A card is never "already yours": once bought it leaves the counter. */
  card: boolean;
  price: number;
  el: HTMLButtonElement;
  label: HTMLElement;
  /** The pending setTimeout that cancels "CONFERMA" (0 = not confirming). */
  confirmTimer: number;
  /** Not enough vildenaro (updated every frame by update()). */
  poor: boolean;
  /** A weapon you own: the box opens its upgrades instead of buying. */
  owned: boolean;
  /** A melee weapon you bought but left here (you carry the other): the box swaps it back, free. */
  swap: boolean;
}

export function createShopMenu(options: { onCloseClick: () => void }): ShopMenu {
  const panel = document.getElementById('shop')!;
  const greeting = document.getElementById('shop-greeting')!;
  const list = document.getElementById('shop-items')!;
  const moneyEl = document.getElementById('shop-money')!;
  const upPanel = document.getElementById('shop-upgrades')!;
  const upTitle = document.getElementById('shop-upgrades-title')!;
  const upPips = document.getElementById('shop-upgrades-pips')!;
  const upPaths = document.getElementById('shop-upgrades-paths')!;
  const upNote = document.getElementById('shop-upgrades-note')!;
  const prompt = document.getElementById('shop-prompt')!;
  const grabHint = document.getElementById('grab-hint')!;
  const closeButton = document.getElementById('shop-close')!;
  const title = document.getElementById('shop-title')!;
  const walletLabel = document.getElementById('shop-wallet-label')!;
  const promptWord = document.getElementById('shop-prompt-word')!;
  closeButton.addEventListener('click', options.onCloseClick);
  // The key on the labels ("E · COMMERCIA", "E Chiudi") is the one bound to
  // the shop (keybinds.ts): written again whenever the keys change.
  const showKey = (): void => {
    for (const kbd of [prompt, closeButton].map((el) => el.querySelector('kbd')!)) kbd.textContent = mainKeyName('interact');
  };
  onKeybindsChange(showKey);
  showKey();
  noFocus(closeButton);
  // At a Forge the same panel shows the Forge's rows instead of the weapons (forgeMenu.ts).
  const forge = createForgeRows(noFocus);
  let forgeBuilt = false;
  // At the saloon: the barman's drinks (barMenu.ts).
  const bar = createBarRows(noFocus);

  let isOpen = false;
  let kind: ShopSpawn['kind'] = 'weapons';
  /** The weapon whose upgrade panel is open (null = closed). */
  let selected: GearId | null = null;
  /** The weapons (main panel) and the cards (upgrade panel). Their state changes every frame. */
  let rows: Row[] = [];
  let cardRows: Row[] = [];

  /** Back to the normal face (timeout, a click on another item, a purchase). */
  function cancelConfirm(r: Row): void {
    clearTimeout(r.confirmTimer);
    r.confirmTimer = 0;
    r.el.classList.remove('confirming');
  }
  function cancelAllConfirms(): void {
    for (const r of rows) cancelConfirm(r);
    for (const r of cardRows) cancelConfirm(r);
  }

  /**
   * A click on a box.
   * - A weapon you own: open (or close) its upgrade panel.
   * - Otherwise, first click: "CONFERMA" (and any other box waiting for
   *   confirmation goes back to normal). Second click: buy. Not enough money:
   *   no point in confirming, the request goes straight to the simulation,
   *   which refuses it (and the vendor has his say).
   */
  function onItemClick(r: Row): void {
    if (r.swap) {
      // Free and undoable (swap back the same way): no "CONFERMA".
      cancelAllConfirms();
      queueBuy(r.id);
      return;
    }
    if (r.owned) {
      cancelAllConfirms();
      selected = selected === r.weapon ? null : r.weapon;
      return; // update() opens or closes the panel
    }
    if (r.poor || r.confirmTimer) {
      cancelConfirm(r);
      queueBuy(r.id); // only asks: the simulation will answer with an event
      return;
    }
    cancelAllConfirms();
    r.el.classList.add('confirming');
    r.confirmTimer = window.setTimeout(() => cancelConfirm(r), CONFIRM_TIME * 1000);
  }

  /** Builds one box (same markup for weapons and cards: two faces, see onItemClick). */
  function makeRow(
    parent: HTMLElement,
    id: PurchaseId,
    weapon: GearId,
    text: { name: string; desc: string },
    price: number,
    card: boolean,
  ): Row {
    // The whole box is ONE button (spans inside, not divs: a <button> may
    // only contain "phrasing" elements). Two faces, CSS shows one of them:
    // the item, or "CONFERMA" (class .confirming on the button).
    const row = document.createElement('button');
    row.className = card ? 'shop-item shop-card' : 'shop-item';
    row.innerHTML = `
      <span class="shop-item-face">
        <span class="shop-item-text">
          <span class="shop-item-name"></span>
          <span class="shop-item-desc"></span>
        </span>
        <span class="shop-price"></span>
      </span>
      <span class="shop-item-confirm">
        <span class="shop-confirm-word">CONFERMA</span>
        <span class="shop-confirm-price"></span>
      </span>`;
    // textContent, not innerHTML, for the words: never build HTML out of strings
    // with data inside (same reason you escape output in a Blade template).
    row.querySelector('.shop-item-name')!.textContent = text.name;
    row.querySelector('.shop-item-desc')!.textContent = text.desc;
    row.querySelector('.shop-confirm-price')!.textContent = `paga ${price} vildenaro`;
    const r: Row = {
      id,
      weapon,
      card,
      price,
      el: row,
      label: row.querySelector<HTMLElement>('.shop-price')!,
      confirmTimer: 0,
      poor: false,
      owned: false,
      swap: false,
    };
    row.addEventListener('click', () => onItemClick(r));
    noFocus(row);
    parent.append(row);
    return r;
  }

  /**
   * A string that changes whenever what a list shows changes. update()
   * compares it every frame and rebuilds a list only when it differs: cheaper
   * and simpler than tracking every way it can change (a purchase, a price
   * slider in the debug panel...). Same idea as the `key` of a list in React or Vue.
   */
  let weaponsBuiltFor = '';
  let cardsBuiltFor = '';
  function weaponsSignature(): string {
    return kind + '|' + shopCatalog(kind).map((i) => `${i.id}:${i.price}`).join('|');
  }
  function cardsSignature(player: PlayerState): string {
    if (selected === null) return '';
    const w = selected;
    return `${w}:${chosenPath(player, w)}:${upgradeLevel(player, w)}:${upgradePrice(player, w)}:${upgradeOffer(player, w).join(',')}`;
  }

  /** The main panel: one box per weapon. */
  function buildWeapons(): void {
    for (const r of rows) cancelConfirm(r);
    list.replaceChildren();
    rows = shopCatalog(kind).map((item) => makeRow(list, item.id, item.id, ITEM_TEXT[item.id], item.price, false));
    weaponsBuiltFor = weaponsSignature();
  }

  /** A tier that isn't a button: bought, still locked, or not written yet. */
  function makeTier(parent: HTMLElement, state: 'bought' | 'locked' | 'soon', tier: number, card: CardId | null, price: number): void {
    const el = document.createElement('div');
    el.className = `path-tier ${state}`;
    el.innerHTML = `
      <span class="path-tier-num"></span>
      <span class="shop-item-text">
        <span class="shop-item-name"></span>
        <span class="shop-item-desc"></span>
      </span>
      <span class="path-tier-price"></span>`;
    el.querySelector('.path-tier-num')!.textContent = ROMAN[tier];
    el.querySelector('.shop-item-name')!.textContent = card ? CARD_TEXT[card].name : 'In arrivo';
    el.querySelector('.shop-item-desc')!.textContent = card ? CARD_TEXT[card].desc : 'Questa carta non è ancora pronta.';
    el.querySelector('.path-tier-price')!.textContent = state === 'bought' ? '✓' : state === 'soon' ? '' : String(price);
    parent.append(el);
  }

  /**
   * The upgrade panel of the selected weapon: its two paths side by side,
   * every card of both. Per card: bought / the one you can buy now (a box,
   * same double click as the weapons) / locked (shown dimmed, with the price
   * it will have) / not written yet. After you take a path, the other
   * column is "dropped" (shown, but closed).
   */
  function buildCards(player: PlayerState): void {
    for (const r of cardRows) cancelConfirm(r);
    upPaths.replaceChildren();
    cardRows = [];
    cardsBuiltFor = cardsSignature(player);
    if (selected === null) return;
    const w = selected;
    const level = upgradeLevel(player, w);
    const price = upgradePrice(player, w);
    const offer = upgradeOffer(player, w);
    const chosen = chosenPath(player, w);
    upTitle.textContent = `Potenzia: ${WEAPON_NAMES[w]}`;
    // The level as pips: filled = cards bought, empty = still to buy.
    upPips.textContent = '◆'.repeat(level) + '◇'.repeat(Math.max(0, tuning.upgradeMaxLevel - level));
    upNote.textContent =
      price === null ? MAXED
      : chosen === null ? NOTE_CHOOSE
      : offer.length === 0 ? NOTE_SOON
      : NOTE_NEXT;

    PATHS[w].forEach((path, i) => {
      const col = document.createElement('div');
      col.className = 'shop-path';
      col.classList.toggle('chosen', chosen === i);
      col.classList.toggle('dropped', chosen !== null && chosen !== i);
      const head = document.createElement('div');
      head.className = 'shop-path-head';
      head.innerHTML = '<span class="shop-path-name"></span><span class="shop-path-tagline"></span>';
      head.querySelector('.shop-path-name')!.textContent = PATH_TEXT[w][i].name;
      head.querySelector('.shop-path-tagline')!.textContent =
        chosen === i ? 'IL TUO SENTIERO' : chosen !== null ? 'CHIUSO' : PATH_TEXT[w][i].tagline;
      col.append(head);
      path.cards.forEach((card, tier) => {
        if (card === null) return makeTier(col, 'soon', tier, null, 0);
        if (player.cards[w].includes(card)) return makeTier(col, 'bought', tier, card, 0);
        if (price !== null && offer.includes(card)) {
          const text = { name: `${ROMAN[tier]} · ${CARD_TEXT[card].name}`, desc: CARD_TEXT[card].desc };
          return void cardRows.push(makeRow(col, card, w, text, price, true));
        }
        makeTier(col, 'locked', tier, card, upgradePriceAt(tier));
      });
      upPaths.append(col);
    });
  }

  /** Every frame: prices in red, "POTENZIA" on your weapons, which one is selected. */
  function refreshRow(r: Row, player: PlayerState): void {
    const has = !r.card && ownsItem(player, r.id as ShopItemId);
    // You carry one melee weapon: the other one, if you bought it, is here to be swapped (free).
    r.swap = has && isMelee(r.weapon) && player.melee !== r.weapon;
    r.owned = has && !r.swap;
    r.poor = !has && !canAfford(player, r.price); // (Debito col diavolo: below zero is fine)
    r.el.classList.toggle('owned', r.owned);
    r.el.classList.toggle('poor', r.poor);
    r.el.classList.toggle('selected', r.owned && selected === r.weapon);
    if (r.owned && r.confirmTimer) cancelConfirm(r);
    r.el.classList.toggle('swap', r.swap);
    r.label.textContent = r.swap ? 'SCAMBIA' : r.owned ? 'POTENZIA' : String(r.price);
  }

  /** Shake a box: restart a CSS animation (remove the class, force a layout so the browser notices, add it back). */
  function shake(r: Row): void {
    r.el.classList.remove('shake');
    void r.el.offsetWidth;
    r.el.classList.add('shake');
  }

  return {
    get isOpen() {
      return isOpen;
    },
    open(k) {
      kind = k;
      isOpen = true;
      selected = null;
      title.textContent = { weapons: 'ARMERIA', forge: 'FORGIA', saloon: 'SALOON' }[k];
      walletLabel.textContent = { weapons: 'Il tuo vildenaro', forge: 'Il tuo Ferro Dannato', saloon: 'Le tue fiches' }[k];
      greeting.textContent =
        k === 'forge' ? FORGE_GREETING
        : k === 'saloon' ? BAR_GREETING
        : GREETINGS[Math.floor(Math.random() * GREETINGS.length)];
      weaponsBuiltFor = cardsBuiltFor = ''; // built by the next update(), which has the player
      forgeBuilt = false;
      bar.reset();
      list.replaceChildren();
      panel.hidden = false;
    },
    close() {
      isOpen = false;
      selected = null;
      panel.hidden = true;
      upPanel.hidden = true;
      cancelAllConfirms(); // reopening never shows a stale "CONFERMA"
      forge.reset();
      bar.reset();
    },
    update(player, inReach, paused, wager, coffin) {
      // The prompt: next to a vendor (or the devil's table, or the coffin), shop closed, game running.
      prompt.hidden = isOpen || paused || (inReach === null && !wager && coffin === null);
      promptWord.textContent =
        inReach?.kind === 'forge' ? 'FORGIA'
        : inReach?.kind === 'saloon' ? 'ORDINA'
        : inReach ? 'COMMERCIA'
        : wager ? 'SCOMMETTI'
        : `APRI LA BARA · ${coffin} VILDENARO`;
      // Red when you can't pay it (the same rule as the shop's prices: Debito col diavolo counts).
      prompt.classList.toggle('poor', !inReach && !wager && coffin !== null && !canAfford(player, coffin));
      if (!isOpen) return;
      if (kind === 'saloon') {
        bar.refresh(list, player);
        upPanel.hidden = true;
        moneyEl.textContent = String(player.fiches);
        return;
      }
      if (kind === 'forge') {
        if (!forgeBuilt) forge.build(list);
        forgeBuilt = true;
        upPanel.hidden = true;
        moneyEl.textContent = String(player.damnedIron);
        forge.refresh(player);
        return;
      }
      if (weaponsSignature() !== weaponsBuiltFor) buildWeapons();
      // (Died with the panel open, or swapped that melee weapon away.)
      if (selected !== null && (!player.owned[selected] || (isMelee(selected) && player.melee !== selected))) selected = null;
      if (cardsSignature(player) !== cardsBuiltFor) buildCards(player);
      upPanel.hidden = selected === null;
      moneyEl.textContent = String(player.money);
      for (const r of rows) refreshRow(r, player);
      for (const r of cardRows) refreshRow(r, player);
    },
    onEvents(events) {
      const forgeLine = forge.onEvents(events);
      if (forgeLine) greeting.textContent = forgeLine;
      const barLine = bar.onEvents(events);
      if (barLine) greeting.textContent = barLine;
      for (const e of events) {
        if (e.type === 'meleeSwap') {
          playMeleeSwap();
          greeting.textContent = SWAP_LINE;
        } else if (e.type === 'purchase') {
          playPurchase();
          greeting.textContent = e.item in CARD_TEXT ? CARD_THANKS : THANKS;
        } else if (e.type === 'purchaseFailed' && e.reason === 'money') {
          playPurchaseDenied();
          greeting.textContent = NO_MONEY;
          const row = [...rows, ...cardRows].find((r) => r.id === e.item);
          if (row) shake(row);
        }
      }
    },
    setGrabHint(visible) {
      grabHint.hidden = !visible;
    },
  };
}
