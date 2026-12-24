import { describe, expect, it } from 'vitest';
import {
  ALL_SKETCH_CATALOG,
  computeEmptyCellFillers,
  findBestFitSpot,
  hasOverlappingBlocks,
  reflowBlocksWithoutOverlap,
  resizeRectWithPushDown,
} from '../emptyCellFiller';
import { buildTemplateBundlePayload, migrateTemplateArtPaths } from '../storage';
import { tokenize } from '../../components/RichText';
import { formatAbilityMod, generateRandomNpcDraft, isNpcRule, NPC_PRESETS } from '../../data/npcPresets';
import { PlacedBlock, RuleBlock, ScreenTemplate, UserImageRecord } from '../../types';

describe('emptyCellFiller grid math', () => {
  it('detects overlapping blocks accurately', () => {
    const clean: PlacedBlock[] = [
      { instanceId: 'a', ruleId: 'actions', x: 0, y: 0, w: 2, h: 2 },
      { instanceId: 'b', ruleId: 'cover', x: 2, y: 0, w: 2, h: 1 },
    ];
    expect(hasOverlappingBlocks(clean)).toBe(false);

    const overlapping: PlacedBlock[] = [
      { instanceId: 'a', ruleId: 'actions', x: 0, y: 0, w: 2, h: 2 },
      { instanceId: 'b', ruleId: 'cover', x: 1, y: 1, w: 2, h: 1 },
    ];
    expect(hasOverlappingBlocks(overlapping)).toBe(true);
  });

  it('reflows overlapping blocks into a collision-free layout (including compact portrait)', () => {
    const clumped: PlacedBlock[] = [
      { instanceId: 'a', ruleId: 'weapons', x: 0, y: 0, w: 3, h: 3 },
      { instanceId: 'b', ruleId: 'armor', x: 0, y: 0, w: 3, h: 2 },
      { instanceId: 'c', ruleId: 'actions', x: 1, y: 1, w: 2, h: 2 },
    ];
    const packed = reflowBlocksWithoutOverlap(clumped, 4, 7, true);
    expect(hasOverlappingBlocks(packed.blocks)).toBe(false);
    expect(packed.blocks).toHaveLength(3);
    for (const b of packed.blocks) {
      expect(b.x + b.w).toBeLessThanOrEqual(4);
      expect(b.y + b.h).toBeLessThanOrEqual(packed.rows);
    }
  });

  it('pushes lower blocks downward on downward resize and blocks sideways collisions', () => {
    const blocks: PlacedBlock[] = [
      { instanceId: 'top', ruleId: 'actions', x: 0, y: 0, w: 2, h: 2 },
      { instanceId: 'below', ruleId: 'cover', x: 0, y: 2, w: 2, h: 1 },
      { instanceId: 'right', ruleId: 'conditions', x: 2, y: 0, w: 2, h: 2 },
    ];

    // Expanding downward pushes 'below' down cleanly and grows rows
    const down = resizeRectWithPushDown(blocks, 'top', { x: 0, y: 0, w: 2, h: 4 }, 4);
    expect(down.blocked).toBe(false);
    expect(hasOverlappingBlocks(down.blocks)).toBe(false);
    expect(down.blocks.find((b) => b.instanceId === 'below')?.y).toBe(4);
    expect(down.rows).toBeGreaterThanOrEqual(5);

    // Expanding rightward into 'right' is blocked
    const side = resizeRectWithPushDown(blocks, 'top', { x: 0, y: 0, w: 3, h: 2 }, 4);
    expect(side.blocked).toBe(true);
  });

  it('fills empty cells without duplicate sketches or overlapping placed blocks', () => {
    const blocks: PlacedBlock[] = [
      { instanceId: 'a', ruleId: 'actions', x: 0, y: 0, w: 2, h: 2 },
    ];
    const fillers = computeEmptyCellFillers(6, 4, blocks, 1, [
      { id: 'u1', name: 'Карта' },
    ]);
    expect(fillers.length).toBeGreaterThan(0);

    // All built-in catalog items now use WebP or SVG
    for (const item of ALL_SKETCH_CATALOG) {
      expect(item.src.endsWith('.webp') || item.src.endsWith('.svg')).toBe(true);
    }

    // No duplicate sketch sources across the sheet
    const srcs = fillers.map((f) => f.sketchSrc);
    expect(new Set(srcs).size).toBe(srcs.length);

    // No filler overlaps the placed block (0..1, 0..1)
    for (const f of fillers) {
      const overlaps = f.x < 2 && f.x + f.w > 0 && f.y < 2 && f.y + f.h > 0;
      expect(overlaps).toBe(false);
    }
  });

  it('finds best-fit spot and shrinks cleanly when only smaller slot remains', () => {
    const blocks: PlacedBlock[] = [
      { instanceId: 'a', ruleId: 'actions', x: 0, y: 0, w: 5, h: 4 },
      { instanceId: 'b', ruleId: 'cover', x: 5, y: 0, w: 1, h: 3 },
    ];
    const spot = findBestFitSpot(6, 4, blocks, 2, 2);
    expect(spot).toEqual({ x: 5, y: 3, w: 1, h: 1, shrunk: true });
  });
});

