// Metres. North runs toward negative Z. The model and collision world share this plan.
export const plan = {
  height: 3.05,
  door: { x: 0, z: 0, width: 1.48, height: 2.52 },
  hallBack: 6.6,
  passageEnd: -5.5,
  studioBack: -19,
  left: -6.2,
  right: 6.2,
  meeting: {
    left: 1.8,
    front: -10.7,
    back: -18.95,
    entryNear: -11.65,
    entryFar: -13.45,
    tableX: 4.25,
    tableZ: -15.65,
  },
  spawn: { x: 1.65, z: 2.22, yaw: -0.64 },
};
export const route = [
  { x: 0, z: 1.12, look: 0, area: "Entrance hall" },
  { x: 0, z: -4.65, look: 0, area: "Wooden passage" },
  { x: 0, z: -8.85, look: -0.36, area: "Shared workspace" },
  { x: 0.25, z: -12.54, look: 0.8, area: "Shared workspace" },
  { x: 3.65, z: -12.54, look: 1.47, area: "Meeting room" },
  { x: 3.65, z: -13.62, look: 0.2, area: "Meeting room" },
] as const;
export type Obstacle = {
  x: number;
  y: number;
  z: number;
  w: number;
  h: number;
  d: number;
  angle: number;
};
export function locationAt(x: number, z: number) {
  if (z > 0) return "Entrance hall";
  if (x > 1.48 && z > plan.meeting.front) return "Lounge";
  if (z > plan.passageEnd && Math.abs(x) <= 1.48) return "Wooden passage";
  if (x > plan.meeting.left && z < plan.meeting.front) return "Meeting room";
  return "Shared workspace";
}
