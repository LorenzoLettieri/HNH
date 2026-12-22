import { DRINK_INFO, DRINKS, drinkMaxLevel, maxHealth, type DrinkId } from './sim/drinks';
import * as THREE from 'three';
import { initInput, isPointerLocked, isTypingInField, requestLock } from './input';
import { actionDown, isBound, loadKeyNames, loadKeybinds } from './keybinds';
import { loadSettings, settings } from './settings';
import { submitScore } from './leaderboard';
import { markPractice, practiceGame, startGame } from './fairPlay';
import { createMenu } from './menu';
import { finishLoading, loadingStep } from './loading';
import { createDebugPanel, debugTime, type DebugTool } from './debug/debugPanel';
import { hitStopScale } from './render/hitStop';
import { buildCommand, controlSettings, queueCoffin, queueRespawn, queueWager, updateLook, view } from './controls';
import { TICK_DT, tuning } from './sim/config';
import { copyPlayer, createPlayer } from './sim/player';
import { createGame, spawnBullInFront, spawnSharpshooterInFront, spawnEyebatInFront, spawnHoundInFront, spawnSmithInFront, dropPickupsInFront, spawnHolyFireInFront, stepGame } from './sim/game';
import { jumpToWave } from './sim/waves';
import { forceMapEventNextWave } from './sim/mapEvents';
import { wagerInReach } from './sim/wager';
import { coffinInReach, coffinPrice, RELICS, type RelicId } from './sim/relics';
import { random } from './sim/random';
import { DEFAULT_LEVEL, LEVELS } from './levels';
import { triggerLandingDip, updateLandingDip } from './render/landingDip';
import { onVideoChange, videoSettings } from './render/videoSettings';
import { handleMoveEvents, lookScale, updateCameraFeel } from './render/cameraFeel';
import { createGroundMeshes, createLevelMeshes, loadMaterials } from './render/materials';
import { createDecalMeshes } from './render/decals';
import { ATMOSPHERES, DEVIL_NIGHT, FIRE_ECLIPSE, mixAtmosphere, type Atmosphere } from './render/atmospheres';
import { createEclipse } from './render/eclipse';
import { createDarkness } from './render/darkness';
import { applySunLight, createSunLight } from './render/sunLight';
import { applyFireLights, createFireLights, updateFireLights } from './render/fireLights';
import { createProps } from './render/props';
import { createPostProcess } from './render/postprocess';
import { createWeaponFx } from './render/weaponFx';
import { createTargets } from './render/targets';
import { createGhoulRenderer } from './render/enemies/ghouls';
import { createEyebatRenderer } from './render/enemies/eyebats';
import { createHoundRenderer } from './render/enemies/hounds';
import { createBullRenderer } from './render/enemies/bulls';
import { createSmithRenderer } from './render/enemies/smiths';
import { createSharpshooterRenderer } from './render/enemies/sharpshooters';
import { createJackalRenderer } from './render/enemies/jackals';
import { createProjectileRenderer } from './render/projectiles';
import { createPickupRenderer } from './render/pickups';
import { createDynamiteRenderer } from './render/dynamite';
import { createExplosionRenderer } from './render/explosions';
import { createTeslaRenderer } from './render/tesla';
import { createHolyFireRenderer } from './render/holyFire';
import { createVendorRenderer } from './render/vendors';
import { createBellRenderer } from './render/bells';
import { createPonyRingRenderer } from './render/ponyRings';
import { createWagerTableRenderer } from './render/wagerTable';
import { createCoffinRenderer } from './render/coffin';
import { updateRelicHud } from './render/relicHud';
import { createEmberHeartRenderer } from './render/emberHeart';
import { createSoulWellRenderer } from './render/soulWell';
import { createSermonRenderer } from './render/sermon';
import { createBountyRenderer } from './render/bounty';
import { createBountyPoster } from './render/bountyPoster';
import { handlePactEvents } from './render/pactFx';
import { handleMeleeCardEvents } from './render/meleeCardFx';
import { createShopMenu } from './render/shopMenu';
import { createMapOverlay } from './render/mapOverlay';
import { shopInReach } from './sim/shop';
import './render/crosshair'; // paints the crosshair once
import { updateScopeOverlay } from './render/scopeOverlay';
import { adsAmount, GEAR, magazineSize } from './sim/weapon';
import { FORGEABLE } from './sim/forge';
import { updateHud } from './render/hud';
import { createEndScreen } from './render/endScreen';
import { updateAmmoHud } from './render/ammoHud';
import { updateWeaponBar } from './render/weaponBar';
import { updateMoneyHud } from './render/moneyHud';
import { updateIronHud } from './render/ironHud';
import { updateFichesHud } from './render/fichesHud';
import { updateThreats } from './render/threatIndicator';
import { createNavDebug } from './render/navDebug';
import { createHitboxDebug } from './render/hitboxDebug';
import { BIG_BODY, getFlowField, getNavGraph } from './sim/nav';
import { createViewmodel, viewmodelSettings } from './render/weapons/viewmodel';
import { createLassoRope, viewToWorld } from './render/lassoRope';
import type { SimEvent } from './sim/events';
import { initAudio, setAudioPaused } from './audio/sfx';
import { applyParticles, createParticles, updateParticles } from './render/particles';
import { updateBurning } from './render/burning';
import { createMarks } from './render/marks';
import { applyHeightFog } from './render/heightFog';
import { applySky, createSky, directionFromAngles, updateSky } from './render/sky';
import { createShaderWatch } from './render/warmUp';
import { modelsLoaded } from './render/weapons/gunModel';
import { createPerfMeter } from './render/perfMeter';
import { createFootsteps } from './render/footsteps';

