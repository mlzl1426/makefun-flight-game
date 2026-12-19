// RINGFIRE SKYRUN — game orchestration: missions, objectives, input, main loop.
import { MISSIONS, PALETTES, missionById } from "./missions.js";
import { buildTown, buildTrees, buildTurbines, buildRingCourse, buildCargoPads, buildClouds, terrainHeight } from "./world.js";
import { createPlane, stepFlight, clamp, angleDiff } from "./flight-model.js";
import { makeCamera, project, drawSky, drawTerrain, drawTownAndTrees, drawRunway, drawRings, drawCargoPads, drawClouds, drawRainAndLightning } from "./render3d.js";
import { drawAircraft, drawCrate } from "./aircraft.js";
import { drawHud, drawToast, drawMenu, drawEndCard, drawPause, drawCockpitGauges } from "./hud.js";
import { SkyAudio } from "./audio.js";

const canvas = document.getElementById("sky");
const ctx = canvas.getContext("2d");
const audio = new SkyAudio();
const world = {
  houses: buildTown(), trees: buildTrees(), turbines: buildTurbines(), clouds: buildClouds(),
};
const params = new URLSearchParams(location.search);
const scene = params.get("scene");

const state = {
  mode: "menu", // menu | flying | paused | ended
  mission: MISSIONS[0],
  selected: 0,
  plane: null,
  rings: [], pads: [], crates: [], particles: [],
  score: 0, chain: 0, chainTimer: 0, bestChain: 0,
  time: 0, timeLeft: 0, cratesLeft: 0, dropCooldown: 0,
  toast: null, cockpit: false, gustWarning: false, windNow: 0,
  endTitle: "", endLines: [], landedBonus: false,
  best: JSON.parse(localStorage.getItem("ringfire-best") || "{}"),
  objectivesDone: 0, objectivesTotal: 0, nextRing: 0, currentTarget: null,
  demo: Boolean(scene),
};
const keys = new Set();
const mouse = { down: false, x: 0, y: 0 };
let throttleDelta = 0;
let lastTimestamp = performance.now();
let warningCooldown = 0;

function startMission(id) {
  const mission = missionById(id);
  state.mission = mission;
  state.selected = mission.id - 1;
  state.plane = createPlane(mission);
  state.rings = buildRingCourse(mission.rings, mission.id);
  state.pads = mission.crates ? buildCargoPads(mission.crates) : [];
  state.crates = [];
  state.particles = [];
  state.score = 0;
  state.chain = 0;
  state.chainTimer = 0;
  state.bestChain = 0;
  state.timeLeft = mission.time;
  state.cratesLeft = mission.crates || 0;
  state.dropCooldown = 0;
  state.toast = { text: `${mission.icon} ${mission.name}`, sub: mission.goal, until: state.time + 3.4, color: "#ffd21f" };
  state.mode = "flying";
  state.landedBonus = false;
  updateObjectives();
}

function updateObjectives() {
  const ringsDone = state.rings.filter((r) => r.done).length;
  const padsDone = state.pads.filter((p) => p.done).length;
  state.nextRing = state.rings.findIndex((r) => !r.done);
  state.objectivesDone = ringsDone + padsDone;
  state.objectivesTotal = state.rings.length + state.pads.length;
  const mission = state.mission;
  if (mission.kind === "cargo" && state.pads.some((p) => !p.done)) {
    const pad = state.pads.find((p) => !p.done);
    state.currentTarget = { x: pad.x, z: pad.z, label: `▣ DROP PAD ${pad.index + 1}` };
  } else if (state.nextRing >= 0) {
    const ring = state.rings[state.nextRing];
    state.currentTarget = { x: ring.x, z: ring.z, label: `◎ RING ${state.nextRing + 1}` };
  } else if (state.pads.some((p) => !p.done)) {
    const pad = state.pads.find((p) => !p.done);
    state.currentTarget = { x: pad.x, z: pad.z, label: `▣ DROP PAD ${pad.index + 1}` };
  } else {
    state.currentTarget = { x: 0, z: 0, label: "🛬 RUNWAY 09" };
  }
}

