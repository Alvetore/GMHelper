// @vitest-environment jsdom
import React, { act } from 'react';
import { createRoot, Root } from 'react-dom/client';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { IDBFactory } from 'fake-indexeddb';
import { App } from '../../App';
import { createInitialTemplates } from '../../data/presets';
import { hasOverlappingBlocks } from '../emptyCellFiller';
import { loadWorkspace, readStorage } from '../storage';
import { buildBackup } from '../backup';
import { loadAllUserImages } from '../userImages';

let root: Root;
const select = (selector: string) => {
  const element = document.querySelector<HTMLElement>(selector);
  if (!element) throw new Error('Missing element ' + selector);
  return element;
};
const click = (selector: string) => act(() => select(selector).click());
const type = (selector: string, value: string) => act(() => {
  const field = select(selector);
  Object.getOwnPropertyDescriptor(Object.getPrototypeOf(field), 'value')!.set!.call(field, value);
  field.dispatchEvent(new Event('input', { bubbles: true }));
});
const mount = async () => {
  root = createRoot(document.body.appendChild(document.createElement('div')));
  await act(async () => root.render(<App />));
};

beforeEach(() => {
  localStorage.clear();
  vi.stubGlobal('indexedDB', new IDBFactory());
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
  vi.stubGlobal('ResizeObserver', class { observe() {} disconnect() {} });
});

afterEach(() => {
  act(() => root.unmount());
  document.body.replaceChildren();
  vi.unstubAllGlobals();
});

it('undoes only the last edit across NPC damage, style and creation of a new screen', async () => {
  await mount();
  click('.tpl-add-btn');
  click('.btn-create-npc');
  click('.npc-modal-card [type="submit"]');
  click('button[title*="Псевдо-3D"]');
  click('.npc-hp-btn');
  expect(select('.npc-hp-num').textContent).toBe('6/11');
  click('.tpl-undo-btn');
  expect(select('.npc-hp-num').textContent).toBe('11/11');
  expect(select('.screen-card-slot').className).toContain('surface-tablet-3d');
  click('.tpl-add-btn');
  click('.tpl-undo-btn');
  expect(document.querySelectorAll('.tpl-tab')).toHaveLength(4);
  expect(loadWorkspace().workspace.templates.at(-1)?.blocks).toHaveLength(1);
});

it('groups typing and does not roll back a previous edit on a different screen', async () => {
  await mount();
  click('button[title*="Псевдо-3D"]');
  click('.tpl-tab:nth-child(2)');
  click('[title^="Перевернуть скрижаль"]');
  type('.gm-note-input', 'Мост');
  type('.gm-note-input', 'Мост, Сл 14');
  expect(loadWorkspace().workspace.templates[1].blocks[0].backNote).toBe('Мост, Сл 14');
  click('.tpl-undo-btn');
  const { templates } = loadWorkspace().workspace;
  expect(templates[1].blocks[0].backNote).toBeUndefined();
  expect(templates[0].surfaceStyle).toBe('tablet-3d');
});

it('restores a deleted definition and all its front and back references together', async () => {
  const templates = createInitialTemplates();
  templates[0].blocks[0].ruleId = 'my-rule';
  templates[1].blocks[0].backRuleId = 'my-rule';
  localStorage.setItem('gmhelper_templates_v1', JSON.stringify(templates));
  localStorage.setItem('gmhelper_custom_rules_v1', JSON.stringify([{
    id: 'my-rule', title: 'Пробный', categories: ['combat'], source: 'Свой блок', isCustom: true,
    sections: [{ type: 'text', paragraphs: ['Текст'] }], defaultSize: { w: 2, h: 2 },
  }]));
  await mount();
  click('.lib-del-btn');
  expect(loadWorkspace().workspace.templates[1].blocks[0].backRuleId).toBeUndefined();
  click('.tpl-undo-btn');
  expect(select('.tablet-title').textContent).toBe('Пробный');
  const { workspace, damaged } = loadWorkspace();
  expect(damaged).toBe(false);
  expect(workspace.templates[1].blocks[0].backRuleId).toBe('my-rule');
  expect(workspace.customRules).toHaveLength(1);
});

it('expands a collapsed card without covering a newly placed NPC', async () => {
  await mount();
  click('[title="Свернуть до заголовка"]');
  click('.btn-create-npc');
  click('.npc-modal-card [type="submit"]');
  click('[title="Развернуть свиток"]');
  const t = JSON.parse(readStorage().templates!)[0];
  expect(t.blocks).toHaveLength(7);
  expect(t.blocks[0].collapsed).toBe(false);
  expect(t.blocks.at(-1).y).toBe(2);
  expect(hasOverlappingBlocks(t.blocks)).toBe(false);
  click('.tpl-undo-btn');
  expect(loadWorkspace().workspace.templates[0].blocks[0].collapsed).toBe(true);
});

it('protects corrupt storage even when the editor changes', async () => {
  localStorage.setItem('gmhelper_custom_rules_v1', '{');
  await mount();
  expect(select('[role="alert"]').textContent).toContain('приостановлено');
  click('.tpl-add-btn');
  expect(readStorage()).toEqual({ templates: null, customRules: '{' });
});

