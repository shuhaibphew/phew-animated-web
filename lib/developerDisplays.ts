function text(ctx: CanvasRenderingContext2D, value: string, x: number, y: number, font: string, color: string) {
  ctx.font = font;
  ctx.fillStyle = color;
  ctx.fillText(value, x, y);
}

function disc(ctx: CanvasRenderingContext2D, x: number, y: number, radius: number, color: string) {
  ctx.beginPath();
  ctx.arc(x, y, radius, 0, Math.PI * 2);
  ctx.fillStyle = color;
  ctx.fill();
}

function sleeve(ctx: CanvasRenderingContext2D, x: number, y: number, size: number) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(size / 128, size / 128);
  ctx.fillStyle = "#211d28";
  ctx.fillRect(0, 0, 128, 128);
  for (let i = 0; i < 11; i++) {
    ctx.fillStyle = i % 2 ? "#e56e64" : "#ab4e57";
    const offset = 27 * Math.sin(i * 0.39);
    ctx.fillRect(16 + offset, 20 + i * 7, 62, 4);
  }
  text(ctx, "LOW SIGNAL", 10, 117, "bold 13px Helvetica, sans-serif", "#fff1e9");
  ctx.restore();
}

export function drawMusicPlayer(ctx: CanvasRenderingContext2D) {
  const backdrop = ctx.createLinearGradient(0, 0, 0, 500);
  backdrop.addColorStop(0, "#283d44");
  backdrop.addColorStop(0.42, "#122026");
  backdrop.addColorStop(1, "#0c131a");
  ctx.fillStyle = backdrop;
  ctx.fillRect(0, 0, 960, 540);
  sleeve(ctx, 28, 26, 128);
  text(ctx, "STUDIO RADIO   /   PLAYLIST", 179, 57, "bold 14px Helvetica, sans-serif", "#b7cece");
  text(ctx, "After Hours", 175, 112, "bold 54px Helvetica, sans-serif", "#eff6f5");
  text(ctx, "Low Signal    •    Studio sessions", 180, 141, "17px Helvetica, sans-serif", "#adbec2");
  disc(ctx, 48, 193, 20, "#74dc9d");
  ctx.fillStyle = "#132e22";
  ctx.fillRect(41, 185, 4, 15);
  ctx.fillRect(50, 185, 4, 15);
  text(ctx, "Playing", 82, 199, "bold 16px Helvetica, sans-serif", "#8ddfa9");
  text(ctx, "Popular tracks", 28, 247, "bold 21px Helvetica, sans-serif", "#f2f4f3");
  const songs = ["Late Checkout", "Room Tone", "Parallel Lines", "Quiet Circuit", "First Light"];
  songs.forEach((song, i) => {
    const y = 260 + i * 36;
    if (!i) {
      ctx.fillStyle = "#2d3a40";
      ctx.fillRect(22, y, 690, 33);
    }
    text(ctx, String(i + 1), 37, y + 22, "14px monospace", "#aebdc4");
    sleeve(ctx, 68, y + 3, 26);
    text(ctx, song, 110, y + 23, "bold 16px Helvetica, sans-serif", i ? "#d1d9dc" : "#8ed9ae");
    text(ctx, ["3:42", "4:18", "3:57", "5:08", "3:30"][i], 653, y + 22, "14px monospace", "#acb9bf");
  });
  ctx.fillStyle = "#141d24";
  ctx.fillRect(735, 0, 225, 464);
  text(ctx, "Up next", 752, 42, "bold 19px Helvetica, sans-serif", "#e2ecec");
  songs.slice(1).forEach((song, i) => {
    disc(ctx, 768, 86 + 61 * i, 12, ["#9c7676", "#929c99", "#798e9e", "#aaa082"][i]);
    text(ctx, song, 790, 91 + 61 * i, "15px Helvetica, sans-serif", "#bac9cf");
  });
  ctx.fillStyle = "#222b32";
  ctx.fillRect(0, 463, 960, 77);
  sleeve(ctx, 15, 472, 52);
  text(ctx, songs[0], 83, 495, "bold 16px Helvetica, sans-serif", "#e9eeef");
  text(ctx, "Low Signal", 83, 516, "13px Helvetica, sans-serif", "#a4b6bd");
  text(ctx, "◂◂     Ⅱ     ▸▸", 446, 494, "bold 20px sans-serif", "#f2f6f6");
  ctx.fillStyle = "#596970";
  ctx.fillRect(295, 512, 439, 3);
  ctx.fillStyle = "#83d6a0";
  ctx.fillRect(295, 512, 194, 3);
}

