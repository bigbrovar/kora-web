// Layout maths for a virtualised grid or list: which rows are on screen,
// where each item goes. Pure, so it can be tested without a browser.

export interface GridLayout {
  columns: number;
  /** Width of one column (an album cover's width in the grid). */
  columnWidth: number;
  /** Height of one row, without the gap. */
  rowHeight: number;
  gap: number;
  rows: number;
  /** Total height of the whole grid. */
  height: number;
}

export function gridLayout(
  width: number,
  count: number,
  opts: { list: boolean; minColumn: number; gap: number; textHeight: number; listRow: number },
): GridLayout {
  if (opts.list) {
    const rows = Math.max(0, count);
    return { columns: 1, columnWidth: width, rowHeight: opts.listRow, gap: 0, rows, height: rows * opts.listRow };
  }
  const gap = opts.gap;
  const columns = Math.max(2, Math.floor((width + gap) / (opts.minColumn + gap)));
  const columnWidth = Math.max(0, (width - gap * (columns - 1)) / columns);
  const rowHeight = Math.round(columnWidth + opts.textHeight);
  const rows = Math.ceil(Math.max(0, count) / columns);
  const height = rows ? rows * rowHeight + (rows - 1) * gap : 0;
  return { columns, columnWidth, rowHeight, gap, rows, height };
}

/** Rows to draw: those in view plus a few above and below. Returns the
 *  first and last item index (inclusive), or null when nothing shows. */
export function visibleRange(
  layout: GridLayout,
  count: number,
  scrollTop: number,
  viewHeight: number,
  overscanRows = 3,
): { first: number; last: number } | null {
  if (!count || !layout.rows) return null;
  const stride = layout.rowHeight + layout.gap;
  const firstRow = Math.max(0, Math.floor(scrollTop / stride) - overscanRows);
  const lastRow = Math.min(layout.rows - 1, Math.ceil((scrollTop + viewHeight) / stride) + overscanRows);
  if (lastRow < firstRow) return null;
  return { first: firstRow * layout.columns, last: Math.min(count - 1, (lastRow + 1) * layout.columns - 1) };
}

/** Where item index goes, in px from the grid's top-left corner. */
export function position(layout: GridLayout, index: number): { x: number; y: number } {
  const row = Math.floor(index / layout.columns);
  const col = index % layout.columns;
  return { x: col * (layout.columnWidth + layout.gap), y: row * (layout.rowHeight + layout.gap) };
}
