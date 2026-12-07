"use client";

import { useEffect, useRef, useState } from "react";
import "./BrandingHero.css";
import BrandDisplay from "./BrandDisplay";
import styles from "./BrandChapter.module.css";

// Each list is in presentation order. The file numbers identify the original screenshots.
const WORKS = [
  {
    slug: "mexican-choice", name: "MEXICAN CHOICE", lines: ["MEXICAN", "CHOICE"],
    services: "Packaging · Print · Social", story: "From the sauce pack to the street poster, one red-and-yellow identity runs through the campaign.",
    paper: "#af1720", ink: "#ffe6a4", accent: "#ffce55", motion: "cut",
    shots: [[1, "The sauce pack"], [3, "The tomato wordmark"], [2, "Campaign type and colour"], [4, "Street posters"], [5, "Social rollout"]],
  },
  {
    slug: "the-ciso-factory", name: "THE CISO FACTORY", lines: ["THE CISO", "FACTORY"],
    services: "Identity · Print · Signage", story: "A cut-letter mark anchors a violet identity across posters, banners and branded objects.",
    paper: "#201932", ink: "#f2edff", accent: "#bc9bff", motion: "shutter",
    shots: [[1, "The identity"], [4, "The colour system"], [5, "Poster studies"], [2, "The campaign wall"], [3, "Banners and objects"]],
  },
  {
    slug: "container-kart", name: "Container Kart", lines: ["Container", "Kart"],
    services: "Identity · Guidelines · Web", story: "A folded container mark links the printed brand guidelines to a marketplace for bulk food trade.",
    paper: "#dceab6", ink: "#172b20", accent: "#3c6145", motion: "fold",
    shots: [[2, "The guidelines"], [1, "The trade platform campaign"], [3, "The marketplace"]],
  },
  {
    slug: "mumzart", name: "mumzart", lines: ["mumzart"],
    services: "Identity · Packaging · Stationery", story: "Soft blue lettering moves from the wordmark onto boxes, tape, cups and paper.",
    paper: "#cbd5f5", ink: "#23356c", accent: "#40548b", motion: "ribbon",
    shots: [[4, "The wordmark"], [1, "Boxes and wrapping tape"], [3, "The stationery"], [2, "Banners and cups"]],
  },
  {
    slug: "mbns", name: "MBNS", lines: ["MBNS"],
    services: "Identity · Print · Signage", story: "A ribbon-shaped mark moves from a watch face to staff passes and a large-format display.",
    paper: "#151019", ink: "#fff0f5", accent: "#ff739e", motion: "pulse",
    shots: [[5, "The gradient"], [2, "On the wrist"], [3, "The mark"], [4, "The signature"], [1, "The project brief"], [6, "Staff passes"], [7, "Printed collateral"], [8, "Large-format display"], [9, "The closing lockup"]],
  },
  {
    slug: "al-anees", name: "AL ANEES", lines: ["AL", "ANEES"],
    services: "Identity · Signage · Print", story: "One diagonal builds the monogram, the storefront sign and a repeating pattern for print.",
    paper: "#163caa", ink: "#f3f5ff", accent: "#b8d0ff", motion: "diagonal",
    shots: [[3, "The monogram"], [2, "The storefront"], [1, "Banners and passes"]],
  },
  {
    slug: "heilbronn", name: "HEILBRONN", lines: ["HEILBRONN"],
    services: "Editorial design · Print", story: "An architectural brochure moves from Dubai’s skyline through the portfolio to a desert-toned back cover.",
    paper: "#e8dfd1", ink: "#443426", accent: "#79583e", motion: "page",
    shots: [[1, "The opening spread"], [3, "The project pages"], [4, "The back cover"]],
  },
];

