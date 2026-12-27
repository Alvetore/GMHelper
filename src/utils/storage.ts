import { RuleBlock, ScreenTemplate, UserImageRecord } from '../types';
import * as v from 'valibot';
import { createInitialTemplates } from '../data/presets';
import { builtInIds, ruleSchema, templateSchema } from './validation';
import { PRINT_FORMATS } from '../data/themes';
import { hasOverlappingBlocks, reflowBlocksWithoutOverlap } from './emptyCellFiller';

const TEMPLATES_KEY = 'gmhelper_templates_v1';
const CUSTOM_RULES_KEY = 'gmhelper_custom_rules_v1';
const SOUND_KEY = 'gmhelper_sound_enabled_v1';

export function migrateTemplateArtPaths(tpl: ScreenTemplate): ScreenTemplate {
  if (!tpl.fillers || tpl.fillers.length === 0) return tpl;
  let changed = false;
  const nextFillers = tpl.fillers.map((f) => {
    if (f.sketchSrc?.startsWith('./art/') && f.sketchSrc.endsWith('.jpg')) {
      changed = true;
      return { ...f, sketchSrc: f.sketchSrc.replace(/\.jpg$/i, '.webp') };
    }
    return f;
  });
  return changed ? { ...tpl, fillers: nextFillers } : tpl;
}

export interface Workspace {
  templates: ScreenTemplate[];
  customRules: RuleBlock[];
}

export function readStorage() {
  return {
    templates: localStorage.getItem(TEMPLATES_KEY),
    customRules: localStorage.getItem(CUSTOM_RULES_KEY),
  };
}

export function resetStorage() {
  localStorage.removeItem(TEMPLATES_KEY);
  localStorage.removeItem(CUSTOM_RULES_KEY);
}

export function normalizeTemplate(template: ScreenTemplate): ScreenTemplate {
  const tpl = migrateTemplateArtPaths(template);
  if (!hasOverlappingBlocks(tpl.blocks)) return tpl;
  const minRows = tpl.mode === 'print' ? PRINT_FORMATS[tpl.printFormat].rows : tpl.rows;
  const packed = reflowBlocksWithoutOverlap(tpl.blocks, tpl.cols, minRows);
  return { ...tpl, ...packed, fillers: [], sealed: false };
}

export function loadWorkspace() {
  let damaged = false;
  let raw: ReturnType<typeof readStorage> | null = null;
  try {
    raw = readStorage();
  } catch {
    damaged = true;
  }
  function recover<T extends { id: string }>(source: string | null, schema: v.GenericSchema<unknown, T>) {
    const records: T[] = [];
    const ids = new Set<string>();
    if (source === null) return records;
    try {
      const items: unknown = JSON.parse(source);
      if (!Array.isArray(items)) throw new Error();
      for (const item of items) {
        const result = v.safeParse(schema, item, { abortEarly: true });
        if (!result.success || ids.has(result.output.id)) {
          damaged = true;
          continue;
        }
        records.push(result.output);
        ids.add(result.output.id);
      }
    } catch {
      damaged = true;
    }
    return records;
  }

  const customRules = recover(raw?.customRules ?? null, ruleSchema);
  const known = new Set([...builtInIds, ...customRules.map(r => r.id)]);
  const templates = recover(raw?.templates ?? null, templateSchema).map(t => {
    const blocks = t.blocks.filter(b => known.has(b.ruleId)).map(b =>
      b.backRuleId && !known.has(b.backRuleId) ? { ...b, backRuleId: undefined } : b,
    );
    if (blocks.length !== t.blocks.length || blocks.some((b, i) => b !== t.blocks[i])) damaged = true;
    return normalizeTemplate({ ...t, blocks });
  });
  if (raw?.templates != null && !templates.length) damaged = true;
  const initial = createInitialTemplates();
  for (const mode of ['digital', 'print'] as const) {
    if (!templates.some(t => t.mode === mode)) {
      templates.push(...initial.filter(t => t.mode === mode));
    }
  }
  return { workspace: { templates, customRules }, damaged, raw };
}