it('rolls back imported media on a failed save and restores the entire backup on retry', async () => {
  const [template] = createInitialTemplates();
  template.blocks[0].backNote = 'За воротами';
  template.blocks[0].backRuleId = 'port-map';
  const image = {
    id: 'port', name: 'Порт', dataUrl: 'data:image/png;base64,QQ==', width: 10, height: 10, createdAt: 1,
  };
  const archive = buildBackup({
    templates: [template],
    customRules: [{
      id: 'port-map', title: 'Порт', source: 'Свой блок', categories: ['exploration'],
      sections: [{ type: 'image', imageId: 'port' }], defaultSize: { w: 2, h: 2 },
    }],
  }, [image]);
  await mount();
  const input = select('input[accept="application/json"]');
  Object.defineProperty(input, 'files', { value: [{ text: async () => JSON.stringify(archive) }] });
  const upload = async () => {
    act(() => { input.dispatchEvent(new Event('change', { bubbles: true })); });
    // Let IndexedDB finish and React commit before inspecting the UI.
    for (let i = 0; i < 100 && select('.app-shell').getAttribute('aria-busy') === 'true'; i++) {
      await act(async () => { await new Promise(resolve => setTimeout(resolve, 10)); });
    }
    expect(select('.app-shell').getAttribute('aria-busy')).toBe('false');
  };
  const set = Storage.prototype.setItem;
  const spy = vi.spyOn(Storage.prototype, 'setItem').mockImplementation(function (this: Storage, key, value) {
    if (key === 'gmhelper_templates_v1') throw new DOMException('quota', 'QuotaExceededError');
    set.call(this, key, value);
  });
  try {
    await upload();
    expect(select('[role="alert"]').textContent).toContain('свободное место');
    expect(readStorage()).toEqual({ templates: null, customRules: null });
    expect(await loadAllUserImages()).toEqual([]);
  } finally {
    spy.mockRestore();
  }
  await upload();
  expect(document.querySelector('[role="alert"]')).toBeNull();
  const { workspace, damaged } = loadWorkspace();
  expect(damaged).toBe(false);
  expect(workspace.templates).toHaveLength(8);
  expect(workspace.templates.at(-1)?.blocks[0]).toMatchObject({ backNote: 'За воротами', backRuleId: 'port-map' });
  expect(workspace.customRules[0].sections[0]).toMatchObject({ imageId: 'port' });
  expect(await loadAllUserImages()).toEqual([image]);
  click('.tpl-undo-btn');
  expect(loadWorkspace().workspace.templates).toHaveLength(7);
  expect(loadWorkspace().workspace.customRules).toHaveLength(0);
});

it('retains a custom grid across print formats and ignores sheet shortcuts in paper settings', async () => {
  const sheets = createInitialTemplates();
  const print = sheets[3];
  print.cols = 9;
  print.rows = print.minRows = 6;
  print.blocks[0].x = 6;
  localStorage.setItem('gmhelper_templates_v1', JSON.stringify(sheets));
  await mount();
  click('.mode-segmented button:nth-child(2)');
  click('.paper-option');
  act(() => { select('[role="dialog"]').dispatchEvent(new KeyboardEvent('keydown', { key: '2', bubbles: true })); });
  click('.studio-panel .icon-close');
  click('.print-format-group button:nth-of-type(3)');
  const switched = loadWorkspace();
  expect(switched.damaged).toBe(false);
  expect(switched.workspace.templates[3].printFormat).not.toBe(print.printFormat);
  act(() => root.unmount());
  await mount();
  click('.print-format-group button:first-of-type');
  const restored = loadWorkspace();
  expect(restored.damaged).toBe(false);
  expect(restored.workspace.templates[3]).toMatchObject({
    printFormat: print.printFormat, cols: 9, rows: 6, blocks: print.blocks,
  });
});

it('uses the print paper color for an empty player side and excludes GM cards from player output', async () => {
  await mount();
  click('.mode-segmented button:nth-child(2)');
  click('.paper-option + .paper-option');
  expect(select('.design-canvas').style.backgroundColor).toBe('rgb(255, 255, 255)');
  click('.studio-panel .icon-close');
  click('.btn-print-export');
  expect(document.querySelectorAll('.book-output .print-block')).toHaveLength(4);
  const field = select('.book-options select') as HTMLSelectElement;
  act(() => {
    field.value = 'players';
    field.dispatchEvent(new Event('change', { bubbles: true }));
  });
  expect(select('.book-output .print-grid').textContent).toBe('');
  expect(document.querySelector('.book-output .print-block')).toBeNull();
  expect(select('.book-options [role="alert"]').textContent).toContain('Пустой оборот');
});

