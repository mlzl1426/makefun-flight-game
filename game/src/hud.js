// HUD: big readable flight instruments, compass, minimap, mission banner, menus.
import { formatHeading, terrainHeight } from "./world.js";
import { clamp } from "./flight-model.js";

const FONT = "Trebuchet MS, Verdana, sans-serif";

function panel(ctx, x, y, w, h, r = 16) {
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
  ctx.fillStyle = "rgba(6,22,40,.72)";
  ctx.fill();
  ctx.strokeStyle = "rgba(140,220,255,.55)";
  ctx.lineWidth = 2;
  ctx.stroke();
}

function bigReadout(ctx, x, y, label, value, unit, color = "#ffffff") {
  ctx.textAlign = "left";
  ctx.font = `800 17px ${FONT}`;
  ctx.fillStyle = "#8fdcff";
  ctx.fillText(label, x, y);
  ctx.font = `900 46px ${FONT}`;
  ctx.fillStyle = color;
  ctx.fillText(value, x, y + 46);
  const w = ctx.measureText(value).width;
  ctx.font = `800 19px ${FONT}`;
  ctx.fillStyle = "#cfeaff";
  ctx.fillText(unit, x + w + 7, y + 46);
}

function bar(ctx, x, y, w, label, frac, color, warn) {
  ctx.textAlign = "left";
  ctx.font = `800 16px ${FONT}`;
  ctx.fillStyle = warn ? "#ff7a6b" : "#8fdcff";
  ctx.fillText(label, x, y - 6);
  ctx.fillStyle = "rgba(255,255,255,.18)";
  ctx.beginPath(); ctx.roundRect(x, y, w, 17, 8); ctx.fill();
  ctx.fillStyle = color;
  ctx.beginPath(); ctx.roundRect(x, y, Math.max(8, w * clamp(frac, 0, 1)), 17, 8); ctx.fill();
  ctx.strokeStyle = "rgba(255,255,255,.5)"; ctx.lineWidth = 1.5;
  ctx.beginPath(); ctx.roundRect(x, y, w, 17, 8); ctx.stroke();
}

