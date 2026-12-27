import type { PlacedBlock, PrintFormatId, ScreenTemplate } from '../types';
import { PRINT_FORMATS } from '../data/themes';
import { referenceLayout } from '../data/presets';
import { findBestFitSpot, hasCollisionWithOthers, hasOverlappingBlocks, reflowBlocksWithoutOverlap } from './emptyCellFiller';

export function makeId(prefix: string) {
  return prefix + '-' + crypto.getRandomValues(new Uint32Array(4)).join('-');
}

export function withBlocks(template: ScreenTemplate, blocks: PlacedBlock[], rows = template.rows) {
  // Moving a card must not remove illustrations elsewhere on the sheet.
  const fillers = template.fillers.filter(f => f.y + f.h <= rows && !hasCollisionWithOthers(blocks, f));
  return { ...template, blocks, rows, fillers, sealed: false };
}

export function copySheet(sheet: ScreenTemplate) {
  // Instance IDs are local to a sheet and link it to its alternate print layouts.
  return { ...structuredClone(sheet), id: makeId('sheet'), name: sheet.name + ' (копия)', updatedAt: Date.now() };
}

export function transferBlock(templates: ScreenTemplate[], source: ScreenTemplate, block: PlacedBlock,
  target: ScreenTemplate, move: boolean) {
  if (move && (block.locked || target === source)) return null;
  const collapsed = target.mode === 'digital' && block.collapsed;
  const spot = findBestFitSpot(target.cols, target.rows, target.blocks, block.w, collapsed ? 1 : block.h);
  if (!spot) return null;
  const { x, y, w, h } = spot;
  const placed = {
    ...block, x, y, w, h: collapsed ? block.h : h, collapsed, scrollExpanded: 0,
    instanceId: makeId('blk'), locked: false,
  };
  const terms = [...(target.glossary ?? [])];
  for (const entry of source.glossary ?? []) {
    if (!terms.some(t => t.id === entry.id)) terms.push(entry);
  }
  if (terms.length > 250) return null;
  return templates.map(t => {
    if (t.id === target.id) {
      return { ...withBlocks(t, [...t.blocks, placed]), glossary: terms, updatedAt: Date.now() };
    }
    if (!move || t.id !== source.id) return t;
    return { ...withBlocks(t, t.blocks.filter(b => b.instanceId !== block.instanceId)), updatedAt: Date.now() };
  });
}

// Move to empty space or exchange the two occupied rectangles. Keep notes and backs with their owners.
export function dropBlocks(blocks: PlacedBlock[], id: string, x: number, y: number) {
  const block = blocks.find(b => b.instanceId === id);
  if (!block || block.locked) return null;
  const rect = { x, y, w: block.w, h: block.collapsed ? 1 : block.h };
  const hits = blocks.filter(b => b !== block && hasCollisionWithOthers([b], rect));
  const other = hits[0];
  if (hits.length > 1 || other?.locked) return null;
  if (other && (block.collapsed || other.collapsed) && rect.h !== (other.collapsed ? 1 : other.h)) return null;
  const place = (b: PlacedBlock, slot: PlacedBlock) => ({
    ...b, x: slot.x, y: slot.y, w: slot.w, h: b.collapsed ? b.h : slot.collapsed ? 1 : slot.h, scrollExpanded: 0,
  });
  const result = blocks.map(b => b === block
    ? other ? place(b, other) : { ...b, x, y, scrollExpanded: 0 }
    : b === other ? place(b, block) : b);
  return { blocks: result, swap: other };
}

export function validGridSize({ cols, rows }: { cols: number; rows: number }) {
  return [cols, rows].every(n => Number.isInteger(n) && n > 0 && n <= 512) && cols * rows <= 8192;
}

export function changeGrid(sheet: ScreenTemplate, cols: number, rows: number) {
  if (!validGridSize({ cols, rows })) return null;
  if (sheet.blocks.some(b => b.x + b.w > cols || b.y + (b.collapsed ? 1 : b.h) > rows) ||
      sheet.fillers.some(f => f.x + f.w > cols || f.y + f.h > rows)) return null;
  return { ...sheet, cols, rows, minRows: rows };
}

export function printLayout(sheet: ScreenTemplate, format: PrintFormatId, tidy = false): ScreenTemplate {
  const preset = PRINT_FORMATS[format];
  const layouts = { ...sheet.layoutsByFormat };
  const grids = { ...sheet.gridsByFormat };
  if (sheet.minRows) grids[sheet.printFormat] = { cols: sheet.cols, rows: sheet.rows };
  else delete grids[sheet.printFormat];
  // Only cache positions. Notes, art and styles always come from the current sheet.
  layouts[sheet.printFormat] = sheet.blocks.map(({ instanceId, ruleId, x, y, w, h }) =>
    ({ instanceId, ruleId, x, y, w, h }));
  const grid = grids[format];
  const { cols, rows } = grid ?? preset;
  const saved = !tidy && layouts[format];
  const slots = new Map((saved || (!grid && referenceLayout(sheet.blocks, format)) || [])
    .map(b => [b.instanceId, b]));
  const blocks = sheet.blocks.map(b => {
    const slot = slots.get(b.instanceId);
    return slot ? { ...b, x: slot.x, y: slot.y, w: slot.w, h: slot.h } : b;
  });
  const canRestore = blocks.every(b => slots.has(b.instanceId)) && !hasOverlappingBlocks(blocks);
  const packed = canRestore
    ? { blocks, rows: blocks.reduce((max, b) => Math.max(max, b.y + b.h), rows) }
    : reflowBlocksWithoutOverlap(blocks, cols, rows, preset.heightMm > preset.widthMm);
  const paper = sheet.paper;
  return {
    ...sheet, ...packed, cols, minRows: grid?.rows, printFormat: format,
    paper: !paper || tidy ? paper : { ...paper, width: preset.widthMm, height: preset.heightMm,
      margin: Math.min(paper.margin, (Math.min(preset.widthMm, preset.heightMm) - 20) / 2) },
    layoutsByFormat: layouts, gridsByFormat: grids, fillers: [], sealed: false,
  };
}

export function reorderSheets(templates: ScreenTemplate[], from: string, to: string) {
  const source = templates.find(t => t.id === from);
  if (!source || from === to) return templates;
  const group = templates.filter(t => t.mode === source.mode);
  const index = group.findIndex(t => t.id === to);
  if (index < 0) return templates;
  group.splice(group.indexOf(source), 1);
  group.splice(index, 0, source);
  let i = 0;
  return templates.map(t => t.mode === source.mode ? group[i++] : t);
}