function toast(text, sub, color = "#ffd21f", seconds = 2.2) {
  state.toast = { text, sub, until: state.time + seconds, color };
}

function burst(x, y, z, color, count = 26) {
  for (let i = 0; i < count; i++) {
    const a = Math.random() * Math.PI * 2;
    const sp = 18 + Math.random() * 46;
    state.particles.push({
      x, y, z,
      vx: Math.cos(a) * sp, vy: Math.sin(a) * sp * 0.7 + 12, vz: (Math.random() - 0.5) * sp,
      life: 0.9 + Math.random() * 0.7, color,
    });
  }
}

function dropCrate() {
  const plane = state.plane;
  if (state.cratesLeft <= 0 || state.dropCooldown > 0 || plane.y < terrainHeight(plane.x, plane.z) + 45) {
    if (state.cratesLeft <= 0) toast("NO CRATES LEFT", "Land on runway 09 to finish the sortie", "#64e0ff", 1.6);
    return;
  }
  state.cratesLeft--;
  state.dropCooldown = 1.1;
  state.crates.push({
    x: plane.x, y: plane.y - 10, z: plane.z,
    vx: Math.sin(plane.heading) * plane.speed * 0.82,
    vy: plane.verticalSpeed * 0.5, vz: Math.cos(plane.heading) * plane.speed * 0.82,
    spin: 0, settled: false,
  });
  audio.drop();
  toast("▣ CRATE AWAY!", `${state.cratesLeft} crates remain — watch the orange pad`, "#ffb340", 1.5);
}

function finishSortie(title, lines, bonus) {
  state.score += bonus;
  state.mode = "ended";
  state.endTitle = title;
  state.endLines = lines;
  const prev = state.best[state.mission.id] || 0;
  if (state.score > prev) {
    state.best[state.mission.id] = state.score;
    localStorage.setItem("ringfire-best", JSON.stringify(state.best));
  }
  audio.fanfare();
}

function checkCompletion() {
  const mission = state.mission;
  const allObjectives = state.objectivesDone >= state.objectivesTotal;
  if (state.plane.landed) {
    const gentle = Math.abs(state.plane.verticalSpeed) < 6;
    const bonus = 600 + Math.round(state.timeLeft) * 8 + Math.round(state.plane.fuel) * 6 + (gentle ? 500 : 0);
    if (allObjectives || mission.kind === "landing" || mission.landAfter) {
      finishSortie("★ SORTIE COMPLETE!", [
        gentle ? "Greased landing — the tower applauds." : "Firm arrival, aircraft reusable.",
        `Best ring chain x${Math.min(8, 1 + state.bestChain)} · Fuel left ${Math.round(state.plane.fuel)}%`,
        `Landing + time + fuel bonus +${bonus}`,
      ], bonus);
    } else {
      finishSortie("🛬 LANDED EARLY", [
        `${state.objectivesDone}/${state.objectivesTotal} objectives done before touchdown.`,
        `Best ring chain x${Math.min(8, 1 + state.bestChain)}`,
        `Safe-arrival bonus +${bonus}`,
      ], bonus);
    }
    return;
  }
  if (allObjectives && !mission.landAfter && mission.kind !== "landing") {
    const bonus = 400 + Math.round(state.timeLeft) * 8;
    finishSortie("★ MISSION COMPLETE!", [
      "Every objective cleared. Bring her home any time.",
      `Best ring chain x${Math.min(8, 1 + state.bestChain)} · Fuel left ${Math.round(state.plane.fuel)}%`,
      `Completion bonus +${bonus}`,
    ], bonus);
  }
}

