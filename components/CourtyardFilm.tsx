"use client";
import { useEffect, useRef, useState } from "react";
import { Dialog } from "./Contact";
import Icon from "./Icon";

export default function CourtyardFilm({ close, fromWalkthrough }: {
  close: () => void;
  fromWalkthrough: boolean;
}) {
  const video = useRef<HTMLVideoElement>(null);
  const progress = useRef<HTMLProgressElement>(null);
  const [leaving, setLeaving] = useState(false);
  const [playing, setPlaying] = useState(false);
  const [failed, setFailed] = useState(false);
  const [still, setStill] = useState(() => matchMedia("(prefers-reduced-motion: reduce)").matches);
  const [source] = useState(() => matchMedia("(orientation: portrait)").matches
    ? "/media/previews/courtyard-portrait.mp4"
    : "/media/previews/courtyard-wide.mp4");

  useEffect(() => {
    const el = video.current;
    if (!el || still) return;
    el.play().catch(() => {});
    return () => el.pause();
  }, [still]);
  useEffect(() => {
    if (!fromWalkthrough || (!still && !failed)) return;
    const timer = setTimeout(() => setLeaving(true), 5000);
    return () => clearTimeout(timer);
  }, [fromWalkthrough, still, failed]);
  useEffect(() => {
    if (!leaving) return;
    const timer = setTimeout(close, matchMedia("(prefers-reduced-motion: reduce)").matches ? 0 : 360);
    return () => clearTimeout(timer);
  }, [leaving, close]);
  const dismiss = () => setLeaving(true);
  const poster = "/media/materials/courtyard.webp";

  return (
    <Dialog title="Courtyard film" close={dismiss}>
      <div className={"courtyard-screen" + (leaving ? " leaving" : "")}>
        {failed || still ? (
          <img src={poster} alt="Low sunlight over the brick buildings and curved canopy outside the studio" />
        ) : (
          <video ref={video} src={source} muted playsInline poster={poster} aria-label="Sunlight over the studio courtyard"
            onPlaying={() => setPlaying(true)}
            onPause={() => setPlaying(false)}
            onEnded={dismiss}
            onError={() => setFailed(true)}
            onTimeUpdate={(e) => {
              const el = e.currentTarget;
              if (progress.current && el.duration) progress.current.value = el.currentTime / el.duration;
            }} />
        )}
        <div className="courtyard-caption">
          <h2>The courtyard</h2>
          {!failed && (
            <button className="game-btn" onClick={() => {
              if (still) setStill(false);
              else if (playing) video.current?.pause();
              else video.current?.play().catch(() => setFailed(true));
            }}>
              <Icon name={playing ? "pause" : "play"} size={16} />
              {playing ? "Pause film" : "Play film"}
            </button>
          )}
        </div>
        {!failed && !still && <progress ref={progress} max={1} value={0} aria-label="Film progress" />}
      </div>
    </Dialog>
  );
}