export function drawHud(ctx, state) {
  const { plane, mission, score, chain, chainTimer, timeLeft, objectivesDone, objectivesTotal, windNow } = state;

  // Top mission banner: goal, score, chain multiplier, clock.
  panel(ctx, 24, 18, 1232, 74, 18);
  ctx.textAlign = "left";
  ctx.font = `900 30px ${FONT}`;
  ctx.fillStyle = "#ffd21f";
  ctx.fillText(`${mission.icon} ${mission.name}`, 44, 52);
  ctx.font = `700 20px ${FONT}`;
  ctx.fillStyle = "#eaf6ff";
  ctx.fillText(mission.goal, 44, 80);
  ctx.textAlign = "right";
  ctx.font = `900 38px ${FONT}`;
  ctx.fillStyle = "#ffffff";
  ctx.fillText(`${score.toLocaleString()} pts`, 1236, 54);
  ctx.font = `800 20px ${FONT}`;
  ctx.fillStyle = timeLeft < 30 ? "#ff7a6b" : "#8fdcff";
  const mm = Math.floor(Math.max(0, timeLeft) / 60), ss = String(Math.floor(Math.max(0, timeLeft) % 60)).padStart(2, "0");
  ctx.fillText(`⏱ ${mm}:${ss}   🎯 ${objectivesDone}/${objectivesTotal}`, 1236, 82);

  // Chain multiplier medallion — the signature mechanic, always on screen.
  const mult = Math.min(8, 1 + chain);
  const pulse = chainTimer > 0 ? 1 + Math.sin(state.time * 8) * 0.05 : 1;
  ctx.save();
  ctx.translate(640, 194);
  ctx.scale(pulse, pulse);
  ctx.beginPath(); ctx.arc(0, 0, 46, 0, 7);
  ctx.fillStyle = chain >= 7 ? "#ff8c1f" : chain >= 3 ? "#ffd21f" : "rgba(6,22,40,.72)";
  ctx.fill();
  ctx.strokeStyle = "#ffffff"; ctx.lineWidth = 4; ctx.stroke();
  ctx.textAlign = "center";
  ctx.font = `900 40px ${FONT}`;
  ctx.fillStyle = chain >= 3 ? "#5a2d00" : "#ffffff";
  ctx.fillText(`x${mult}`, 0, 8);
  ctx.font = `800 14px ${FONT}`;
  ctx.fillText("RING CHAIN", 0, 30);
  if (chainTimer > 0) {
    ctx.beginPath();
    ctx.arc(0, 0, 53, -Math.PI / 2, -Math.PI / 2 + (chainTimer / 7) * Math.PI * 2);
    ctx.strokeStyle = "#5fe08a"; ctx.lineWidth = 6; ctx.stroke();
  }
  ctx.restore();

  // Left flight instruments: altitude / speed / heading in huge type.
  panel(ctx, 24, 118, 252, 284);
  bigReadout(ctx, 44, 150, "ALTITUDE", String(Math.round(plane.y * 3.28)), "ft");
  bigReadout(ctx, 44, 232, "AIRSPEED", String(Math.round(plane.speed * 0.98)), "kt",
    plane.stalled ? "#ff5a4d" : plane.speed < 58 ? "#ffd21f" : "#ffffff");
  bigReadout(ctx, 44, 314, "HEADING", `${formatHeading(plane.heading)}°`, compassPoint(plane.heading));
  const agl = Math.max(0, Math.round((plane.y - terrainHeight(plane.x, plane.z)) * 3.28));
  ctx.font = `800 18px ${FONT}`;
  ctx.fillStyle = agl < 260 ? "#ff7a6b" : "#9fe8b0";
  ctx.textAlign = "left";
  ctx.fillText(`AGL ${agl} ft   V/S ${plane.verticalSpeed >= 0 ? "+" : ""}${Math.round(plane.verticalSpeed * 197)} fpm`, 44, 390);

  // Right systems: throttle, fuel, heat, damage, wind.
  panel(ctx, 1004, 118, 252, 284);
  bar(ctx, 1024, 158, 212, `THROTTLE ${Math.round(plane.throttle * 100)}%  [W/S]`, plane.throttle, "#5fe08a");
  bar(ctx, 1024, 212, 212, `FUEL ${Math.round(plane.fuel)}%`, plane.fuel / 100,
    plane.fuel < 22 ? "#ff5a4d" : "#ffd21f", plane.fuel < 22);
  bar(ctx, 1024, 266, 212, `ENGINE HEAT ${Math.round(plane.heat)}°`, plane.heat / 112,
    plane.heat > 82 ? "#ff5a4d" : "#ff9e57", plane.heat > 82);
  bar(ctx, 1024, 320, 212, `AIRFRAME ${100 - Math.round(plane.damage)}%`, 1 - plane.damage / 100,
    plane.damage > 55 ? "#ff5a4d" : "#64e0ff", plane.damage > 55);
  ctx.font = `800 19px ${FONT}`;
  ctx.fillStyle = Math.abs(windNow) > 10 ? "#ffd21f" : "#cfeaff";
  ctx.fillText(`💨 WIND ${Math.abs(Math.round(windNow * 1.94))} kt ${windNow >= 0 ? "→ E" : "← W"}`, 1024, 390);

  drawCompass(ctx, plane);
  drawMinimap(ctx, state);
  drawWarnings(ctx, state);
  drawTargetArrow(ctx, state);
}

function compassPoint(heading) {
  const pts = ["N", "NE", "E", "SE", "S", "SW", "W", "NW"];
  const idx = Math.round((((heading * 180 / Math.PI) % 360 + 360) % 360) / 45) % 8;
  return pts[idx];
}

