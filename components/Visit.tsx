"use client";
import { Component, useCallback, useEffect, useRef, useState } from "react";
import dynamic from "next/dynamic";
import type { Input, SceneProps, SceneStatus } from "../lib/types";
import { photos, rooms } from "../lib/photos";
import Contact, { Dialog } from "./Contact";
import Icon from "./Icon";
import RoomPreview from "./RoomPreview";
import WorkShowcase from "./WorkShowcase";
import CourtyardFilm from "./CourtyardFilm";
const Scene = dynamic(() => import("./StudioScene"), { ssr: false });
const initial: SceneStatus = {
  area: "Entrance hall",
  action: "",
  ready: false,
  meetingSeated: false,
  usingRemote: false,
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
const studioReel = "/media/studio-reel.mp4";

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
    [modal, setModal] = useState<"" | "contact" | "photos" | "preview" | "courtyard" | "flight">(""),
    [startLocation, setStartLocation] = useState<SceneProps["startLocation"]>("entrance"),
    [fromWindow, setFromWindow] = useState(false),
    [shotPaused, setShotPaused] = useState(false),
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
  const [showWorks, setShowWorks] = useState(false);
  const [wideTvView, setWideTvView] = useState(false);
  const togglePerspective = useCallback(() => {
    if (!status.usingRemote) setFirstPerson((first) => !first);
  }, [status.usingRemote]);
  const [tvVideo, setTvVideo] = useState<HTMLVideoElement | null>(null);
  useEffect(() => {
    if (!tvVideo) return;
    let watching = true;
    tvVideo.play().catch(() => {
      if (watching) {
        setShowWorks(false);
        setNotice("The TV video could not be played.");
      }
    });
    return () => { watching = false; tvVideo.pause(); };
  }, [tvVideo]);
  const seatedInMeeting = mode === "walk" && status.ready && status.meetingSeated;
  useEffect(() => {
    if (!seatedInMeeting) setShowWorks(false);
  }, [seatedInMeeting]);
  const input = useRef<Input>({
      x: 0,
      forward: 0,
      dx: 0,
      dy: 0,
      interact: 0,
      showWorks: 0,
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
  const openCourtyard = useCallback(() => {
    resetTouch();
    setShotPaused(false);
    setModal(matchMedia("(prefers-reduced-motion: reduce)").matches ? "courtyard" : "flight");
  }, [resetTouch]);
  const end = () => {
    resetTouch();
    setMode("poster");
    setStatus(initial);
    setGuidePaused(false);
    setSlow(false);
  };
  const begin = useCallback((next: "walk" | "guide", location: SceneProps["startLocation"] = "entrance") => {
    resetTouch();
    setModal("");
    setNotice("");
    setGuidePaused(false);
    setStatus(initial);
    setSlow(false);
    setSetupShown(true);
    setStartLocation(location);
    setFirstPerson(location === "workspace" || location === "meeting");
    setSession((n) => n + 1);
    setMode(next);
  }, [resetTouch]);
  const startCourtyard = useCallback((inside = false) => {
    setFromWindow(inside);
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) setModal("courtyard");
    else begin("walk", "window");
  }, [begin]);
  useEffect(() => {
    const params = new URLSearchParams(location.search);
    if (params.has("courtyard")) startCourtyard(params.get("courtyard") === "window");
    else if (params.has("meeting")) begin("walk", "meeting");
    else if (params.has("workspace")) begin("walk", "workspace");
    else if (params.has("lounge")) begin("walk", "lounge");
  }, [begin, startCourtyard]);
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
    if (startLocation === "window" || modal === "flight") {
      setModal("courtyard");
      return;
    }
    setPhoto(1);
    setNotice(
      "The 3D scene couldn’t start on this device. Explore the studio in photos.",
    );
    setModal("photos");
  }, [resetTouch, startLocation, modal]);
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
        togglePerspective();
      }
    };
    window.addEventListener("keydown", shortcut);
    return () => window.removeEventListener("keydown", shortcut);
  }, [active, status.ready, modal, togglePerspective]);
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
  const close = useCallback(() => {
    setModal("");
    setNotice("");
  }, []);
  return (
    <main ref={view} className={"app " + (active ? "playing " : "") + (modal === "flight" ? "in-flight" : "")}>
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
          {!seatedInMeeting && <button className="contact-nav" onClick={openContact}>
            Discuss your project <Icon name="message" size={15} />
          </button>}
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
                Open the studio door, take a seat in the lounge, or raise the
                blinds to catch the sunlight over the courtyard.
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
            <a className="work-link" href="#work">Selected work</a>
            <button className="courtyard-link" onClick={() => startCourtyard()}>
              <Icon name="film" size={20} /> Courtyard cinematic
            </button>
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
              {seatedInMeeting && showWorks && (
                <video ref={setTvVideo} className="tv-reel" width={640} height={360}
                  aria-hidden="true" src={studioReel} muted loop playsInline
                  onError={() => {
                    setShowWorks(false);
                    setNotice("The TV video could not be played.");
                  }} />
              )}
              <SceneBoundary key={session} fail={fallback}>
                <Scene
                  tvVideo={tvVideo}
                  startLocation={startLocation}
                  courtyardShot={modal === "flight"}
                  fromWindow={fromWindow}
                  shotPaused={shotPaused}
                  onShotEnd={close}
                  firstPerson={firstPerson}
                  wideAngle={showWorks ? wideTvView : wideAngle}
                  input={input}
                  paused={!!modal && modal !== "flight"}
                  guided={mode === "guide"}
                  guidePaused={guidePaused}
                  onStatus={setStatus}
                  onFinish={finishGuide}
                  onChairView={() => setFirstPerson(true)}
                  onShowWorks={() => {
                    setFirstPerson(true);
                    setShowWorks(true);
                  }}
                  onCourtyard={openCourtyard}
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
                  <h2>{startLocation === "window" ? <>Courtyard <em>window.</em></> : startLocation === "lounge" ? <em>Lounge.</em> : startLocation === "workspace" ? <>Shared <em>workspace.</em></> : startLocation === "meeting" ? <>Meeting <em>room.</em></> : <>Entrance <em>hall.</em></>}</h2>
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
                    aria-pressed={showWorks ? wideTvView : wideAngle}
                    title={
                      (showWorks ? wideTvView : wideAngle)
                        ? "Switch to the standard lens"
                        : "Show more of the room"
                    }
                    onClick={() => showWorks ? setWideTvView(!wideTvView) : setWideAngle(!wideAngle)}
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
                    onClick={togglePerspective}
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
                <div className={seatedInMeeting ? "context seated-actions" : undefined}>
                  {seatedInMeeting && (
                    <button className="primary" disabled={status.usingRemote} onClick={openContact}>
                      <Icon name="message" size={16} /> Discuss your project
                    </button>
                  )}
                  {seatedInMeeting && (
                    <button className="primary" disabled={status.usingRemote} onClick={() => {
                      if (showWorks) setShowWorks(false);
                      else { setFirstPerson(true); input.current.showWorks++; }
                    }}>
                      <Icon name="film" size={16} /> {showWorks ? "Stop video" : "Show works"}
                    </button>
                  )}
                  {status.action && (
                    <button
                      className={seatedInMeeting ? "primary" : "context primary"}
                      onClick={() => {
                        input.current.interact++;
                      }}
                    >
                      <kbd>E</kbd>
                      {status.action}
                    </button>
                  )}
                </div>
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
      {!active && <WorkShowcase />}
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
      {modal === "courtyard" && <CourtyardFilm close={close} fromWalkthrough={active} />}
      {modal === "flight" && (
        <Dialog title="Courtyard cinematic" close={close}>
          <div className="flight-controls">
            <button className="game-btn" onClick={() => {
              setFromWindow(!fromWindow);
              setShotPaused(false);
            }}>{fromWindow ? "Fly outside" : "View from window"}</button>
            <button className="game-btn" onClick={() => setShotPaused(!shotPaused)}>
              <Icon name={shotPaused ? "play" : "pause"} size={16} />
              {shotPaused ? "Resume" : "Pause"}
            </button>
            <button className="game-btn" onClick={close}>Back to studio</button>
          </div>
        </Dialog>
      )}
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
