// The make-believe waveform and the colour taken from artwork.
import { describe, expect, it } from "vitest";
import { pickColours } from "../src/lib/ambient";
import { waveform } from "../src/lib/waveform";

function pixels(rgb: [number, number, number][], each = 100): Uint8ClampedArray {
  const out: number[] = [];
  for (const [r, g, b] of rgb) for (let i = 0; i < each; i++) out.push(r, g, b, 255);
  return new Uint8ClampedArray(out);
}

describe("waveform", () => {
  it("gives the same shape for the same song, and another for another", () => {
    expect(waveform("track-1", 64)).toEqual(waveform("track-1", 64));
    expect(waveform("track-1", 64)).not.toEqual(waveform("track-2", 64));
  });

  it("has one height per bar, each between a low floor and full height", () => {
    const w = waveform("anything", 96);
    expect(w).toHaveLength(96);
    expect(Math.min(...w)).toBeGreaterThanOrEqual(0.08);
    expect(Math.max(...w)).toBeLessThanOrEqual(1);
  });

  it("rises at the start and falls away at the end", () => {
    const w = waveform("anything", 64);
    const middle = Math.max(...w.slice(10, 50));
    expect(w[0]).toBeLessThan(middle);
    expect(w[63]).toBeLessThan(middle);
  });
});

describe("the colour of the artwork", () => {
  it("is neutral for a grey picture", () => {
    expect(pickColours(pixels([[120, 120, 120], [30, 30, 30]])).ambient).toBe("#3d3d3d");
  });

  it("takes the hue of the most colourful part, darkened for white text", () => {
    // Mostly grey with a strong red part: red wins.
    const c = pickColours(pixels([[128, 128, 128], [128, 128, 128], [200, 30, 30]]));
    const [hue, , light] = c.ambient.match(/\d+/g)!.map(Number);
    expect(hue < 15 || hue > 345).toBe(true);
    expect(light).toBe(30);
    expect(c.deep).toMatch(/11%\)$/);
  });
});