function drawCompass(ctx, plane) {
  panel(ctx, 430, 100, 420, 44, 12);
  ctx.save();
  ctx.beginPath(); ctx.roundRect(430, 100, 420, 44, 12); ctx.clip();
  const deg = ((plane.heading * 180 / Math.PI) % 360 + 360) % 360;
  ctx.textAlign = "center";
  for (let d = -60; d <= 60; d += 30) {
    const shown = ((Math.round((deg + d) / 30) * 30) % 360 + 360) % 360;
    const x = 640 + (Math.round((deg + d) / 30) * 30 - deg) * 3.4;
    const label = shown === 0 ? "N" : shown === 90 ? "E" : shown === 180 ? "S" : shown === 270 ? "W" : String(shown).padStart(3, "0");
    ctx.font = `900 ${label.length === 1 ? 26 : 19}px ${FONT}`;
    ctx.fillStyle = label === "N" ? "#ff5a4d" : "#eaf6ff";
    ctx.fillText(label, x, 131);
    ctx.fillRect(x - 1, 104, 2, 8);
  }
  ctx.restore();
  ctx.fillStyle = "#ffd21f";
  ctx.beginPath();
  ctx.moveTo(640, 96); ctx.lineTo(630, 82); ctx.lineTo(650, 82); ctx.closePath(); ctx.fill();
}

function drawMinimap(ctx, state) {
  const { plane, rings, pads } = state;
  const x0 = 1046, y0 = 548, w = 210, h = 210;
  panel(ctx, x0 - 8, y0 - 8, w + 16, h + 16, 16);
  const mapX = (wx) => x0 + ((wx + 1900) / 3800) * w;
  const mapY = (wz) => y0 + h - ((wz + 2300) / 5600) * h;
  ctx.save();
  ctx.beginPath(); ctx.roundRect(x0, y0, w, h, 12); ctx.clip();
  ctx.fillStyle = "#2e6b46"; ctx.fillRect(x0, y0, w, h);
  ctx.strokeStyle = "#3d8fc4"; ctx.lineWidth = 9;
  ctx.beginPath();
  for (let z = -2300; z <= 3300; z += 200) {
    const rx = -520 + Math.sin(z * 0.0016) * 260 + Math.sin(z * 0.0042) * 70;
    const px = mapX(rx), py = mapY(z);
    z === -2300 ? ctx.moveTo(px, py) : ctx.lineTo(px, py);
  }
  ctx.stroke();
  ctx.fillStyle = "#e8d9b8";
  ctx.fillRect(mapX(250), mapY(620), 34, 30); // town
  ctx.fillStyle = "#39424c";
  ctx.fillRect(mapX(-34), mapY(420), mapX(34) - mapX(-34), mapY(-420) - mapY(420)); // runway
  ctx.fillStyle = "#ffffff";
  ctx.font = `800 13px ${FONT}`; ctx.textAlign = "center";
  ctx.fillText("TOWN", mapX(430), mapY(300));
  ctx.fillText("RWY 09", mapX(0) + 34, mapY(0));
  for (const pad of pads) {
    ctx.fillStyle = pad.done ? "#5fe08a" : "#ff8c1f";
    ctx.beginPath(); ctx.arc(mapX(pad.x), mapY(pad.z), 7, 0, 7); ctx.fill();
  }
  rings.forEach((ring, i) => {
    if (ring.done) return;
    ctx.strokeStyle = i === state.nextRing ? "#ffd21f" : "#64e0ff";
    ctx.lineWidth = i === state.nextRing ? 4 : 2.5;
    ctx.beginPath(); ctx.arc(mapX(ring.x), mapY(ring.z), i === state.nextRing ? 9 : 6, 0, 7); ctx.stroke();
  });
  // Aircraft arrow.
  ctx.save();
  ctx.translate(mapX(plane.x), mapY(plane.z));
  ctx.rotate(plane.heading);
  ctx.fillStyle = "#ffffff";
  ctx.strokeStyle = "#d92632"; ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(0, -13); ctx.lineTo(9, 10); ctx.lineTo(0, 5); ctx.lineTo(-9, 10);
  ctx.closePath(); ctx.fill(); ctx.stroke();
  ctx.restore();
  ctx.restore();
  ctx.font = `800 15px ${FONT}`;
  ctx.fillStyle = "#8fdcff"; ctx.textAlign = "left";
  ctx.fillText("VALLEY MAP", x0 + 2, y0 + h + 2);
}

