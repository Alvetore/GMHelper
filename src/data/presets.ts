import type { PlacedBlock, PrintFormatId, ScreenTemplate } from '../types';

// Each row follows the block order of its A4 reference sheet below.
type Box = [x: number, y: number, w: number, h: number];
const printLayouts: Record<Exclude<PrintFormatId, 'a4-landscape'>, Box[][]> = {
  'a4-portrait': [
    [[0,0,4,4], [0,6,2,1], [2,4,2,3], [0,4,2,2]],
    [[0,0,1,3], [1,0,3,2], [1,2,3,2], [0,4,2,1], [0,5,2,2], [0,3,1,1], [2,4,2,2], [2,6,2,1]],
    [[0,0,2,2], [2,0,2,2], [0,2,2,1], [2,2,2,2], [0,3,2,2], [2,4,2,2], [0,5,2,1]],
    [[0,0,4,7]],
  ],
  'a5-landscape': [
    [[0,0,2,3], [2,2,2,1], [2,0,2,1], [2,1,2,1]],
    [[0,0,1,2], [1,0,2,1], [3,0,1,2], [0,2,1,1], [1,2,1,1], [2,2,1,1], [1,1,2,1], [3,2,1,1]],
    [[0,0,1,2], [1,0,1,2], [0,2,1,1], [1,2,2,1], [2,0,1,2], [3,0,1,2], [3,2,1,1]],
    [[0,0,4,3]],
  ],
  'a5-portrait': [
    [[0,0,3,2], [0,4,2,1], [0,2,2,2], [2,2,1,3]],
    [[0,0,1,2], [1,0,2,2], [1,3,1,2], [0,2,2,1], [0,3,1,1], [2,2,1,1], [2,3,1,2], [0,4,1,1]],
    [[0,0,1,2], [1,0,2,1], [1,1,2,1], [0,2,1,2], [1,2,2,1], [1,3,2,2], [0,4,1,1]],
    [[0,0,3,5]],
  ],
};

export function referenceLayout(blocks: PlacedBlock[], format: PrintFormatId) {
  const refs = createReferencePrintTemplates(0);
  const index = refs.findIndex(t => t.blocks.length === blocks.length &&
    t.blocks.every(b => blocks.some(c => c.instanceId === b.instanceId && c.ruleId === b.ruleId)));
  if (index < 0) return null;
  return refs[index].blocks.map((b, i) => {
    const [x, y, w, h] = format === 'a4-landscape'
      ? [b.x, b.y, b.w, b.h] : printLayouts[format][index][i];
    return { ...blocks.find(c => c.instanceId === b.instanceId)!, x, y, w, h };
  });
}

export function createReferencePrintTemplates(now = Date.now()): ScreenTemplate[] {
  return [
    // === ЛИСТ 1 (Референс 1.jpg): Оружие, Доспехи, Оружейные приёмы, Боеприпасы ===
    {
      id: 'print-ref-1',
      name: 'Лист 1: Оружие и доспехи',
      mode: 'print',
      cols: 6,
      rows: 4,
      printFormat: 'a4-landscape',
      themeId: 'crimson-parchment',
      surfaceStyle: 'parchment',
      blocks: [
        { instanceId: 'r1-weapons', ruleId: 'weapons', x: 0, y: 0, w: 3, h: 3 },
        { instanceId: 'r1-ammo', ruleId: 'ammunition', x: 0, y: 3, w: 2, h: 1 },
        { instanceId: 'r1-armor', ruleId: 'armor', x: 3, y: 0, w: 3, h: 2 },
        { instanceId: 'r1-masteries', ruleId: 'weapon-masteries', x: 3, y: 2, w: 2, h: 2 },
        // Пустые зоны: (2,3) 1×1 и (5,2) 1×2 под колчан со стрелами — точно как на референсе 1.jpg!
      ],
      fillers: [],
      sealed: false,
      updatedAt: now,
    },

    // === ЛИСТ 2 (Референс 2.jpg): Навыки, Действия, Погони, Погода, Школы, Сл, Концентрация, Прыжки ===
    {
      id: 'print-ref-2',
      name: 'Лист 2: Действия и погони',
      mode: 'print',
      cols: 6,
      rows: 4,
      printFormat: 'a4-landscape',
      themeId: 'crimson-parchment',
      surfaceStyle: 'parchment',
      blocks: [
        { instanceId: 'r2-skills', ruleId: 'skills', x: 0, y: 0, w: 1, h: 2 },
        { instanceId: 'r2-actions', ruleId: 'actions', x: 1, y: 0, w: 3, h: 2 },
        { instanceId: 'r2-chases', ruleId: 'chases', x: 4, y: 0, w: 2, h: 2 },
        { instanceId: 'r2-weather', ruleId: 'weather-tracking', x: 0, y: 2, w: 2, h: 1 },
        { instanceId: 'r2-schools', ruleId: 'magic-schools', x: 0, y: 3, w: 2, h: 1 },
        { instanceId: 'r2-dc', ruleId: 'typical-dc', x: 2, y: 2, w: 1, h: 2 },
        { instanceId: 'r2-conc', ruleId: 'concentration', x: 3, y: 2, w: 2, h: 2 },
        { instanceId: 'r2-jump', ruleId: 'jumping', x: 5, y: 2, w: 1, h: 1 },
        // Пустая зона: (5,3) 1×1 для арта!
      ],
      fillers: [],
      sealed: false,
      updatedAt: now - 1000,
    },

    // === ЛИСТ 3 (Референс 3.jpg): Опасности, Спасброски, Укрытие, Свет, Объекты, Импровиз. урон, Еда ===
    {
      id: 'print-ref-3',
      name: 'Лист 3: Опасности и урон',
      mode: 'print',
      cols: 6,
      rows: 4,
      printFormat: 'a4-landscape',
      themeId: 'crimson-parchment',
      surfaceStyle: 'parchment',
      blocks: [
        { instanceId: 'r3-hazards', ruleId: 'hazards', x: 0, y: 0, w: 2, h: 2 },
        { instanceId: 'r3-death', ruleId: 'death-saves', x: 0, y: 2, w: 2, h: 2 },
        { instanceId: 'r3-cover', ruleId: 'cover', x: 2, y: 0, w: 2, h: 1 },
        { instanceId: 'r3-light', ruleId: 'light-obscured', x: 2, y: 1, w: 2, h: 2 },
        { instanceId: 'r3-improv', ruleId: 'improvised-damage', x: 4, y: 0, w: 2, h: 2 },
        { instanceId: 'r3-objects', ruleId: 'object-ac-hp', x: 4, y: 2, w: 2, h: 1 },
        { instanceId: 'r3-food', ruleId: 'food-water', x: 4, y: 3, w: 2, h: 1 },
        // Пустая зона: (2,3) 2×1 для панорамного арта!
      ],
      fillers: [],
      sealed: false,
      updatedAt: now - 2000,
    },

    // === ЛИСТ 4 (Референс 4.jpg): Все 15 состояний D&D 5e 2024 в 3 колонки ===
    {
      id: 'print-ref-4',
      name: 'Лист 4: Состояния',
      mode: 'print',
      cols: 6,
      rows: 4,
      printFormat: 'a4-landscape',
      themeId: 'crimson-parchment',
      surfaceStyle: 'parchment',
      blocks: [
        { instanceId: 'r4-cond-1', ruleId: 'conditions', x: 0, y: 0, w: 6, h: 4 },
      ],
      fillers: [],
      sealed: false,
      updatedAt: now - 3000,
    },
  ];
}