export function drawCodeEditor(ctx: CanvasRenderingContext2D) {
  ctx.fillStyle = "#171d28";
  ctx.fillRect(0, 0, 960, 540);
  ctx.fillStyle = "#242b36";
  ctx.fillRect(0, 0, 960, 33);
  ctx.fillRect(0, 33, 32, 488);
  text(ctx, "File    Edit    Selection    View    Go    Run", 12, 21, "13px Helvetica, sans-serif", "#bbc7d7");
  text(ctx, "studio-web", 740, 21, "13px Helvetica, sans-serif", "#93a7ba");
  ["≡", "⌕", "⑂", "▷"].forEach((symbol, i) => text(ctx, symbol, 7, 65 + 37 * i, "20px sans-serif", "#93a5b9"));
  const files = [
    { name: "sequencer.ts", lines: [
      'import { pulse } from "./clock";', '', 'export function sequence(track) {',
      '  const frames = track.frames;', '  const beats = frames.map(', '    (frame, index) => ({',
      '      time: index * pulse,', '      color: frame.tint,', '      active: frame.visible,',
      '    })', '  );', '', '  return beats.filter(beat =>', '    beat.active', '  );', '}',
      '', 'export const tempo = 120;', 'export const loop = true;',
    ] },
    { name: "workspace.tsx", lines: [
      'import { sequence } from "./sequencer";', 'import { Timeline } from "./timeline";',
      '', 'export function Workspace({ track }) {', '  const beats = sequence(track);', '',
      '  return (', '    <section className="studio">', '      <header>Sessions</header>',
      '      <Timeline', '        frames={beats}', '        tempo={120}', '        loop={true}',
      '      />', '    </section>', '  );', '}', '', 'export default Workspace;',
    ] },
  ];
  files.forEach(({name, lines}, column) => {
    const x = 33 + column * 461;
    ctx.fillStyle = "#303743";
    ctx.fillRect(x, 33, 145, 31);
    text(ctx, name, x + 12, 53, "14px monospace", "#c3d6df");
    ctx.fillStyle = "#404852";
    ctx.fillRect(x, 65, 1, 450);
    lines.forEach((line, i) => {
      const y = 88 + i * 22;
      text(ctx, String(i + 1).padStart(2), x + 9, y, "13px monospace", "#66798c");
      let at = x + 42;
      for (const token of line.split(/("[^"]*"|\b(?:import|from|export|function|const|return|default|true|\d+)\b|[{}()[\]<>])/)) {
        const color = token.startsWith('"') ? "#eac58e" : /^[{}()[\]<>]$/.test(token) ? "#d5b481"
          : /^(import|from|export|function|const|return|default)$/.test(token) ? "#d19dc5"
          : /^(true|\d+)$/.test(token) ? "#a0c1a1" : "#bad5e5";
        text(ctx, token, at, y, "15px monospace", color);
        at += ctx.measureText(token).width;
      }
      ctx.fillStyle = ["#8c7791", "#71959a", "#a0937c"][i % 3];
      ctx.fillRect(x + 418, 75 + i * 3, line.length * 0.72, 1.5);
    });
  });
  ctx.fillStyle = "#294861";
  ctx.fillRect(0, 519, 960, 21);
  text(ctx, "main*    studio-web", 11, 534, "12px monospace", "#d6e5f0");
  text(ctx, "Ln 12, Col 9      TypeScript", 715, 534, "12px monospace", "#d6e5f0");
}

export function drawPhonePlayer(ctx: CanvasRenderingContext2D) {
  ctx.fillStyle = "#1c1922";
  ctx.fillRect(0, 0, 160, 320);
  text(ctx, "NOW PLAYING", 32, 34, "bold 13px sans-serif", "#d5c4cb");
  sleeve(ctx, 16, 63, 128);
  text(ctx, "Late Checkout", 13, 225, "bold 19px sans-serif", "#f8e9eb");
  text(ctx, "Low Signal", 13, 247, "14px sans-serif", "#c1aeb5");
  text(ctx, "◂◂    Ⅱ    ▸▸", 32, 286, "17px sans-serif", "#f8e9eb");
}

export function drawDeskMat(ctx: CanvasRenderingContext2D) {
  ctx.fillStyle = "#242327";
  ctx.fillRect(0, 0, 768, 384);
  ctx.save();
  ctx.scale(1, 0.48);
  for (const x of [215, 553]) {
    const glow = ctx.createRadialGradient(x, 155, 0, x, 155, 225);
    glow.addColorStop(0, "rgba(241,92,51,.84)");
    glow.addColorStop(0.45, "rgba(187,66,40,.54)");
    glow.addColorStop(1, "rgba(159,47,30,0)");
    ctx.fillStyle = glow;
    ctx.fillRect(0, 0, 768, 800);
  }
  ctx.restore();
}