function update(dt) {
  state.time += dt;
  if (state.mode !== "flying") {
    audio.updateEngine(0, 0, false);
    return;
  }
  const plane = state.plane;
  const mission = state.mission;
  state.timeLeft -= dt;
  state.dropCooldown = Math.max(0, state.dropCooldown - dt);
  warningCooldown = Math.max(0, warningCooldown - dt);
  if (state.chainTimer > 0) {
    state.chainTimer -= dt;
    if (state.chainTimer <= 0 && state.chain > 0) {
      state.chain = 0;
      toast("CHAIN COOLED", "Thread rings within 7s to rebuild x8", "#64e0ff", 1.4);
    }
  }
  if (state.timeLeft <= 0 && !plane.landed && !plane.crashed) {
    finishSortie("⏱ TIME EXPIRED", [
      `${state.objectivesDone}/${state.objectivesTotal} objectives cleared.`,
      "The valley lights guide you home next time.",
    ], 0);
    return;
  }

  const gustPhase = state.time * (mission.palette === "storm" ? 0.55 : 0.3);
  state.windNow = Math.sin(gustPhase) * mission.wind + Math.sin(state.time * 2.3) * mission.wind * 0.35;
  state.gustWarning = mission.wind >= 10 && Math.abs(state.windNow) > mission.wind * 0.82;

  const input = {
    left: keys.has("ArrowLeft") || keys.has("KeyA"),
    right: keys.has("ArrowRight") || keys.has("KeyD"),
    climb: keys.has("ArrowUp"),
    dive: keys.has("ArrowDown"),
    throttleUp: keys.has("KeyW") || keys.has("ShiftLeft"),
    throttleDown: keys.has("KeyS") || keys.has("ControlLeft"),
    throttleDelta,
    mouseSteer: mouse.down,
    mouseX: mouse.x, mouseY: mouse.y,
  };
  throttleDelta = 0;
  if (state.demo) {
    // Screenshot scenes hold a composed line of flight, bank included.
    input.left = input.right = input.climb = input.dive = false;
    plane.throttle = clamp(plane.throttle, 0.3, 0.85);
    if (state.demoBank !== undefined) plane.bank = state.demoBank;
    if (state.demoPitch !== undefined) plane.pitch = state.demoPitch;
  }
  const events = stepFlight(plane, input, mission, dt, gustPhase);
  if (state.demo && state.demoHeading !== undefined) plane.heading = state.demoHeading;
  for (const event of events) {
    if (event === "stall" && warningCooldown <= 0) { audio.warning(); warningCooldown = 2.5; }
    if (event === "overheat") { toast("🔥 OVERHEAT!", "Throttle back below 86% to cool the engine", "#ff9e57"); audio.warning(); }
    if (event === "cooled") toast("ENGINE COOLED", "Full power available again", "#5fe08a", 1.5);
    if (event === "fuel-empty") toast("⛽ FUEL EMPTY", "Glide: nose down gently, aim for runway 09", "#ffd21f", 3);
    if (event === "rough-landing") {
      toast("ROUGH FIELD LANDING", `Airframe ${100 - Math.round(plane.damage)}% — take off again gently`, "#ff9e57", 2.6);
      plane.landed = false;
      plane.y += 26; plane.speed = Math.max(plane.speed, 58); plane.pitch = 0.12;
      burst(plane.x, plane.y, plane.z, "#c9b18a", 30);
    }
    if (event === "crashed") {
      audio.crash();
      burst(plane.x, plane.y + 8, plane.z, "#ff8c1f", 60);
      finishSortie("💥 AIRCRAFT DOWN", [
        "The valley rescue crew fishes you out, embarrassed but fine.",
        `${state.objectivesDone}/${state.objectivesTotal} objectives · Best chain x${Math.min(8, 1 + state.bestChain)}`,
        "Tip: below 58 kt, flare late and keep wings level.",
      ], 0);
      return;
    }
    if (event === "landed") burst(plane.x, plane.y + 10, plane.z, "#5fe08a", 44);
  }
  audio.updateEngine(plane.throttle, plane.speed, true);

  // Ring threading: generous capture sphere, chain timer rewards pace.
  for (const ring of state.rings) {
    if (ring.done) continue;
    const d = Math.hypot(plane.x - ring.x, plane.y - ring.y, plane.z - ring.z);
    if (d < ring.r * 0.92) {
      ring.done = true;
      state.chain = state.chainTimer > 0 ? state.chain + 1 : 1;
      state.bestChain = Math.max(state.bestChain, state.chain);
      state.chainTimer = 7;
      const mult = Math.min(8, 1 + state.chain);
      const gained = 100 * mult;
      state.score += gained;
      burst(ring.x, ring.y, ring.z, mult >= 8 ? "#ff8c1f" : "#ffd21f", 34);
      audio.ring(state.chain);
      toast(`◎ RING ${ring.index + 1} · +${gained}`, mult >= 8 ? "x8 MAX CHAIN — keep it burning!" : `Chain x${mult} — next ring within 7s`, mult >= 8 ? "#ff8c1f" : "#ffd21f", 1.7);
      updateObjectives();
    }
  }

  // Cargo crates fall under parachutes and score by pad accuracy.
  for (const crate of state.crates) {
    if (crate.settled) continue;
    crate.vy = Math.max(crate.vy - 26 * dt, -21);
    crate.vx *= (1 - dt * 0.55);
    crate.vz *= (1 - dt * 0.55);
    crate.x += (crate.vx + state.windNow * 0.7) * dt;
    crate.y += crate.vy * dt;
    crate.z += crate.vz * dt;
    crate.spin = Math.sin(state.time * 2.2 + crate.x * 0.01) * 0.22;
    const ground = terrainHeight(crate.x, crate.z);
    if (crate.y <= ground + 6) {
      crate.y = ground + 6;
      crate.settled = true;
      const pad = state.pads.find((p) => !p.done && Math.hypot(crate.x - p.x, crate.z - p.z) < p.r);
      if (pad) {
        pad.done = true;
        const accuracy = 1 - Math.hypot(crate.x - pad.x, crate.z - pad.z) / pad.r;
        const gained = 300 + Math.round(accuracy * 400);
        state.score += gained;
        burst(crate.x, crate.y + 16, crate.z, "#5fe08a", 36);
        audio.delivered();
        toast(`▣ DELIVERED · +${gained}`, accuracy > 0.75 ? "Bullseye drop!" : "On the pad — the village cheers", "#5fe08a", 2.2);
      } else {
        toast("CRATE MISSED THE PAD", "Release earlier and slower next pass", "#ff9e57", 2);
      }
      updateObjectives();
    }
  }
  for (const p of state.particles) {
    p.life -= dt;
    p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt;
    p.vy -= 22 * dt;
  }
  state.particles = state.particles.filter((p) => p.life > 0);
  updateObjectives();
  checkCompletion();
}

