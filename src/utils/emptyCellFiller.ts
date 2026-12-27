import { ArtAspectKey, EmptyCellFiller, PlacedBlock } from '../types';

export interface SketchArtItem {
  id: string;
  src: string;
  label: string;
  orientation: 'square' | 'wide' | 'tall';
  style: 'color' | 'bw';
}

export interface RuneCatalogItem {
  id: string;
  label: string;
}

export const ALL_SKETCH_CATALOG: SketchArtItem[] = [
  // === 12 АКВАРЕЛЬНЫХ СКЕТЧЕЙ ===
  { id: 'd20', src: './art/sketch-1x1-d20.webp', label: 'Двадцатигранник и компас', orientation: 'square', style: 'color' },
  { id: 'lantern', src: './art/sketch-1x1-lantern.webp', label: 'Фонарь, свиток и ключ', orientation: 'square', style: 'color' },
  { id: 'mimic', src: './art/sketch-1x1-mimic.webp', label: 'Сундук сокровищ и зелье', orientation: 'square', style: 'color' },
  { id: 'spellbook', src: './art/sketch-1x1-spellbook.webp', label: 'Древний гримуар и свеча', orientation: 'square', style: 'color' },
  { id: 'compass', src: './art/sketch-2x2-compass.webp', label: 'Роза ветров картографа', orientation: 'square', style: 'color' },
  { id: 'gate', src: './art/sketch-2x2-gate.webp', label: 'Врата подземелья', orientation: 'square', style: 'color' },
  { id: 'weapons', src: './art/sketch-2x1-weapons.webp', label: 'Арсенал оружия', orientation: 'wide', style: 'color' },
  { id: 'dragon', src: './art/sketch-2x1-dragon.webp', label: 'Дракон над горами', orientation: 'wide', style: 'color' },
  { id: 'tavern', src: './art/sketch-2x1-tavern.webp', label: 'Стол в таверне', orientation: 'wide', style: 'color' },
  { id: 'quiver', src: './art/sketch-1x2-quiver.webp', label: 'Колчан, кинжал и верёвка', orientation: 'tall', style: 'color' },
  { id: 'tower', src: './art/sketch-1x2-tower.webp', label: 'Башня мага под луной', orientation: 'tall', style: 'color' },
  { id: 'shield', src: './art/sketch-1x2-shield.webp', label: 'Рыцарский щит и клинок', orientation: 'tall', style: 'color' },

  // === 15 ЧЁРНО-БЕЛЫХ ГРАВЮР / ТУШЕВЫХ АРТОВ ===
  { id: 'bw-skull', src: './art/bw-1x1-skull.webp', label: 'Череп со свечой и мотыльком', orientation: 'square', style: 'bw' },
  { id: 'bw-potions', src: './art/bw-1x1-potions.webp', label: 'Склянки алхимика и травы', orientation: 'square', style: 'bw' },
  { id: 'bw-raven', src: './art/bw-1x1-raven.webp', label: 'Ворон с ключом', orientation: 'square', style: 'bw' },
  { id: 'bw-d20', src: './art/bw-1x1-d20.webp', label: 'Пламенный к20 (гравюра)', orientation: 'square', style: 'bw' },
  { id: 'bw-chest', src: './art/bw-1x1-chest.webp', label: 'Сундук в цепях', orientation: 'square', style: 'bw' },
  { id: 'bw-dragon', src: './art/bw-2x2-dragon.webp', label: 'Герб дракона и меча', orientation: 'square', style: 'bw' },
  { id: 'bw-astrolabe', src: './art/bw-2x2-astrolabe.svg', label: 'Астролябия (гравюра)', orientation: 'square', style: 'bw' },
  { id: 'bw-keep', src: './art/bw-2x1-keep.webp', label: 'Горная цитадель', orientation: 'wide', style: 'bw' },
  { id: 'bw-camp', src: './art/bw-2x1-camp.webp', label: 'Привал у костра', orientation: 'wide', style: 'bw' },
  { id: 'bw-leviathan', src: './art/bw-2x1-leviathan.webp', label: 'Морской змей и каравелла', orientation: 'wide', style: 'bw' },
  { id: 'bw-armory', src: './art/bw-2x1-armory.webp', label: 'Оружейная стойка (тушь)', orientation: 'wide', style: 'bw' },
  { id: 'bw-dungeon', src: './art/bw-2x1-dungeon.svg', label: 'Свиток карты подземелья', orientation: 'wide', style: 'bw' },
  { id: 'bw-knight', src: './art/bw-1x2-knight.webp', label: 'Статуя рыцаря в плюще', orientation: 'tall', style: 'bw' },
  { id: 'bw-staff', src: './art/bw-1x2-staff.webp', label: 'Посох мага и сова', orientation: 'tall', style: 'bw' },
  { id: 'bw-brazier', src: './art/bw-1x2-brazier.webp', label: 'Кованый фонарь на цепи', orientation: 'tall', style: 'bw' },
];

