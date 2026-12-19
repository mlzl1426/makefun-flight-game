// Chase-camera 3D renderer: projected terrain, town, runway, rings and weather.
import { terrainHeight, riverCenterX, RUNWAY } from "./world.js";
import { clamp } from "./flight-model.js";

export function makeCamera(plane, cockpit) {
  const back = cockpit ? 2 : 46;
  const up = cockpit ? 4 : 15;
  const dirX = Math.sin(plane.heading), dirZ = Math.cos(plane.heading);
  const cam = {
    x: plane.x - dirX * back,
    y: plane.y + up - Math.sin(plane.pitch) * back * 0.55,
    z: plane.z - dirZ * back,
    heading: plane.heading,
    pitch: plane.pitch * 0.72 - 0.045,
    bank: plane.bank * 0.42,
    w: 1280, h: 800, focal: 760,
  };
  cam.fx = Math.sin(cam.heading) * Math.cos(cam.pitch);
  cam.fy = Math.sin(cam.pitch);
  cam.fz = Math.cos(cam.heading) * Math.cos(cam.pitch);
  cam.rx = Math.cos(cam.heading);
  cam.rz = -Math.sin(cam.heading);
  cam.ux = -Math.sin(cam.heading) * Math.sin(cam.pitch);
  cam.uy = Math.cos(cam.pitch);
  cam.uz = -Math.cos(cam.heading) * Math.sin(cam.pitch);
  return cam;
}

export function project(cam, x, y, z) {
  const dx = x - cam.x, dy = y - cam.y, dz = z - cam.z;
  const depth = dx * cam.fx + dy * cam.fy + dz * cam.fz;
  if (depth < 4) return null;
  let right = dx * cam.rx + dz * cam.rz;
  let up = dx * cam.ux + dy * cam.uy + dz * cam.uz;
  const cosB = Math.cos(cam.bank), sinB = Math.sin(cam.bank);
  const r2 = right * cosB - up * sinB;
  const u2 = right * sinB + up * cosB;
  return {
    x: cam.w / 2 + (r2 / depth) * cam.focal,
    y: cam.h / 2 - (u2 / depth) * cam.focal,
    depth, scale: cam.focal / depth,
  };
}

function shade(rgb, f, fog, fogAmt) {
  const r = clamp(rgb[0] * f, 0, 255), g = clamp(rgb[1] * f, 0, 255), b = clamp(rgb[2] * f, 0, 255);
  return `rgba(${r|0},${g|0},${b|0},1)`;
}

export function drawSky(ctx, cam, palette, time, storm) {
  const grad = ctx.createLinearGradient(0, 0, 0, 800);
  grad.addColorStop(0, palette.skyTop);
  grad.addColorStop(0.52, palette.skyMid);
  grad.addColorStop(0.78, palette.skyLow);
  grad.addColorStop(1, palette.skyLow);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 1280, 800);
  // Sun / moon disc placed by heading so turns swing it across the sky.
  const sunAngle = ((2.35 - cam.heading) % (Math.PI * 2) + Math.PI * 2) % (Math.PI * 2);
  const sunX = 640 + Math.tan(Math.min(1.2, Math.max(-1.2, sunAngle > Math.PI ? sunAngle - Math.PI * 2 : sunAngle))) * 620;
  const sunY = 150 - cam.pitch * 420;
  if (sunX > -160 && sunX < 1440) {
    const glow = ctx.createRadialGradient(sunX, sunY, 8, sunX, sunY, storm ? 90 : 190);
    glow.addColorStop(0, palette.sun);
    glow.addColorStop(0.25, "rgba(255,240,190,.55)");
    glow.addColorStop(1, "rgba(255,240,190,0)");
    ctx.fillStyle = glow;
    ctx.beginPath(); ctx.arc(sunX, sunY, storm ? 90 : 190, 0, 7); ctx.fill();
    ctx.fillStyle = palette.sun;
    ctx.beginPath(); ctx.arc(sunX, sunY, storm ? 26 : 42, 0, 7); ctx.fill();
  }
  // Distant ridge silhouette ring.
  ctx.fillStyle = "rgba(52,84,96,.55)";
  ctx.beginPath();
  ctx.moveTo(0, 800);
  for (let sx = 0; sx <= 1280; sx += 64) {
    const a = cam.heading + (sx / 1280 - 0.5) * 1.7;
    const peak = 430 - (Math.sin(a * 5.1) * 46 + Math.sin(a * 11.3 + 2) * 30 + 76) + cam.pitch * 500;
    ctx.lineTo(sx, peak);
  }
  ctx.lineTo(1280, 800);
  ctx.closePath(); ctx.fill();
  if (palette.ambient < 0.8 && !storm) {
    ctx.fillStyle = "rgba(255,255,255,.85)";
    for (let i = 0; i < 90; i++) {
      const sx = (i * 173 + Math.sin(i) * 40 - cam.heading * 130 % 1280 + 1280) % 1280;
      const sy = (i * 67) % 330;
      ctx.fillRect(sx, sy, i % 5 === 0 ? 3 : 2, 2);
    }
  }
  void time;
}