function drawBirds(ctx2, cam) {
  ctx2.strokeStyle = "rgba(20,40,60,.75)";
  ctx2.lineWidth = 3;
  ctx2.lineCap = "round";
  for (let i = 0; i < 7; i++) {
    const bx = state.plane.x + 260 + Math.sin(state.time * 0.24 + i) * 90 + (i % 3) * 46;
    const by = state.plane.y + 90 + Math.sin(state.time * 1.7 + i * 1.4) * 9;
    const bz = state.plane.z + 720 + Math.floor(i / 3) * 70;
    const p = project(cam, bx, by, bz);
    if (!p) continue;
    const flap = Math.sin(state.time * 9 + i * 1.7) * 7;
    const w = clamp(p.scale * 17, 5, 26);
    ctx2.beginPath();
    ctx2.moveTo(p.x - w, p.y + flap);
    ctx2.quadraticCurveTo(p.x - w * 0.4, p.y - 5, p.x, p.y);
    ctx2.quadraticCurveTo(p.x + w * 0.4, p.y - 5, p.x + w, p.y + flap);
    ctx2.stroke();
  }
}

function draw() {
  const mission = state.mission;
  const palette = PALETTES[mission.palette];
  const plane = state.plane || createPlane(mission);
  const cam = makeCamera(plane, state.cockpit && state.mode === "flying");
  drawSky(ctx, cam, palette, state.time, mission.palette === "storm");
  drawTerrain(ctx, cam, palette);
  drawRunway(ctx, cam, palette, state.time);
  drawCargoPads(ctx, cam, state.pads, state.time);
  drawTownAndTrees(ctx, cam, world, palette, state.time);
  drawRings(ctx, cam, state.rings, state.nextRing, state.time);
  drawClouds(ctx, cam, world.clouds, palette);
  if (state.mode === "flying" || state.mode === "ended") drawBirds(ctx, cam);

  for (const crate of state.crates) {
    const p = project(cam, crate.x, crate.y, crate.z);
    if (p) drawCrate(ctx, p.x, p.y, clamp(p.scale * 30, 12, 74), crate.spin);
  }
  for (const p of state.particles) {
    const s = project(cam, p.x, p.y, p.z);
    if (!s) continue;
    ctx.globalAlpha = clamp(p.life, 0, 1);
    ctx.fillStyle = p.color;
    ctx.beginPath(); ctx.arc(s.x, s.y, clamp(s.scale * 6, 2, 11), 0, 7); ctx.fill();
  }
  ctx.globalAlpha = 1;

  if (mission.palette === "storm" && state.mode !== "menu") {
    drawRainAndLightning(ctx, state.time, mission.wind);
  }
  if (plane.speed > 138 && state.mode === "flying") {
    ctx.strokeStyle = "rgba(255,255,255,.4)";
    ctx.lineWidth = 3;
    for (let i = 0; i < 16; i++) {
      const a = i / 16 * Math.PI * 2 + state.time * 0.7;
      const r0 = 330 + (i % 4) * 46;
      ctx.beginPath();
      ctx.moveTo(640 + Math.cos(a) * r0, 400 + Math.sin(a) * r0 * 0.66);
      ctx.lineTo(640 + Math.cos(a) * (r0 + 74), 400 + Math.sin(a) * (r0 + 74) * 0.66);
      ctx.stroke();
    }
  }

  drawAircraft(ctx, plane, state.time, state.cockpit && state.mode === "flying");
  if (state.mode === "flying" || state.mode === "paused" || state.mode === "ended") {
    drawHud(ctx, state);
    if (state.cockpit) drawCockpitGauges(ctx, state);
    drawToast(ctx, state.toast, state.time);
    ctx.font = "700 17px Trebuchet MS, sans-serif";
    ctx.textAlign = "left";
    ctx.fillStyle = "rgba(255,255,255,.88)";
    ctx.strokeStyle = "rgba(6,22,40,.8)"; ctx.lineWidth = 4;
    const help = "W/S throttle · ←→ bank · ↑↓ pitch · SPACE drop · C camera · P pause · R restart · M menu";
    ctx.strokeText(help, 28, 786);
    ctx.fillText(help, 28, 786);
  }
  if (state.mode === "menu") drawMenu(ctx, MISSIONS, state.selected, state.best);
  if (state.mode === "paused") drawPause(ctx);
  if (state.mode === "ended") drawEndCard(ctx, state);
}