export const ALL_RUNE_CATALOG: RuneCatalogItem[] = [
  { id: 'd20-sigil', label: 'Руна к20' },
  { id: 'compass-star', label: 'Звезда странника' },
  { id: 'twin-blades', label: 'Скрещённые клинки' },
  { id: 'dragon-crest', label: 'Драконий герб' },
  { id: 'warden-shield', label: 'Щит Стража' },
  { id: 'lantern-key', label: 'Светоч и ключ' },
  { id: 'arcane-eye', label: 'Око Арканы' },
  { id: 'elder-scroll', label: 'Древний свиток' },
];

export interface ArtVariantTemplate {
  runeId: string;
  sketchSrc: string;
  label: string;
}

export const ART_VARIANTS_BY_ASPECT: Record<ArtAspectKey, ArtVariantTemplate[]> = {
  '1x1': [
    { runeId: 'd20-sigil', sketchSrc: './art/sketch-1x1-d20.webp', label: 'Двадцатигранник и компас' },
    { runeId: 'lantern-key', sketchSrc: './art/sketch-1x1-lantern.webp', label: 'Фонарь, свиток и ключ' },
    { runeId: 'arcane-eye', sketchSrc: './art/bw-1x1-raven.webp', label: 'Ворон с ключом' },
    { runeId: 'warden-shield', sketchSrc: './art/sketch-1x1-mimic.webp', label: 'Сундук сокровищ и зелье' },
    { runeId: 'd20-sigil', sketchSrc: './art/bw-1x1-skull.webp', label: 'Череп со свечой и мотыльком' },
  ],
  '2x1': [
    { runeId: 'twin-blades', sketchSrc: './art/sketch-2x1-weapons.webp', label: 'Арсенал оружия' },
    { runeId: 'dragon-crest', sketchSrc: './art/sketch-2x1-dragon.webp', label: 'Дракон над горами' },
    { runeId: 'elder-scroll', sketchSrc: './art/sketch-2x1-tavern.webp', label: 'Стол в таверне' },
    { runeId: 'twin-blades', sketchSrc: './art/bw-2x1-keep.webp', label: 'Горная цитадель' },
    { runeId: 'elder-scroll', sketchSrc: './art/bw-2x1-camp.webp', label: 'Привал у костра' },
  ],
  '3x1': [
    { runeId: 'dragon-crest', sketchSrc: './art/sketch-2x1-dragon.webp', label: 'Дракон над горами' },
    { runeId: 'twin-blades', sketchSrc: './art/bw-2x1-armory.webp', label: 'Оружейная стойка (тушь)' },
    { runeId: 'elder-scroll', sketchSrc: './art/bw-2x1-leviathan.webp', label: 'Морской змей и каравелла' },
  ],
  '1x2': [
    { runeId: 'warden-shield', sketchSrc: './art/sketch-1x2-quiver.webp', label: 'Колчан, кинжал и верёвка' },
    { runeId: 'arcane-eye', sketchSrc: './art/sketch-1x2-tower.webp', label: 'Башня мага под луной' },
    { runeId: 'twin-blades', sketchSrc: './art/sketch-1x2-shield.webp', label: 'Рыцарский щит и клинок' },
    { runeId: 'warden-shield', sketchSrc: './art/bw-1x2-knight.webp', label: 'Статуя рыцаря в плюще' },
    { runeId: 'arcane-eye', sketchSrc: './art/bw-1x2-staff.webp', label: 'Посох мага и сова' },
  ],
  '1x3': [
    { runeId: 'warden-shield', sketchSrc: './art/bw-1x2-knight.webp', label: 'Статуя рыцаря в плюще' },
    { runeId: 'twin-blades', sketchSrc: './art/sketch-1x2-shield.webp', label: 'Рыцарский щит и клинок' },
    { runeId: 'lantern-key', sketchSrc: './art/bw-1x2-brazier.webp', label: 'Кованый фонарь на цепи' },
  ],
  '2x2': [
    { runeId: 'compass-star', sketchSrc: './art/sketch-2x2-compass.webp', label: 'Роза ветров картографа' },
    { runeId: 'arcane-eye', sketchSrc: './art/sketch-2x2-gate.webp', label: 'Врата подземелья' },
    { runeId: 'dragon-crest', sketchSrc: './art/bw-2x2-dragon.webp', label: 'Герб дракона и меча' },
    { runeId: 'compass-star', sketchSrc: './art/bw-2x2-astrolabe.svg', label: 'Астролябия (гравюра)' },
  ],
  '3x2': [
    { runeId: 'dragon-crest', sketchSrc: './art/sketch-2x1-dragon.webp', label: 'Дракон над горами' },
    { runeId: 'twin-blades', sketchSrc: './art/bw-2x1-dungeon.svg', label: 'Свиток карты подземелья' },
    { runeId: 'compass-star', sketchSrc: './art/sketch-2x2-gate.webp', label: 'Врата подземелья' },
  ],
  '2x3': [
    { runeId: 'warden-shield', sketchSrc: './art/sketch-1x2-shield.webp', label: 'Рыцарский щит и клинок' },
    { runeId: 'arcane-eye', sketchSrc: './art/bw-1x2-staff.webp', label: 'Посох мага и сова' },
    { runeId: 'compass-star', sketchSrc: './art/bw-2x2-dragon.webp', label: 'Герб дракона и меча' },
  ],
};

