import { RuleBlock, ScreenTemplate } from '../types';
import { createInitialTemplates, createReferencePrintTemplates } from '../data/presets';
import { PRINT_FORMATS } from '../data/themes';
import { hasOverlappingBlocks, reflowBlocksWithoutOverlap } from './emptyCellFiller';

const TEMPLATES_KEY = 'gmhelper_templates_v1';
const CUSTOM_RULES_KEY = 'gmhelper_custom_rules_v1';
const SOUND_KEY = 'gmhelper_sound_enabled_v1';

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

      // Self-heal any previously clumped/overlapping print layouts
      return list.map((tpl) => {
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

export function saveTemplates(templates: ScreenTemplate[]) {
  try {
    localStorage.setItem(TEMPLATES_KEY, JSON.stringify(templates));
  } catch {
    // ignore quota errors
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

export function saveCustomRules(rules: RuleBlock[]) {
  try {
    localStorage.setItem(CUSTOM_RULES_KEY, JSON.stringify(rules));
  } catch {
    // ignore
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

export function exportTemplateBundle(template: ScreenTemplate, customRules: RuleBlock[]) {
  const usedCustomIds = new Set<string>();
  for (const b of template.blocks) {
    usedCustomIds.add(b.ruleId);
    if (b.backRuleId) usedCustomIds.add(b.backRuleId);
  }
  const bundledCustom = customRules.filter((r) => usedCustomIds.has(r.id));
  const payload = {
    app: 'GMHelper-5e24',
    version: 1,
    template,
    customRules: bundledCustom,
  };
  const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `shirma-${template.name.toLowerCase().replace(/[^a-zа-я0-9]+/gi, '-')}.json`;
  a.click();
  URL.revokeObjectURL(url);
}