describe('storage bundle & art path migration', () => {
  it('migrates legacy .jpg built-in art paths to .webp while keeping uimg: and .svg', () => {
    const tpl: ScreenTemplate = {
      id: 't1',
      name: 'Test',
      mode: 'digital',
      cols: 6,
      rows: 4,
      printFormat: 'a4-landscape',
      themeId: 'obsidian-gold',
      surfaceStyle: 'hearthstone',
      blocks: [],
      fillers: [
        {
          id: 'f1',
          x: 0,
          y: 0,
          w: 1,
          h: 1,
          aspectKey: '1x1',
          variantIndex: 0,
          runeId: 'd20-sigil',
          sketchSrc: './art/sketch-1x1-d20.jpg',
          label: 'D20',
          delayMs: 0,
        },
        {
          id: 'f2',
          x: 1,
          y: 0,
          w: 1,
          h: 1,
          aspectKey: '1x1',
          variantIndex: 1,
          runeId: 'arcane-eye',
          sketchSrc: './art/bw-2x2-astrolabe.svg',
          label: 'Astrolabe',
          delayMs: 0,
        },
        {
          id: 'f3',
          x: 2,
          y: 0,
          w: 1,
          h: 1,
          aspectKey: '1x1',
          variantIndex: 2,
          runeId: 'lantern-key',
          sketchSrc: 'uimg:img-1',
          label: 'User Map',
          delayMs: 0,
        },
      ],
      sealed: true,
      updatedAt: 0,
    };

    const migrated = migrateTemplateArtPaths(tpl);
    expect(migrated.fillers[0].sketchSrc).toBe('./art/sketch-1x1-d20.webp');
    expect(migrated.fillers[1].sketchSrc).toBe('./art/bw-2x2-astrolabe.svg');
    expect(migrated.fillers[2].sketchSrc).toBe('uimg:img-1');
  });

  it('bundles only referenced custom rules and local user images into JSON export', () => {
    const mapRule: RuleBlock = {
      id: 'imgblock-u1',
      title: 'Подземелье',
      source: 'Свой блок',
      categories: ['exploration'],
      isCustom: true,
      defaultSize: { w: 3, h: 2 },
      sections: [{ type: 'image', imageId: 'u1', fit: 'contain' }],
    };
    const unusedRule: RuleBlock = {
      id: 'custom-unused',
      title: 'Лишний блок',
      source: 'Свой блок',
      categories: ['gm-tools'],
      isCustom: true,
      defaultSize: { w: 2, h: 2 },
      sections: [{ type: 'text', paragraphs: ['Test'] }],
    };
    const images: UserImageRecord[] = [
      { id: 'u1', name: 'Map 1', dataUrl: 'data:image/png;base64,AAA', width: 100, height: 100, createdAt: 1 },
      { id: 'u2', name: 'Filler Art', dataUrl: 'data:image/png;base64,BBB', width: 100, height: 100, createdAt: 2 },
      { id: 'u3', name: 'Unused Art', dataUrl: 'data:image/png;base64,CCC', width: 100, height: 100, createdAt: 3 },
    ];
    const tpl: ScreenTemplate = {
      id: 't1',
      name: 'Карта кампании',
      mode: 'digital',
      cols: 6,
      rows: 4,
      printFormat: 'a4-landscape',
      themeId: 'obsidian-gold',
      surfaceStyle: 'hearthstone',
      blocks: [{ instanceId: 'b1', ruleId: 'imgblock-u1', x: 0, y: 0, w: 3, h: 2 }],
      fillers: [
        {
          id: 'f1',
          x: 3,
          y: 0,
          w: 1,
          h: 1,
          aspectKey: '1x1',
          variantIndex: 0,
          runeId: 'd20-sigil',
          sketchSrc: 'uimg:u2',
          label: 'Filler Art',
          delayMs: 0,
        },
      ],
      sealed: true,
      updatedAt: 0,
    };

    const payload = buildTemplateBundlePayload(tpl, [mapRule, unusedRule], images);
    expect(payload.version).toBe(2);
    expect(payload.customRules.map((r) => r.id)).toEqual(['imgblock-u1']);
    expect(payload.userImages.map((i) => i.id)).toEqual(['u1', 'u2']);
  });
});