// --- Renderer -------------------------------------------------------------
const renderer = new THREE.WebGLRenderer({ antialias: false });
renderer.setPixelRatio(window.devicePixelRatio);
renderer.setSize(window.innerWidth, window.innerHeight);
document.body.appendChild(renderer.domElement);
// Shadows are off by default (they cost GPU time). BasicShadowMap = hard,
// unfiltered edges: cheapest, and they match the pixel-art look.
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.BasicShadowMap;

// Performance meter (Debug tools → "Misure prestazioni"): where a frame's time goes.
const perf = createPerfMeter(renderer, document.getElementById('perf')!);

// Post-processing pipeline: low-res render, color reduction, dithering, ...
const post = createPostProcess(renderer);
post.setSize(window.innerWidth, window.innerHeight);

// --- Scene & atmosphere ---------------------------------------------------
const scene = new THREE.Scene();

// Sky + fog. Colors and distances come from the atmosphere preset (see below).
const sky = createSky();
scene.add(sky);
const fog = new THREE.Fog(0x000000);
scene.fog = fog;

// --- Camera ---------------------------------------------------------------
const camera = new THREE.PerspectiveCamera(75, window.innerWidth / window.innerHeight, 0.1, 1000);

// --- Lights ---------------------------------------------------------------
// Hemisphere light: soft ambient light, one color from above (sky) and one from below (ground).
const ambient = new THREE.HemisphereLight();
scene.add(ambient);

// Directional light from the sun/moon, with shadows.
const sunLight = createSunLight();
scene.add(sunLight, sunLight.target);

// --- Atmosphere -------------------------------------------------------------
// Applies a preset to sky, fog and ambient light all at once.
// The fog uses the horizon color: walls far away melt into the sky.
function applyAtmosphere(a: Atmosphere): void {
  applySky(sky, a);
  applySunLight(sunLight, a);
  applyFireLights(a);
  applyParticles(a);
  applyHeightFog(a);
  post.setSun(directionFromAngles(a.sunElevation, a.sunAzimuth), a.godRays);
  viewmodel.applyAtmosphere(a);
  fog.color.set(a.skyHorizon);
  // The menu's "Nebbia" (videoSettings.fog): less fog = the same fog, farther away.
  fog.near = a.fogNear / videoSettings.fog;
  fog.far = a.fogFar / videoSettings.fog;
  ambient.color.set(a.ambientSky);
  ambient.groundColor.set(a.ambientGround);
  ambient.intensity = a.ambientIntensity;
}

// --- Level ----------------------------------------------------------------
// The level is pure data (src/levels/). Here we turn its boxes into textured meshes.
// ?level=arena in the URL picks another level (see src/levels/index.ts).
const params = new URLSearchParams(location.search);
const world = LEVELS[params.get('level') ?? DEFAULT_LEVEL] ?? LEVELS[DEFAULT_LEVEL];
const footsteps = createFootsteps(world);
// The whole game state (player + entities), created from the level.
// The seed makes every game different (which enemies, where). ?seed=123 in
// the URL replays the same sequence: handy to test a specific situation.
const seed = Number(params.get('seed') ?? Math.floor(Math.random() * 2 ** 32));
console.log(`seed: ${seed}`);
const game = createGame(world, seed);

