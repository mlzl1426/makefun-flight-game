// Twelve sorties: every mission changes the goal, weather, light and fuel budget.
export const MISSIONS = [
  { id: 1, name: "DAWN RING SCHOOL", kind: "rings", goal: "Thread 6 rings — chain them fast for x8", rings: 6, time: 150, fuel: 100, wind: 2, palette: "dawn", icon: "◎", brief: "Learn throttle discipline over the river town." },
  { id: 2, name: "RIVER CARGO DROP", kind: "cargo", goal: "Drop 3 crates on the orange pads", rings: 3, crates: 3, time: 170, fuel: 92, wind: 4, palette: "day", icon: "▣", brief: "Slow down, line up, release with SPACE." },
  { id: 3, name: "FIRST SOLO LANDING", kind: "landing", goal: "Land on runway 09 under 58 kt sink-safe", rings: 2, time: 160, fuel: 88, wind: 3, palette: "day", icon: "🛬", brief: "Throttle back early. A greased landing pays triple." },
  { id: 4, name: "CANYON CHAIN x8", kind: "rings", goal: "Chain 10 rings without cooling the multiplier", rings: 10, time: 165, fuel: 90, wind: 5, palette: "dusk", icon: "◎", brief: "The chain timer is the real opponent." },
  { id: 5, name: "STORM RUN", kind: "storm", goal: "Punch 7 rings through gusting rain", rings: 7, time: 155, fuel: 96, wind: 14, palette: "storm", icon: "⚡", brief: "Crosswind shoves the nose. Bank into it." },
  { id: 6, name: "HARBOR MEDIC DROP", kind: "cargo", goal: "Deliver 4 med crates to the harbor pads", rings: 2, crates: 4, time: 185, fuel: 84, wind: 7, palette: "dusk", icon: "✚", brief: "Low, slow, precise — heat is not your friend." },
  { id: 7, name: "MOUNTAIN GATE", kind: "rings", goal: "Climb through 9 high gates, watch the stall", rings: 9, time: 175, fuel: 94, wind: 6, palette: "day", icon: "△", brief: "Thin air: full throttle overheats, low speed stalls." },
  { id: 8, name: "NIGHT STRIP", kind: "landing", goal: "Night landing on the lit runway", rings: 3, time: 165, fuel: 80, wind: 5, palette: "night", icon: "☾", brief: "Follow the ring of approach lights home." },
  { id: 9, name: "WINDMILL SLALOM", kind: "rings", goal: "Slalom 11 rings between the ridge turbines", rings: 11, time: 170, fuel: 90, wind: 9, palette: "dawn", icon: "✿", brief: "Turn discipline: bank, wait, roll level." },
  { id: 10, name: "FUEL MISER", kind: "rings", goal: "8 rings on 46% fuel — glide the descents", rings: 8, time: 190, fuel: 46, wind: 3, palette: "day", icon: "⛽", brief: "Every throttle second is spent money." },
  { id: 11, name: "TEMPEST LANDING", kind: "storm", goal: "Storm approach: 4 rings then land runway 09", rings: 4, landAfter: true, time: 190, fuel: 92, wind: 17, palette: "storm", icon: "🌩", brief: "The hardest sortie in the valley." },
  { id: 12, name: "SKYRUN FINAL", kind: "rings", goal: "14 rings, cargo bonus, land to finish", rings: 14, crates: 2, landAfter: true, time: 240, fuel: 100, wind: 8, palette: "dusk", icon: "★", brief: "Everything you learned, one golden circuit." },
];

export const PALETTES = {
  dawn:  { skyTop: "#2b4a8f", skyMid: "#e88ca0", skyLow: "#ffd9a0", sun: "#fff3c4", fog: "rgba(255,205,160,", grass: [86, 148, 74], hill: [64, 116, 66], rock: [128, 112, 96], water: "#3d8fc4", cloud: "rgba(255,240,225,.92)", ambient: 0.96 },
  day:   { skyTop: "#2f7fd0", skyMid: "#79b7e8", skyLow: "#dff3ff", sun: "#fffbe8", fog: "rgba(210,235,255,", grass: [82, 160, 76], hill: [58, 128, 70], rock: [138, 122, 104], water: "#2f8fd0", cloud: "rgba(255,255,255,.94)", ambient: 1 },
  dusk:  { skyTop: "#33255e", skyMid: "#b44a6e", skyLow: "#ff9e57", sun: "#ffd27a", fog: "rgba(255,170,120,", grass: [70, 122, 66], hill: [52, 96, 62], rock: [120, 92, 84], water: "#38679e", cloud: "rgba(255,205,180,.9)", ambient: 0.9 },
  storm: { skyTop: "#1c2733", skyMid: "#46586a", skyLow: "#8fa5b5", sun: "#cfd8de", fog: "rgba(150,170,185,", grass: [58, 104, 62], hill: [44, 86, 58], rock: [104, 100, 94], water: "#31556e", cloud: "rgba(70,84,98,.94)", ambient: 0.78 },
  night: { skyTop: "#050b24", skyMid: "#14264e", skyLow: "#2c4a72", sun: "#f4f0d8", fog: "rgba(40,70,110,", grass: [38, 78, 54], hill: [30, 64, 50], rock: [76, 76, 84], water: "#173d63", cloud: "rgba(90,110,150,.75)", ambient: 0.72 },
};

export function missionById(id) {
  return MISSIONS.find((m) => m.id === id) || MISSIONS[0];
}
