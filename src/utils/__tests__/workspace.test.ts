// @vitest-environment jsdom
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { IDBFactory } from 'fake-indexeddb';
import { createInitialTemplates, createReferencePrintTemplates, referenceLayout } from '../../data/presets';
import { PRINT_FORMATS } from '../../data/themes';
import type { RuleBlock, UserImageRecord } from '../../types';
import { buildBackup, prepareImport, usesImage } from '../backup';
import { hasOverlappingBlocks } from '../emptyCellFiller';
import { buildTemplateBundlePayload, loadWorkspace, readStorage, saveWorkspace } from '../storage';
import { addUserImages, loadAllUserImages } from '../userImages';

const map: RuleBlock = {
  id: 'my-map', title: 'Карта', source: 'Свой блок', categories: ['exploration'],
  isCustom: true, defaultSize: { w: 2, h: 2 }, sections: [{ type: 'image', imageId: 'im1' }],
};
const img: UserImageRecord = {
  id: 'im1', name: 'Порт', dataUrl: 'data:image/png;base64,QQ==', width: 10, height: 10, createdAt: 1,
};
function fixture() {
  const templates = createInitialTemplates();
  const t = templates[3];
  t.blocks[0].ruleId = map.id;
  t.blocks[1].backRuleId = map.id;
  t.blocks[1].backNote = 'Код';
  t.layoutsByFormat = { 'a4-landscape': t.blocks };
  t.fillers = [{
    id: 'f', x: 5, y: 3, w: 1, h: 1, aspectKey: '1x1', variantIndex: 0,
    runeId: 'd20-sigil', sketchSrc: 'uimg:im1', label: 'Карта', delayMs: 0,
  }];
  return { templates, customRules: [map] };
}

beforeEach(() => {
  localStorage.clear();
  vi.stubGlobal('indexedDB', new IDBFactory());
});