export function resolveAspectKey(w: number, h: number): ArtAspectKey {
  const key = `${w}x${h}` as ArtAspectKey;
  if (key in ART_VARIANTS_BY_ASPECT) return key;
  if (w >= h * 2) return '3x1';
  if (h >= w * 2) return '1x3';
  if (w > h) return '2x1';
  if (h > w) return '1x2';
  return w >= 2 ? '2x2' : '1x1';
}

const PREFERRED_SHAPES: Array<[number, number]> = [
  [2, 2],
  [3, 2],
  [2, 3],
  [3, 1],
  [2, 1],
  [1, 3],
  [1, 2],
  [1, 1],
];

export function computeGridOccupancy(cols: number, rows: number, blocks: PlacedBlock[]) {
  const matrix: boolean[][] = Array.from({ length: rows }, () =>
    Array.from({ length: cols }, () => false),
  );
  for (const b of blocks) {
    const h = b.collapsed ? 1 : b.h;
    for (let r = b.y; r < Math.min(rows, b.y + h); r++) {
      for (let c = b.x; c < Math.min(cols, b.x + b.w); c++) {
        if (r >= 0 && c >= 0) matrix[r][c] = true;
      }
    }
  }
  let usedCells = 0;
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      if (matrix[r][c]) usedCells++;
    }
  }
  const totalCells = cols * rows;
  const freeCells = Math.max(0, totalCells - usedCells);
  const percent = totalCells > 0 ? Math.round((usedCells / totalCells) * 100) : 0;
  return { usedCells, totalCells, freeCells, blockCount: blocks.length, percent, matrix };
}