// The loading screen (loading.ts) tells what's going on; each step is awaited so it gets painted.
await loadingStep(0.1, 'Texture…');
await loadMaterials(); // top-level await: the game starts once textures are ready
await loadingStep(0.3, 'La cittadina…');
// All the level's boxes, merged into one mesh per texture (see createLevelMeshes).
for (const mesh of createLevelMeshes(world.boxes)) scene.add(mesh);
// Streets, squares, boardwalks and rails painted on the ground.
for (const mesh of createGroundMeshes(world.ground ?? [])) scene.add(mesh);
// Doors and windows: pictures on the walls (see decals.ts).
for (const mesh of await createDecalMeshes(world.decals ?? [])) scene.add(mesh);
await loadingStep(0.45, 'Nemici, armi ed effetti…');
// Props (barrels, signs, torches, lanterns, grass): models + their flames.
const props = createProps(scene, world);
createFireLights(scene, props.fires);
createParticles(scene, props.fires, props.vents);
const weaponFx = createWeaponFx(scene);
const targets = createTargets(scene, game.entities);
const marks = createMarks(scene); // "Marchio": the sigil over marked enemies
const ghouls = createGhoulRenderer(scene);
const eyebats = createEyebatRenderer(scene);
const hounds = createHoundRenderer(scene);
const bulls = createBullRenderer(scene);
const smiths = createSmithRenderer(scene);
const sharpshooters = createSharpshooterRenderer(scene, world);
const jackals = createJackalRenderer(scene);
const projectiles = createProjectileRenderer(scene);
const pickups = createPickupRenderer(scene);
const dynamite = createDynamiteRenderer(scene);
const explosions = createExplosionRenderer(scene);
const tesla = createTeslaRenderer(scene); // the Forge's carbine: bolts and jolts
const holyFires = createHolyFireRenderer(scene);
const vendors = createVendorRenderer(scene, world);
const bells = createBellRenderer(scene, world);
const ponyRings = createPonyRingRenderer(scene);
const wagerTable = createWagerTableRenderer(scene);
const coffin = createCoffinRenderer(scene, world);
const emberHeart = createEmberHeartRenderer(scene);
const soulWell = createSoulWellRenderer(scene);
const sermon = createSermonRenderer(scene);
const bounty = createBountyRenderer(scene); // La Taglia: the star over the outlaw, its shield, its fuse
const bountyPoster = createBountyPoster(); // ...and the WANTED poster
const mapOverlay = createMapOverlay(world);
const navDebug = createNavDebug(scene, getNavGraph(world));
const navDebugBig = createNavDebug(scene, getNavGraph(world, BIG_BODY));
/** The "AI nav graph" button cycles: 0 = off, 1 = ghouls' graph, 2 = bulls' graph. */
let navView = 0;
const hitboxDebug = createHitboxDebug(scene);
// The gun in your hand: its own scene and camera, drawn over the world.
const viewmodel = createViewmodel();
viewmodel.setAspect(window.innerWidth / window.innerHeight);
weaponFx.onShot.push((weapon, barrel, forged) => viewmodel.onShot(weapon, barrel, forged));
weaponFx.onReload.push((weapon, seconds, forged) => viewmodel.onReload(weapon, seconds, forged));
weaponFx.onKick.push((tool) => viewmodel.onKick(tool));
// The lasso's rope out in the world (from your fist to the loop: render/lassoRope.ts).
const lassoRope = createLassoRope(scene);
const lassoHandView = new THREE.Vector3();
const lassoHandWorld = new THREE.Vector3();

let atmosphereIndex = 0;
// The Damned Smith's waves bring the Fire Eclipse (render/eclipse.ts):
// `eclipseAmount` is how far we are from the chosen preset (debug button)
// toward FIRE_ECLIPSE.
const eclipse = createEclipse();
let eclipseAmount = 0;
// The wager's "darkness" curse (render/darkness.ts): night falls on top of the rest.
const darkness = createDarkness();
let darknessAmount = 0;
/** The atmosphere on screen right now: the chosen preset, as far into the eclipse (and the curse's night) as we are. */
function currentAtmosphere(): Atmosphere {
  return mixAtmosphere(mixAtmosphere(ATMOSPHERES[atmosphereIndex], FIRE_ECLIPSE, eclipseAmount), DEVIL_NIGHT, darknessAmount);
}
applyAtmosphere(currentAtmosphere());
// A video setting changed in the menu (the fog): apply the atmosphere again.
onVideoChange(() => applyAtmosphere(currentAtmosphere()));