describe('storage and imports', () => {
  it('recovers intact templates without modifying damaged raw data', () => {
    const data = fixture();
    const raw = JSON.stringify([...data.templates, { ...data.templates[0], id: 'bad', fillers: [null] }]);
    localStorage.setItem('gmhelper_templates_v1', raw);
    localStorage.setItem('gmhelper_custom_rules_v1', JSON.stringify(data.customRules));
    const result = loadWorkspace();
    expect(result.damaged).toBe(true);
    expect(result.workspace.templates).toHaveLength(7);
    expect(result.workspace.templates[3].blocks[1].backNote).toBe('Код');
    expect(readStorage().templates).toBe(raw);
  });

  it('rejects concurrent overwrites and rolls back a partially failed local write', () => {
    const before = saveWorkspace(fixture(), readStorage());
    expect(loadWorkspace().damaged).toBe(false);
    expect(() => saveWorkspace(fixture(), { templates: null, customRules: null })).toThrow(/вкладке/);
    const set = Storage.prototype.setItem;
    const spy = vi.spyOn(Storage.prototype, 'setItem').mockImplementation(function (this: Storage, key, value) {
      if (key === 'gmhelper_templates_v1') throw new Error('quota');
      set.call(this, key, value);
    });
    try {
      expect(() => saveWorkspace({ templates: [], customRules: [] }, before)).toThrow('quota');
      expect(readStorage()).toEqual(before);
    } finally {
      spy.mockRestore();
    }
  });

  it('restores full backups and remaps conflicting IDs across fronts, backs, art and saved layouts', () => {
    const data = fixture();
    const design = { src: 'uimg:im1', font: 'serif' as const, scale: 125, paper: '#bbaaff' };
    data.templates[3].savedStyles = [{name:'Туман', design}];
    data.templates[3].playerFace = {design};
    data.templates[3].blocks[0].design = design;
    const local = { ...data, customRules: [{ ...map, title: 'Новая редакция' }] };
    const plan = prepareImport(buildBackup(data, [img]), local, [{ ...img, dataUrl: 'data:image/png;base64,Qg==' }]);
    const t = plan.workspace.templates[10];
    const rule = plan.workspace.customRules[0];
    const imageId = plan.newImages[0].id;
    expect(plan.count).toBe(7);
    expect(t.mode).toBe('print');
    expect(imageId).not.toBe(img.id);
    expect(rule.id).not.toBe(map.id);
    expect(t.blocks[0].ruleId).toBe(rule.id);
    expect(t.blocks[1].backRuleId).toBe(rule.id);
    expect(t.layoutsByFormat?.['a4-landscape']?.[0].ruleId).toBe(rule.id);
    expect(t.fillers[0].sketchSrc).toBe('uimg:' + imageId);
    expect(t.blocks[0].design).toMatchObject({ scale:125, src:'uimg:' + imageId });
    expect(t.savedStyles?.[0].design.src).toBe('uimg:' + imageId);
    expect(t.playerFace?.design?.src).toBe('uimg:' + imageId);
    expect(rule.sections[0]).toMatchObject({ imageId });
    expect(usesImage(plan.workspace, imageId)).toBe(true);
    expect(plan.workspace.customRules[1].title).toBe('Новая редакция');
    expect(prepareImport(buildBackup(data, [img]), data, [img]).newImages).toHaveLength(0);
    expect(prepareImport(buildBackup(data, [img]), data, [img]).workspace.customRules).toHaveLength(1);
  });

  it('recognizes old backups and single-template packages, preserving print mode', () => {
    const data = fixture();
    const legacy = { ...data, exportedAt: new Date().toISOString() };
    expect(prepareImport(legacy, data, [img]).count).toBe(7);
    const payload = buildTemplateBundlePayload(data.templates[3], [map], [img]);
    expect(prepareImport(payload, data, []).first.mode).toBe('print');
    expect(prepareImport({ ...payload, version: 1, userImages: undefined }, data, [img]).count).toBe(1);
    expect(() => buildTemplateBundlePayload(data.templates[3], [map], [])).toThrow(/изображения/);
    expect(buildBackup(data, []).missingImages).toEqual(['im1']);
    expect(buildBackup(data, [img]).missingImages).toBeUndefined();
  });

  it('rejects malformed or incomplete bundles before writing anything', async () => {
    const data = fixture();
    const payload = buildTemplateBundlePayload(data.templates[3], [map], [img]);
    for (const patch of [
      { version: 99 }, { app: 'unknown' }, { customRules: [] }, { userImages: [] },
      { customRules: [{ ...map, sections: [{ type: 'npc' }] }] },
      { template: { ...payload.template, themeId: 'bad' } },
      { template: { ...payload.template, cols: 1e9 } },
      { template: { ...payload.template, blocks: [{ ...payload.template.blocks[0], x: -1 }] } },
      { userImages: [img, img] },
    ]) expect(() => prepareImport({ ...payload, ...patch }, data, [])).toThrow();
    expect(await loadAllUserImages()).toEqual([]);
    expect(readStorage().templates).toBeNull();
  });

  it('aborts the entire batch on a conflicting IndexedDB insert', async () => {
    await addUserImages([img]);
    await expect(addUserImages([{ ...img, id: 'new' }, img])).rejects.toBeDefined();
    expect(await loadAllUserImages()).toEqual([img]);
  });
});

it('fits every reference layout into its paper grid, without overlaps', () => {
  for (const t of createReferencePrintTemplates()) {
    for (const fmt of Object.values(PRINT_FORMATS)) {
      const blocks = referenceLayout(t.blocks, fmt.id)!;
      expect(blocks).toHaveLength(t.blocks.length);
      expect(hasOverlappingBlocks(blocks)).toBe(false);
      for (const b of blocks) {
        expect(b.x + b.w).toBeLessThanOrEqual(fmt.cols);
        expect(b.y + b.h).toBeLessThanOrEqual(fmt.rows);
      }
    }
  }
});
