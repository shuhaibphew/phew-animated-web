"use client";
import { Component, useCallback, useEffect, useRef, useState } from "react";
import dynamic from "next/dynamic";
import type { Input, SceneStatus } from "../lib/types";
import { photos, rooms } from "../lib/photos";
import Contact, { Dialog } from "./Contact";
import Icon from "./Icon";
import RoomPreview from "./RoomPreview";
const Scene = dynamic(() => import("./StudioScene"), { ssr: false });
const initial: SceneStatus = {
  area: "Entrance hall",
  action: "",
  ready: false,
  stage: 0,
};
class SceneBoundary extends Component<
  { fail: () => void; children: React.ReactNode },
  { error: boolean }
> {
  state = { error: false };
  static getDerivedStateFromError() {
    return { error: true };
  }
  componentDidCatch() {
    this.props.fail();
  }
  render() {
    return this.state.error ? null : this.props.children;
  }
}
function Brand() {
  return (
    <span className="brand">
      <img src="/phew.svg" alt="Phew." />
      <span className="brand-divider" />
      <span>Interactive</span>
    </span>
  );
}
function KeyHints() {
  return (
    <div className="hints">
      <span>
        <b className="keys">
          <kbd>W</kbd>
          <kbd>A</kbd>
          <kbd>S</kbd>
          <kbd>D</kbd>
        </b>{" "}
        Move
      </span>
      <span>
        <Icon name="mouse" size={17} /> Drag to look
      </span>
      <span>
        <kbd>E</kbd> Interact
      </span>
    </div>
  );
}
export default function Visit() {
  const [mode, setMode] = useState<"poster" | "walk" | "guide">("poster"),
    [modal, setModal] = useState<"" | "contact" | "photos" | "preview">(""),
    [photo, setPhoto] = useState(1),
    [room, setRoom] = useState(0),
    [setupShown, setSetupShown] = useState(false),
    [notice, setNotice] = useState(""),
    [status, setStatus] = useState(initial),
    [guidePaused, setGuidePaused] = useState(false),
    [firstPerson, setFirstPerson] = useState(false),
    [wideAngle, setWideAngle] = useState(true),
    [full, setFull] = useState(false),
    [session, setSession] = useState(0),
    [slow, setSlow] = useState(false);
  const input = useRef<Input>({
      x: 0,
      forward: 0,
      dx: 0,
      dy: 0,
      interact: 0,
      skip: 0,
    }),
    drag = useRef<{ id: number; x: number; y: number } | null>(null),
    stick = useRef<number | null>(null),
    knob = useRef<HTMLSpanElement>(null),
    view = useRef<HTMLElement>(null);
  const active = mode !== "poster";
  const resetTouch = useCallback(() => {
    drag.current = null;
    stick.current = null;
    input.current.x =
      input.current.forward =
      input.current.dx =
      input.current.dy =
        0;
    if (knob.current) knob.current.style.transform = "translate(0,0)";
  }, []);
  const openContact = useCallback(() => {
    resetTouch();
    setModal("contact");
  }, [resetTouch]);
  const end = () => {
    resetTouch();
    setMode("poster");
    setStatus(initial);
    setGuidePaused(false);
    setSlow(false);
  };
  function begin(next: "walk" | "guide") {
    resetTouch();
    setModal("");
    setNotice("");
    setGuidePaused(false);
    setStatus(initial);
    setSlow(false);
    setSetupShown(true);
    setFirstPerson(false);
    setSession((n) => n + 1);
    setMode(next);
  }
  useEffect(() => {
    if (!active || !status.ready) return;
    const timer = setTimeout(() => setSetupShown(false), 600);
    return () => clearTimeout(timer);
  }, [active, status.ready]);
  function openPhotos(n: number) {
    resetTouch();
    setPhoto(n);
    setModal("photos");
  }
  const fallback = useCallback(() => {
    resetTouch();
    setMode("poster");
    setPhoto(1);
    setNotice(
      "The 3D scene couldn’t start on this device. Explore the studio in photos.",
    );
    setModal("photos");
  }, [resetTouch]);
  const finishGuide = useCallback(() => {
    setMode("walk");
    setGuidePaused(false);
  }, []);
  useEffect(() => {
    if (!active || status.ready) return;
    const t = setTimeout(() => setSlow(true), 6500);
    return () => clearTimeout(t);
  }, [active, status.ready]);
  useEffect(() => {
    const cb = () => setFull(Boolean(document.fullscreenElement));
    document.addEventListener("fullscreenchange", cb);
    return () => document.removeEventListener("fullscreenchange", cb);
  }, []);
  useEffect(() => {
    if (modal !== "photos") return;
    const key = (e: KeyboardEvent) => {
      if (e.key === "ArrowLeft" || e.key === "ArrowRight") {
        e.preventDefault();
        setPhoto(
          (x) =>
            (x + (e.key === "ArrowRight" ? 1 : -1) + photos.length) %
            photos.length,
        );
      }
    };
    document.addEventListener("keydown", key);
    return () => document.removeEventListener("keydown", key);
  }, [modal]);
  useEffect(() => {
    if (!active || !status.ready || modal) return;
    const shortcut = (e: KeyboardEvent) => {
      if (
        e.code === "KeyV" &&
        !e.repeat &&
        !e.metaKey &&
        !e.ctrlKey &&
        !e.altKey
      ) {
        e.preventDefault();
        setFirstPerson((current) => !current);
      }
    };
    window.addEventListener("keydown", shortcut);
    return () => window.removeEventListener("keydown", shortcut);
  }, [active, status.ready, modal]);
  function lookStart(e: React.PointerEvent<HTMLDivElement>) {
    if (mode !== "walk" || modal || e.button !== 0 || drag.current) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    drag.current = { id: e.pointerId, x: e.clientX, y: e.clientY };
  }
  function lookMove(e: React.PointerEvent<HTMLDivElement>) {
    const v = drag.current;
    if (v?.id !== e.pointerId) return;
    input.current.dx += e.clientX - v.x;
    input.current.dy += e.clientY - v.y;
    v.x = e.clientX;
    v.y = e.clientY;
  }
  function moveStick(e: React.PointerEvent<HTMLDivElement>) {
    if (stick.current !== e.pointerId) return;
    const r = e.currentTarget.getBoundingClientRect();
    let x = (e.clientX - r.left - r.width / 2) / (r.width * 0.32),
      y = (e.clientY - r.top - r.height / 2) / (r.height * 0.32);
    const n = Math.max(1, Math.hypot(x, y));
    x /= n;
    y /= n;
    input.current.x = x;
    input.current.forward = -y;
    if (knob.current)
      knob.current.style.transform =
        "translate(" + x * 23 + "px," + y * 23 + "px)";
  }
  const close = () => {
    setModal("");
    setNotice("");
  };
  return (
    <main ref={view} className={"app " + (active ? "playing" : "")}>
      <header>
        <button
          className="home"
          aria-label="Phew. studio entrance"
          onClick={end}
        >
          <Brand />
        </button>
        <nav>
          <button
            aria-label="Photo tour"
            className="text-btn photo-nav"
            onClick={() => openPhotos(1)}
          >
            <Icon name="camera" size={17} />
            <span>Photo tour</span>
          </button>
          <button className="contact-nav" onClick={openContact}>
            Discuss your project <Icon name="message" size={15} />
          </button>
        </nav>
      </header>
      <section
        className={"stage " + (active ? "live" : "")}
        aria-label={active ? "Interactive office scene" : "Studio entrance"}
      >
        {(!active || setupShown) && (
          <div
            className={
              "cinema-image " +
              (active ? "travel " : "") +
              (active && status.ready ? "dissolve" : "")
            }
          >
            <img
              className="poster"
              src="/media/entrance-wide.webp"
              onError={(e) => {
                if (!e.currentTarget.src.endsWith("/media/entrance.webp"))
                  e.currentTarget.src = "/media/entrance.webp";
              }}
              alt="Cinematic interpretation of Phew.’s glass entrance and curved hallway"
              fetchPriority="high"
            />
          </div>
        )}
        {!active && (
          <>
            <div className="scrim" />
            <div className="hero">
              <div className="eyebrow">
                <i />
                INTERACTIVE STUDIO TOUR
              </div>
              <h1>
                Inside
                <br />
                <em>
                  Phew<span>.</span>
                </em>
              </h1>
              <p>
                Step inside our studio. Explore the space at your own pace or
                let us show you around.
              </p>
              <div className="actions">
                <button className="primary" onClick={() => begin("walk")}>
                  <Icon name="play" size={16} />
                  Enter the office
                </button>
                <button className="secondary" onClick={() => begin("guide")}>
                  <Icon name="film" size={19} />
                  Guided visit
                </button>
              </div>
            </div>
            <div className="scene-tag">
              <span className="viewfinder" />
              <div>
                <small>OPENING VIEW</small>
                <strong>Entrance hall</strong>
              </div>
            </div>
          </>
        )}
        {active && (
          <>
            <div
              className="canvas-wrap"
              onPointerDown={lookStart}
              onPointerMove={lookMove}
              onLostPointerCapture={(e) => {
                if (drag.current?.id === e.pointerId) drag.current = null;
              }}
            >
              <SceneBoundary key={session} fail={fallback}>
                <Scene
                  firstPerson={firstPerson}
                  wideAngle={wideAngle}
                  input={input}
                  paused={!!modal}
                  guided={mode === "guide"}
                  guidePaused={guidePaused}
                  onStatus={setStatus}
                  onFinish={finishGuide}
                  onContact={openContact}
                  onFailure={fallback}
                />
              </SceneBoundary>
            </div>
            {!status.ready && (
              <div className="loading">
                <div className="setup-copy">
                  <span className="eyebrow">
                    <i />
                    {mode === "guide" ? "GUIDED VISIT" : "3D WALKTHROUGH"}
                  </span>
                  <h2>
                    Entrance <em>hall.</em>
                  </h2>
                  <span className="setup-status" role="status">
                    <span className="loader" />
                    Opening the studio…
                  </span>
                </div>
                {slow && (
                  <button className="secondary" onClick={() => openPhotos(1)}>
                    Open photo tour
                  </button>
                )}
              </div>
            )}
            <div className="visit-top">
              <span className="place">
                <Icon name="pin" size={16} />
                {status.area}
              </span>
              <div className="visit-buttons">
                {status.ready && (
                  <button
                    className="game-btn lens-toggle"
                    aria-pressed={wideAngle}
                    title={
                      wideAngle
                        ? "Switch to the standard lens"
                        : "Show more of the room"
                    }
                    onClick={() => setWideAngle((wide) => !wide)}
                  >
                    <Icon name="lens" size={16} /> Wide angle
                  </button>
                )}
                {status.ready && (
                  <button
                    className="game-btn"
                    aria-keyshortcuts="V"
                    title={
                      firstPerson
                        ? "Switch to third person (V)"
                        : "See through the visitor’s eyes (V)"
                    }
                    onClick={() => setFirstPerson((value) => !value)}
                  >
                    <Icon name="eye" size={16} />
                    {firstPerson ? "Third person" : "First person"}
                  </button>
                )}
                <button className="game-btn" onClick={end}>
                  Exit visit <Icon name="close" size={14} />
                </button>
              </div>
            </div>
            {status.ready && mode === "walk" && (
              <>
                {status.action && (
                  <button
                    className="context primary"
                    onClick={() => {
                      input.current.interact++;
                    }}
                  >
                    <kbd>E</kbd>
                    {status.action}
                  </button>
                )}
                <div
                  className="joystick"
                  aria-label="Movement joystick"
                  role="group"
                  onPointerDown={(e) => {
                    if (stick.current !== null) return;
                    e.currentTarget.setPointerCapture(e.pointerId);
                    stick.current = e.pointerId;
                    moveStick(e);
                  }}
                  onPointerMove={moveStick}
                  onLostPointerCapture={(e) => {
                    if (stick.current === e.pointerId) {
                      stick.current = null;
                      input.current.x = input.current.forward = 0;
                      if (knob.current)
                        knob.current.style.transform = "translate(0,0)";
                    }
                  }}
                >
                  <span ref={knob} />
                </div>
              </>
            )}
            {status.ready && mode === "guide" && (
              <div className="guide-bar">
                <span>
                  <i />
                  Guided visit
                </span>
                <button
                  aria-label={
                    guidePaused ? "Resume guided visit" : "Pause guided visit"
                  }
                  onClick={() => setGuidePaused(!guidePaused)}
                >
                  <Icon name={guidePaused ? "play" : "pause"} size={16} />
                </button>
                <button
                  onClick={() => {
                    setGuidePaused(false);
                    input.current.skip++;
                  }}
                >
                  <Icon name="skip" size={15} />
                  Skip stop
                </button>
                <button onClick={finishGuide}>Exit guide</button>
              </div>
            )}
          </>
        )}
      </section>
      {!active && (
        <section className="directory" aria-label="Studio room previews">
          <div className="dir-title">
            <span className="mono">ROOM PREVIEWS</span>
            <h2>Studio spaces</h2>
          </div>
          <div className="stops">
            {rooms.map(({ photo: n }, i) => (
              <button
                key={n}
                className={"stop " + (i === 0 ? "first" : "")}
                aria-label={"Preview " + photos[n].name}
                onClick={() => {
                  setRoom(i);
                  setModal("preview");
                }}
              >
                <img src={"/media/thumb-" + photos[n].id + ".webp"} alt="" />
                <span>{photos[n].name}</span>
              </button>
            ))}
          </div>
        </section>
      )}
      <footer>
        <div className="foot-label">
          <span className="orange-dot" />{" "}
          {mode === "guide"
            ? "GUIDED VISIT"
            : active
              ? "FREE EXPLORATION"
              : "VISITOR CONTROLS"}
        </div>
        <KeyHints />
        <span className="touch-hints">
          {active
            ? "Joystick to move · Swipe to look"
            : "Touch controls available"}
        </span>
        <button
          className="text-btn full"
          onClick={async () => {
            try {
              if (document.fullscreenElement) await document.exitFullscreen();
              else if (view.current?.requestFullscreen)
                await view.current.requestFullscreen();
              else setNotice("Fullscreen is unavailable in this browser.");
            } catch {
              setNotice("Fullscreen is unavailable in this browser.");
            }
          }}
        >
          <Icon name="expand" size={15} />
          <span>{full ? "Exit fullscreen" : "Fullscreen"}</span>
        </button>
      </footer>
      {notice && modal !== "photos" && (
        <p className="toast" role="status" onClick={() => setNotice("")}>
          {notice}
        </p>
      )}
      {modal === "preview" && (
        <RoomPreview
          room={room}
          select={setRoom}
          close={close}
          photoTour={openPhotos}
        />
      )}
      {modal === "contact" && <Contact close={close} />}
      {modal === "photos" && (
        <Dialog title="Studio photo tour" close={close} wide>
          <div className="photo-frame">
            <img
              src={"/media/IMG_" + photos[photo].id + ".jpg"}
              alt={photos[photo].alt}
            />
          </div>
          <div className="photo-details">
            <div>
              <span className="mono">
                PHOTO TOUR · {String(photo + 1).padStart(2, "0")} / 08
              </span>
              <h2>{photos[photo].name}</h2>
            </div>
            <div className="photo-buttons">
              <button
                className="icon-btn"
                aria-label="Previous photo"
                onClick={() => setPhoto((photo + 7) % 8)}
              >
                <Icon name="left" />
              </button>
              <button
                className="icon-btn"
                aria-label="Next photo"
                onClick={() => setPhoto((photo + 1) % 8)}
              >
                <Icon name="right" />
              </button>
            </div>
          </div>
          {notice && <p role="status">{notice}</p>}
          <button className="text-btn photo-contact" onClick={openContact}>
            Discuss your project <Icon name="message" size={15} />
          </button>
        </Dialog>
      )}
    </main>
  );
}
