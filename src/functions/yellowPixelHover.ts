/**
 * The hover effect from the hero on kode24-dagen.no: the area around the
 * cursor turns into yellow pixels. The image is sampled at a very low
 * resolution and every block is painted yellow depending on its brightness and
 * distance to the cursor, so only the blocks show, never a circle. The blocks
 * fade out slowly and leave a trail.
 */

const PIXEL_SIZE = 10; // size of one block in screen px
const RADIUS = 110; // radius of the effect in screen px
const LEVELS = 4; // brightness steps per block
const DECAY = 0.9; // how fast the trail fades (per frame)
const YELLOW = [250, 204, 21];

// stable pseudo random value per block, for a ragged edge
const noise = (x: number, y: number) => {
  const n = Math.sin(x * 127.1 + y * 311.7) * 43758.5453;
  return n - Math.floor(n);
};

/**
 * @param canvas covers `area`, and is drawn at one canvas pixel per block
 * @param area the element the cursor must be inside, usually the parent
 * @param image the picture whose brightness decides which blocks light up
 */
export function startYellowPixelHover(
  canvas: HTMLCanvasElement,
  area: HTMLElement,
  image: HTMLImageElement,
): () => void {
  if (
    window.matchMedia("(prefers-reduced-motion: reduce)").matches ||
    !window.matchMedia("(hover: hover)").matches
  ) {
    return () => {};
  }
  const ctx = canvas.getContext("2d", { willReadFrequently: true });
  if (!ctx) return () => {};

  const target = { x: 0, y: 0 };
  const current = { x: 0, y: 0 };
  let strength = 0;
  let wanted = 0;
  let frameId = 0;
  let running = false;
  let cols = 0;
  let rows = 0;
  let luminance = new Float32Array(0);
  let grid = new Float32Array(0);

  // sample the image as it is shown (object-fit: cover) into one value per block
  const sample = () => {
    const rect = area.getBoundingClientRect();
    cols = Math.max(1, Math.ceil(rect.width / PIXEL_SIZE));
    rows = Math.max(1, Math.ceil(rect.height / PIXEL_SIZE));
    canvas.width = cols;
    canvas.height = rows;
    grid = new Float32Array(cols * rows);
    luminance = new Float32Array(cols * rows);
    if (!image.naturalWidth) return;

    const scale = Math.max(cols / image.naturalWidth, rows / image.naturalHeight);
    const width = image.naturalWidth * scale;
    const height = image.naturalHeight * scale;
    ctx.drawImage(image, (cols - width) / 2, (rows - height) / 2, width, height);
    const data = ctx.getImageData(0, 0, cols, rows).data;
    for (let index = 0; index < cols * rows; index++) {
      luminance[index] =
        (data[index * 4] * 0.3 + data[index * 4 + 1] * 0.59 + data[index * 4 + 2] * 0.11) / 255;
    }
    ctx.clearRect(0, 0, cols, rows);
  };

  const draw = () => {
    strength += (wanted - strength) * 0.12;
    current.x += (target.x - current.x) * 0.2;
    current.y += (target.y - current.y) * 0.2;

    const out = ctx.createImageData(cols, rows);
    const pixels = out.data;
    const radius = RADIUS * (0.6 + 0.4 * strength);
    let any = false;
    for (let y = 0; y < rows; y++) {
      for (let x = 0; x < cols; x++) {
        const index = y * cols + x;
        const dx = (x + 0.5) * PIXEL_SIZE - current.x;
        const dy = (y + 0.5) * PIXEL_SIZE - current.y;
        const fall = 1 - Math.hypot(dx, dy) / radius;
        // brighter parts of the image light up more
        const value = Math.min(1, luminance[index] * 1.6) * (fall + (noise(x, y) - 0.5) * 0.5);
        // keep the brightest value and let it fade, which leaves a trail
        grid[index] = Math.max(grid[index] * DECAY, value > 0 ? Math.min(1, value * strength) : 0);
        if (grid[index] < 0.03) {
          grid[index] = 0;
          continue;
        }
        any = true;
        const alpha = Math.ceil(grid[index] * LEVELS) / LEVELS;
        pixels[index * 4] = YELLOW[0];
        pixels[index * 4 + 1] = YELLOW[1];
        pixels[index * 4 + 2] = YELLOW[2];
        pixels[index * 4 + 3] = Math.round(alpha * 255);
      }
    }
    ctx.putImageData(out, 0, 0);

    // stop drawing when nothing is lit and the cursor is gone
    if (any || wanted) {
      frameId = requestAnimationFrame(draw);
    } else {
      running = false;
    }
  };

  const wake = () => {
    if (running) return;
    running = true;
    frameId = requestAnimationFrame(draw);
  };

  const onMove = (event: MouseEvent) => {
    const rect = area.getBoundingClientRect();
    const inside =
      event.clientX >= rect.left &&
      event.clientX <= rect.right &&
      event.clientY >= rect.top &&
      event.clientY <= rect.bottom;
    if (inside) {
      if (wanted === 0) {
        current.x = event.clientX - rect.left;
        current.y = event.clientY - rect.top;
      }
      target.x = event.clientX - rect.left;
      target.y = event.clientY - rect.top;
      wanted = 1;
      wake();
    } else {
      wanted = 0;
    }
  };
  const onLeave = () => (wanted = 0);

  sample();
  const resizeObserver = new ResizeObserver(sample);
  resizeObserver.observe(area);
  window.addEventListener("mousemove", onMove);
  document.documentElement.addEventListener("mouseleave", onLeave);

  return () => {
    cancelAnimationFrame(frameId);
    resizeObserver.disconnect();
    window.removeEventListener("mousemove", onMove);
    document.documentElement.removeEventListener("mouseleave", onLeave);
  };
}