export function assertStorageCurrent(expected: ReturnType<typeof readStorage> | null) {
  const old = readStorage();
  if (!expected || old.templates !== expected.templates || old.customRules !== expected.customRules) {
    throw new Error('В другой вкладке изменились данные. Скачайте копию и перезагрузите страницу.');
  }
}

// Preserve both v1 keys so older desktop builds can still read the same data.
export function saveWorkspace(data: Workspace, expected: ReturnType<typeof readStorage>) {
  const next = {
    templates: JSON.stringify(data.templates),
    customRules: JSON.stringify(data.customRules),
  };
  assertStorageCurrent(expected);
  const rulesChanged = next.customRules !== expected.customRules;
  if (rulesChanged) localStorage.setItem(CUSTOM_RULES_KEY, next.customRules);
  try {
    if (next.templates !== expected.templates) localStorage.setItem(TEMPLATES_KEY, next.templates);
  } catch (error) {
    if (rulesChanged) {
      if (expected.customRules === null) localStorage.removeItem(CUSTOM_RULES_KEY);
      else localStorage.setItem(CUSTOM_RULES_KEY, expected.customRules);
    }
    throw error;
  }
  return next;
}

export function loadSoundEnabled(): boolean {
  try {
    const raw = localStorage.getItem(SOUND_KEY);
    if (raw === null) return true;
    return raw === 'true';
  } catch {
    return true;
  }
}

export function saveSoundEnabled(val: boolean) {
  try {
    localStorage.setItem(SOUND_KEY, String(val));
  } catch {
    // ignore
  }
}

export interface ExportedTemplateBundle {
  app: 'GMHelper-5e24';
  version: number;
  template: ScreenTemplate;
  customRules: RuleBlock[];
  userImages: UserImageRecord[];
}

export function referencedImages({ customRules, templates }: Workspace) {
  const ids = new Set<string>();
  for (const rule of customRules) {
    for (const section of rule.sections) {
      if (section.type === 'image' && section.imageId) ids.add(section.imageId);
    }
  }
  for (const template of templates) {
    const sources = [
      template.design?.src, template.playerFace?.design?.src,
      ...template.blocks.map(b => b.design?.src),
      ...(template.savedStyles ?? []).map(s => s.design.src),
      ...(template.decorations ?? []).map(d => d.src),
      ...(template.playerFace?.decorations ?? []).map(d => d.src),
    ];
    for (const src of sources) if (src?.startsWith('uimg:')) ids.add(src.slice(5));
    for (const filler of template.fillers) {
      if (filler.sketchSrc.startsWith('uimg:')) ids.add(filler.sketchSrc.slice(5));
    }
  }
  return ids;
}

export function buildTemplateBundlePayload(
  template: ScreenTemplate,
  customRules: RuleBlock[],
  userImages: UserImageRecord[] = [],
): ExportedTemplateBundle {
  const usedCustomIds = new Set<string>();
  for (const b of template.blocks) {
    usedCustomIds.add(b.ruleId);
    if (b.backRuleId) usedCustomIds.add(b.backRuleId);
  }
  const bundledCustom = customRules.filter((r) => usedCustomIds.has(r.id));

  const usedImageIds = referencedImages({ templates: [template], customRules: bundledCustom });
  const bundledImages = userImages.filter((img) => usedImageIds.has(img.id));
  if (bundledImages.length !== usedImageIds.size) {
    throw new Error('Не все изображения доступны. Проверьте карты и арты перед экспортом.');
  }

  return {
    app: 'GMHelper-5e24',
    version: 2,
    template,
    customRules: bundledCustom,
    userImages: bundledImages,
  };
}

export function exportTemplateBundle(
  template: ScreenTemplate,
  customRules: RuleBlock[],
  userImages: UserImageRecord[] = [],
) {
  const payload = buildTemplateBundlePayload(template, customRules, userImages);
  downloadJson(payload, `shirma-${template.name.toLowerCase().replace(/[^a-zа-я0-9]+/gi, '-')}.json`);
}

export function downloadJson(payload: unknown, filename: string) {
  const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
  downloadBlob(blob, filename);
}

export function downloadBlob(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}
