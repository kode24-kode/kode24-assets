/**
 * The pixel animations from the login page of tomarchy.kode24.no, ported to
 * plain functions that draw on a canvas. Both return a cleanup function.
 */

// 4x4 Bayer matrix, used for the dithered edges of the glow
const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5].map(
  (value) => (value + 0.5) / 16,
);

const clamp01 = (value: number) => Math.min(1, Math.max(0, value));
const prefersReducedMotion = () =>
  window.matchMedia("(prefers-reduced-motion: reduce)").matches;

/** Only animate while the canvas is on screen */
function watchVisibility(canvas: HTMLCanvasElement, onChange: (v: boolean) => void) {
  if (typeof IntersectionObserver === "undefined") return () => {};
  const observer = new IntersectionObserver(([entry]) =>
    onChange(entry.isIntersecting),
  );
  observer.observe(canvas);
  return () => observer.disconnect();
}

/* ------------------------------------------------------------------ */
/* Pixel field: glowing noise, grass towers at the bottom, fireworks   */
/* ------------------------------------------------------------------ */

const GLOW = ["#0a1a10", "#123a22", "#5c1a22", "#b8243a"];
const GLOW_HOT = ["#e20342", "#ffd21f", "#ff7f41"];
const SPARKS = ["#e20342", "#ffd21f", "#ff7f41", "#fff3a0"];
const TOWER_COLORS = [
  ["#0f3a22", "#14502c"],
  ["#1b6b3e", "#2fa35b"],
];
const TOWER_TOP = "#e20342";
const TOWER_BASE = "#7a1226";
const BURST_SECONDS = 1.1;

interface Tower {
  x: number;
  tiers: number;
  layer: number;
  phase: number;
}
interface Spark {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  color: string;
}

// stable pseudo random number from a seed
const hash = (seed: number) => {
  const value = Math.sin(seed * 127.1 + 311.7) * 43758.5453;
  return value - Math.floor(value);
};

/**
 * @param cell size of one pixel in screen pixels
 * @param towerSpacing distance in cells between towers, for the back and front layer
 */