export function canPlaceFillerRect(
  cols: number,
  rows: number,
  blocks: PlacedBlock[],
  fillers: EmptyCellFiller[],
  rect: { x: number; y: number; w: number; h: number },
  ignoreFillerId?: string,
): boolean {
  if (rect.x < 0 || rect.y < 0 || rect.x + rect.w > cols || rect.y + rect.h > rows) {
    return false;
  }
  for (const b of blocks) {
    const bh = b.collapsed ? 1 : b.h;
    if (
      rect.x < b.x + b.w &&
      rect.x + rect.w > b.x &&
      rect.y < b.y + bh &&
      rect.y + rect.h > b.y
    ) {
      return false;
    }
  }
  for (const f of fillers) {
    if (ignoreFillerId && f.id === ignoreFillerId) continue;
    if (
      rect.x < f.x + f.w &&
      rect.x + rect.w > f.x &&
      rect.y < f.y + f.h &&
      rect.y + rect.h > f.y
    ) {
      return false;
    }
  }
  return true;
}

/** Creates a fresh art slot at (x, y), auto-sizing neatly into adjacent empty space if available */
export function createArtFillerAt(
  cols: number,
  rows: number,
  blocks: PlacedBlock[],
  existingFillers: EmptyCellFiller[],
  x: number,
  y: number,
): EmptyCellFiller | null {
  if (!canPlaceFillerRect(cols, rows, blocks, existingFillers, { x, y, w: 1, h: 1 })) {
    return null;
  }

  // Try pleasing sizes starting at (x, y)
  const trySizes: Array<[number, number]> = [
    [2, 2],
    [2, 1],
    [1, 2],
    [1, 1],
  ];
  let chosenW = 1;
  let chosenH = 1;
  for (const [w, h] of trySizes) {
    if (canPlaceFillerRect(cols, rows, blocks, existingFillers, { x, y, w, h })) {
      chosenW = w;
      chosenH = h;
      break;
    }
  }

  const aspectKey = resolveAspectKey(chosenW, chosenH);
  const variant = ART_VARIANTS_BY_ASPECT[aspectKey][0];
  return {
    id: `filler-${x}-${y}-${chosenW}x${chosenH}-${Date.now()}`,
    x,
    y,
    w: chosenW,
    h: chosenH,
    aspectKey,
    variantIndex: 0,
    runeId: variant.runeId,
    sketchSrc: variant.sketchSrc,
    label: variant.label,
    delayMs: 0,
  };
}

/** Finds the largest unoccupied empty cell region (not covered by blocks OR existing art) */
export function createFirstAvailableArtFiller(
  cols: number,
  rows: number,
  blocks: PlacedBlock[],
  existingFillers: EmptyCellFiller[],
): EmptyCellFiller | null {
  for (const [sw, sh] of PREFERRED_SHAPES) {
    for (let y = 0; y <= rows - sh; y++) {
      for (let x = 0; x <= cols - sw; x++) {
        if (canPlaceFillerRect(cols, rows, blocks, existingFillers, { x, y, w: sw, h: sh })) {
          const aspectKey = resolveAspectKey(sw, sh);
          const variant = ART_VARIANTS_BY_ASPECT[aspectKey][0];
          return {
            id: `filler-${x}-${y}-${sw}x${sh}-${Date.now()}`,
            x,
            y,
            w: sw,
            h: sh,
            aspectKey,
            variantIndex: 0,
            runeId: variant.runeId,
            sketchSrc: variant.sketchSrc,
            label: variant.label,
            delayMs: 0,
          };
        }
      }
    }
  }
  return null;
}

export function hasCollisionWithOthers(
  blocks: PlacedBlock[],
  candidate: { x: number; y: number; w: number; h: number },
  ignoreInstanceId?: string,
): boolean {
  for (const b of blocks) {
    if (ignoreInstanceId && b.instanceId === ignoreInstanceId) continue;
    const bh = b.collapsed ? 1 : b.h;
    const overlapX = candidate.x < b.x + b.w && candidate.x + candidate.w > b.x;
    const overlapY = candidate.y < b.y + bh && candidate.y + candidate.h > b.y;
    if (overlapX && overlapY) return true;
  }
  return false;
}

export function resizeBlockWithPushDown(
  blocks: PlacedBlock[],
  instanceId: string,
  targetW: number,
  targetH: number,
  minRows = 4,
): { blocks: PlacedBlock[]; rows: number; blockedHorizontally: boolean } {
  const cur = blocks.find((b) => b.instanceId === instanceId);
  if (!cur) return { blocks, rows: minRows, blockedHorizontally: false };
  const res = resizeRectWithPushDown(
    blocks,
    instanceId,
    { x: cur.x, y: cur.y, w: targetW, h: targetH },
    minRows,
  );
  return { blocks: res.blocks, rows: res.rows, blockedHorizontally: res.blocked };
}