// --- Debug panel (key below Esc) -------------------------------------------
/** Debug tools that change the game: this game won't count for the leaderboard (fairPlay.ts). */
function spawnTool(label: string, spawn: (g: typeof game) => void): DebugTool {
  return {
    label,
    run: () => {
      markPractice('nemici o raccoglibili fatti apparire');
      spawn(game);
    },
  };
}
const debugPanel = createDebugPanel({
  // The "Debug tools" buttons. The visual ones (atmosphere, pixel art, nav
  // graph, hitboxes) are settings of this client, not things the player does
  // in the game, so they act directly. The spawns put things in front of you:
  // opening the panel frees the mouse but the view keeps its yaw, so "in
  // front" is where you were looking.
  tools: [
    {
      label: 'Atmosfera: High Noon / High Midnight / Fire Eclipse',
      run: () => {
        atmosphereIndex = (atmosphereIndex + 1) % ATMOSPHERES.length;
        applyAtmosphere(currentAtmosphere());
        debugPanel.showAtmosphere(ATMOSPHERES[atmosphereIndex]);
      },
    },
    { label: 'Pixel art on/off', run: () => post.togglePixelArt() },
    {
      label: 'Grafo IA: off → ghoul → tori',
      run: () => {
        navView = (navView + 1) % 3;
        if (navView !== 2) navDebug.toggle(); // on at 1, off at 2
        if (navView !== 1) navDebugBig.toggle(); // on at 2, off at 0
      },
    },
    { label: 'Hitbox on/off (verde = corpo, giallo = critico)', run: () => hitboxDebug.toggle() },
    { label: 'Misure prestazioni on/off (ms per fotogramma, draw call)', run: () => perf.toggle() },
    spawnTool('Fai apparire: Malocchio', spawnEyebatInFront),
    spawnTool('Fai apparire: cane infernale', spawnHoundInFront),
    spawnTool('Fai apparire: toro', spawnBullInFront),
    spawnTool('Fai apparire: Fabbro Dannato', spawnSmithInFront),
    spawnTool('Fai apparire: tiratore scelto (a 20 m)', spawnSharpshooterInFront),
    spawnTool('Fai cadere un raccoglibile di ogni tipo', dropPickupsInFront),
    spawnTool('Fai apparire: pozza di fuoco santo', (g) => spawnHolyFireInFront(g, world)),
    spawnTool('Evento sulla mappa alla prossima ondata', (g) => forceMapEventNextWave(g.mapEvent, g.wave.number)),
    spawnTool('Evento Pony Express alla prossima ondata', (g) => forceMapEventNextWave(g.mapEvent, g.wave.number, 'ponyExpress')),
    spawnTool('Evento Scommessa del Diavolo alla prossima ondata', (g) => forceMapEventNextWave(g.mapEvent, g.wave.number, 'wager')),
    spawnTool('Evento Cuore di Brace alla prossima ondata', (g) => forceMapEventNextWave(g.mapEvent, g.wave.number, 'emberHeart')),
    spawnTool('Evento Sciacallo alla prossima ondata', (g) => forceMapEventNextWave(g.mapEvent, g.wave.number, 'jackal')),
    spawnTool('Evento Pozzo delle Anime alla prossima ondata', (g) => forceMapEventNextWave(g.mapEvent, g.wave.number, 'soulWell')),
    spawnTool('Evento Spettacolo Cruento alla prossima ondata', (g) => forceMapEventNextWave(g.mapEvent, g.wave.number, 'sermon')),
    spawnTool('Evento Taglia alla prossima ondata', (g) => forceMapEventNextWave(g.mapEvent, g.wave.number, 'bounty')),
    // Like the respawn below, it should go through the InputCommand one day: it's only a flag the next tick reads.
    spawnTool("Completa l'evento in corso", (g) => { g.mapEvent.forceSuccess = true; }),
    // Respawn goes through the InputCommand like a key would (controls.ts):
    // the simulation only changes from commands.
    { label: 'Respawn', run: () => queueRespawn() },
  ],
  onAtmosphereChange: () => applyAtmosphere(currentAtmosphere()),
  onPostSizeChange: () => post.refresh(),
  onJumpToWave: (n) => {
    markPractice('ondata scelta dal pannello di debug');
    jumpToWave(game, n);
  },
  onGiveMoney: (amount) => {
    markPractice('vildenaro regalato dal pannello di debug');
    game.player.money += amount;
  },
  onGiveFiche: () => {
    markPractice('fiches regalate dal pannello di debug');
    game.player.fiches++;
  },
  onGiveRelic: () => {
    markPractice('reliquia regalata dal pannello di debug');
    // A random one, from the game's generator (like the coffin's own draw).
    const id = RELICS[Math.floor(random(game) * RELICS.length)];
    game.player.relics[id]++;
    if (id === 'banditHeart') game.player.health = maxHealth(game.player);
  },
  onGiveIron: () => {
    markPractice('Ferro Dannato regalato dal pannello di debug');
    game.player.damnedIron++;
  },
});
debugPanel.showAtmosphere(ATMOSPHERES[atmosphereIndex]);

