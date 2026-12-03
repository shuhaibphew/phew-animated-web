// Metres. North runs toward negative Z. The model and collision world share this plan.
export const plan = {
  height: 3.05,
  door: { x: 0, z: 0, width: 1.48, height: 2.52 },
  hallBack: 6.6,
  passageEnd: -6.45,
  aisleHalfWidth: 0.95,
  frontBench: { x: -3.25, z: -3.16, length: 5.02, width: 1.48 },
  lounge: { left: 0.95, back: -2.85, sofaX: 2.98, sofaZ: -0.65 },
  offices: {
    dividerX: 3.19,
    aisleDoorZ: -3.29,
    loungeDoorX: 3.28,
    doorWidth: 1.16,
    doorHeight: 2.66,
  },
  rearBenches: { xs: [-3.78, -0.85], z: -10.02, length: 3.96, width: 1.38 },
  studioBack: -13,
  left: -5.4,
  right: 5.4,
  meeting: {
    left: 1.86,
    front: -6.45,
    back: -12.95,
    entryNear: -7.65,
    entryFar: -9.03,
    tableX: 3.83,
    tableZ: -10.62,
    tableWidth: 1.22,
    tableLength: 3.44,
  },
  spawn: { x: 1.65, z: 2.22, yaw: -0.64 },
};
const meeting = plan.meeting;
export const meetingDoor = {
  x: meeting.left - 0.095,
  width: meeting.entryNear - meeting.entryFar,
  closedZ: (meeting.entryNear + meeting.entryFar) / 2,
  travel: meeting.front - meeting.entryNear - 0.045,
  handleInset: 0.115,
};
// The three rear panes beside the meeting-room partition share a roller control.
export const courtyardWindow = {
  left: (plan.left + plan.meeting.left) / 2,
  right: plan.meeting.left,
  z: plan.studioBack + 0.12,
  sill: 0.81,
  head: 2.89,
  panes: 3,
};
export const route = [
  { x: 0, z: 1.12, look: 0, area: "Entrance hall" },
  { x: 0, z: -3.42, look: -0.82, area: "Wooden passage" },
  { x: 0.14, z: -7.05, look: -0.4, area: "Shared workspace" },
  { x: 1.1, z: -8.29, look: 0, area: "Shared workspace" },
  { x: 1.1, z: -11.48, look: -0.23, area: "Shared workspace", openCurtains: true },
  { x: 1.1, z: -8.29, look: 1.48, area: "Shared workspace", openMeetingDoor: true },
  { x: 3.35, z: -8.29, look: 0.82, area: "Meeting room" },
  { x: plan.meeting.tableX, z: -8.49, look: 0, area: "Meeting room" },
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
  if (x > plan.lounge.left && z > plan.lounge.back) return "Lounge";
  if (x > plan.lounge.left && z >= plan.passageEnd)
    return x < plan.offices.dividerX ? "Aisle office" : "Lounge-side office";
  if (z > plan.passageEnd && Math.abs(x) <= plan.aisleHalfWidth)
    return "Wooden passage";
  if (x > plan.meeting.left && z < plan.meeting.front) return "Meeting room";
  return "Shared workspace";
}
