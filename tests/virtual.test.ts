import { describe, expect, it } from "vitest";
import { gridLayout, position, visibleRange } from "../src/lib/virtual";

const GRID = { list: false, minColumn: 168, gap: 22, textHeight: 56, listRow: 64 };

describe("virtual grid layout", () => {
  it("fits as many columns as the minimum width allows, at least two", () => {
    expect(gridLayout(1100, 100, GRID).columns).toBe(5);
    expect(gridLayout(300, 100, GRID).columns).toBe(2);
    const l = gridLayout(1100, 100, GRID);
    expect(l.columnWidth * l.columns + l.gap * (l.columns - 1)).toBeCloseTo(1100);
    expect(l.rowHeight).toBe(Math.round(l.columnWidth + 56));
  });

  it("sizes the whole grid for every album, loaded or not", () => {
    const l = gridLayout(1100, 5000, GRID);
    expect(l.rows).toBe(1000);
    expect(l.height).toBe(1000 * l.rowHeight + 999 * 22);
  });

  it("draws only the rows in view, plus a few either side", () => {
    const l = gridLayout(1100, 5000, GRID);
    const stride = l.rowHeight + l.gap;
    const r = visibleRange(l, 5000, stride * 100, 800, 2)!;
    expect(r.first).toBe(98 * 5);
    expect(r.last - r.first + 1).toBeLessThan(15 * 5);
    expect(visibleRange(l, 5000, 0, 800, 2)!.first).toBe(0);
    expect(visibleRange(l, 5000, l.height, 800, 2)!.last).toBe(4999);
  });

  it("places items left to right, then down", () => {
    const l = gridLayout(1100, 50, GRID);
    expect(position(l, 0)).toEqual({ x: 0, y: 0 });
    expect(position(l, 6).x).toBeCloseTo(l.columnWidth + 22);
    expect(position(l, 6).y).toBe(l.rowHeight + 22);
  });

  it("lays out a list as one column of fixed rows", () => {
    const l = gridLayout(900, 30, { ...GRID, list: true });
    expect([l.columns, l.rowHeight, l.height]).toEqual([1, 64, 30 * 64]);
    expect(position(l, 3)).toEqual({ x: 0, y: 192 });
  });

  it("shows nothing for an empty library", () => {
    expect(visibleRange(gridLayout(900, 0, GRID), 0, 0, 800)).toBeNull();
  });
});