// The debug actions are buttons in the panel ("Debug tools" above), not hotkeys.
// Backquote (the key below Esc: ` or \ depending on the keyboard) opens the debug panel and frees the mouse to use it.
window.addEventListener('keydown', (e) => {
  // The map's key (default Tab, held down: read in the loop below). Tab
  // itself is always stopped while playing, even with the map on another
  // key: in a browser Tab moves the keyboard focus to the next button, and a
  // focused button would get "clicked" by the next Space (jump). Before the
  // e.repeat check: holding the key sends a keydown every few ms, and each
  // one would move the focus again.
  if ((e.code === 'Tab' || isBound('map', e.code)) && !paused && !isTypingInField(e)) e.preventDefault();
  if (e.repeat || isTypingInField(e)) return;
  // End screen: Space/Enter = play again, Esc = menu (after a moment: you were
  // probably pressing Space when you died). Nothing else while it's open.
  if (endScreen.isOpen) {
    if (!endScreen.acceptsInput) return;
    if (e.code === 'Space' || e.code === 'Enter') {
      e.preventDefault(); // or the focused button would be "clicked" too
      endScreen.close();
      updatePause();
      requestLock(renderer.domElement);
    }
    if (e.code === 'Escape') {
      e.preventDefault(); // "used": the menu that opens now must not read it as "resume" (menu.ts)
      endScreen.close();
      updatePause();
    }
    return;
  }
  // E (or the key bound to 'interact', keybinds.ts): open/close the shop, if a vendor is within reach (src/sim/shop.ts).
  // Opening frees the mouse (to click in the panel); closing grabs it back.
  if (isBound('interact', e.code)) {
    if (shopMenu.isOpen) {
      closeShop();
    } else {
      const shop = paused ? null : shopInReach(player, world);
      if (shop) {
        shopMenu.open(shop.kind); // first: when the lock is released, updatePause must know
        document.exitPointerLock();
      } else if (!paused && wagerInReach(game.mapEvent.active, player)) {
        // The devil's table (src/sim/wager.ts): no panel, the bet goes into the next command.
        queueWager();
      } else if (!paused && coffinInReach(player, world)) {
        // The undertaker's coffin (src/sim/relics.ts): no panel either, the next command opens it.
        queueCoffin();
      }
    }
  }
  // Esc with the shop open: the mouse is already free, so the browser doesn't
  // use Esc for itself and we get it: it closes the shop, like E.
  // Esc while waiting for a click to aim again (grabPending): that's a pause.
  // Esc while playing reaches us only in full screen with the Esc key ours
  // (fullscreen.ts): then WE free the mouse, and the pause menu opens. Since
  // the page released it, Esc in the menu may grab it back (menu.ts).
  if (e.code === 'Escape') {
    if (shopMenu.isOpen) {
      closeShop();
    } else if (grabPending) {
      e.preventDefault(); // "used", as above
      grabPending = false;
      updatePause();
    } else if (isPointerLocked()) {
      document.exitPointerLock();
    }
  }
  if (e.code === 'Backquote') {
    debugPanel.toggle();
    document.exitPointerLock();
    updatePause();
  }
});

// --- Player & camera ------------------------------------------------------
// Rotation order 'YXZ': yaw (turn left/right) first, then pitch (look up/down).
// This keeps the horizon level.
camera.rotation.order = 'YXZ';

// --- Menu & settings --------------------------------------------------------
// Saved settings first, so the menu shows (and the game uses) the right values.
loadSettings();
loadKeybinds();
void loadKeyNames(); // the real letters of this keyboard (Chrome/Edge), for the menu and the shop's label
startGame(); // the first game: does it count for the leaderboard? (fairPlay.ts)
const menu = createMenu({
  onPlay: () => requestLock(renderer.domElement),
});
const shopMenu = createShopMenu({ onCloseClick: () => closeShop() });
// The end-of-game screen (render/endScreen.ts). While it's open the game is
// frozen (updatePause). "Ricomincia" grabs the mouse again: the new game
// starts as soon as the browser gives it to us; "Menu" shows the pause menu.
const endScreen = createEndScreen({
  onRestart: () => {
    endScreen.close();
    updatePause();
    requestLock(renderer.domElement);
  },
  onMenu: () => {
    endScreen.close();
    updatePause();
  },
});

/**
 * Closes the shop and tries to grab the mouse back. The browser grants the
 * Pointer Lock only right after a "user gesture" (a click, a key press: the
 * same rule as audio autoplay). E and the "Chiudi" button ARE gestures. Esc
 * is not, and walking away has none of its own, but a key pressed in the last
 * few seconds still counts (W, to walk away!), so it usually works anyway.
 * When it doesn't, the game does NOT pause: it keeps going, and a line says
 * "click to aim again" (grabPending) until you do.
 */
let grabPending = false;
function closeShop(): void {
  shopMenu.close();
  grabPending = true; // until the mouse is back (onLockChange clears it)
  requestLock(renderer.domElement);
  updatePause();
}

