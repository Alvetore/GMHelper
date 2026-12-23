import { RuleBlock, ScreenTemplate, UserImageRecord } from '../types';
import { createInitialTemplates, createReferencePrintTemplates } from '../data/presets';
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

export function loadTemplates(): ScreenTemplate[] {
  try {
    const raw = localStorage.getItem(TEMPLATES_KEY);
    if (!raw) return createInitialTemplates();
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed) && parsed.length > 0) {
      let list = parsed as ScreenTemplate[];

      // If user only had the old 2 starter print sheets, smoothly upgrade to the 4 reference sheets!
      const printTemplates = list.filter((t) => t.mode === 'print');
      const onlyLegacyStarterPrint =
        printTemplates.length > 0 &&
        printTemplates.every((t) => t.id === 'print-sheet-1' || t.id === 'print-sheet-2');

      if (onlyLegacyStarterPrint) {
        const digitalOnly = list.filter((t) => t.mode !== 'print');
        list = [...digitalOnly, ...createReferencePrintTemplates()];
      }

      // Self-heal overlapping print layouts & migrate legacy .jpg built-in art paths to .webp
      return list.map((rawTpl) => {
        const tpl = migrateTemplateArtPaths(rawTpl);
        if (tpl.mode === 'print' && hasOverlappingBlocks(tpl.blocks)) {
          const fmt = PRINT_FORMATS[tpl.printFormat ?? 'a4-landscape'];
          const reflowed = reflowBlocksWithoutOverlap(tpl.blocks, fmt.cols, fmt.rows);
          return {
            ...tpl,
            cols: fmt.cols,
            rows: reflowed.rows,
            blocks: reflowed.blocks,
            fillers: [],
            sealed: false,
          };
        }
        return tpl;
      });
    }
  } catch {
    // ignore corrupted storage
  }
  return createInitialTemplates();
}

export function saveTemplates(templates: ScreenTemplate[]): boolean {
  try {
    localStorage.setItem(TEMPLATES_KEY, JSON.stringify(templates));
    return true;
  } catch {
    return false;
  }
}

export function loadCustomRules(): RuleBlock[] {
  try {
    const raw = localStorage.getItem(CUSTOM_RULES_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed)) return parsed;
  } catch {
    // ignore
  }
  return [];
}

export function saveCustomRules(rules: RuleBlock[]): boolean {
  try {
    localStorage.setItem(CUSTOM_RULES_KEY, JSON.stringify(rules));
    return true;
  } catch {
    return false;
  }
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

  // Collect all referenced local IndexedDB image IDs (both from map/image blocks AND from custom art fillers)
  const usedImageIds = new Set<string>();
  for (const rule of bundledCustom) {
    for (const sec of rule.sections) {
      if (sec.type === 'image' && sec.imageId) {
        usedImageIds.add(sec.imageId);
      }
    }
  }
  for (const filler of template.fillers) {
    if (filler.sketchSrc.startsWith('uimg:')) {
      usedImageIds.add(filler.sketchSrc.slice(5));
    }
  }
  const bundledImages = userImages.filter((img) => usedImageIds.has(img.id));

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
  const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `shirma-${template.name.toLowerCase().replace(/[^a-zа-я0-9]+/gi, '-')}.json`;
  a.click();
  URL.revokeObjectURL(url);
}