describe('RichText Cyrillic glossary tokenizer', () => {
  it('matches Cyrillic glossary terms and explicit [[id|label]] links accurately', () => {
    const segs = tokenize('Цель становится ослеплённый и получает [[advantage|преимущество]].', false);
    const terms = segs.filter((s) => s.kind === 'term');
    expect(terms.length).toBeGreaterThanOrEqual(2);
    expect(terms.some((t) => t.kind === 'term' && t.label.toLowerCase() === 'ослеплённый')).toBe(true);
    expect(terms.some((t) => t.kind === 'term' && t.entryId === 'advantage')).toBe(true);
  });

  it('respects disableAutoMatch while still honoring explicit links', () => {
    const segs = tokenize('Ослеплённый персонаж, [[prone|лежащий ничком]].', true);
    const terms = segs.filter((s) => s.kind === 'term');
    expect(terms).toHaveLength(1);
    expect(terms[0]).toMatchObject({ kind: 'term', entryId: 'prone', label: 'лежащий ничком' });
  });
});

describe('NPC presets and statblock helpers', () => {
  it('calculates D&D 5e ability modifiers accurately', () => {
    expect(formatAbilityMod(10)).toBe('+0');
    expect(formatAbilityMod(11)).toBe('+0');
    expect(formatAbilityMod(16)).toBe('+3');
    expect(formatAbilityMod(9)).toBe('−1');
    expect(formatAbilityMod(8)).toBe('−1');
    expect(formatAbilityMod(1)).toBe('−5');
  });

  it('generates valid random NPC drafts and detects NPC rules', () => {
    expect(NPC_PRESETS.length).toBeGreaterThanOrEqual(8);
    const draft = generateRandomNpcDraft();
    expect(draft.title.length).toBeGreaterThan(3);
    expect(draft.npc.type).toBe('npc');
    expect(draft.npc.hp).toBeGreaterThan(0);

    const npcRule: RuleBlock = {
      id: 'npc-test',
      title: draft.title,
      source: 'Свой блок',
      categories: ['npc', 'gm-tools'],
      isCustom: true,
      defaultSize: draft.defaultSize,
      sections: [draft.npc],
    };
    expect(isNpcRule(npcRule)).toBe(true);
  });
});
