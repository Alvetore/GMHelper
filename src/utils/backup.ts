import { makeId as newId } from './layout';
import * as v from 'valibot';
import type { Design, PlacedBlock, ScreenTemplate, SheetFace, UserImageRecord } from '../types';
import { builtInIds, imageSchema, ruleSchema, templateSchema } from './validation';
import { downloadJson, loadWorkspace, normalizeTemplate, referencedImages, Workspace } from './storage';
import { loadAllUserImages } from './userImages';

const app = 'GMHelper-5e24';

const rules = v.array(ruleSchema);
const images = v.array(imageSchema);
const templates = v.pipe(v.array(templateSchema), v.nonEmpty());
const bundle = v.union([
  v.object({
    app: v.literal(app), version: v.picklist([1, 2]), template: templateSchema,
    customRules: rules, userImages: v.optional(images, []),
  }),
  v.object({
    app: v.literal(app), version: v.literal(3), templates, customRules: rules, userImages: images,
  }),
  // ErrorBoundary backups made before 2.3.1 contained no image data.
  v.object({
    app: v.optional(v.never()), version: v.optional(v.never()), exportedAt: v.string(),
    templates, customRules: rules, userImages: v.optional(images, []),
  }),
]);

export function buildBackup(workspace: Workspace, userImages: UserImageRecord[]) {
  const missing = referencedImages(workspace);
  for (const img of userImages) missing.delete(img.id);
  return {
    app, version: 3, exportedAt: new Date().toISOString(), ...workspace, userImages,
    ...(missing.size ? { missingImages: [...missing] } : {}),
  };
}

export function collectionBundle(current: Workspace, ids: string[], media: UserImageRecord[], includeLibrary: boolean) {
  const templates = current.templates.filter(t => ids.includes(t.id));
  if (!templates.length) throw new Error('Выберите хотя бы один лист.');
  const used = new Set(templates.flatMap(t => t.blocks.flatMap(b => [b.ruleId, b.backRuleId])));
  const libraries = new Set(templates.map(t=>t.system));
  const customRules = current.customRules.filter(r => used.has(r.id) || (includeLibrary && libraries.has(r.system)));
  const subset = { templates, customRules };
  const images = referencedImages(subset);
  const backup = buildBackup(subset, media.filter(img => images.has(img.id)));
  if (backup.missingImages) throw new Error('Не хватает иллюстраций. Проверьте галерею перед экспортом.');
  return backup;
}

export async function downloadBackup(current?: Workspace) {
  const { workspace, damaged, raw } = loadWorkspace();
  let userImages: UserImageRecord[] = [];
  let mediaFailed = false;
  try {
    userImages = await loadAllUserImages();
  } catch {
    mediaFailed = true;
  }
  const backup = buildBackup(current ?? workspace, userImages);
  downloadJson({
    ...backup,
    ...(damaged ? { rawStorage: raw } : {}),
    ...(mediaFailed ? { mediaUnavailable: true } : {}),
  }, `gmhelper-backup-${Date.now()}.json`);
  if (mediaFailed) throw new Error('Скачана копия без картинок. Не удалось прочитать базу изображений.');
  if (backup.missingImages) {
    throw new Error('Копия неполная. Отсутствует изображений: ' + backup.missingImages.length + '. Сохраните исходные данные.');
  }
}

export function usesImage(data: Workspace, imageId: string) {
  return referencedImages(data).has(imageId);
}

function checkIds(items: Array<{ id: string }>) {
  if (new Set(items.map(item => item.id)).size !== items.length) {
    throw new Error('Повторяющиеся идентификаторы в файле.');
  }
}