// --- Pause ------------------------------------------------------------------
// Esc already makes the browser release the mouse (pointer lock): we use that
// as the pause signal. No mouse = no game. Exceptions: with the debug panel
// open the game keeps running, so you can tweak values and watch the result;
// and with the SHOP open (docs/DESIGN.md: buying is a race against the horde).
let paused = true; // until the first click
function updatePause(): void {
  // The end screen freezes the game too, but it isn't the pause menu, and
  // the audio keeps going (the funeral bell).
  paused = endScreen.isOpen || (!isPointerLocked() && !debugPanel.visible && !shopMenu.isOpen && !grabPending);
  setAudioPaused(paused && !endScreen.isOpen);
  menu.setOpen(paused && !endScreen.isOpen);
  shopMenu.setGrabHint(grabPending && !isPointerLocked());
}
initInput(renderer.domElement, (locked) => {
  if (locked) {
    initAudio(); // audio is allowed only after a user gesture
    menu.markStarted(); // from now on, the menu means "paused"
    // Got the mouse back while the shop was open (a click on the game): close it.
    if (shopMenu.isOpen) shopMenu.close();
    grabPending = false;
    if (endScreen.isOpen) endScreen.close(); // a click on the game = start again
  }
  updatePause();
});

// Two copies of the player state: the previous tick and the current one.
// The camera is drawn somewhere in between (interpolation).
// `player` is just a shortcut into the game state.
const player = game.player;
const prevPlayer = createPlayer();

// Debug: start from a given spot with ?pos=x,y,z&look=yaw,pitch (degrees)
// in the URL. Handy to jump straight to the thing you're working on.
// ?slow=0.2: slow motion from the start (see debugTime).
if (params.get('slow')) debugTime.timeScale = Number(params.get('slow'));
// ?guns=all: start with every weapon (to try them without going to the shop).
if (params.get('guns') === 'all') {
  for (const w of GEAR) game.player.owned[w] = true; // the melee weapons too
  game.player.melee = 'lasso'; // (on F: the last one "bought")
  game.player.reserve.sticks = tuning.dynamiteReserveStart; // the launcher's spare sticks (bought, they come with it)
}
// ?forged=all: every gun already reinforced at the Forge, and loaded (akimbo, pump-action, scope).
if (params.get('forged') === 'all') {
  for (const w of FORGEABLE) {
    game.player.forged[w] = 1;
    game.player.loaded[w] = magazineSize(game.player, w);
  }
}
// ?drinks=all (or ?drinks=greed,quickDraw: ids from DRINK_INFO in src/sim/drinks.ts):
// start with the barman's drinks at their top level, to try the pacts without
// completing events. Lost at the first death, like the real ones.
const drinksParam = params.get('drinks');
if (drinksParam) {
  const wanted = drinksParam === 'all' ? DRINKS : drinksParam.split(',').filter((d): d is DrinkId => d in DRINK_INFO);
  for (const d of wanted) game.player.drinks[d] = drinkMaxLevel(d);
  game.player.health = maxHealth(game.player);
}
// ?relics=all (or ?relics=tannedHide,coldBlood: ids from RELICS in src/sim/relics.ts; add
// ":N" for N copies, e.g. ?relics=finePowder:5): start with the undertaker's relics.
const relicsParam = params.get('relics');
if (relicsParam) {
  for (const item of relicsParam === 'all' ? RELICS : relicsParam.split(',')) {
    const [id, n] = item.split(':');
    if ((RELICS as readonly string[]).includes(id)) game.player.relics[id as RelicId] = Math.max(1, Number(n) || 1);
  }
  game.player.health = maxHealth(game.player);
}
const startPos = params.get('pos')?.split(',').map(Number);
const startLook = params.get('look')?.split(',').map(Number);
if (startPos?.length === 3) [player.x, player.y, player.z] = startPos;
if (startLook?.length === 2) {
  view.yaw = THREE.MathUtils.degToRad(startLook[0]);
  view.pitch = THREE.MathUtils.degToRad(startLook[1]);
}
copyPlayer(player, prevPlayer);

// --- Resize ---------------------------------------------------------------
window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
  post.setSize(window.innerWidth, window.innerHeight);
  viewmodel.setAspect(window.innerWidth / window.innerHeight);
});

// --- Shader warm-up ---------------------------------------------------------
// Every shader compiled and every texture uploaded now, while loading, instead
// of the first time a Smith or an event appears (see render/warmUp.ts).
// From then on, a shader compiled in the middle of the game is a warm-up miss:
// the watch says so in the console (with the shader's name).
const shaderWatch = createShaderWatch(renderer);
// The guns, arms and leg (.glb files) load in the background: the warm-up
// waits for them, or their shaders would be left out.
await loadingStep(0.6, 'Modelli delle armi…');
await modelsLoaded();
await loadingStep(0.8, 'Shader…');
const warmUpMs = post.warmUp(scene, camera, viewmodel);
shaderWatch.accept();
console.log(`shader warm-up: ${renderer.info.programs?.length ?? 0} shaders, ${warmUpMs.toFixed(0)} ms`);
finishLoading(); // everything ready: the loading screen fades, the menu is under it

