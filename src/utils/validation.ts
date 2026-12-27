import * as v from 'valibot';
import { BUILTIN_RULES } from '../data/rules';
import { validGridSize } from './layout';
import { COLOR_THEMES, PRINT_FORMATS, RULE_CATEGORY_LABELS } from '../data/themes';
import type { RuleBlock, ScreenTemplate, UserImageRecord } from '../types';

const text = v.string();
const optionalText = v.optional(text);
const system = v.optional(v.pipe(text, v.maxLength(80)));
const id = v.pipe(text, v.nonEmpty(), v.maxLength(256));
const natural = v.pipe(v.number(), v.integer(), v.minValue(0));
const size = v.pipe(natural, v.minValue(1), v.maxValue(512));
const keys = <T extends object>(record: T) => v.picklist(Object.keys(record) as Array<keyof T & string>);
const format = keys(PRINT_FORMATS);
const imageUrl = v.pipe(text, v.regex(/^data:image\/[\w.+-]+(?:;[\w=.-]+)*;base64,/i));
const artPath = v.pipe(text, v.regex(/^\.\/art\/[\w-]+\.(?:jpg|webp|svg|png)$/i));
const section = v.variant('type', [
  v.object({
    type: v.literal('text'), heading: optionalText, paragraphs: v.array(text),
    callout: optionalText, richMarkdown: optionalText,
  }),
  v.object({
    type: v.literal('table'), caption: optionalText, headers: v.array(text),
    compact: v.optional(v.boolean()),
    rows: v.array(v.variant('kind', [
      v.object({ kind: v.literal('row'), cells: v.array(text) }),
      v.object({ kind: v.literal('group'), label: text }),
    ])),
  }),
  v.object({
    type: v.literal('entries'), heading: optionalText, columns: v.optional(v.picklist([1, 2])),
    items: v.array(v.object({
      title: text, enTag: optionalText, text: optionalText, bullets: v.optional(v.array(text)),
    })),
  }),
  v.object({
    type: v.literal('grid-list'), groups: v.array(v.object({ title: text, items: v.array(text) })),
  }),
  v.object({
    type: v.literal('image'), imageId: v.optional(id), caption: optionalText,
    fit: v.optional(v.picklist(['contain', 'cover'])), src: v.optional(v.union([imageUrl, artPath])),
  }),
  v.object({
    type: v.literal('npc'), role: optionalText, cr: optionalText, ac: text,
    hp: v.pipe(v.number(), v.minValue(1)), hpFormula: optionalText, speed: text, initiative: optionalText,
    abilities: v.object({
      str: v.number(), dex: v.number(), con: v.number(),
      int: v.number(), wis: v.number(), cha: v.number(),
    }),
    skills: optionalText, senses: optionalText, languages: optionalText, resistances: optionalText,
    traits: optionalText, actions: optionalText, reactions: optionalText, appearance: optionalText,
  }),
]);

export const builtInIds = new Set(BUILTIN_RULES.map((rule) => rule.id));

export const ruleSchema: v.GenericSchema<unknown, RuleBlock> = v.pipe(v.object({
  system,
  id, title: text, enTitle: optionalText, source: v.literal('Свой блок'),
  categories: v.array(keys(RULE_CATEGORY_LABELS)), popular: v.optional(v.boolean()),
  isCustom: v.optional(v.literal(true), true), defaultSize: v.object({ w: size, h: size }),
  sections: v.array(section),
  detailedBack: v.optional(v.object({
    title: text, paragraphs: v.array(text), tips: v.optional(v.array(text)),
  })),
}), v.check(rule => !builtInIds.has(rule.id) && rule.sections.every(
  s => s.type !== 'image' || Boolean(s.imageId || s.src),
)));