function drawWarnings(ctx, state) {
  const { plane } = state;
  const warnings = [];
  if (plane.stalled) warnings.push(["⚠ STALL — NOSE DOWN, ADD POWER", "#ff5a4d"]);
  if (plane.overheated) warnings.push(["🔥 ENGINE OVERHEAT — THROTTLE BACK", "#ff9e57"]);
  if (plane.fuel <= 0) warnings.push(["⛽ FUEL EMPTY — GLIDE TO RUNWAY 09", "#ffd21f"]);
  else if (plane.fuel < 18) warnings.push(["⛽ LOW FUEL", "#ffd21f"]);
  if (state.gustWarning) warnings.push(["💨 GUST FRONT — BANK INTO THE WIND", "#64e0ff"]);
  warnings.slice(0, 2).forEach(([text, color], i) => {
    const y = 286 + i * 52;
    const blink = Math.sin(state.time * 7) > -0.35;
    if (!blink) return;
    ctx.font = `900 27px ${FONT}`;
    const w = ctx.measureText(text).width + 44;
    panel(ctx, 640 - w / 2, y - 34, w, 46, 12);
    ctx.textAlign = "center";
    ctx.fillStyle = color;
    ctx.fillText(text, 640, y);
  });
  // Centre reticle + artificial horizon tick.
  ctx.strokeStyle = "rgba(255,255,255,.9)"; ctx.lineWidth = 3;
  ctx.beginPath(); ctx.arc(640, 400, 26, 0, 7); ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(596, 400); ctx.lineTo(622, 400);
  ctx.moveTo(658, 400); ctx.lineTo(684, 400);
  ctx.moveTo(640, 382); ctx.lineTo(640, 392);
  ctx.stroke();
  ctx.fillStyle = "#ffd21f";
  ctx.beginPath(); ctx.arc(640, 400, 4, 0, 7); ctx.fill();
}

function drawTargetArrow(ctx, state) {
  const target = state.currentTarget;
  if (!target) return;
  const { plane } = state;
  const dx = target.x - plane.x, dz = target.z - plane.z;
  const dist = Math.hypot(dx, dz);
  const bearing = Math.atan2(dx, dz);
  let rel = bearing - plane.heading;
  while (rel > Math.PI) rel -= Math.PI * 2;
  while (rel < -Math.PI) rel += Math.PI * 2;
  const x = 640 + clamp(rel, -1.25, 1.25) * 330;
  const y = 486;
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(clamp(rel, -1.4, 1.4));
  ctx.fillStyle = "#ffd21f";
  ctx.strokeStyle = "rgba(90,50,0,.8)"; ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(0, -24); ctx.lineTo(16, 12); ctx.lineTo(0, 4); ctx.lineTo(-16, 12);
  ctx.closePath(); ctx.fill(); ctx.stroke();
  ctx.restore();
  ctx.font = `900 22px ${FONT}`;
  ctx.textAlign = "center";
  ctx.fillStyle = "#ffffff";
  ctx.strokeStyle = "rgba(6,22,40,.85)"; ctx.lineWidth = 6;
  const label = `${target.label} · ${Math.round(dist)} m`;
  ctx.strokeText(label, x, y + 44);
  ctx.fillText(label, x, y + 44);
}

export function drawToast(ctx, toast, time) {
  if (!toast || time > toast.until) return;
  const age = toast.until - time;
  const alpha = clamp(age / 0.4, 0, 1);
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.font = `900 44px ${FONT}`;
  ctx.textAlign = "center";
  ctx.strokeStyle = "rgba(6,22,40,.9)"; ctx.lineWidth = 10;
  ctx.strokeText(toast.text, 640, 348);
  ctx.fillStyle = toast.color || "#ffd21f";
  ctx.fillText(toast.text, 640, 348);
  if (toast.sub) {
    ctx.font = `800 24px ${FONT}`;
    ctx.strokeText(toast.sub, 640, 384);
    ctx.fillStyle = "#ffffff";
    ctx.fillText(toast.sub, 640, 384);
  }
  ctx.restore();
}

