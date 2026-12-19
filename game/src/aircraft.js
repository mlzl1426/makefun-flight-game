// The hero aircraft: big chase-view plane with lit instruments, plus cockpit frame.
export function drawAircraft(ctx, plane, time, cockpit) {
  if (cockpit) { drawCockpitFrame(ctx, plane, time); return; }
  const cx = 640, cy = 636 + Math.sin(time * 2.1) * 4 - plane.pitch * 46;
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(plane.bank * 0.88);
  // Slight vertical squash reads as a chase camera looking down the fuselage.
  ctx.scale(1.22, 0.94);

  // Soft shadow blob under the aircraft sells altitude.
  ctx.fillStyle = "rgba(10,30,20,.18)";
  ctx.beginPath(); ctx.ellipse(0, 128, 190, 26, 0, 0, 7); ctx.fill();

  // Main wing (behind fuselage), red tips, aileron lines.
  const wingGrad = ctx.createLinearGradient(-260, 0, 260, 0);
  wingGrad.addColorStop(0, "#c22e3a");
  wingGrad.addColorStop(0.18, "#f4f6f8");
  wingGrad.addColorStop(0.5, "#dfe7ee");
  wingGrad.addColorStop(0.82, "#f4f6f8");
  wingGrad.addColorStop(1, "#c22e3a");
  ctx.fillStyle = wingGrad;
  ctx.beginPath();
  ctx.moveTo(-258, 34);
  ctx.quadraticCurveTo(-150, 2, -44, 10);
  ctx.lineTo(44, 10);
  ctx.quadraticCurveTo(150, 2, 258, 34);
  ctx.quadraticCurveTo(150, 58, 40, 48);
  ctx.lineTo(-40, 48);
  ctx.quadraticCurveTo(-150, 58, -258, 34);
  ctx.closePath(); ctx.fill();
  ctx.strokeStyle = "rgba(40,60,80,.35)"; ctx.lineWidth = 2; ctx.stroke();
  // Navigation lights: red left, green right, strobing white tips.
  const strobe = Math.sin(time * 9) > 0.72;
  glowDot(ctx, -252, 36, "#ff3b30", strobe ? 13 : 7);
  glowDot(ctx, 252, 36, "#2ee66b", strobe ? 13 : 7);

  // Tailplane + vertical fin with race number.
  ctx.fillStyle = "#eef3f7";
  ctx.beginPath();
  ctx.moveTo(-96, 96); ctx.quadraticCurveTo(0, 78, 96, 96);
  ctx.quadraticCurveTo(0, 116, -96, 96); ctx.closePath(); ctx.fill(); ctx.stroke();
  ctx.fillStyle = "#173f6e";
  ctx.beginPath();
  ctx.moveTo(-13, 104); ctx.lineTo(-6, 28); ctx.quadraticCurveTo(0, 12, 9, 26);
  ctx.lineTo(15, 104); ctx.closePath(); ctx.fill();
  ctx.fillStyle = "#ffd21f";
  ctx.font = "900 25px Trebuchet MS, sans-serif";
  ctx.textAlign = "center";
  ctx.fillText("8", 1, 74);

  // Fuselage: tapered body, cheatline stripe, canopy with pilot silhouette.
  const bodyGrad = ctx.createLinearGradient(-52, 0, 52, 0);
  bodyGrad.addColorStop(0, "#b9c9d6");
  bodyGrad.addColorStop(0.35, "#ffffff");
  bodyGrad.addColorStop(0.72, "#e8eff5");
  bodyGrad.addColorStop(1, "#9fb4c6");
  ctx.fillStyle = bodyGrad;
  ctx.beginPath();
  ctx.moveTo(-34, 108);
  ctx.quadraticCurveTo(-50, 30, -38, -34);
  ctx.quadraticCurveTo(-26, -88, 0, -96);
  ctx.quadraticCurveTo(26, -88, 38, -34);
  ctx.quadraticCurveTo(50, 30, 34, 108);
  ctx.quadraticCurveTo(0, 122, -34, 108);
  ctx.closePath(); ctx.fill();
  ctx.strokeStyle = "rgba(40,60,80,.4)"; ctx.stroke();
  ctx.fillStyle = "#d92632";
  ctx.beginPath();
  ctx.moveTo(-42, 58); ctx.quadraticCurveTo(0, 42, 42, 58);
  ctx.lineTo(40, 76); ctx.quadraticCurveTo(0, 60, -40, 76);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = "#173f6e";
  ctx.font = "900 17px Trebuchet MS, sans-serif";
  ctx.fillText("RINGFIRE", 0, 100);

  // Canopy glass + pilot helmet + lit instrument glow inside.
  const glass = ctx.createLinearGradient(-30, -70, 30, 10);
  glass.addColorStop(0, "#9fdcff");
  glass.addColorStop(0.45, "#2d6ea8");
  glass.addColorStop(1, "#123a5e");
  ctx.fillStyle = glass;
  ctx.beginPath();
  ctx.moveTo(-27, 8);
  ctx.quadraticCurveTo(-30, -52, 0, -66);
  ctx.quadraticCurveTo(30, -52, 27, 8);
  ctx.quadraticCurveTo(0, 20, -27, 8);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = "#ffd21f";
  ctx.beginPath(); ctx.arc(0, -28, 15, 0, 7); ctx.fill();
  ctx.fillStyle = "#173f6e";
  ctx.beginPath(); ctx.ellipse(0, -31, 13, 8, 0, 0, 7); ctx.fill();
  ctx.fillStyle = "rgba(120,255,190,.95)";
  ctx.fillRect(-19, -2, 9, 6); ctx.fillRect(10, -2, 9, 6);
  ctx.fillStyle = "rgba(255,210,31,.95)";
  ctx.fillRect(-4, -3, 8, 6);
  ctx.strokeStyle = "rgba(255,255,255,.65)"; ctx.lineWidth = 3;
  ctx.beginPath(); ctx.moveTo(-19, -48); ctx.quadraticCurveTo(-8, -58, 6, -56); ctx.stroke();

  // Propeller blur disc at the nose + spinner.
  const propR = 74;
  ctx.fillStyle = "rgba(30,40,55,.16)";
  ctx.beginPath(); ctx.ellipse(0, -98, propR, 15, 0, 0, 7); ctx.fill();
  ctx.strokeStyle = "rgba(30,40,55,.4)"; ctx.lineWidth = 3;
  ctx.beginPath(); ctx.ellipse(0, -98, propR, 15, 0, 0, 7); ctx.stroke();
  const bladeA = plane.propPhase;
  ctx.strokeStyle = "rgba(20,28,40,.75)"; ctx.lineWidth = 7; ctx.lineCap = "round";
  for (const off of [0, Math.PI]) {
    ctx.beginPath();
    ctx.moveTo(Math.cos(bladeA + off) * 10, -98 + Math.sin(bladeA + off) * 3);
    ctx.lineTo(Math.cos(bladeA + off) * propR, -98 + Math.sin(bladeA + off) * 14);
    ctx.stroke();
  }
  ctx.fillStyle = "#d92632";
  ctx.beginPath(); ctx.ellipse(0, -98, 13, 10, 0, 0, 7); ctx.fill();

  // Exhaust puffs when throttle is high, smoke when damaged.
  if (plane.throttle > 0.8 || plane.damage > 45) {
    for (let i = 0; i < 5; i++) {
      const t = (time * 2.4 + i * 0.2) % 1;
      ctx.fillStyle = plane.damage > 45 ? `rgba(60,60,66,${0.5 * (1 - t)})` : `rgba(255,255,255,${0.4 * (1 - t)})`;
      ctx.beginPath();
      ctx.arc((i % 2 ? 30 : -30) + Math.sin(time * 7 + i) * 8, 66 + t * 90, 7 + t * 20, 0, 7);
      ctx.fill();
    }
  }
  ctx.restore();
}

