"use client";
import { useEffect, useRef, useState } from "react";
import { rooms, photos } from "../lib/photos";
import { Dialog } from "./Contact";
import Icon from "./Icon";
export default function RoomPreview({
  room,
  select,
  close,
  photoTour,
}: {
  room: number;
  select: (n: number) => void;
  close: () => void;
  photoTour: (n: number) => void;
}) {
  const item = rooms[room],
    photo = photos[item.photo],
    video = useRef<HTMLVideoElement>(null);
  const [playing, setPlaying] = useState(false),
    [failed, setFailed] = useState(false);
  const [allowMotion, setAllowMotion] = useState(
    () => !matchMedia("(prefers-reduced-motion: reduce)").matches,
  );
  useEffect(() => {
    const query = matchMedia("(prefers-reduced-motion: reduce)");
    const change = () => setAllowMotion(!query.matches);
    query.addEventListener("change", change);
    return () => query.removeEventListener("change", change);
  }, []);
  useEffect(() => {
    setFailed(false);
    setPlaying(false);
    const el = video.current;
    if (!el) return;
    if (allowMotion) el.play().catch(() => {});
    else el.pause();
    return () => el.pause();
  }, [room, allowMotion]);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "ArrowLeft" || e.key === "ArrowRight") {
        e.preventDefault();
        select(
          (room + rooms.length + (e.key === "ArrowRight" ? 1 : -1)) %
            rooms.length,
        );
      }
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [room, select]);
  return (
    <Dialog title="Room preview" close={close} wide>
      <div className="room-preview" key={item.clip}>
        <div
          className="preview-back"
          style={{ backgroundImage: "url(/media/IMG_" + photo.id + ".jpg)" }}
        />
        <div className="preview-film">
          {failed ? (
            <img src={"/media/IMG_" + photo.id + ".jpg"} alt={photo.alt} />
          ) : (
            <video
              key={item.clip}
              ref={video}
              src={"/media/previews/" + item.clip + ".mp4"}
              poster={"/media/IMG_" + photo.id + ".jpg"}
              aria-label={photo.alt}
              loop
              muted
              playsInline
              preload="metadata"
              onError={() => setFailed(true)}
              onPlay={() => setPlaying(true)}
              onPause={() => setPlaying(false)}
            />
          )}
        </div>
        <div className="room-copy">
          <span className="eyebrow">
            <i />
            ROOM PREVIEW
          </span>
          <h2>{photo.name}</h2>
          <p>{item.detail}</p>
          <button className="text-btn" onClick={() => photoTour(item.photo)}>
            <Icon name="camera" size={16} />
            View room photo
          </button>
        </div>
      </div>
      <div className="preview-controls">
        <button
          className="text-btn"
          disabled={failed}
          aria-label={playing ? "Pause room preview" : "Play room preview"}
          onClick={() => {
            const el = video.current;
            if (el?.paused) el.play().catch(() => setFailed(true));
            else el?.pause();
          }}
        >
          <Icon name={playing ? "pause" : "play"} size={15} />
          {failed ? "Still preview" : playing ? "Pause" : "Play"}
        </button>
        <span className="mono" aria-live="polite">
          {room + 1} / {rooms.length}
        </span>
        <div className="photo-buttons">
          <button
            className="icon-btn"
            aria-label="Previous room"
            onClick={() => select((room + rooms.length - 1) % rooms.length)}
          >
            <Icon name="left" size={16} />
          </button>
          <button
            className="icon-btn"
            aria-label="Next room"
            onClick={() => select((room + 1) % rooms.length)}
          >
            <Icon name="right" size={16} />
          </button>
        </div>
      </div>
    </Dialog>
  );
}