export function drawMenu(ctx, missions, selected, best) {
  ctx.fillStyle = "rgba(4,14,28,.58)";
  ctx.fillRect(0, 0, 1280, 800);
  ctx.textAlign = "center";
  ctx.font = `900 76px ${FONT}`;
  ctx.strokeStyle = "rgba(6,22,40,.9)"; ctx.lineWidth = 14;
  ctx.strokeText("RINGFIRE SKYRUN", 640, 96);
  const grad = ctx.createLinearGradient(300, 0, 980, 0);
  grad.addColorStop(0, "#ffd21f"); grad.addColorStop(0.55, "#ff8c1f"); grad.addColorStop(1, "#64e0ff");
  ctx.fillStyle = grad;
  ctx.fillText("RINGFIRE SKYRUN", 640, 96);
  ctx.font = `800 25px ${FONT}`;
  ctx.fillStyle = "#ffffff";
  ctx.fillText("x8 ring-chain · throttle-stall discipline · 12 missions · cargo drops · storm landings", 640, 136);
  // Mission grid 4 x 3.
  missions.forEach((m, i) => {
    const col = i % 4, row = Math.floor(i / 4);
    const x = 52 + col * 302, y = 168 + row * 142, w = 282, h = 124;
    const isSel = i === selected;
    ctx.beginPath(); ctx.roundRect(x, y, w, h, 16);
    ctx.fillStyle = isSel ? "rgba(255,210,31,.92)" : "rgba(8,28,50,.82)";
    ctx.fill();
    ctx.strokeStyle = isSel ? "#ffffff" : "rgba(140,220,255,.5)";
    ctx.lineWidth = isSel ? 5 : 2;
    ctx.stroke();
    ctx.textAlign = "left";
    ctx.font = `900 19px ${FONT}`;
    ctx.fillStyle = isSel ? "#4a2c00" : "#ffd21f";
    ctx.fillText(`${m.icon} ${m.id}. ${m.name}`, x + 16, y + 34);
    ctx.font = `700 17px ${FONT}`;
    ctx.fillStyle = isSel ? "#5a3a08" : "#eaf6ff";
    wrapText(ctx, m.goal, x + 16, y + 62, w - 30, 21, 2);
    ctx.font = `800 16px ${FONT}`;
    ctx.fillStyle = isSel ? "#7a4d00" : "#8fdcff";
    ctx.fillText(`⏱ ${m.time}s · ⛽ ${m.fuel}% · 💨 ${m.wind}kt${best[m.id] ? ` · ★ ${best[m.id]}` : ""}`, x + 16, y + h - 14);
  });
  ctx.textAlign = "center";
  ctx.font = `800 23px ${FONT}`;
  ctx.fillStyle = "#ffffff";
  ctx.fillText("Click a mission or use ←→↑↓ + ENTER    ·    W/S throttle · ←→ bank · ↑↓ pitch · SPACE drop · C camera · R restart", 640, 632);
  ctx.font = `700 20px ${FONT}`;
  ctx.fillStyle = "#bfe6ff";
  ctx.fillText("Chain rings within 7 seconds to raise the multiplier to x8. Full throttle overheats; slow + nose-high stalls.", 640, 666);
  ctx.fillText("Mouse held = steer. Land gently on runway 09 to bank the sortie bonus.", 640, 696);
}

function wrapText(ctx, text, x, y, maxWidth, lineHeight, maxLines) {
  const words = text.split(" ");
  let line = "", lines = 0;
  for (const word of words) {
    const test = line ? `${line} ${word}` : word;
    if (ctx.measureText(test).width > maxWidth && line) {
      ctx.fillText(line, x, y + lines * lineHeight);
      lines++;
      if (lines >= maxLines) return;
      line = word;
    } else line = test;
  }
  if (line && lines < maxLines) ctx.fillText(line, x, y + lines * lineHeight);
}