/**
 * 8-direction resize for Digital mode:
 * - Blocks horizontal (E/W) or upward (N) expansion if it collides with another block.
 * - Allows smooth downward (S/SE/SW) expansion by cascading blocks underneath downward and expanding rows.
 */
export function resizeRectWithPushDown(
  blocks: PlacedBlock[],
  instanceId: string,
  targetRect: { x: number; y: number; w: number; h: number },
  minRows = 4,
  expandCollapsed = false,
): { blocks: PlacedBlock[]; rows: number; blocked: boolean } {
  const idx = blocks.findIndex((b) => b.instanceId === instanceId);
  if (idx === -1) return { blocks, rows: minRows, blocked: false };

  const current = blocks[idx];
  if (current.locked) return { blocks, rows: minRows, blocked: true };
  const origH = current.collapsed ? 1 : current.h;
  const origBottom = current.y + origH;

  // Check collisions with any non-pushable region (above origBottom, i.e. sideways or upward!)
  const upperBandRect = {
    x: targetRect.x,
    y: targetRect.y,
    w: targetRect.w,
    h: Math.max(0, Math.min(targetRect.y + targetRect.h, origBottom) - targetRect.y),
  };

  if (upperBandRect.h > 0) {
    const blockedUpper = hasCollisionWithOthers(blocks, upperBandRect, instanceId);
    if (blockedUpper) {
      return { blocks, rows: minRows, blocked: true };
    }
  }

  const nextBlocks = blocks.map((b) =>
    b.instanceId === instanceId
      ? {
          ...b,
          x: targetRect.x,
          y: targetRect.y,
          w: targetRect.w,
          h: targetRect.h,
          collapsed: expandCollapsed ? false : b.collapsed,
          scrollExpanded: 0,
        }
      : { ...b },
  );

  // Cascade push-down BFS for anything intersecting the newly extended bottom area
  const queue: string[] = [instanceId];
  while (queue.length > 0) {
    const activeId = queue.shift()!;
    const active = nextBlocks.find((b) => b.instanceId === activeId);
    if (!active) continue;
    const activeH = active.collapsed ? 1 : active.h;
    const activeBottom = active.y + activeH;

    for (const other of nextBlocks) {
      if (other.instanceId === active.instanceId) continue;
      const otherH = other.collapsed ? 1 : other.h;
      const overlapX = active.x < other.x + other.w && active.x + active.w > other.x;
      const overlapY = active.y < other.y + otherH && activeBottom > other.y;
      if (overlapX && overlapY) {
        if (other.locked || activeBottom + otherH > 512) return { blocks, rows: minRows, blocked: true };
        other.y = activeBottom;
        other.scrollExpanded = 0;
        queue.push(other.instanceId);
      }
    }
  }

  const maxBottom = nextBlocks.reduce(
    (max, b) => Math.max(max, b.y + (b.collapsed ? 1 : b.h)),
    minRows,
  );
  if (maxBottom > 512 || hasOverlappingBlocks(nextBlocks)) {
    return { blocks, rows: minRows, blocked: true };
  }
  return { blocks: nextBlocks, rows: Math.max(minRows, maxBottom), blocked: false };
}