export function drawTerrain(ctx, cam, palette) {
  const step = 90, radius = 13;
  const cx = Math.round(cam.x / step), cz = Math.round(cam.z / step);
  const quads = [];
  for (let gz = cz - radius; gz < cz + radius; gz++) {
    for (let gx = cx - radius; gx < cx + radius; gx++) {
      const x0 = gx * step, z0 = gz * step;
      const midX = x0 + step / 2, midZ = z0 + step / 2;
      const dist = Math.hypot(midX - cam.x, midZ - cam.z);
      if (dist > 1650) continue;
      quads.push({ x0, z0, dist });
    }
  }
  quads.sort((a, b) => b.dist - a.dist);
  for (const q of quads) {
    const corners = [
      [q.x0, q.z0], [q.x0 + step, q.z0], [q.x0 + step, q.z0 + step], [q.x0, q.z0 + step],
    ].map(([x, z]) => project(cam, x, terrainHeight(x, z), z));
    if (corners.some((c) => !c)) continue;
    const midX = q.x0 + step / 2, midZ = q.z0 + step / 2;
    const h = terrainHeight(midX, midZ);
    const checker = ((Math.floor(q.x0 / step) + Math.floor(q.z0 / step)) % 2 + 2) % 2;
    let base;
    if (Math.abs(midX - riverCenterX(midZ)) < 82 && h < 18) base = null; // water
    else if (h > 330) base = palette.rock;
    else if (h > 150) base = palette.hill;
    else base = palette.grass;
    const fogAmt = clamp((q.dist - 500) / 1250, 0, 0.82);
    ctx.beginPath();
    corners.forEach((c, i) => i === 0 ? ctx.moveTo(c.x, c.y) : ctx.lineTo(c.x, c.y));
    ctx.closePath();
    if (!base) {
      ctx.fillStyle = palette.water;
    } else {
      const f = palette.ambient * (checker ? 1.06 : 0.94) * (0.82 + clamp(h / 520, 0, 0.36));
      ctx.fillStyle = shade(base, f);
    }
    ctx.fill();
    if (fogAmt > 0.03) {
      ctx.fillStyle = `${palette.fog}${fogAmt.toFixed(3)})`;
      ctx.fill();
    }
  }
}

function drawBox(ctx, cam, house, palette) {
  const ground = terrainHeight(house.x, house.z);
  const hw = house.w / 2, hd = house.d / 2, top = ground + house.h;
  const faces = [
    { pts: [[-hw, ground, -hd], [hw, ground, -hd], [hw, top, -hd], [-hw, top, -hd]], f: 0.78 },
    { pts: [[hw, ground, -hd], [hw, ground, hd], [hw, top, hd], [hw, top, -hd]], f: 0.62 },
    { pts: [[-hw, ground, hd], [hw, ground, hd], [hw, top, hd], [-hw, top, hd]], f: 0.92 },
    { pts: [[-hw, ground, -hd], [-hw, ground, hd], [-hw, top, hd], [-hw, top, -hd]], f: 0.7 },
    { pts: [[-hw, top, -hd], [hw, top, -hd], [hw, top, hd], [-hw, top, hd]], f: 1.05 },
  ];
  const wall = house.tower ? [214, 196, 168] : house.hue < 0.33 ? [232, 214, 188] : house.hue < 0.66 ? [206, 164, 138] : [188, 202, 216];
  const roof = house.tower ? [146, 52, 44] : [120, 66, 52];
  faces.forEach((face, fi) => {
    const pts = face.pts.map(([dx, y, dz]) => project(cam, house.x + dx, y, house.z + dz));
    if (pts.some((p) => !p)) return;
    ctx.beginPath();
    pts.forEach((p, i) => i === 0 ? ctx.moveTo(p.x, p.y) : ctx.lineTo(p.x, p.y));
    ctx.closePath();
    ctx.fillStyle = shade(fi === 4 ? roof : wall, face.f * palette.ambient);
    ctx.fill();
    if (fi < 4 && pts[0].depth < 900) {
      ctx.fillStyle = palette.ambient < 0.85 ? "rgba(255,205,90,.95)" : "rgba(70,110,140,.8)";
      const cx = (pts[0].x + pts[2].x) / 2, cy = (pts[0].y + pts[2].y) / 2;
      const s = Math.max(2, pts[0].scale * 5);
      ctx.fillRect(cx - s, cy - s * 0.7, s * 0.8, s);
      ctx.fillRect(cx + s * 0.35, cy - s * 0.7, s * 0.8, s);
    }
  });
  if (house.tower) {
    const tip = project(cam, house.x, top + 34, house.z);
    const base = project(cam, house.x, top, house.z);
    if (tip && base) {
      ctx.strokeStyle = "#7a3a32"; ctx.lineWidth = Math.max(2, base.scale * 7);
      ctx.beginPath(); ctx.moveTo(base.x, base.y); ctx.lineTo(tip.x, tip.y); ctx.stroke();
      ctx.fillStyle = "#ffd75e";
      ctx.beginPath(); ctx.arc(tip.x, tip.y, Math.max(3, base.scale * 5), 0, 7); ctx.fill();
    }
  }
}