export function drawEndCard(ctx, state) {
  const { endTitle, endLines, score } = state;
  ctx.fillStyle = "rgba(4,14,28,.62)";
  ctx.fillRect(0, 0, 1280, 800);
  panel(ctx, 340, 190, 600, 420, 24);
  ctx.textAlign = "center";
  ctx.font = `900 54px ${FONT}`;
  ctx.fillStyle = "#ffd21f";
  ctx.fillText(endTitle, 640, 272);
  ctx.font = `900 64px ${FONT}`;
  ctx.fillStyle = "#ffffff";
  ctx.fillText(`${score.toLocaleString()} pts`, 640, 350);
  ctx.font = `700 24px ${FONT}`;
  ctx.fillStyle = "#eaf6ff";
  endLines.forEach((line, i) => ctx.fillText(line, 640, 402 + i * 36));
  ctx.font = `900 25px ${FONT}`;
  ctx.fillStyle = "#5fe08a";
  ctx.fillText("ENTER fly again · M mission menu · R restart", 640, 572);
}

export function drawPause(ctx) {
  ctx.fillStyle = "rgba(4,14,28,.55)";
  ctx.fillRect(0, 0, 1280, 800);
  ctx.textAlign = "center";
  ctx.font = `900 64px ${FONT}`;
  ctx.fillStyle = "#ffffff";
  ctx.fillText("⏸ PAUSED", 640, 380);
  ctx.font = `800 24px ${FONT}`;
  ctx.fillStyle = "#bfe6ff";
  ctx.fillText("P resume · R restart · M mission menu", 640, 428);
}

export function drawCockpitGauges(ctx, state) {
  const { plane } = state;
  const gauges = [
    { x: 430, label: "ALT", value: `${Math.round(plane.y * 3.28)}`, unit: "ft", frac: clamp(plane.y / 900, 0, 1) },
    { x: 560, label: "SPD", value: `${Math.round(plane.speed * 0.98)}`, unit: "kt", frac: clamp(plane.speed / 190, 0, 1) },
    { x: 690, label: "HDG", value: `${formatHeading(plane.heading)}°`, unit: compassPoint(plane.heading), frac: (((plane.heading * 180 / Math.PI) % 360) + 360) % 360 / 360 },
    { x: 820, label: "FUEL", value: `${Math.round(plane.fuel)}%`, unit: "", frac: plane.fuel / 100 },
  ];
  for (const g of gauges) {
    ctx.beginPath(); ctx.arc(g.x, 712, 56, 0, 7);
    ctx.fillStyle = "#0a1626"; ctx.fill();
    ctx.strokeStyle = "#8fdcff"; ctx.lineWidth = 3; ctx.stroke();
    ctx.beginPath();
    ctx.arc(g.x, 712, 46, Math.PI * 0.75, Math.PI * 0.75 + g.frac * Math.PI * 1.5);
    ctx.strokeStyle = "#ffd21f"; ctx.lineWidth = 7; ctx.stroke();
    const a = Math.PI * 0.75 + g.frac * Math.PI * 1.5;
    ctx.strokeStyle = "#ff5a4d"; ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(g.x, 712);
    ctx.lineTo(g.x + Math.cos(a) * 40, 712 + Math.sin(a) * 40);
    ctx.stroke();
    ctx.textAlign = "center";
    ctx.font = `800 15px ${FONT}`; ctx.fillStyle = "#8fdcff";
    ctx.fillText(g.label, g.x, 692);
    ctx.font = `900 25px ${FONT}`; ctx.fillStyle = "#ffffff";
    ctx.fillText(g.value, g.x, 742);
    if (g.unit) { ctx.font = `700 14px ${FONT}`; ctx.fillStyle = "#bfe6ff"; ctx.fillText(g.unit, g.x, 760); }
  }
}