// --- Loop -----------------------------------------------------------------
// Fixed timestep with an accumulator:
// rendering runs at the monitor's rate (60, 144, ... fps), the simulation
// always advances in fixed TICK_DT steps. The accumulator stores the
// "leftover" time that isn't enough for a full tick yet.
let accumulator = 0;
const crosshair = document.getElementById('crosshair')!;
let lastViewYaw = view.yaw;
let lastViewPitch = view.pitch;
let lastTime = performance.now();

renderer.setAnimationLoop((now: number) => {
  // Seconds since the previous frame, capped so a hiccup (e.g. switching tab)
  // doesn't trigger hundreds of ticks in a row ("spiral of death").
  const frameTime = Math.min((now - lastTime) / 1000, 0.25);
  lastTime = now;
  perf.frameStart(now);

  updateLook(); // mouse look every frame, for the snappiest aim

  // Paused: the simulation doesn't advance (no time goes into the
  // accumulator) and everything animated by the game gets dt = 0: the scene
  // freezes like a photo, but keeps being drawn (the overlay sits on top).
  // A heavy blow freezes everything for an instant (hit-stop, see render/hitStop.ts).
  const dt = paused ? 0 : frameTime * debugTime.timeScale * hitStopScale(frameTime);
  accumulator += dt;
  const events: SimEvent[] = [];
  perf.begin('sim');
  while (accumulator >= TICK_DT) {
    copyPlayer(player, prevPlayer);
    const cmd = buildCommand(game.tick);
    if (cmd.respawn) markPractice('respawn dal pannello di debug');
    stepGame(game, cmd, world, TICK_DT, events);
    // The renderer only *reads* the state: "were we in the air, and now we're not?"
    if (!prevPlayer.onGround && player.onGround) triggerLandingDip(-prevPlayer.vy);
    accumulator -= TICK_DT;
  }
  perf.end('sim');
  perf.begin('scene'); // from here to post.render: the renderers' updates

  // How far we are between the previous tick (0) and the current one (1).
  const alpha = accumulator / TICK_DT;
  // View angles come straight from the mouse, not from the simulation:
  // interpolating them would add a tick of delay to aiming.
  // (rotation.z, the roll, is set by the camera feel below.)
  // The gun animates first: it also returns the visual "punch" of the shot.
  viewmodel.handleEvents(events); // (the lasso's catch and hook)
  const viewKick = viewmodel.update(
    dt,
    player,
    camera,
    view.yaw - lastViewYaw,
    view.pitch - lastViewPitch,
  );
  lastViewYaw = view.yaw;
  lastViewPitch = view.pitch;
  camera.rotation.x = view.pitch + viewKick; // the punch is only visual: aim is unaffected
  camera.rotation.y = view.yaw;
  handleMoveEvents(events, view.yaw); // wall jumps and jumps kick the view
  const eye = updateCameraFeel(camera, player, dt);
  footsteps.update(events, player, view.yaw); // a step every time the bob's phase passes a footfall
  controlSettings.lookScale = lookScale(camera); // zoomed in: slower mouse
  // Aimed down the sights the crosshair goes away: the sights ARE the crosshair.
  crosshair.style.opacity = adsAmount(player) > 0.6 ? '0' : '';
  updateScopeOverlay(player); // a reinforced carbine fully aimed: the view through the scope
  // The bob's sway goes along the view's "right" (cos yaw, 0, −sin yaw), the
  // same direction the camera feel uses for the strafe roll.
  camera.position.set(
    prevPlayer.x + (player.x - prevPlayer.x) * alpha + Math.cos(view.yaw) * eye.side,
    prevPlayer.y + (player.y - prevPlayer.y) * alpha + eye.height - updateLandingDip(dt) * videoSettings.shake,
    prevPlayer.z + (player.z - prevPlayer.z) * alpha - Math.sin(view.yaw) * eye.side,
  );
  // The sky follows the camera: you can never get closer to it.
  sky.position.copy(camera.position);

  // The lasso's rope: from the fist in the gun's scene to the same pixel in the world.
  const hand = viewmodel.lassoHand(lassoHandView);
  lassoRope.update(game, events, alpha, dt, hand ? viewToWorld(hand, viewmodelSettings.fov, camera, lassoHandWorld) : null);
  // Weapon events of this frame → effects and sounds.
  weaponFx.handle(events, camera);
  weaponFx.update(dt);
  targets.handle(events);
  targets.update(dt);
  ghouls.update(game.entities, events, camera, alpha, dt);
  eyebats.update(game.entities, events, camera, alpha, dt);
  hounds.update(game.entities, events, camera, alpha, dt);
  bulls.update(game.entities, events, camera, alpha, dt);
  smiths.update(game.entities, events, camera, alpha, dt);
  sharpshooters.update(game.entities, events, camera, alpha, dt);
  jackals.update(game.entities, events, camera, alpha, dt);
  updateBurning(game.entities, dt, camera); // burning enemies: "Fiato di drago" and the holy fire
  marks.update(game.entities, alpha, dt);
  projectiles.update(game.projectiles, events, camera, alpha, dt);
  pickups.update(game.pickups, camera, alpha, now / 1000);
  dynamite.update(game.dynamite, events, camera, alpha, dt);
  explosions.update(events, camera, dt);
  tesla.update(game.entities, events, camera, dt);
  holyFires.update(game.holyFires, camera, dt, now / 1000);
  vendors.update(camera, now / 1000);
  bells.update(game, events, camera, dt, now / 1000);
  ponyRings.update(game, events, camera, dt, now / 1000);
  wagerTable.update(game, events, camera, dt, now / 1000);
  coffin.update(events, camera, dt, now / 1000);
  emberHeart.update(game, events, camera, alpha, dt, now / 1000);
  soulWell.update(game, events, camera, alpha, dt, now / 1000);
  sermon.update(game, events, camera, dt, now / 1000);
  bounty.update(game, events, camera, alpha, dt, now / 1000);
  bountyPoster.update(game, dt);
  handlePactEvents(events, game.entities, camera, dt); // the drinks that make something happen (pactFx.ts)
  handleMeleeCardEvents(events); // the shovel's and the lasso's cards that make something happen (meleeCardFx.ts)
  // Walked away from the vendor (or died, and woke up at the spawn): the shop closes.
  const shopNearby = shopInReach(player, world);
  if (shopMenu.isOpen && !shopNearby) closeShop();
  shopMenu.onEvents(events);
  shopMenu.update(player, shopNearby, paused, wagerInReach(game.mapEvent.active, player), coffinInReach(player, world) ? coffinPrice(player) : null);
  updateHud(game, events, dt);
  // Game over: send the score (unless it was a practice game, fairPlay.ts)
  // and show the end screen. The simulation has already reset everything for
  // the next game: it waits, frozen, behind the screen. The submit isn't
  // awaited here: the screen gets the Promise and shows the answer when it comes.
  for (const e of events) {
    if (e.type !== 'playerDied') continue;
    const practice = practiceGame();
    // Nothing to send for a practice game or a game with no points.
    const placement = practice || e.stats.score <= 0
      ? null
      : submitScore({ name: settings.playerName, score: e.stats.score, wave: e.wave, kills: e.stats.kills });
    if (shopMenu.isOpen) shopMenu.close();
    grabPending = false;
    endScreen.open({ wave: e.wave, stats: e.stats, playerName: settings.playerName, practice, placement });
    document.exitPointerLock(); // free the mouse for the buttons
    updatePause();
    startGame(); // fairPlay: the next game starts clean
  }
  updateThreats(game.entities, player, camera, dt);
  navDebug.update(getFlowField(getNavGraph(world), game.navGoal));
  navDebugBig.update(getFlowField(getNavGraph(world, BIG_BODY), game.navGoalBig));
  hitboxDebug.update(game.entities);
  updateAmmoHud(player);
  updateWeaponBar(player);
  updateMoneyHud(game.player.money, dt);
  updateIronHud(game.player.damnedIron, dt);
  updateFichesHud(game.player.fiches, dt);
  updateRelicHud(game.player, events, dt);
  // The map: only while Tab is held, never over the pause menu.
  mapOverlay.update(game, alpha, camera.position.x, camera.position.z, view.yaw, actionDown('map') && !paused, now / 1000);

  // The eclipse: re-applied only while it's changing (a few seconds per wave).
  const eclipseNow = eclipse.update(dt, game.wave);
  if (eclipseNow !== null) eclipseAmount = eclipseNow;
  const darkNow = darkness.update(dt, game.player);
  if (darkNow !== null) darknessAmount = darkNow;
  if (eclipseNow !== null || darkNow !== null) applyAtmosphere(currentAtmosphere());
  updateSky(sky, now / 1000);
  updateFireLights(now / 1000);
  props.update(now / 1000);
  updateParticles(dt, now / 1000, camera, post.sceneSize.y);
  perf.end('scene');
  perf.begin('draw');
  perf.gpuBegin();
  post.render(scene, camera, viewmodel);
  perf.gpuEnd();
  perf.end('draw');
  perf.frameEnd(game.entities.length);
  // Only while playing: on the menu the .glb guns still arriving compile their shaders, and that's fine there.
  if (!paused) shaderWatch.check();
});