function frame(now) {
  const dt = clamp((now - lastTimestamp) / 1000, 0, 0.05);
  lastTimestamp = now;
  update(dt);
  draw();
  requestAnimationFrame(frame);
}

// --- Screenshot / demo scenes: composed real flight states, one per mission kind.
function setupScene(name) {
  if (name === "cover") {
    startMission(4);
    const p = state.plane;
    Object.assign(p, { x: -300, y: 305, z: -560, heading: 0.4, pitch: 0.04, bank: -0.32, speed: 121, throttle: 0.78, fuel: 74, heat: 46 });
    state.demoBank = -0.32; state.demoPitch = 0.04; state.demoHeading = 0.4;
    // Six rings already threaded; ring 7 hangs dead ahead over runway + town.
    const spots = [[-60, 325, 40], [230, 400, 560], [560, 345, 1080], [420, 470, 1620]];
    state.rings.forEach((ring, i) => {
      ring.done = i < 6;
      if (i >= 6 && spots[i - 6]) {
        const s = spots[i - 6];
        Object.assign(ring, { x: s[0], y: s[1], z: s[2], heading: 0.4 });
      }
    });
    state.score = 12450; state.chain = 7; state.bestChain = 7; state.chainTimer = 5.6;
    state.timeLeft = 98;
    toast("◎ RING 6 · +800", "x8 MAX CHAIN — ring 7 dead ahead!", "#ff8c1f", 30);
  } else if (name === "cargo") {
    startMission(2);
    const p = state.plane;
    Object.assign(p, { x: 140, y: 292, z: 60, heading: 0.34, pitch: -0.03, bank: 0.26, speed: 74, throttle: 0.44, fuel: 68, heat: 24 });
    state.demoBank = 0.26; state.demoPitch = -0.03; state.demoHeading = 0.34;
    state.pads = [
      { x: 520, z: 820, r: 96, done: false, index: 0 },
      { x: 120, z: 1280, r: 92, done: true, index: 1 },
      { x: 700, z: 1650, r: 92, done: false, index: 2 },
    ];
    state.crates = [{ x: 455, y: 205, z: 620, vx: 8, vy: -18, vz: 22, spin: 0.18, settled: false }];
    state.cratesLeft = 1;
    state.rings.forEach((ring, i) => Object.assign(ring, { x: 620 - i * 180, y: 360 + i * 40, z: 980 + i * 520, heading: 0.2 }));
    state.score = 4850; state.chain = 2; state.chainTimer = 4.2; state.timeLeft = 112;
    toast("▣ CRATE AWAY!", "Parachute drifting onto DROP PAD 1", "#ffb340", 30);
  } else if (name === "storm") {
    startMission(5);
    const p = state.plane;
    Object.assign(p, { x: -60, y: 360, z: 60, heading: 0.1, pitch: 0.02, bank: 0.42, speed: 112, throttle: 0.84, fuel: 71, heat: 63 });
    state.demoBank = 0.42; state.demoPitch = 0.02; state.demoHeading = 0.1;
    const spots = [[60, 385, 640], [320, 450, 1150], [80, 390, 1650], [-260, 460, 2150]];
    state.rings.forEach((ring, i) => {
      ring.done = i < 3;
      if (i >= 3 && spots[i - 3]) {
        const s = spots[i - 3];
        Object.assign(ring, { x: s[0], y: s[1], z: s[2], heading: 0.1 });
      }
    });
    state.score = 6920; state.chain = 4; state.bestChain = 5; state.chainTimer = 5.1; state.timeLeft = 87;
    state.time = 7.32; // lightning flash frame
    toast("◎ RING 3 · +500", "Chain x5 in the rain — ring 4 ahead", "#64e0ff", 30);
  } else if (name === "landing") {
    startMission(8);
    const p = state.plane;
    Object.assign(p, { x: 6, y: 132, z: -880, heading: 0.015, pitch: -0.055, bank: -0.06, speed: 54, throttle: 0.3, fuel: 52, heat: 20, verticalSpeed: -7 });
    state.demoBank = -0.06; state.demoPitch = -0.055; state.demoHeading = 0.015;
    state.rings.forEach((ring, i) => Object.assign(ring, { x: 0, y: 210 - i * 42, z: -420 + i * 260, heading: 0 }));
    state.score = 5340; state.chain = 3; state.chainTimer = 3.8; state.timeLeft = 74;
    toast("🛬 FINAL APPROACH · RWY 09", "54 kt · sink safe · flare over the numbers", "#5fe08a", 30);
  } else {
    state.plane = createPlane(state.mission);
    state.rings = buildRingCourse(6, 1);
    state.mode = "menu";
    return;
  }
  updateObjectives();
}

