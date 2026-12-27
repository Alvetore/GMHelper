export type AppMode = 'digital' | 'print';

export type DigitalSurfaceStyle = 'hearthstone' | 'tablet-3d' | 'minimal' | 'parchment';

export type ColorThemeId =
  | 'obsidian-gold'
  | 'crimson-parchment'
  | 'emerald-tavern'
  | 'arcane-indigo'
  | 'slate-minimal';

export type PrintFormatId =
  | 'a4-landscape'
  | 'a4-portrait'
  | 'a5-landscape'
  | 'a5-portrait';

export type RuleSource = 'PHB 2024' | 'DMG 2024' | 'Свой блок';

export type RuleCategory =
  | 'combat'
  | 'conditions'
  | 'exploration'
  | 'equipment'
  | 'magic'
  | 'saves'
  | 'glossary'
  | 'money'
  | 'npc'
  | 'gm-tools';

export type GlossaryCategory =
  | 'condition'
  | 'action'
  | 'rule'
  | 'spell'
  | 'item'
  | 'mastery';

export interface GlossaryEntry {
  id: string;
  term: string;
  enTerm: string;
  category: GlossaryCategory;
  aliases: string[];
  summary: string;
  bullets?: string[];
}

export interface TableContentSection {
  type: 'table';
  caption?: string;
  headers: string[];
  rows: Array<
    | { kind: 'row'; cells: string[] }
    | { kind: 'group'; label: string }
  >;
  compact?: boolean;
}

export interface EntryItem {
  title: string;
  enTag?: string;
  text?: string;
  bullets?: string[];
}

export interface EntriesContentSection {
  type: 'entries';
  heading?: string;
  items: EntryItem[];
  columns?: 1 | 2;
}

export interface TextContentSection {
  type: 'text';
  heading?: string;
  paragraphs: string[];
  callout?: string;
  richMarkdown?: string;
}

export interface GridListContentSection {
  type: 'grid-list';
  groups: Array<{
    title: string;
    items: string[];
  }>;
}

export interface ImageContentSection {
  type: 'image';
  imageId?: string;
  src?: string;
  caption?: string;
  fit?: 'contain' | 'cover';
}

export interface NpcAbilityScores {
  str: number;
  dex: number;
  con: number;
  int: number;
  wis: number;
  cha: number;
}

export interface NpcContentSection {
  type: 'npc';
  role?: string;
  cr?: string;
  ac: string;
  hp: number;
  hpFormula?: string;
  speed: string;
  initiative?: string;
  abilities: NpcAbilityScores;
  skills?: string;
  senses?: string;
  languages?: string;
  resistances?: string;
  traits?: string;
  actions?: string;
  reactions?: string;
  appearance?: string;
}

export type RuleContentSection =
  | TableContentSection
  | EntriesContentSection
  | TextContentSection
  | GridListContentSection
  | ImageContentSection
  | NpcContentSection;

export interface UserImageRecord {
  id: string;
  name: string;
  dataUrl: string;
  width: number;
  height: number;
  createdAt: number;
}

export type ResizeDirection = 'n' | 's' | 'e' | 'w' | 'ne' | 'nw' | 'se' | 'sw';

export interface RuleBlock {
  system?: string;
  id: string;
  title: string;
  enTitle?: string;
  source: RuleSource;
  categories: RuleCategory[];
  popular?: boolean;
  isCustom?: boolean;
  defaultSize: { w: number; h: number };
  sections: RuleContentSection[];
  detailedBack?: {
    title: string;
    paragraphs: string[];
    tips?: string[];
  };
}

export interface Design {
  font?: 'book' | 'serif' | 'sans' | 'mono';
  scale?: number;
  ink?: string;
  paper?: string;
  border?: string;
  frame?: 'none' | 'solid' | 'double' | 'dashed';
  opacity?: number;
  src?: string;
}

export interface Decoration {
  id: string;
  kind: 'image' | 'title' | 'line' | 'caption';
  src?: string;
  text: string;
  color: string;
  x: number; y: number; w: number; h: number;
  cropX: number; cropY: number; zoom: number;
  opacity: number;
  size: number;
  behind?: boolean;
}

export interface SheetFace {
  design?: Design;
  decorations?: Decoration[];
}

export interface PlacedBlock {
  design?: Design;
  instanceId: string;
  ruleId: string;
  backRuleId?: string;
  backNote?: string;
  x: number;
  y: number;
  w: number;
  h: number;
  locked?: boolean;
  collapsed?: boolean;
  scrollExpanded?: number;
  flipped?: boolean;
  npcCurrentHp?: number;
}

export type ArtAspectKey =
  | '1x1'
  | '2x1'
  | '1x2'
  | '2x2'
  | '3x1'
  | '1x3'
  | '3x2'
  | '2x3';

export interface EmptyCellFiller {
  id: string;
  x: number;
  y: number;
  w: number;
  h: number;
  aspectKey: ArtAspectKey;
  variantIndex: number;
  runeId: string;
  sketchSrc: string;
  label: string;
  delayMs: number;
  displayMode?: 'auto' | 'sketch' | 'carved' | 'rune';
}

export interface ScreenTemplate extends SheetFace {
  system?: string;
  glossary?: GlossaryEntry[];
  paper?: { width: number; height: number; margin: number; folds: number; mono: boolean };
  playerFace?: SheetFace;
  savedStyles?: { name: string; design: Design }[];
  id: string;
  name: string;
  mode: AppMode;
  cols: number;
  rows: number;
  minRows?: number;
  printFormat: PrintFormatId;
  layoutsByFormat?: Partial<Record<PrintFormatId, PlacedBlock[]>>;
  gridsByFormat?: Partial<Record<PrintFormatId, { cols: number; rows: number }>>;
  themeId: ColorThemeId;
  surfaceStyle: DigitalSurfaceStyle;
  blocks: PlacedBlock[];
  fillers: EmptyCellFiller[];
  sealed: boolean;
  updatedAt: number;
}

export interface ColorThemeDef {
  id: ColorThemeId;
  name: string;
  description: string;
  accent: string;
  accentSoft: string;
  headingColor: string;
  tableStripe: string;
  tableHeaderBg: string;
  runeGlow: string;
  printBg: string;
  printBorder: string;
}
