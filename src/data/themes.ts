import { ColorThemeDef, ColorThemeId, PrintFormatId, RuleCategory } from '../types';

export const COLOR_THEMES: Record<ColorThemeId, ColorThemeDef> = {
  'obsidian-gold': {
    id: 'obsidian-gold',
    name: 'Обсидиан и Золото',
    description: 'Тёмный камень с тёплым золотым свечением (Hearthstone)',
    accent: '#d8a956',
    accentSoft: 'rgba(216, 169, 86, 0.18)',
    headingColor: '#7a251f',
    tableStripe: '#f8e6d1',
    tableHeaderBg: '#f1d4b5',
    runeGlow: '#f2c46d',
    printBg: '#fffdf9',
    printBorder: '#d8b994',
  },
  'crimson-parchment': {
    id: 'crimson-parchment',
    name: 'Классика 5e24',
    description: 'Палитра официальной ширмы (референс 1–4)',
    accent: '#9c362c',
    accentSoft: 'rgba(156, 54, 44, 0.16)',
    headingColor: '#7b1f1b',
    tableStripe: '#fce4d2',
    tableHeaderBg: '#f6d2b8',
    runeGlow: '#e57c5e',
    printBg: '#ffffff',
    printBorder: '#e2bfa8',
  },
  'emerald-tavern': {
    id: 'emerald-tavern',
    name: 'Изумрудный Гримуар',
    description: 'Глубокий хвойный сланец и мягкий шалфей',
    accent: '#4aa37b',
    accentSoft: 'rgba(74, 163, 123, 0.18)',
    headingColor: '#1d5642',
    tableStripe: '#e2f0e8',
    tableHeaderBg: '#cde4d7',
    runeGlow: '#5be0a6',
    printBg: '#fbfdfb',
    printBorder: '#a9cab7',
  },
  'arcane-indigo': {
    id: 'arcane-indigo',
    name: 'Астральный Индиго',
    description: 'Ночная обсерватория и рунический аметист',
    accent: '#8f7cf5',
    accentSoft: 'rgba(143, 124, 245, 0.2)',
    headingColor: '#432d7c',
    tableStripe: '#ece8fa',
    tableHeaderBg: '#ddd6f5',
    runeGlow: '#a996ff',
    printBg: '#fcfbff',
    printBorder: '#c2b6e6',
  },
  'slate-minimal': {
    id: 'slate-minimal',
    name: 'Графит Минимал',
    description: 'Сдержанный монохром с холодным серебром',
    accent: '#90a4b8',
    accentSoft: 'rgba(144, 164, 184, 0.18)',
    headingColor: '#253240',
    tableStripe: '#ebeff3',
    tableHeaderBg: '#dce3ea',
    runeGlow: '#9ec5e8',
    printBg: '#ffffff',
    printBorder: '#c2ccd6',
  },
};

export const PRINT_FORMATS: Record<
  PrintFormatId,
  {
    id: PrintFormatId;
    label: string;
    shortLabel: string;
    widthMm: number;
    heightMm: number;
    paperWidthPx: number;
    paperHeightPx: number;
    cols: number;
    rows: number;
  }
> = {
  'a4-landscape': {
    id: 'a4-landscape',
    label: 'A4 Альбомный (297 × 210 мм)',
    shortLabel: 'A4 Альбом',
    widthMm: 297,
    heightMm: 210,
    paperWidthPx: 1122,
    paperHeightPx: 794,
    cols: 6,
    rows: 4,
  },
  'a4-portrait': {
    id: 'a4-portrait',
    label: 'A4 Книжный (210 × 297 мм)',
    shortLabel: 'A4 Книга',
    widthMm: 210,
    heightMm: 297,
    paperWidthPx: 794,
    paperHeightPx: 1122,
    cols: 4,
    rows: 7,
  },
  'a5-landscape': {
    id: 'a5-landscape',
    label: 'A5 Альбомный (210 × 148 мм)',
    shortLabel: 'A5 Альбом',
    widthMm: 210,
    heightMm: 148,
    paperWidthPx: 794,
    paperHeightPx: 560,
    cols: 4,
    rows: 3,
  },
  'a5-portrait': {
    id: 'a5-portrait',
    label: 'A5 Книжный (148 × 210 мм)',
    shortLabel: 'A5 Книга',
    widthMm: 148,
    heightMm: 210,
    paperWidthPx: 560,
    paperHeightPx: 794,
    cols: 3,
    rows: 5,
  },
};

export const RULE_CATEGORY_LABELS: Record<RuleCategory, string> = {
  combat: 'Сражения',
  conditions: 'Состояния',
  saves: 'Спасброски',
  exploration: 'Исследование',
  equipment: 'Снаряжение',
  magic: 'Магия',
  money: 'Деньги',
  glossary: 'Глоссарий',
  'gm-tools': 'Инструменты ГМ',
};

export const MAX_TEMPLATES_PER_MODE = 5;
