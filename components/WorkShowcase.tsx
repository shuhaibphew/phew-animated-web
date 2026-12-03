"use client";

import { useEffect, useRef, useState } from "react";
import { duration, shots, shotAt } from "../lib/fruitcoShots";
import styles from "./WorkShowcase.module.css";

type Film = Awaited<ReturnType<typeof import("../lib/fruitcoFilm").createFruitcoFilm>>;
const clock = (time: number) => "0:" + Math.floor(time).toString().padStart(2, "0");

export default function WorkShowcase() {
  const section = useRef<HTMLElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const player = useRef<{ seek: (t: number) => void; toggle: () => void } | null>(null);
  const [time, setTime] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [rendered, setRendered] = useState(false);
                 const current = shotAt(time);

  useEffect(() => {
    const target = section.current!, surface = canvas.current!;
    const reduced = matchMedia("(prefers-reduced-motion: reduce)");
    let running = !reduced.matches, visible = false, mounted = true, loaded = false;
    let elapsed = 0, lastFrame = 0, lastUpdate = 0, frame = 0;
    let film: Film | undefined;

    function draw() {
      film?.render(elapsed);
      setTime(elapsed);
    }
    function tick(now: number) {
      frame = 0;
      if (!visible || !running || document.hidden || !loaded) return;
      if (lastFrame) elapsed = (elapsed + (now - lastFrame) / 1000) % duration;
      lastFrame = now;
      film?.render(elapsed);
      if (now - lastUpdate > 80) {
        setTime(elapsed);
        lastUpdate = now;
      }
      frame = requestAnimationFrame(tick);
    }
    function sync() {
      cancelAnimationFrame(frame);
      lastFrame = 0;
      setPlaying(running);
      if (visible && !document.hidden) {
        draw();
        if (running && loaded) frame = requestAnimationFrame(tick);
      }
    }
    player.current = {
      seek(t) { elapsed = Math.max(0, Math.min(duration, t)); lastFrame = 0; draw(); },
      toggle() { running = !running; sync(); },
    };
    const motionChanged = () => { running = !reduced.matches; sync(); };
    const onResize = () => { if (visible) draw(); };
    const screen = new ResizeObserver(onResize);
    screen.observe(target);
    const playback = new IntersectionObserver(([entry]) => {
      visible = entry.intersectionRatio >= .2;
      sync();
    }, { threshold: [0, .2] });
    playback.observe(target);
    const warmup = new IntersectionObserver(async ([entry]) => {
      if (!entry.isIntersecting) return;
      warmup.disconnect();
      try {
        const { createFruitcoFilm } = await import("../lib/fruitcoFilm");
        if (!mounted) return;
        const result = await createFruitcoFilm(surface);
        if (!mounted) { result.dispose(); return; }
        film = result;
        film.render(elapsed);
        setRendered(true);
      } catch {
        // The same chapter controls play the supplied photographs if WebGL is unavailable.
      } finally {
        if (mounted) { loaded = true; sync(); }
      }
    }, { rootMargin: "250px" });
    warmup.observe(target);
    const lost = (e: Event) => { e.preventDefault(); film?.dispose(); film = undefined; setRendered(false); };
    surface.addEventListener("webglcontextlost", lost);
    document.addEventListener("visibilitychange", sync);
    reduced.addEventListener("change", motionChanged);
    return () => {
      mounted = false;
      player.current = null;
      cancelAnimationFrame(frame);
      warmup.disconnect(); playback.disconnect(); screen.disconnect();
      reduced.removeEventListener("change", motionChanged);
      document.removeEventListener("visibilitychange", sync);
      surface.removeEventListener("webglcontextlost", lost);
      film?.dispose();
    };
  }, []);

  return (
    <section ref={section} id="work" className={styles.work} data-shot={shots[current].id} aria-labelledby="fruitco-project">
      <div className={styles.poster} hidden={rendered} aria-hidden="true">
        <img src={"/media/work/fruitco/" + shots[current].id + ".webp"} alt="" loading="lazy" />
      </div>
      <canvas ref={canvas} className={styles.canvas} style={{opacity: rendered ? 1 : 0}} role="img"
        aria-label="Fruitco packaging film showing the curved glass bottles, printed fruit labels, and the seven-flavour collection." />
      <div className={styles.masthead}><span>Selected work</span><span>Packaging design</span></div>
      <div className={styles.titles}>
        <h2 id="fruitco-project">Fruitco<span>Basil Seeds</span></h2>
      </div>
      <div className={styles.controls} role="group" aria-label="Fruitco packaging film controls">
        <div className={styles.transport}>
          <button type="button" className={styles.play} onClick={() => player.current?.toggle()}
            aria-label={playing ? "Pause packaging film" : "Play packaging film"}>
            {playing ? <span className={styles.pauseIcon} /> : <span className={styles.playIcon} />}
          </button>
          <span className={styles.shotName}>{shots[current].name}</span>
          <input className={styles.scrub} type="range" min="0" max={duration} step=".1"
            aria-label="Packaging film playhead" aria-valuetext={clock(time) + " of " + clock(duration)}
            value={time} onChange={e => player.current?.seek(Number(e.target.value))} />
          <span className={styles.timer}>{clock(time)} / {clock(duration)}</span>
        </div>
        <div className={styles.chapters} role="group" aria-label="Film chapters">
          {shots.map((shot, i) => <button key={shot.id} type="button" aria-pressed={current === i}
            onClick={() => player.current?.seek(shot.start)} className={styles.chapter}>
            <img src={"/media/work/fruitco/" + shot.id + ".webp"} alt="" loading="lazy" />
            <span>{shot.name}</span>
          </button>)}
        </div>
      </div>
    </section>
  );
}
