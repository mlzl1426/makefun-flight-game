// Flight model: throttle/stall/heat/fuel discipline is the core decision loop.
import { terrainHeight, RUNWAY } from "./world.js";

export function createPlane(mission) {
  return {
    x: 0, y: 235, z: -260,
    heading: 0, pitch: 0.03, bank: 0,
    speed: 92, throttle: 0.62,
    fuel: mission.fuel, heat: 18, damage: 0,
    verticalSpeed: 0, stalled: false, overheated: false,
    onGround: false, crashed: false, landed: false,
    propPhase: 0,
  };
}

export function stepFlight(plane, input, mission, dt, gust) {
  const events = [];
  if (plane.crashed || plane.landed) return events;

  // Throttle lever: W/S or Shift/Ctrl, mouse wheel also feeds input.throttleDelta.
  if (input.throttleUp) plane.throttle += dt * 0.55;
  if (input.throttleDown) plane.throttle -= dt * 0.65;
  plane.throttle += input.throttleDelta || 0;
  plane.throttle = clamp(plane.throttle, 0, 1);

  // Banked turns: roll in, heading follows bank, roll auto-levels gently.
  const rollAuthority = clamp(plane.speed / 85, 0.45, 1.15);
  if (input.left) plane.bank -= dt * 1.9 * rollAuthority;
  if (input.right) plane.bank += dt * 1.9 * rollAuthority;
  if (!input.left && !input.right) plane.bank -= plane.bank * Math.min(1, dt * 1.6);
  plane.bank = clamp(plane.bank, -1.05, 1.05);
  plane.heading += Math.sin(plane.bank) * dt * clamp(plane.speed / 120, 0.35, 1.05);

  // Pitch: elevator authority fades at low speed — that is the stall trap.
  const pitchAuthority = clamp((plane.speed - 26) / 70, 0.12, 1);
  if (input.climb) plane.pitch += dt * 0.62 * pitchAuthority;
  if (input.dive) plane.pitch -= dt * 0.72;
  if (!input.climb && !input.dive) plane.pitch -= plane.pitch * Math.min(1, dt * 0.55);
  plane.pitch = clamp(plane.pitch, -0.62, 0.55);

  // Mouse steer adds a gentle target bank/pitch when held.
  if (input.mouseSteer) {
    plane.bank += clamp(input.mouseX * 1.15 - plane.bank, -1, 1) * dt * 2.4;
    plane.pitch += clamp(-input.mouseY * 0.42 - plane.pitch, -1, 1) * dt * 1.8;
  }

  // Engine: heat caps usable power, fuel caps the sortie.
  const fuelFactor = plane.fuel > 0 ? 1 : 0;
  plane.heat += (plane.throttle > 0.86 ? (plane.throttle - 0.86) * 95 : -14) * dt;
  plane.heat = clamp(plane.heat, 0, 112);
  if (plane.heat >= 100 && !plane.overheated) { plane.overheated = true; events.push("overheat"); }
  if (plane.overheated && plane.heat < 55) { plane.overheated = false; events.push("cooled"); }
  const power = plane.overheated ? 0.32 : 1;
  plane.fuel = Math.max(0, plane.fuel - plane.throttle * plane.throttle * dt * 0.85 * fuelFactor);
  if (plane.fuel <= 0 && fuelFactor === 1) events.push("fuel-empty");

  // Energy: thrust vs drag vs gravity along the flight path.
  const thrust = plane.throttle * 46 * power * fuelFactor;
  const drag = 0.0038 * plane.speed * plane.speed + Math.abs(plane.bank) * 4.5;
  const gravityAlongPath = Math.sin(plane.pitch) * 30;
  plane.speed += (thrust - drag - gravityAlongPath) * dt;
  plane.speed = clamp(plane.speed, 0, 190);

  // Stall: slow + nose-high breaks lift, nose drops until speed returns.
  const wasStalled = plane.stalled;
  plane.stalled = plane.speed < 44 && plane.pitch > 0.08;
  if (plane.stalled) {
    plane.pitch -= dt * 0.85;
    if (!wasStalled) events.push("stall");
  }

  const liftSink = plane.stalled ? -26 : Math.sin(plane.pitch) * plane.speed * 0.52;
  plane.verticalSpeed += (liftSink - plane.verticalSpeed) * Math.min(1, dt * 3.2);

  const windX = Math.sin(gust * 0.7) * mission.wind;
  const windZ = Math.cos(gust * 0.43) * mission.wind * 0.45;
  plane.x += (Math.sin(plane.heading) * Math.cos(plane.pitch) * plane.speed + windX) * dt;
  plane.z += (Math.cos(plane.heading) * Math.cos(plane.pitch) * plane.speed + windZ) * dt;
  plane.y += plane.verticalSpeed * dt;
  plane.y = Math.min(plane.y, 1250);
  plane.propPhase += dt * (6 + plane.throttle * 55);

  // Ground contact: runway greaser, rough field, or wreck — readably different.
  const ground = terrainHeight(plane.x, plane.z);
  const clearance = plane.y - ground;
  if (clearance <= 7) {
    const onRunway = Math.abs(plane.x - RUNWAY.x) < RUNWAY.halfWidth && plane.z > RUNWAY.z0 && plane.z < RUNWAY.z1;
    const aligned = Math.abs(angleDiff(plane.heading, 0)) < 0.32 || Math.abs(angleDiff(plane.heading, Math.PI)) < 0.32;
    if (onRunway && aligned && plane.speed < 72 && plane.verticalSpeed > -13 && Math.abs(plane.bank) < 0.35) {
      plane.landed = true; plane.y = ground + 7; events.push("landed");
    } else if (plane.speed < 46 && plane.verticalSpeed > -9 && Math.abs(plane.bank) < 0.5) {
      plane.damage += 34; plane.y = ground + 7; plane.speed *= 0.45;
      events.push("rough-landing");
      if (plane.damage >= 100) { plane.crashed = true; events.push("crashed"); }
    } else {
      plane.crashed = true; plane.damage = 100; plane.y = ground + 5;
      events.push("crashed");
    }
  }
  if (Math.abs(plane.x) > 2900 || plane.z < -2900 || plane.z > 3400) {
    plane.heading += dt * 0.7; // valley wall of wind turns you back
    events.push("turn-back");
  }
  return events;
}

export function angleDiff(a, b) {
  let d = (a - b) % (Math.PI * 2);
  if (d > Math.PI) d -= Math.PI * 2;
  if (d < -Math.PI) d += Math.PI * 2;
  return d;
}

export function clamp(v, lo, hi) { return Math.max(lo, Math.min(hi, v)); }
export function lerp(a, b, t) { return a + (b - a) * t; }