it('saves player art synchronously alongside fold marks before the editor closes', async () => {
  await mount();
  click('.mode-segmented button:nth-child(2)');
  click('.paper-option');
  type('.studio-fields label:last-child input', '1');
  click('.studio-panel .btn-primary');
  click('.paper-option + .paper-option');
  const background = select('.design-columns .studio-stack > label select') as HTMLSelectElement;
  const image = Array.from(background.options).find(o => o.text === 'Дракон над горами')!;
  act(() => {
    background.value = image.value;
    background.dispatchEvent(new Event('change', { bubbles: true }));
  });
  click('.design-preview .btn-primary');
  act(() => root.unmount());
  const saved = loadWorkspace();
  expect(saved.damaged).toBe(false);
  expect(saved.workspace.templates[3]).toMatchObject({
    paper: { folds: 1 }, playerFace: { design: { src: image.value } },
  });
  await mount();
  click('.paper-option + .paper-option');
  expect(select('.design-canvas').style.backgroundImage).toContain(image.value);
});

it('resets table fields on opening a fresh composer', async () => {
  await mount();
  click('.btn-create-custom');
  click('.kind-btn:nth-child(2)');
  type('.cte-table input', 'Секрет');
  click('.modal-head .icon-close');
  click('.btn-create-custom');
  click('.kind-btn:nth-child(2)');
  expect((select('.cte-table input') as HTMLInputElement).value).toBe('1к6');
});

it('duplicates, undoes, redoes and starts a fresh history branch', async () => {
  await mount();
  click('.tpl-menu-wrap button');
  click('.tpl-menu-dropdown button:nth-child(2)');
  expect(document.querySelectorAll('.tpl-tab')).toHaveLength(4);
  click('.tpl-undo-btn');
  expect(document.querySelectorAll('.tpl-tab')).toHaveLength(3);
  click('.tpl-redo-btn');
  expect(document.querySelectorAll('.tpl-tab')).toHaveLength(4);
  click('.tpl-undo-btn');
  click('.block-actions');
  click('.studio-actions button');
  expect(loadWorkspace().workspace.templates[0].blocks[0].locked).toBe(true);
  expect((select('.tpl-redo-btn') as HTMLButtonElement).disabled).toBe(true);
});

it('finds back notes and remembers favorites and the last open sheet', async () => {
  const sheets = createInitialTemplates();
  sheets[1].blocks[0].backNote = 'За воротами';
  localStorage.setItem('gmhelper_templates_v1', JSON.stringify(sheets));
  await mount();
  click('.favorite-btn');
  click('[title*="Ctrl+K"]');
  type('.studio-body input', 'воротами');
  click('.search-section button:nth-child(2)');
  expect(select('.studio-preview').textContent).toContain('За воротами');
  act(() => root.unmount());
  await mount();
  expect(select('.tpl-tab.active').textContent).toContain('Исследование');
  expect(select('.favorite-btn').getAttribute('aria-pressed')).toBe('true');
  click('button[title^="Режим игры"]');
  expect(document.querySelector('.block-actions')).toBeNull();
  expect(document.querySelector('.lib-add-btn')).toBeNull();
  expect((select('.gm-note-input') as HTMLTextAreaElement).readOnly).toBe(true);
});

it('saves an individual style and a free illustration, retaining both across load and undo', async () => {
  await mount();
  click('.block-actions');
  click('.studio-actions button:nth-child(2)');
  type('.studio-body input[type=range]', '135');
  type('.studio-body input[placeholder="Необязательно"]', 'Крупный');
  click('.studio-body > .btn-primary');
  click('.tpl-menu-wrap button');
  click('.tpl-menu-dropdown button');
  click('.design-columns .studio-stack .studio-actions button');
  click('.studio-body > .btn-primary');
  const {workspace, damaged} = loadWorkspace();
  expect(damaged).toBe(false);
  expect(workspace.templates[0].decorations?.[0].kind).toBe('image');
  expect(workspace.templates[0].savedStyles?.[0].design.scale).toBe(135);
  click('.tpl-undo-btn');
  expect(loadWorkspace().workspace.templates[0].decorations).toBeUndefined();
  expect(loadWorkspace().workspace.templates[0].blocks[0].design?.scale).toBe(135);
});

it('creates an independent neutral library and opens a ready collection with live glossary links', async () => {
  await mount();
  click('.library-header .studio-action');
  type('.studio-body input', '');
  click('.studio-body .btn-primary');
  expect(document.querySelectorAll('.library-item')).toHaveLength(0);
  expect(document.querySelector('.btn-create-npc')).toBeNull();
  click('.btn-create-custom');
  expect((select('.rich-textarea') as HTMLTextAreaElement).value).toBe('');
  click('.kind-btn:nth-child(2)');
  expect((select('.cte-table input') as HTMLInputElement).value).toBe('Название');
  click('.modal-head .icon-close');
  click('.library-header .studio-action');
  click('.studio-body .studio-actions button:nth-child(3)');
  click('.search-section button:nth-child(2)');
  expect(document.querySelectorAll('.library-item')).toHaveLength(4);
  click('.screen-card-slot .glossary-kw');
  expect(select('.glossary-title').textContent).toMatch(/Аспект|Успех/);
  expect(loadWorkspace().damaged).toBe(false);
});
