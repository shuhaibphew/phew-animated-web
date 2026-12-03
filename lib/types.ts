export type Area =
  | "Entrance hall"
  | "Wooden passage"
  | "Shared workspace"
  | "Aisle office"
  | "Lounge-side office"
  | "Meeting room"
  | "Lounge";
export type Action = "" | "Enter studio" | "Open office door" | "Open meeting room door" | "Close meeting room door" | "Open curtains" | "Close curtains" | "Discuss your project" | "Sit on sofa" | "Sit on chair" | "Stand up";
export type Input = {
  x: number;
  forward: number;
  dx: number;
  dy: number;
  interact: number;
  showWorks: number;
  skip: number;
};
export type SceneStatus = {
  area: Area;
  action: Action;
  meetingSeated: boolean;
  usingRemote: boolean;
  ready: boolean;
  stage: number;
};
export type SceneProps = {
  tvVideo: HTMLVideoElement | null;
  startLocation: "entrance" | "lounge" | "workspace" | "window" | "meeting";
  courtyardShot: boolean;
  fromWindow: boolean;
  shotPaused: boolean;
  onShotEnd: () => void;
  firstPerson: boolean;
  wideAngle: boolean;
  input: React.RefObject<Input>;
  paused: boolean;
  guided: boolean;
  guidePaused: boolean;
  onStatus: (status: SceneStatus) => void;
  onChairView: () => void;
  onShowWorks: () => void;
  onCourtyard: () => void;
  onFinish: () => void;
  onFailure: () => void;
};