export function drawTownAndTrees(ctx, cam, world, palette, time) {
  const items = [];
  for (const house of world.houses) items.push({ d: Math.hypot(house.x - cam.x, house.z - cam.z), house });
  for (const tree of world.trees) items.push({ d: Math.hypot(tree.x - cam.x, tree.z - cam.z), tree });
  items.sort((a, b) => b.d - a.d);
  for (const item of items) {
    if (item.d > 1500) continue;
    if (item.house) { drawBox(ctx, cam, item.house, palette); continue; }
    const t = item.tree;
    const ground = terrainHeight(t.x, t.z);
    const base = project(cam, t.x, ground, t.z);
    const top = project(cam, t.x, ground + 34 * t.s, t.z);
    if (!base || !top || base.y < -80 || base.y > 900) continue;
    const w = Math.max(2, base.scale * 13 * t.s);
    ctx.fillStyle = shade([34, 96, 48], palette.ambient);
    ctx.beginPath();
    ctx.moveTo(top.x, top.y);
    ctx.lineTo(base.x - w, base.y);
    ctx.lineTo(base.x + w, base.y);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = shade([52, 128, 58], palette.ambient);
    ctx.beginPath();
    ctx.moveTo(top.x, top.y + (base.y - top.y) * 0.35);
    ctx.lineTo(base.x - w * 0.72, base.y);
    ctx.lineTo(base.x + w * 0.72, base.y);
    ctx.closePath(); ctx.fill();
  }
  // Ridge wind turbines, blades turning.
  for (const tb of world.turbines) {
    const ground = terrainHeight(tb.x, tb.z);
    const base = project(cam, tb.x, ground, tb.z);
    const hub = project(cam, tb.x, ground + 105, tb.z);
    if (!base || !hub || base.depth > 2200) continue;
    ctx.strokeStyle = "rgba(240,246,250,.92)";
    ctx.lineWidth = Math.max(1.5, base.scale * 4);
    ctx.beginPath(); ctx.moveTo(base.x, base.y); ctx.lineTo(hub.x, hub.y); ctx.stroke();
    const blade = Math.max(6, hub.scale * 52);
    for (let b = 0; b < 3; b++) {
      const a = time * 1.7 + tb.phase + b * Math.PI * 2 / 3;
      ctx.beginPath();
      ctx.moveTo(hub.x, hub.y);
      ctx.lineTo(hub.x + Math.cos(a) * blade, hub.y + Math.sin(a) * blade);
      ctx.stroke();
    }
  }
}