export function startPixelField(
  canvas: HTMLCanvasElement,
  cell = 8,
  towerSpacing: [number, number] = [6, 9],
): () => void {
  const ctx = canvas.getContext("2d");
  if (!ctx) return () => {};
  const reduced = prefersReducedMotion();

  let cols = 0;
  let rows = 0;
  let frameId = 0;
  let lastFrame = 0;
  let visible = true;
  const pointer = { x: -1000, y: -1000 };
  let sparks: Spark[] = [];
  let towers: Tower[] = [];
  const firework = { x: 0, y: 0 };
  let nextBurst = 4;
  let burst: { x: number; y: number; t0: number } | null = null;

  const buildTowers = () => {
    towers = [];
    [0, 1].forEach((layer) => {
      const spacing = towerSpacing[layer];
      const count = Math.ceil(cols / spacing) + 1;
      for (let index = 0; index < count; index++) {
        const x = Math.round(index * spacing + (hash(index + layer * 50) - 0.5) * 3);
        // taller towards the edges, lower in the middle where the content is
        const height =
          (0.3 + 0.7 * Math.abs((x / cols) * 2 - 1) ** 1.3) *
          (0.55 + 0.45 * hash(index * 3 + layer * 9));
        towers.push({
          x,
          tiers: Math.max(2, Math.min(4, Math.round(1.6 + height * 2.6))),
          layer,
          phase: hash(index * 7 + layer) * 6.28,
        });
      }
    });
  };

  const resize = () => {
    const rect = canvas.parentElement?.getBoundingClientRect();
    canvas.width = Math.ceil(rect?.width ?? window.innerWidth);
    canvas.height = Math.ceil(rect?.height ?? window.innerHeight);
    cols = Math.ceil(canvas.width / cell);
    rows = Math.ceil(canvas.height / cell);
    buildTowers();
    // resizing clears the canvas, and a static canvas has no loop to redraw it
    if (reduced) render(0);
  };

  // darker in the middle so text on top stays readable
  const vignette = (x: number, y: number) => {
    const dx = (x - cols / 2) / (cols / 2);
    const dy = (y - rows * 0.42) / (rows * 0.55);
    return 0.03 + 0.97 * clamp01((Math.hypot(dx, dy) - 0.4) / 0.55) ** 1.3;
  };

  const pixel = (x: number, y: number, color: string) => {
    ctx.fillStyle = color;
    ctx.fillRect(x * cell, y * cell, cell - 1, cell - 1);
  };

  const spawnSparks = (x: number, y: number, count: number, speed: number, lift: number) => {
    for (let index = 0; index < count; index++) {
      const angle = Math.random() * Math.PI * 2;
      const force = 2 + Math.random() * speed;
      sparks.push({
        x,
        y,
        vx: Math.cos(angle) * force,
        vy: Math.sin(angle) * force - lift,
        life: 0.6 + Math.random() * 0.6,
        color: SPARKS[Math.floor(Math.random() * SPARKS.length)],
      });
    }
  };

  const updateFirework = (t: number) => {
    firework.x = cols / 2 + cols * 0.42 * Math.sin(t * 0.23 + 1);
    firework.y = rows * 0.45 + rows * 0.3 * Math.sin(t * 0.31) * Math.cos(t * 0.11);
    if (t >= nextBurst) {
      burst = { x: firework.x, y: firework.y, t0: t };
      nextBurst = t + 5 + Math.random() * 6;
      spawnSparks(firework.x * cell, firework.y * cell, 50, 8, 1.5);
    }
    if (burst && t - burst.t0 > BURST_SECONDS) burst = null;
  };

  const drawField = (t: number) => {
    const px = pointer.x / cell;
    const py = pointer.y / cell;
    const ring = burst ? (t - burst.t0) / BURST_SECONDS : 0;
    for (let y = 0; y < rows; y++) {
      const strength = 0.3 + 0.2 * (y / rows) ** 2;
      for (let x = 0; x < cols; x++) {
        const wave =
          (Math.sin(x * 0.11 + t * 0.6) +
            Math.sin(y * 0.14 - t * 0.45) +
            Math.sin((x + y) * 0.06 + t * 0.3) +
            3) /
          6;
        const near = Math.max(
          Math.max(0, 1 - Math.hypot(x - px, y - py) / 9),
          Math.max(0, 1 - Math.hypot(x - firework.x, y - firework.y) / 11),
        );
        let shock = 0;
        if (burst) {
          const distance = Math.hypot(x - burst.x, y - burst.y);
          shock = Math.max(0, 1 - Math.abs(distance - ring * 34) / 2.2) * (1 - ring);
        }
        const lit = Math.max(near, shock);
        const level =
          (Math.max(0, wave * strength * vignette(x, y) * 1.1 - 0.12) + lit * 0.9) *
          (GLOW.length - 0.4);
        const floor = Math.floor(level);
        const step = floor + (level - floor > BAYER[(y % 4) * 4 + (x % 4)] ? 1 : 0);
        if (step <= 0) continue;
        pixel(
          x,
          y,
          lit > 0.55 && step >= GLOW.length
            ? GLOW_HOT[(x + y) % GLOW_HOT.length]
            : GLOW[Math.min(step, GLOW.length - 1)],
        );
      }
    }
  };

  const drawTowers = (t: number) => {
    const sway = Math.sin(t * 0.7) + 0.5 * Math.sin(t * 1.9 + 1);
    for (const tower of towers) {
      const height = tower.tiers * 3;
      pixel(tower.x, rows - 1, TOWER_BASE);
      for (let step = 0; step < height; step++) {
        const fromTop = height - 1 - step;
        const tier = Math.floor(step / 3);
        const width = tier + (step % 3 === 2 ? 1 : 0);
        const bend =
          (fromTop / height) ** 1.5 *
          (sway * 1.1 + Math.sin(t * 3 + tower.phase + fromTop * 0.45) * 0.5) *
          1.2;
        const offset = Math.round(bend);
        const y = rows - 2 - fromTop;
        const colors = TOWER_COLORS[tower.layer];
        for (let dx = -width; dx <= width; dx++) {
          const blink =
            Math.abs(dx) === width &&
            step % 3 === 2 &&
            (Math.floor(t * 1.5 + tower.phase * 3 + dx) + step) % 3 === 0;
          pixel(tower.x + dx + offset, y, step === 0 || blink ? TOWER_TOP : colors[tier % 2]);
        }
      }
    }
  };

  const drawSparks = () => {
    sparks = sparks.filter((spark) => spark.life > 0);
    for (const spark of sparks) {
      spark.x += spark.vx;
      spark.y += spark.vy;
      spark.vx *= 0.94;
      spark.vy = spark.vy * 0.94 + 0.12;
      spark.life -= 0.03;
      ctx.fillStyle = spark.color;
      ctx.globalAlpha = Math.min(1, spark.life * 1.5);
      ctx.fillRect(
        Math.round(spark.x / cell) * cell,
        Math.round(spark.y / cell) * cell,
        cell - 1,
        cell - 1,
      );
    }
    ctx.globalAlpha = 1;
  };

  const render = (ms: number) => {
    const t = ms / 1000;
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    if (!reduced) updateFirework(t);
    drawField(t);
    drawTowers(t);
    drawSparks();
  };

  const loop = (ms: number) => {
    if (visible && (sparks.length || ms - lastFrame > 50)) {
      render(ms);
      lastFrame = ms;
    }
    frameId = requestAnimationFrame(loop);
  };

  const onMove = (event: MouseEvent) => {
    const rect = canvas.getBoundingClientRect();
    pointer.x = event.clientX - rect.left;
    pointer.y = event.clientY - rect.top;
  };

  // click: sparks fly from the pointer
  const onDown = (event: PointerEvent) => {
    const rect = canvas.getBoundingClientRect();
    const x = event.clientX - rect.left;
    const y = event.clientY - rect.top;
    if (x < 0 || x > rect.width || y < 0 || y > rect.height) return;
    spawnSparks(x, y, 40, 9, 2);
  };

  resize();
  const resizeObserver = new ResizeObserver(resize);
  if (canvas.parentElement) resizeObserver.observe(canvas.parentElement);
  const stopWatching = watchVisibility(canvas, (value) => (visible = value));

  if (reduced) {
    render(0);
  } else {
    window.addEventListener("mousemove", onMove);
    window.addEventListener("pointerdown", onDown);
    frameId = requestAnimationFrame(loop);
  }

  return () => {
    cancelAnimationFrame(frameId);
    resizeObserver.disconnect();
    stopWatching();
    window.removeEventListener("mousemove", onMove);
    window.removeEventListener("pointerdown", onDown);
  };
}