window.addEventListener("keydown", (event) => {
  if (["ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown", "Space"].includes(event.code)) event.preventDefault();
  audio.ensureStarted();
  if (state.mode === "menu") {
    if (event.code === "ArrowRight") state.selected = (state.selected + 1) % 12;
    if (event.code === "ArrowLeft") state.selected = (state.selected + 11) % 12;
    if (event.code === "ArrowDown") state.selected = (state.selected + 4) % 12;
    if (event.code === "ArrowUp") state.selected = (state.selected + 8) % 12;
    if (event.code === "Enter" || event.code === "Space") startMission(state.selected + 1);
    return;
  }
  if (event.code === "KeyM") { state.mode = "menu"; return; }
  if (event.code === "KeyR") { startMission(state.mission.id); return; }
  if (event.code === "KeyP" && (state.mode === "flying" || state.mode === "paused")) {
    state.mode = state.mode === "flying" ? "paused" : "flying";
    return;
  }
  if (event.code === "KeyC") { state.cockpit = !state.cockpit; return; }
  if (event.code === "KeyX") { toast(audio.toggleMute() ? "🔇 SOUND OFF" : "🔊 SOUND ON", "", "#64e0ff", 1.2); return; }
  if (state.mode === "ended" && event.code === "Enter") { startMission(state.mission.id); return; }
  if (state.mode === "flying" && event.code === "Space" && !keys.has("Space")) dropCrate();
  keys.add(event.code);
});
window.addEventListener("keyup", (event) => keys.delete(event.code));
canvas.addEventListener("pointerdown", (event) => {
  audio.ensureStarted();
  const rect = canvas.getBoundingClientRect();
  const x = (event.clientX - rect.left) / rect.width * 1280;
  const y = (event.clientY - rect.top) / rect.height * 800;
  if (state.mode === "menu") {
    for (let i = 0; i < 12; i++) {
      const col = i % 4, row = Math.floor(i / 4);
      const cx = 52 + col * 302, cy = 168 + row * 142;
      if (x >= cx && x <= cx + 282 && y >= cy && y <= cy + 124) {
        state.selected = i;
        startMission(i + 1);
        return;
      }
    }
    return;
  }
  mouse.down = true;
  mouse.x = (x / 1280 - 0.5) * 2;
  mouse.y = (y / 800 - 0.5) * 2;
});
canvas.addEventListener("pointermove", (event) => {
  if (!mouse.down) return;
  const rect = canvas.getBoundingClientRect();
  mouse.x = ((event.clientX - rect.left) / rect.width - 0.5) * 2;
  mouse.y = ((event.clientY - rect.top) / rect.height - 0.5) * 2;
});
window.addEventListener("pointerup", () => { mouse.down = false; });
canvas.addEventListener("wheel", (event) => {
  event.preventDefault();
  throttleDelta += event.deltaY < 0 ? 0.06 : -0.06;
}, { passive: false });
for (const button of document.querySelectorAll("#touch-controls button")) {
  const code = button.dataset.key;
  button.addEventListener("pointerdown", (e) => { e.preventDefault(); audio.ensureStarted(); if (code === "Space") dropCrate(); keys.add(code); });
  button.addEventListener("pointerup", () => keys.delete(code));
  button.addEventListener("pointerleave", () => keys.delete(code));
}

if (scene) setupScene(scene);
else {
  state.plane = createPlane(state.mission);
  state.rings = buildRingCourse(6, 1);
  updateObjectives();
}
requestAnimationFrame(frame);
void angleDiff;