export function createInitialTemplates(): ScreenTemplate[] {
  const now = Date.now();
  return [
    // === ЭЛЕКТРОННЫЕ ШИРМЫ (3 готовых шаблона из 5 возможных) ===
    {
      id: 'digital-combat-1',
      name: 'Бой и Состояния',
      mode: 'digital',
      cols: 6,
      rows: 4,
      printFormat: 'a4-landscape',
      themeId: 'obsidian-gold',
      surfaceStyle: 'hearthstone',
      blocks: [
        { instanceId: 'd1-actions', ruleId: 'actions', x: 0, y: 0, w: 2, h: 2 },
        { instanceId: 'd1-conditions', ruleId: 'conditions', x: 2, y: 0, w: 2, h: 2 },
        { instanceId: 'd1-death', ruleId: 'death-saves', x: 4, y: 0, w: 2, h: 2, backRuleId: 'rest-healing' },
        { instanceId: 'd1-cover', ruleId: 'cover', x: 0, y: 2, w: 2, h: 1 },
        { instanceId: 'd1-masteries', ruleId: 'weapon-masteries', x: 2, y: 2, w: 2, h: 2 },
        { instanceId: 'd1-dc', ruleId: 'typical-dc', x: 4, y: 2, w: 1, h: 2 },
      ],
      fillers: [],
      sealed: false,
      updatedAt: now,
    },
    {
      id: 'digital-explore-2',
      name: 'Исследование и Погони',
      mode: 'digital',
      cols: 6,
      rows: 4,
      printFormat: 'a4-landscape',
      themeId: 'emerald-tavern',
      surfaceStyle: 'hearthstone',
      blocks: [
        { instanceId: 'd2-light', ruleId: 'light-obscured', x: 0, y: 0, w: 2, h: 2 },
        { instanceId: 'd2-hazards', ruleId: 'hazards', x: 2, y: 0, w: 2, h: 2 },
        { instanceId: 'd2-chases', ruleId: 'chases', x: 4, y: 0, w: 2, h: 2 },
        { instanceId: 'd2-weather', ruleId: 'weather-tracking', x: 0, y: 2, w: 2, h: 2 },
        { instanceId: 'd2-skills', ruleId: 'skills', x: 2, y: 2, w: 1, h: 2 },
        { instanceId: 'd2-jumping', ruleId: 'jumping', x: 3, y: 2, w: 2, h: 1 },
      ],
      fillers: [],
      sealed: false,
      updatedAt: now - 1000,
    },
    {
      id: 'digital-gear-3',
      name: 'Снаряжение и Магия',
      mode: 'digital',
      cols: 6,
      rows: 4,
      printFormat: 'a4-landscape',
      themeId: 'arcane-indigo',
      surfaceStyle: 'hearthstone',
      blocks: [
        { instanceId: 'd3-weapons', ruleId: 'weapons', x: 0, y: 0, w: 3, h: 2 },
        { instanceId: 'd3-armor', ruleId: 'armor', x: 3, y: 0, w: 3, h: 2 },
        { instanceId: 'd3-conc', ruleId: 'concentration', x: 0, y: 2, w: 2, h: 2 },
        { instanceId: 'd3-money', ruleId: 'currency-expenses', x: 2, y: 2, w: 2, h: 2 },
      ],
      fillers: [],
      sealed: false,
      updatedAt: now - 2000,
    },

    // === ПЕЧАТНЫЕ ШИРМЫ: 4 готовых листа из референсов 1–4 (+1 свободный слот до 5) ===
    ...createReferencePrintTemplates(now),
  ];
}