export function drawRunway(ctx, cam, palette, time) {
  const y = terrainHeight(0, 0) + 1.2;
  const corners = [
    [-RUNWAY.halfWidth, RUNWAY.z0], [RUNWAY.halfWidth, RUNWAY.z0],
    [RUNWAY.halfWidth, RUNWAY.z1], [-RUNWAY.halfWidth, RUNWAY.z1],
  ].map(([x, z]) => project(cam, x, y, z));
  if (corners.some((c) => !c)) return;
  ctx.beginPath();
  corners.forEach((c, i) => i === 0 ? ctx.moveTo(c.x, c.y) : ctx.lineTo(c.x, c.y));
  ctx.closePath();
  ctx.fillStyle = palette.ambient < 0.85 ? "#232a33" : "#3a4149";
  ctx.fill();
  ctx.strokeStyle = "rgba(255,255,255,.9)";
  ctx.lineWidth = 3;
  ctx.stroke();
  // Centreline dashes + threshold bars + big 09 numerals.
  ctx.fillStyle = "rgba(255,255,255,.94)";
  for (let z = RUNWAY.z0 + 40; z < RUNWAY.z1 - 30; z += 78) {
    const a = project(cam, -3.2, y + 0.4, z), b = project(cam, 3.2, y + 0.4, z);
    const c = project(cam, 3.2, y + 0.4, z + 38), d = project(cam, -3.2, y + 0.4, z + 38);
    if (!a || !b || !c || !d) continue;
    ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.lineTo(c.x, c.y); ctx.lineTo(d.x, d.y); ctx.closePath(); ctx.fill();
  }
  for (const side of [-1, 1]) {
    for (let z = RUNWAY.z0; z <= RUNWAY.z1; z += 70) {
      const p = project(cam, side * (RUNWAY.halfWidth + 7), y + 3, z);
      if (!p) continue;
      const blink = Math.sin(time * 4 + z * 0.05) > 0;
      ctx.fillStyle = blink ? "#ffe27a" : "#ffb340";
      ctx.beginPath(); ctx.arc(p.x, p.y, clamp(p.scale * 3.4, 1.6, 7), 0, 7); ctx.fill();
    }
  }
  const num = project(cam, 0, y + 1, RUNWAY.z0 + 105);
  if (num && num.depth < 1100) {
    ctx.save();
    ctx.translate(num.x, num.y);
    ctx.scale(clamp(num.scale * 1.15, 0.2, 2.4), clamp(num.scale * 0.5, 0.1, 1.1));
    ctx.font = "900 64px Trebuchet MS, sans-serif";
    ctx.textAlign = "center";
    ctx.fillStyle = "rgba(255,255,255,.95)";
    ctx.fillText("09", 0, 0);
    ctx.restore();
  }
}

export function drawRings(ctx, cam, rings, nextIndex, time) {
  const sorted = [...rings].sort((a, b) =>
    Math.hypot(b.x - cam.x, b.z - cam.z) - Math.hypot(a.x - cam.x, a.z - cam.z));
  for (const ring of sorted) {
    if (ring.done) continue;
    const isNext = ring.index === nextIndex;
    const pts = [];
    for (let i = 0; i <= 36; i++) {
      const a = i / 36 * Math.PI * 2;
      const localX = Math.cos(a) * ring.r;
      const localY = Math.sin(a) * ring.r;
      const wx = ring.x + Math.cos(ring.heading) * localX;
      const wz = ring.z - Math.sin(ring.heading) * localX;
      const p = project(cam, wx, ring.y + localY, wz);
      if (!p) { pts.length = 0; break; }
      pts.push(p);
    }
    if (!pts.length) continue;
    const center = project(cam, ring.x, ring.y, ring.z);
    const pulse = 1 + Math.sin(time * 5) * 0.08;
    ctx.beginPath();
    pts.forEach((p, i) => i === 0 ? ctx.moveTo(p.x, p.y) : ctx.lineTo(p.x, p.y));
    ctx.closePath();
    ctx.strokeStyle = isNext ? "#ffd21f" : "rgba(64,224,255,.75)";
    ctx.lineWidth = clamp((center ? center.scale : 1) * (isNext ? 9 : 5.5) * pulse, 2.5, 22);
    ctx.shadowColor = isNext ? "rgba(255,190,0,.9)" : "rgba(0,200,255,.7)";
    ctx.shadowBlur = isNext ? 24 : 10;
    ctx.stroke();
    ctx.shadowBlur = 0;
    ctx.strokeStyle = "rgba(255,255,255,.92)";
    ctx.lineWidth = clamp((center ? center.scale : 1) * 2.2, 1, 6);
    ctx.stroke();
    if (center && center.depth < 1500) {
      ctx.font = `900 ${clamp(center.scale * 30, 13, 44)}px Trebuchet MS, sans-serif`;
      ctx.textAlign = "center";
      ctx.fillStyle = isNext ? "#fff3b0" : "rgba(210,245,255,.9)";
      ctx.strokeStyle = "rgba(10,30,50,.75)";
      ctx.lineWidth = 5;
      const label = isNext ? `▼ RING ${ring.index + 1}` : `${ring.index + 1}`;
      ctx.strokeText(label, center.x, center.y - ring.r * center.scale - 14);
      ctx.fillText(label, center.x, center.y - ring.r * center.scale - 14);
    }
  }
}