export function computeEmptyCellFillers(
  cols: number,
  rows: number,
  blocks: PlacedBlock[],
  seedOffset = 0,
  userImagePool: Array<{ id: string; name: string }> = [],
): EmptyCellFiller[] {
  const { matrix: occupied } = computeGridOccupancy(cols, rows, blocks);

  const canPlace = (x: number, y: number, w: number, h: number): boolean => {
    if (x + w > cols || y + h > rows) return false;
    for (let r = y; r < y + h; r++) {
      for (let c = x; c < x + w; c++) {
        if (occupied[r][c]) return false;
      }
    }
    return true;
  };

  const markPlaced = (x: number, y: number, w: number, h: number) => {
    for (let r = y; r < y + h; r++) {
      for (let c = x; c < x + w; c++) {
        occupied[r][c] = true;
      }
    }
  };

  const rotate = <T,>(arr: T[], shift: number): T[] => {
    if (arr.length === 0) return [];
    const s = ((shift % arr.length) + arr.length) % arr.length;
    return [...arr.slice(s), ...arr.slice(0, s)];
  };

  // Track used sketches & runes across the entire sheet so NO duplicate art ever appears!
  const usedSketchSrcs = new Set<string>();
  const usedRuneIds = new Set<string>();

  const fillers: EmptyCellFiller[] = [];
  let idx = 0;

  for (let y = 0; y < rows; y++) {
    for (let x = 0; x < cols; x++) {
      if (occupied[y][x]) continue;

      for (const [sw, sh] of PREFERRED_SHAPES) {
        if (canPlace(x, y, sw, sh)) {
          markPlaced(x, y, sw, sh);
          const aspectKey = resolveAspectKey(sw, sh);
          const orientation: 'square' | 'wide' | 'tall' =
            sw > sh ? 'wide' : sh > sw ? 'tall' : 'square';

          // Build prioritized candidate list: orientation-matched sketches first, then others + user arts
          const preferred = rotate(
            ALL_SKETCH_CATALOG.filter((s) => s.orientation === orientation).map((s) => ({
              src: s.src,
              label: s.label,
            })),
            seedOffset * 3 + idx,
          );
          const fallbackBuiltins = rotate(
            ALL_SKETCH_CATALOG.filter((s) => s.orientation !== orientation).map((s) => ({
              src: s.src,
              label: s.label,
            })),
            seedOffset + idx,
          );
          const userCandidates = rotate(
            userImagePool.map((u) => ({ src: `uimg:${u.id}`, label: u.name })),
            seedOffset + idx,
          );

          const allSketchCandidates = [...preferred, ...userCandidates, ...fallbackBuiltins];
          const chosenSketch =
            allSketchCandidates.find((c) => !usedSketchSrcs.has(c.src)) ??
            allSketchCandidates[0];
          usedSketchSrcs.add(chosenSketch.src);

          const rotatedRunes = rotate(ALL_RUNE_CATALOG, seedOffset * 2 + idx);
          const chosenRune =
            rotatedRunes.find((r) => !usedRuneIds.has(r.id)) ?? rotatedRunes[0];
          usedRuneIds.add(chosenRune.id);

          fillers.push({
            id: `filler-${x}-${y}-${sw}x${sh}-${Date.now()}-${idx}`,
            x,
            y,
            w: sw,
            h: sh,
            aspectKey,
            variantIndex: idx,
            runeId: chosenRune.id,
            sketchSrc: chosenSketch.src,
            label: chosenSketch.label,
            delayMs: idx * 120,
          });
          idx++;
          break;
        }
      }
    }
  }

  return fillers;
}

export function hasOverlappingBlocks(blocks: PlacedBlock[]): boolean {
  const seen = new Set<string>();
  for (const b of blocks) {
    const h = b.collapsed ? 1 : b.h;
    for (let r = b.y; r < b.y + h; r++) {
      for (let c = b.x; c < b.x + b.w; c++) {
        const key = `${c},${r}`;
        if (seen.has(key)) return true;
        seen.add(key);
      }
    }
  }
  return false;
}

