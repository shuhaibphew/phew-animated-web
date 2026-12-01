export type Area =
  | "Entrance hall"
  | "Wooden passage"
  | "Shared workspace"
  | "Meeting room"
  | "Lounge";
export type Action = "" | "Enter studio" | "Discuss your project";
export type Input = {
  x: number;
  forward: number;
  dx: number;
  dy: number;
  interact: number;
  skip: number;
};
export type SceneStatus = {
  area: Area;
  action: Action;
  ready: boolean;
  stage: number;
};
export type SceneProps = {
  firstPerson: boolean;
  input: React.RefObject<Input>;
  paused: boolean;
  guided: boolean;
  guidePaused: boolean;
  onStatus: (status: SceneStatus) => void;
  onContact: () => void;
  onFinish: () => void;
  onFailure: () => void;
};