const range = (min: number, max: number) => v.pipe(v.number(), v.minValue(min), v.maxValue(max));
const color = v.pipe(text, v.regex(/^#[0-9a-f]{6}$/i));
const art = v.union([artPath, v.pipe(text, v.regex(/^uimg:.+/))]);
const percent = range(0, 100);
const design = v.object({
  font: v.optional(v.picklist(['book', 'serif', 'sans', 'mono'])),
  scale: v.optional(range(50, 200)), ink: v.optional(color), paper: v.optional(color),
  border: v.optional(color), frame: v.optional(v.picklist(['none', 'solid', 'double', 'dashed'])),
  opacity: v.optional(percent), src: v.optional(art),
});
const decoration = v.pipe(v.object({
  id, kind: v.picklist(['image', 'title', 'line', 'caption']), src: v.optional(art),
  text, color, x: percent, y: percent, w: range(1,100), h: range(1,100),
  cropX: percent, cropY: percent, zoom: range(100,400), opacity: percent,
  size: range(6,160), behind: v.optional(v.boolean()),
}), v.check(d => d.x + d.w <= 100 && d.y + d.h <= 100 && (d.kind !== 'image' || !!d.src)));
const face = { design: v.optional(design), decorations: v.optional(v.array(decoration)) };
const rect = { x: natural, y: natural, w: size, h: size };
const block = v.object({
  ...rect, instanceId: id, ruleId: id, backRuleId: v.optional(id), backNote: optionalText,
  design: v.optional(design), locked: v.optional(v.boolean()),
  collapsed: v.optional(v.boolean()), flipped: v.optional(v.boolean()),
  scrollExpanded: v.optional(natural), npcCurrentHp: v.optional(natural),
});
const blocks = v.pipe(v.array(block), v.check(items =>
  new Set(items.map(item => item.instanceId)).size === items.length,
));
const filler = v.object({
  ...rect, id, label: text, variantIndex: natural, runeId: id, delayMs: natural,
  aspectKey: v.picklist(['1x1', '2x1', '1x2', '2x2', '3x1', '1x3', '3x2', '2x3']),
  sketchSrc: art,
  displayMode: v.optional(v.picklist(['auto', 'sketch', 'carved', 'rune'])),
});

export const templateSchema: v.GenericSchema<unknown, ScreenTemplate> = v.pipe(v.object({
  system,
  glossary: v.optional(v.pipe(v.array(v.object({
    id: v.pipe(id, v.regex(/^term-[a-z0-9-]+$/)),
    category: v.literal('rule'), term: v.pipe(text, v.trim(), v.nonEmpty(), v.maxLength(90)),
    aliases: v.pipe(v.array(v.pipe(text, v.trim(), v.nonEmpty(), v.maxLength(90))), v.maxLength(20)),
    enTerm: text, summary: v.pipe(text, v.nonEmpty()),
  })), v.maxLength(250), v.check(items => new Set(items.map(g=>g.id)).size === items.length))),
  ...face, playerFace: v.optional(v.object(face)),
  paper: v.optional(v.pipe(v.object({
    width: range(50,1000), height: range(50,1000), margin: range(0,100),
    folds: v.pipe(natural, v.maxValue(5)), mono: v.boolean(),
  }), v.check(p => 2 * p.margin + 20 <= Math.min(p.width, p.height)))),
  savedStyles: v.optional(v.array(v.object({ name: text, design }))),
  id, name: text, mode: v.picklist(['digital', 'print']), cols: size, rows: size,
  minRows: v.optional(size),
  gridsByFormat: v.optional(v.record(format, v.pipe(v.object({ cols: size, rows: size }), v.check(validGridSize)))),
  printFormat: v.optional(format, 'a4-landscape'),
  layoutsByFormat: v.optional(v.partial(v.object({
    'a4-landscape': blocks, 'a4-portrait': blocks, 'a5-landscape': blocks, 'a5-portrait': blocks,
  }))),
  themeId: keys(COLOR_THEMES),
  surfaceStyle: v.picklist(['hearthstone', 'tablet-3d', 'minimal', 'parchment']),
  blocks, fillers: v.optional(v.array(filler), []), sealed: v.optional(v.boolean(), false),
  updatedAt: v.number(),
}), v.check(t => validGridSize(t) && (t.minRows ?? 1) <= t.rows &&
  t.blocks.every(b => b.x + b.w <= t.cols && b.y + (b.collapsed ? 1 : b.h) <= t.rows) &&
  t.fillers.every(f => f.x + f.w <= t.cols && f.y + f.h <= t.rows) &&
  new Set(t.fillers.map(f => f.id)).size === t.fillers.length &&
  Object.entries(t.layoutsByFormat ?? {}).every(([key, layout]) => {
    const formatId = key as keyof typeof PRINT_FORMATS;
    const grid = t.gridsByFormat?.[formatId];
    return layout.every(b => b.x + b.w <= (grid ?? PRINT_FORMATS[formatId]).cols && b.y + b.h <= (grid?.rows ?? 512));
  }),
));

export const imageSchema: v.GenericSchema<unknown, UserImageRecord> = v.object({
  id, name: text, dataUrl: imageUrl, width: natural, height: natural, createdAt: v.number(),
});