function glowDot(ctx, x, y, color, r) {
  const g = ctx.createRadialGradient(x, y, 1, x, y, r * 2.2);
  g.addColorStop(0, "#ffffff");
  g.addColorStop(0.3, color);
  g.addColorStop(1, "rgba(255,255,255,0)");
  ctx.fillStyle = g;
  ctx.beginPath(); ctx.arc(x, y, r * 2.2, 0, 7); ctx.fill();
}

function drawCockpitFrame(ctx, plane, time) {
  // Nose + glareshield; the full gauge cluster is drawn by the HUD in cockpit mode.
  ctx.fillStyle = "#22303f";
  ctx.beginPath();
  ctx.moveTo(0, 800); ctx.lineTo(0, 640);
  ctx.quadraticCurveTo(330, 560, 640, 585);
  ctx.quadraticCurveTo(950, 560, 1280, 640);
  ctx.lineTo(1280, 800); ctx.closePath(); ctx.fill();
  ctx.fillStyle = "#d92632";
  ctx.beginPath();
  ctx.moveTo(520, 640); ctx.quadraticCurveTo(640, 560, 760, 640);
  ctx.quadraticCurveTo(640, 600, 520, 640); ctx.closePath(); ctx.fill();
  ctx.strokeStyle = "rgba(20,28,40,.8)"; ctx.lineWidth = 10; ctx.lineCap = "round";
  const a = plane.propPhase;
  ctx.beginPath();
  ctx.moveTo(640 + Math.cos(a) * 190, 575 + Math.sin(a) * 26);
  ctx.lineTo(640 - Math.cos(a) * 190, 575 - Math.sin(a) * 26);
  ctx.stroke();
  ctx.strokeStyle = "rgba(15,25,38,.9)"; ctx.lineWidth = 26;
  ctx.beginPath(); ctx.moveTo(70, 800); ctx.lineTo(215, 470); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(1210, 800); ctx.lineTo(1065, 470); ctx.stroke();
  void time;
}

export function drawCrate(ctx, x, y, s, spin) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(spin);
  ctx.fillStyle = "#c98a3d";
  ctx.fillRect(-s / 2, -s / 2, s, s);
  ctx.strokeStyle = "#7a4d16"; ctx.lineWidth = Math.max(2, s * 0.09);
  ctx.strokeRect(-s / 2, -s / 2, s, s);
  ctx.beginPath();
  ctx.moveTo(-s / 2, -s / 2); ctx.lineTo(s / 2, s / 2);
  ctx.moveTo(s / 2, -s / 2); ctx.lineTo(-s / 2, s / 2);
  ctx.stroke();
  ctx.fillStyle = "#fff";
  ctx.font = `900 ${s * 0.42}px Trebuchet MS, sans-serif`;
  ctx.textAlign = "center";
  ctx.fillText("✚", 0, s * 0.16);
  ctx.restore();
  // Parachute canopy above the crate.
  ctx.fillStyle = "#ff8c1f";
  ctx.beginPath();
  ctx.ellipse(x, y - s * 1.15, s * 0.95, s * 0.42, 0, Math.PI, 0);
  ctx.fill();
  ctx.strokeStyle = "rgba(255,255,255,.85)"; ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(x - s * 0.9, y - s * 1.12); ctx.lineTo(x - s * 0.4, y - s * 0.5);
  ctx.moveTo(x + s * 0.9, y - s * 1.12); ctx.lineTo(x + s * 0.4, y - s * 0.5);
  ctx.stroke();
}