// Plan all references before the first write. A bundle never replaces an existing record.
export function prepareImport(input: unknown, current: Workspace, existingImages: UserImageRecord[]) {
  const parsed = v.safeParse(bundle, input, { abortEarly: true });
  if (!parsed.success) throw new Error('Неверный формат или версия файла GMHelper.');
  const data = parsed.output;
  const incoming = 'template' in data ? [data.template] : data.templates;
  checkIds(incoming);
  checkIds(data.customRules);
  checkIds(data.userImages);

  const existing = new Map(existingImages.map(i => [i.id, i]));
  const imageIds = new Map<string, string>();
  const newImages: UserImageRecord[] = [];
  for (const img of data.userImages) {
    const prev = existing.get(img.id);
    const id = prev && prev.dataUrl !== img.dataUrl ? newId('uimg') : img.id;
    imageIds.set(img.id, id);
    if (!prev || id !== img.id) newImages.push({ ...img, id });
  }

  function imageId(id: string) {
    const mapped = imageIds.get(id);
    if (mapped) return mapped;
    if (data.version !== 2 && data.version !== 3 && existing.has(id)) return id;
    throw new Error('В файле отсутствует изображение. Повторите экспорт с исходного устройства.');
  }

  const ruleIds = new Map<string, string>();
  const currentRules = new Map(current.customRules.map(r => [r.id, r]));
  const newRules = data.customRules.flatMap(rule => {
    const candidate = {
      ...rule,
      sections: rule.sections.map(s =>
        s.type === 'image' && s.imageId ? { ...s, imageId: imageId(s.imageId) } : s,
      ),
    };
    const prev = currentRules.get(rule.id);
    const same = prev && JSON.stringify(v.parse(ruleSchema, prev)) === JSON.stringify(candidate);
    const id = prev && !same ? newId('custom') : rule.id;
    ruleIds.set(rule.id, id);
    return same ? [] : [{ ...candidate, id }];
  });

  function ruleId(id: string) {
    if (builtInIds.has(id)) return id;
    const mapped = ruleIds.get(id);
    if (!mapped) throw new Error('В наборе нет определения одного из блоков.');
    return mapped;
  }

  const src = (s?: string) => s?.startsWith('uimg:') ? 'uimg:' + imageId(s.slice(5)) : s;
  const design = (d: Design) => ({ ...d, src: src(d.src) });
  const face = (f: SheetFace) => ({
    design: f.design && design(f.design),
    decorations: f.decorations?.map(d => ({ ...d, src: src(d.src) })),
  });
  const imported = incoming.map((t): ScreenTemplate => {
    const blocks = t.blocks.map(b => ({
      ...b, design: b.design && design(b.design), ruleId: ruleId(b.ruleId), backRuleId: b.backRuleId && ruleId(b.backRuleId),
    }));
    const byId = new Map(blocks.map(b => [b.instanceId, b]));
    // Layouts are geometry caches. Never resurrect old notes, deleted blocks or stale IDs.
    const layoutsByFormat = t.layoutsByFormat && Object.fromEntries(
      Object.entries(t.layoutsByFormat).map(([format, layout]) => [
        format, layout.flatMap(({ instanceId, x, y, w, h }: PlacedBlock) => {
          const block = byId.get(instanceId);
          return block ? [{ ...block, x, y, w, h }] : [];
        }),
      ]),
    );
    const fillers = t.fillers.map(f => f.sketchSrc.startsWith('uimg:')
      ? { ...f, sketchSrc: 'uimg:' + imageId(f.sketchSrc.slice(5)) }
      : f);
    return normalizeTemplate({
      ...t, id: newId('imp'), name: t.name + ' (импорт)', updatedAt: Date.now(),
      ...face(t), playerFace: t.playerFace && face(t.playerFace),
      savedStyles: t.savedStyles?.map(s => ({ ...s, design: design(s.design) })),
      blocks, layoutsByFormat, fillers,
    });
  });
  return {
    workspace: {
      templates: [...current.templates, ...imported],
      customRules: [...newRules, ...current.customRules],
    },
    first: imported[0],
    newImages,
    count: imported.length,
  };
}
