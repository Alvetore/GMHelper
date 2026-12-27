import { expect, it } from 'vitest';
import { createInitialTemplates } from '../../data/presets';
import { changeGrid, copySheet, dropBlocks, reorderSheets, transferBlock } from '../layout';
import { hasOverlappingBlocks, resizeRectWithPushDown } from '../emptyCellFiller';
import { prepareImport, buildBackup } from '../backup';
import { paperFor, printPages } from '../print';
import { collections, createCollection } from '../../data/collections';
import { collectionBundle } from '../backup';
import { glossaryIndex } from '../glossaryIndex';
import { tokenize } from '../../components/RichText';

it('keeps content and custom terms isolated between systems and exports only selected sheets', () => {
  const fate = createCollection(collections[0]);
  const other = createCollection(collections[1]);
  const workspace = {templates:[...fate.templates,...other.templates],customRules:[...fate.customRules,...other.customRules]};
  const payload = collectionBundle(workspace, [fate.templates[0].id], [], true);
  expect(payload.templates).toHaveLength(1);
  expect(payload.customRules).toEqual(fate.customRules);
  const target = {templates:other.templates,customRules:[{...fate.customRules[0],system:'Моя система'}]};
  const plan = prepareImport(payload, target, []);
  expect(plan.first.blocks[0].ruleId).not.toBe(fate.customRules[0].id);
  expect(plan.first.system).toBe('Fate Core');
  const glossary = glossaryIndex(plan.first.glossary!);
  expect(tokenize('Аспект помогает',false,glossary)[0].kind).toBe('term');
  expect(tokenize('Укрытие',false,glossary)[0].kind).toBe('text');
  expect(tokenize('Укрытие',false)[0].kind).toBe('term');
});

it('orders selected pages with their player backs and validates paper dimensions', () => {
  const sheets=createInitialTemplates().slice(3);
  const data={templates:sheets,customRules:[]};
  sheets[0].paper={width:300,height:180,folds:2,margin:8,mono:true};
  const pages=printPages(sheets,[sheets[2].id,sheets[0].id],'both');
  expect(pages.map(p=>p.player)).toEqual([false,true,false,true]);
  expect(pages[1].sheet).toBe(sheets[0]);
  expect(paperFor(prepareImport(buildBackup(data,[]), data,[]).first)).toEqual(sheets[0].paper);
  sheets[0].paper.margin=95;
  expect(()=>prepareImport(buildBackup(data,[]),data,[])).toThrow();
});

it('copies sheets independently and transfers a card with its notes and reverse', () => {
  const sheets = createInitialTemplates();
  const source = sheets[0];
  const b = source.blocks[2];
  b.backNote = 'За дверью';
  const copy = copySheet(source);
  copy.blocks[2].backNote = '';
  expect(b.backNote).toBe('За дверью');
  expect(copy.id).not.toBe(source.id);
  const target = sheets[1];
  const next = transferBlock(sheets, source, b, target, true)!;
  expect(next[0].blocks).toHaveLength(source.blocks.length - 1);
  expect(next[1].blocks.at(-1)).toMatchObject({ backNote: b.backNote, backRuleId: b.backRuleId });
  expect(hasOverlappingBlocks(next[1].blocks)).toBe(false);
  expect(transferBlock(sheets, source, b, sheets[6], true)).toBeNull();
  expect(source.blocks).toContain(b);
  expect(reorderSheets(sheets, source.id, target.id)[1].id).toBe(source.id);
});

it('swaps occupied rectangles and respects locks during pushing, swapping and import', () => {
  const sheets = createInitialTemplates();
  const { blocks } = sheets[0];
  const first = blocks[0];
  const swap = dropBlocks(blocks, first.instanceId, 2, 0)!;
  expect(swap.blocks[1].x).toBe(0);
  expect(swap.blocks[0].x).toBe(2);
  expect(hasOverlappingBlocks(swap.blocks)).toBe(false);
  blocks[1].locked = true;
  blocks[3].locked = true;
  expect(dropBlocks(blocks, first.instanceId, 2, 0)).toBeNull();
  expect(resizeRectWithPushDown(blocks, first.instanceId, { ...first, h: 3 }).blocked).toBe(true);
  expect(changeGrid(sheets[0], 4, 2)).toBeNull();
  const data = { templates: [changeGrid(sheets[0], 8, 6)!], customRules: [] };
  const imported = prepareImport(buildBackup(data, []), data, []).first;
  expect(imported.blocks[1].locked).toBe(true);
  expect(imported.minRows).toBe(6);
});