function BrandChapter({ brand, next, onContact }) {
  const section = useRef(null);
  const swipe = useRef(null);
  const stage = useRef(null);
  const [index, setIndex] = useState(0);
  const [visible, setVisible] = useState(false);
  const [warm, setWarm] = useState(false);
  const [still, setStill] = useState(true);
  const [manual, setManual] = useState(false);
  const [hidden, setHidden] = useState(false);
  const [loaded, setLoaded] = useState({});
  const shots = brand.shots;
  const last = index === shots.length - 1;
  const running = visible && !hidden && !still && !manual && !last;
  const playing = running && !!loaded[index];

  useEffect(() => {
    const media = matchMedia("(prefers-reduced-motion: reduce)");
    const preference = () => setStill(media.matches);
    const visibility = () => setHidden(document.hidden);
    preference(); visibility();
    media.addEventListener("change", preference);
    document.addEventListener("visibilitychange", visibility);
    const observer = new IntersectionObserver(([entry]) => setVisible(entry.intersectionRatio >= 0.48), { threshold: 0.48 });
    const preload = new IntersectionObserver(([entry]) => {
      if (entry.isIntersecting) { setWarm(true); preload.disconnect(); }
    }, { rootMargin: "300px" });
    observer.observe(stage.current);
    preload.observe(section.current);
    return () => {
      observer.disconnect(); preload.disconnect();
      media.removeEventListener("change", preference);
      document.removeEventListener("visibilitychange", visibility);
    };
  }, []);

  useEffect(() => {
    if (!playing) return;
    const timer = setTimeout(() => setIndex(index + 1), 4800);
    return () => clearTimeout(timer);
  }, [playing, index]);

  function changeArtwork(i) {
    const target = Math.max(0, Math.min(i, shots.length - 1));
    if (target !== index) setIndex(target);
  }
  function choose(i) {
    setManual(true);
    changeArtwork(i);
  }
  function nextChapter(e) {
    const target = next && document.getElementById(next.slug);
    if (!target || e?.metaKey || e?.ctrlKey || e?.shiftKey || e?.altKey) return;
    e?.preventDefault();
    target.focus({ preventScroll: true });
    target.scrollIntoView({ behavior: still ? "instant" : "smooth", block: "start" });
  }
  function advance() {
    if (!last) choose(index + 1);
    else if (next) nextChapter();
    else choose(0);
  }
  function toggle() {
    if (last) { changeArtwork(0); setManual(false); }
    else setManual(!manual);
  }

  return (
    <section ref={section} id={brand.slug} tabIndex={-1} aria-labelledby={brand.slug + "-title"}
      data-motion={brand.motion} data-running={running} className={styles.chapter}
      style={{ "--paper": brand.paper, "--ink": brand.ink, "--accent": brand.accent }}>
      <div className={styles.body}>
        <div className={styles.intro}>
          <p className={styles.services}>{brand.services}</p>
          <h2 id={brand.slug + "-title"} aria-label={brand.name} className={styles.title}>
            {brand.lines.map(line => <span key={line}>{line}</span>)}
          </h2>
          <p className={styles.story}>{brand.story}</p>
          <div className={styles.palette} aria-hidden="true">
            {[brand.paper, brand.ink, brand.accent].map(color => <i key={color} style={{ backgroundColor: color }} />)}
          </div>
        </div>
        <div className={styles.gallery} role="group" aria-label={brand.name + " artwork"} tabIndex={0}
          onKeyDown={e => {
            if (e.key === "ArrowLeft") { e.preventDefault(); choose(index - 1); }
            if (e.key === "ArrowRight") { e.preventDefault(); choose(index + 1); }
          }}>
          <div ref={stage} className={styles.stage}
            onPointerDown={e => {
              if (e.button !== 0 || !e.isPrimary) return;
              swipe.current = [e.clientX, e.clientY];
              e.currentTarget.setPointerCapture(e.pointerId);
            }}
            onPointerCancel={() => { swipe.current = null; }}
            onPointerUp={e => {
              if (!swipe.current) return;
              const dx = e.clientX - swipe.current[0], dy = e.clientY - swipe.current[1];
              swipe.current = null;
              if (Math.abs(dx) > 45 && Math.abs(dx) > Math.abs(dy)) choose(index + (dx < 0 ? 1 : -1));
            }}>
            <BrandDisplay brand={brand} index={index} warm={warm} running={running}
              onReady={i => setLoaded(previous => previous[i] ? previous : { ...previous, [i]: true })} />
          </div>
          <div className={styles.timeline} role="group" aria-label="Choose artwork">
            {shots.map(([file, caption], i) => (
              <button key={file} type="button" data-current={i === index} aria-pressed={i === index}
                aria-label={"Show " + caption} title={caption} onClick={() => choose(i)} />
            ))}
          </div>
          <div className={styles.transport}>
            <p className={styles.caption} aria-live={manual || still ? "polite" : "off"}>
              <span>{String(index + 1).padStart(2, "0")} / {String(shots.length).padStart(2, "0")}</span>
              {shots[index][1]}
            </p>
            <div className="bh-flex bh-items-center bh-gap-2">
              {!still && <button className={styles.control} type="button" onClick={toggle}
                aria-label={last ? "Replay story" : manual ? "Play story" : "Pause story"}>
                {last ? "↻" : manual ? "▷" : "Ⅱ"}
              </button>}
              <button className={styles.control} type="button" disabled={index === 0} onClick={() => choose(index - 1)} aria-label="Previous artwork">←</button>
              <button className={styles.control} type="button" onClick={advance} aria-label={last ? next ? "Continue to " + next.name : "Replay artwork" : "Next artwork"}>→</button>
            </div>
          </div>
        </div>
      </div>
      <div className={styles.handoff}>
        {brand.slug === "heilbronn" && <img src="/works/heilbronn/2.webp" width="24" height="16" alt="" loading="lazy" />}
        {next ? <a href={"#" + next.slug} onClick={nextChapter}><span>Next brand</span> {next.name} <b aria-hidden="true">↓</b></a>
          : <button type="button" onClick={onContact}>Start a branding project <b aria-hidden="true">↗</b></button>}
      </div>
    </section>
  );
}

export default function BrandingHero({ onContact }) {
  return (
    <div id="branding" aria-label="Brand stories">
      {WORKS.map((brand, i) => <BrandChapter key={brand.slug} brand={brand} next={WORKS[i + 1]} onContact={onContact} />)}
    </div>
  );
}