export function reflowBlocksWithoutOverlap(
  blocks: PlacedBlock[],
  cols: number,
  targetRows: number,
  compactPortrait = false,
): { blocks: PlacedBlock[]; rows: number } {
  const ordered = [...blocks].sort((a, b) => a.y - b.y || a.x - b.x);
  const occupied: boolean[][] = Array.from({ length: targetRows }, () =>
    Array.from({ length: cols }, () => false),
  );

  const ensureRows = (needed: number) => {
    while (occupied.length < needed) {
      occupied.push(Array.from({ length: cols }, () => false));
    }
  };

  const canPlace = (x: number, y: number, w: number, h: number): boolean => {
    if (x < 0 || y < 0 || x + w > cols) return false;
    ensureRows(y + h);
    for (let r = y; r < y + h; r++) {
      for (let c = x; c < x + w; c++) {
        if (occupied[r][c]) return false;
      }
    }
    return true;
  };

  const mark = (x: number, y: number, w: number, h: number) => {
    ensureRows(y + h);
    for (let r = y; r < y + h; r++) {
      for (let c = x; c < x + w; c++) {
        occupied[r][c] = true;
      }
    }
  };

  const findSpotInBounds = (w: number, h: number, maxRows: number): { x: number; y: number } | null => {
    for (let y = 0; y <= maxRows - h; y++) {
      for (let x = 0; x <= cols - w; x++) {
        if (canPlace(x, y, w, h)) return { x, y };
      }
    }
    return null;
  };

  const placed: PlacedBlock[] = [];

  for (const block of ordered) {
    const baseW = Math.max(1, Math.min(block.w, cols));
    const maxPortraitH = compactPortrait ? Math.max(1, Math.min(block.h, Math.ceil(targetRows / 2.2))) : block.h;
    const baseH = Math.max(1, Math.min(maxPortraitH, targetRows));

    const candidates: Array<[number, number]> = [[baseW, baseH]];
    if (baseW > 1) candidates.push([baseW - 1, baseH]);
    if (baseH > 1) candidates.push([baseW, baseH - 1]);
    if (baseW > 1 && baseH > 1) candidates.push([baseW - 1, baseH - 1]);
    candidates.push([1, 1]);

    let chosen: { x: number; y: number; w: number; h: number } | null = null;
    for (const [cw, ch] of candidates) {
      const spot = findSpotInBounds(cw, ch, occupied.length);
      if (spot) {
        chosen = { x: spot.x, y: spot.y, w: cw, h: ch };
        break;
      }
    }

    if (!chosen) {
      const y = occupied.length;
      ensureRows(y + baseH);
      chosen = { x: 0, y, w: baseW, h: baseH };
    }

    mark(chosen.x, chosen.y, chosen.w, chosen.h);
    placed.push({
      ...block,
      x: chosen.x,
      y: chosen.y,
      w: chosen.w,
      h: chosen.h,
      scrollExpanded: 0,
    });
  }

  return { blocks: placed, rows: Math.max(targetRows, occupied.length) };
}

export function findFreeSpot(
  cols: number,
  rows: number,
  blocks: PlacedBlock[],
  w: number,
  h: number,
): { x: number; y: number } | null {
  const { matrix: occupied } = computeGridOccupancy(cols, rows, blocks);
  const clampedW = Math.min(w, cols);
  const clampedH = Math.min(h, rows);

  for (let y = 0; y <= rows - clampedH; y++) {
    for (let x = 0; x <= cols - clampedW; x++) {
      let fits = true;
      for (let r = y; r < y + clampedH && fits; r++) {
        for (let c = x; c < x + clampedW && fits; c++) {
          if (occupied[r][c]) fits = false;
        }
      }
      if (fits) return { x, y };
    }
  }
  return null;
}

export function findBestFitSpot(
  cols: number,
  rows: number,
  blocks: PlacedBlock[],
  preferredW: number,
  preferredH: number,
): { x: number; y: number; w: number; h: number; shrunk: boolean } | null {
  const maxW = Math.min(preferredW, cols);
  const maxH = Math.min(preferredH, rows);

  const tried = new Set<string>();
  const candidates: Array<[number, number]> = [];
  const push = (cw: number, ch: number) => {
    const k = `${cw}x${ch}`;
    if (cw >= 1 && ch >= 1 && !tried.has(k)) {
      tried.add(k);
      candidates.push([cw, ch]);
    }
  };

  push(maxW, maxH);
  for (let cw = maxW; cw >= 1; cw--) {
    for (let ch = maxH; ch >= 1; ch--) {
      push(cw, ch);
    }
  }

  for (const [cw, ch] of candidates) {
    const spot = findFreeSpot(cols, rows, blocks, cw, ch);
    if (spot) {
      return {
        x: spot.x,
        y: spot.y,
        w: cw,
        h: ch,
        shrunk: cw !== maxW || ch !== maxH,
      };
    }
  }
  return null;
}