export function drawCargoPads(ctx, cam, pads, time) {
  for (const pad of pads) {
    const y = terrainHeight(pad.x, pad.z) + 2;
    const pts = [];
    for (let i = 0; i <= 28; i++) {
      const a = i / 28 * Math.PI * 2;
      const p = project(cam, pad.x + Math.cos(a) * pad.r, y, pad.z + Math.sin(a) * pad.r);
      if (!p) { pts.length = 0; break; }
      pts.push(p);
    }
    if (!pts.length) continue;
    ctx.beginPath();
    pts.forEach((p, i) => i === 0 ? ctx.moveTo(p.x, p.y) : ctx.lineTo(p.x, p.y));
    ctx.closePath();
    ctx.fillStyle = pad.done ? "rgba(80,220,120,.4)" : "rgba(255,128,32,.42)";
    ctx.fill();
    ctx.strokeStyle = pad.done ? "#5fe08a" : "#ff8c1f";
    ctx.lineWidth = 5;
    ctx.setLineDash([16, 10]);
    ctx.lineDashOffset = -time * 40;
    ctx.stroke();
    ctx.setLineDash([]);
    const c = project(cam, pad.x, y + 26, pad.z);
    if (c) {
      ctx.font = `900 ${clamp(c.scale * 34, 15, 46)}px Trebuchet MS, sans-serif`;
      ctx.textAlign = "center";
      ctx.fillStyle = "#fff";
      ctx.strokeStyle = "rgba(90,40,0,.8)"; ctx.lineWidth = 6;
      const label = pad.done ? "✓ DELIVERED" : `▣ DROP ${pad.index + 1}`;
      ctx.strokeText(label, c.x, c.y);
      ctx.fillText(label, c.x, c.y);
    }
  }
}

export function drawClouds(ctx, cam, clouds, palette) {
  const sorted = [...clouds].sort((a, b) =>
    Math.hypot(b.x - cam.x, b.z - cam.z) - Math.hypot(a.x - cam.x, a.z - cam.z));
  for (const cloud of sorted) {
    const p = project(cam, cloud.x, cloud.y, cloud.z);
    if (!p || p.depth > 3400) continue;
    const w = cloud.s * p.scale;
    if (w < 18 || p.x < -w || p.x > 1280 + w || p.y < -160 || p.y > 760) continue;
    ctx.fillStyle = palette.cloud;
    for (const [ox, oy, s] of [[-0.42, 0.08, 0.55], [0, -0.12, 0.8], [0.44, 0.06, 0.6], [0.1, 0.16, 0.66]]) {
      ctx.beginPath();
      ctx.ellipse(p.x + ox * w, p.y + oy * w * 0.4, w * s * 0.62, w * s * 0.3, 0, 0, 7);
      ctx.fill();
    }
  }
}

export function drawRainAndLightning(ctx, time, wind) {
  ctx.strokeStyle = "rgba(210,230,245,.55)";
  ctx.lineWidth = 2;
  ctx.beginPath();
  for (let i = 0; i < 150; i++) {
    const seed = i * 97.13;
    const x = ((seed * 13.7 + time * (260 + wind * 22)) % 1400 + 1400) % 1400 - 60;
    const y = ((seed * 7.9 + time * 980) % 860 + 860) % 860 - 30;
    ctx.moveTo(x, y);
    ctx.lineTo(x - 12 - wind * 1.4, y + 34);
  }
  ctx.stroke();
  const flashCycle = time % 7.3;
  if (flashCycle < 0.09) {
    ctx.fillStyle = "rgba(230,240,255,.34)";
    ctx.fillRect(0, 0, 1280, 800);
    ctx.strokeStyle = "rgba(255,255,220,.95)";
    ctx.lineWidth = 4;
    ctx.beginPath();
    let lx = 930 + Math.sin(Math.floor(time / 7.3) * 9) * 180, ly = 40;
    ctx.moveTo(lx, ly);
    for (let s = 0; s < 6; s++) { lx += Math.sin(s * 4.1 + time) * 46; ly += 62; ctx.lineTo(lx, ly); }
    ctx.stroke();
  }
}