/* ------------------------------------------------------------------ */
/* Pixel logo: the TOMARCHY block letters as shimmering pixels         */
/* ------------------------------------------------------------------ */

const LOGO_ART = [
  "▀█████████▀  ▄██████▄     ▄▄▄▄███▄▄▄▄      ▄████████    ▄████████  ▄████████    ▄█    █▄    ▄██   ▄",
  "   ▀███▀    ███    ███  ▄██▀▀▀███▀▀▀██▄   ███    ███   ███    ███ ███    ███   ███    ███   ███   ██▄",
  "    ███     ███    ███  ███   ███   ███   ███    ███   ███    ███ ███    █▀    ███    ███   ███▄▄▄███",
  "    ███     ███    ███  ███   ███   ███   ███    ███  ▄███▄▄▄▄██▀ ███         ▄███▄▄▄▄███▄▄ ▀▀▀▀▀▀███",
  "    ███     ███    ███  ███   ███   ███ ▀███████████ ▀▀███▀▀▀▀▀   ███        ▀▀███▀▀▀▀███▀  ▄██   ███",
  "    ███     ███    ███  ███   ███   ███   ███    ███ ▀███████████ ███    █▄    ███    ███   ███   ███",
  "    ███     ███    ███  ███   ███   ███   ███    ███   ███    ███ ███    ███   ███    ███   ███   ███",
  "  ▀█████▀    ▀██████▀    ▀█   ███   █▀    ███    █▀    ███    ███ ████████▀    ███    █▀     ▀█████▀",
  "                                                       ███    ███",
];

