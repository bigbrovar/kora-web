// The colour of what is playing: taken from the artwork and set on the page
// as --ambient (the colour) and --ambient-deep (a darker shade of it). Now
// Playing fills with them; pages take a soft wash of the colour at the top.
// Artwork comes from our own origin (the LMS proxy), so a canvas may read it.

const NEUTRAL = { ambient: "#3d3d3d", deep: "#161616" };

function hsl(h: number, s: number, l: number): string {
  return `hsl(${Math.round(h)} ${Math.round(s * 100)}% ${Math.round(l * 100)}%)`;
}

/** The picture's most telling colour: pixels are grouped by hue, and the
 *  group with the most colourful pixels wins. A grey picture gives grey.
 *  Always dark enough for white text on top (lightness is fixed). */
export function pickColours(data: Uint8ClampedArray): { ambient: string; deep: string } {
  const groups = Array.from({ length: 12 }, () => ({ weight: 0, x: 0, y: 0, sat: 0 }));
  let pixels = 0;
  for (let i = 0; i < data.length; i += 4) {
    const r = data[i] / 255, g = data[i + 1] / 255, b = data[i + 2] / 255;
    const max = Math.max(r, g, b), min = Math.min(r, g, b);
    const light = (max + min) / 2;
    const d = max - min;
    pixels++;
    if (d < 0.08 || light < 0.08 || light > 0.95) continue;
    const sat = d / (1 - Math.abs(2 * light - 1));
    let hue = max === r ? ((g - b) / d) % 6 : max === g ? (b - r) / d + 2 : (r - g) / d + 4;
    hue = (hue * 60 + 360) % 360;
    const group = groups[Math.floor(hue / 30) % 12];
    const rad = (hue * Math.PI) / 180;
    group.weight += sat;
    group.x += Math.cos(rad) * sat;
    group.y += Math.sin(rad) * sat;
    group.sat += sat * sat;
  }
  const best = groups.reduce((a, b) => (b.weight > a.weight ? b : a));
  // Hardly any colour in the picture: stay neutral.
  if (!pixels || best.weight / pixels < 0.02) return NEUTRAL;
  const hue = ((Math.atan2(best.y, best.x) * 180) / Math.PI + 360) % 360;
  const sat = Math.min(0.55, Math.max(0.25, best.sat / best.weight));
  return { ambient: hsl(hue, sat, 0.3), deep: hsl(hue, sat * 0.9, 0.11) };
}

let current = "";

/** Read the colours of this artwork and set them on the page. An empty
 *  address, or a picture that can't be read, goes back to neutral. */
export function setAmbient(src: string): void {
  if (src === current) return;
  current = src;
  const apply = (c: { ambient: string; deep: string }) => {
    if (src !== current) return;
    const style = document.documentElement.style;
    style.setProperty("--ambient", c.ambient);
    style.setProperty("--ambient-deep", c.deep);
  };
  if (!src) return apply(NEUTRAL);
  const img = new Image();
  img.onload = () => {
    try {
      const canvas = document.createElement("canvas");
      canvas.width = canvas.height = 24;
      const ctx = canvas.getContext("2d", { willReadFrequently: true })!;
      ctx.drawImage(img, 0, 0, 24, 24);
      apply(pickColours(ctx.getImageData(0, 0, 24, 24).data));
    } catch {
      apply(NEUTRAL);
    }
  };
  img.onerror = () => apply(NEUTRAL);
  img.src = src;
}
