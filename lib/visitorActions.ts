import { courtyardWindow, meetingDoor, plan } from "./plan";
import type { Area } from "./types";

export type Seat = {
  swivel?: import("three").Group;
  x: number; z: number; yaw: number; height: number; area: Area; sofa: boolean;
};

export function nearestSeat(seats: Seat[], area: Area, x: number, z: number, chairReach = 0.84) {
  let nearest: Seat | null = null, distance = Infinity;
  for (const seat of seats) {
    if (area !== seat.area) continue;
    const dx = x - seat.x, dz = z - seat.z;
    if (seat.sofa && dz > -0.28) continue;
    const d = Math.hypot(dx, dz);
    if (d < distance && d < (seat.sofa ? 1.12 : chairReach)) {
      nearest = seat;
      distance = d;
    }
  }
  return nearest;
}

export type HandAction = "Enter studio" | "Open office door" | "Open meeting room door" | "Close meeting room door" | "Open curtains" | "Close curtains";
export function reachFor(action: HandAction, visitorX = plan.spawn.x) {
  if (action === "Open meeting room door" || action === "Close meeting room door") {
    const side = visitorX <= meetingDoor.x ? -1 : 1;
    const travel = action === "Close meeting room door" ? meetingDoor.travel : 0;
    return { action, curtain: false, x: meetingDoor.x + side * 0.47,
      z: plan.meeting.entryFar + meetingDoor.handleInset + travel + side * 0.19,
      yaw: -side * Math.PI / 2, approachTime: 0, elapsed: 0, engaged: false };
  }
  const curtain = action === "Open curtains" || action === "Close curtains";
  // Stand just to the left of each handle so the right hand meets the hardware.
  const stance = curtain
    ? { x: courtyardWindow.right - 0.38, z: courtyardWindow.z + 0.42, yaw: 0.32 }
    : action === "Enter studio"
      ? { x: plan.door.width / 2 - 0.45, z: 0.40, yaw: 0.30 }
      : { x: plan.aisleHalfWidth - 0.44, z: plan.offices.aisleDoorZ - 0.71, yaw: 0.72 };
  return { action, curtain, ...stance, approachTime: 0, elapsed: 0, engaged: false };
}