// every character is two pixels tall: the upper and the lower half
const LOGO_ROWS = LOGO_ART.length * 2;
const LOGO_COLS = Math.max(...LOGO_ART.map((line) => line.length));
const LOGO_GRID = Array.from({ length: LOGO_ROWS }, () =>
  Array<boolean>(LOGO_COLS).fill(false),
);
LOGO_ART.forEach((line, row) => {
  [...line].forEach((char, col) => {
    if (char === " ") return;
    const upper = char === "█" || char === "▀";
    const lower = char === "█" || char === "▄";
    const other = !upper && !lower;
    LOGO_GRID[row * 2][col] = upper || other;
    LOGO_GRID[row * 2 + 1][col] = lower || other;
  });
});

const LOGO_COLORS = ["#123a22", "#2fa35b", "#b8f0c8", "#ffd21f"];
const LOGO_HOT = ["#e20342", "#ff7f41"];
const LOGO_REVEAL_SECONDS = 1.6;

export function startPixelLogo(canvas: HTMLCanvasElement): () => void {
  const ctx = canvas.getContext("2d");
  if (!ctx) return () => {};
  const reduced = prefersReducedMotion();

  let size = 3;
  let frameId = 0;
  let lastFrame = 0;
  let visible = true;
  const start = performance.now();
  const pointer = { x: -1000, y: -1000 };

  const resize = () => {
    const width = canvas.parentElement?.clientWidth ?? window.innerWidth;
    size = Math.max(2, Math.min(10, Math.floor(width / LOGO_COLS)));
    canvas.width = LOGO_COLS * size;
    canvas.height = LOGO_ROWS * size;
    if (reduced) render(performance.now());
  };

  const render = (ms: number) => {
    const t = ms / 1000;
    // the letters wipe in from the left
    const reveal = reduced ? 1 : (ms - start) / 1000 / LOGO_REVEAL_SECONDS;
    const rect = canvas.getBoundingClientRect();
    const px = (pointer.x - rect.left) / size;
    const py = (pointer.y - rect.top) / size;
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    for (let y = 0; y < LOGO_ROWS; y++) {
      for (let x = 0; x < LOGO_COLS; x++) {
        if (!LOGO_GRID[y][x]) continue;
        const bayer = BAYER[(y % 4) * 4 + (x % 4)];
        if (reveal * 1.3 - x / LOGO_COLS < bayer * 0.3) continue;
        const wave = (Math.sin(x * 0.12 - t * 1.4) + Math.sin(y * 0.5 + t * 0.9) + 2) / 4;
        const near = Math.max(0, 1 - Math.hypot(x - px, (y - py) * 1.6) / 14);
        const level = Math.min(0.99, wave * 0.75 + near * 0.7 + (y / LOGO_ROWS) * 0.2);
        const base = Math.floor(level * (LOGO_COLORS.length - 1));
        const fraction = level * (LOGO_COLORS.length - 1) - base;
        const step = base + (fraction > bayer ? 1 : 0);
        ctx.fillStyle =
          near > 0.5 && (x + y) % 3 === 0
            ? LOGO_HOT[(x + y) % LOGO_HOT.length]
            : LOGO_COLORS[Math.min(step, LOGO_COLORS.length - 1)];
        ctx.fillRect(x * size, y * size, size, size);
      }
    }
  };

  const loop = (ms: number) => {
    if (visible && ms - lastFrame > 50) {
      render(ms);
      lastFrame = ms;
    }
    frameId = requestAnimationFrame(loop);
  };

  const onMove = (event: MouseEvent) => {
    pointer.x = event.clientX;
    pointer.y = event.clientY;
  };

  resize();
  window.addEventListener("resize", resize);
  const stopWatching = watchVisibility(canvas, (value) => (visible = value));

  if (reduced) {
    render(performance.now());
  } else {
    window.addEventListener("mousemove", onMove);
    frameId = requestAnimationFrame(loop);
  }

  return () => {
    cancelAnimationFrame(frameId);
    stopWatching();
    window.removeEventListener("resize", resize);
    window.removeEventListener("mousemove", onMove);
  };
}
