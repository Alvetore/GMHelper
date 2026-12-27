import React, { useMemo, useState } from 'react';
import { Search, Star } from 'lucide-react';
import type { PlacedBlock, RuleBlock, ScreenTemplate } from '../types';
import { RuleContentView } from './RuleContentView';

export const preferenceKey = 'gmhelper_reader_v1';
export function readPreferences() {
  try {
    const saved = JSON.parse(localStorage.getItem(preferenceKey) ?? '{}');
    return {
      print: saved?.mode === 'print',
      id: typeof saved?.id === 'string' ? saved.id : '',
      favorites: Array.isArray(saved?.favorites) ? saved.favorites.filter((s: unknown): s is string => typeof s === 'string') as string[] : [],
    };
  } catch {
    return { print: false, id: '', favorites: [] as string[] };
  }
}

export function Favorite({ rule, favorites, toggle }: {
  rule: RuleBlock; favorites: string[]; toggle: (id: string) => void;
}) {
  const active = favorites.includes(rule.id);
  return <button className="favorite-btn" aria-pressed={active} onClick={() => toggle(rule.id)}
    title={active ? 'Убрать из избранного' : 'Добавить в избранное'}>
    <Star size={15} fill={active ? 'currentColor' : 'none'}/>
  </button>;
}

const normalize = (text: string) => text.toLowerCase().replaceAll('ё', 'е');
function ruleText(rule: RuleBlock) {
  const values: string[] = [];
  function collect(value: unknown) {
    if (typeof value === 'string') values.push(value);
    else if (value && typeof value === 'object') {
      for (const [k,v] of Object.entries(value)) {
        if (!['type', 'kind', 'imageId', 'src'].includes(k)) collect(v);
      }
    }
  }
  collect([rule.title, rule.enTitle, rule.sections, rule.detailedBack]);
  return normalize(values.join(' '));
}

export function SheetSearch({ templates, rules, open }: {
  templates: ScreenTemplate[]; rules: Record<string, RuleBlock>;
  open: (sheet: ScreenTemplate, block?: PlacedBlock) => void;
}) {
  const [query, setQuery] = useState('');
  const index = useMemo(() => new Map(Object.values(rules).map(r => [r.id, ruleText(r)])), [rules]);
  const q = normalize(query.trim());
  const results = templates.map(sheet => ({
    sheet, blocks: q ? sheet.blocks.filter(b =>
      index.get(b.ruleId)?.includes(q) || normalize(b.backNote ?? '').includes(q) ||
      (b.backRuleId && index.get(b.backRuleId)?.includes(q))) : [],
  })).filter(item => item.blocks.length || normalize(item.sheet.name).includes(q));
  return <>
    <label>Все ширмы и печатные листы
      <input data-focus type="search" placeholder="Название, текст правила или заметки…" value={query} onChange={e => setQuery(e.target.value)}/>
    </label>
    {!results.length && <p>Совпадений нет.</p>}
    {results.map(({sheet, blocks}) => <section className="search-section" key={sheet.id}>
      <button onClick={() => open(sheet)}><Search size={14}/>{sheet.name}<small>{sheet.mode === 'digital' ? 'Ширма' : 'Печать'}</small></button>
      {blocks.map(b => <button key={b.instanceId} onClick={() => open(sheet, b)}>
        {rules[b.ruleId].title}
        {b.backRuleId && ' · ' + rules[b.backRuleId].title}
        {b.backNote && normalize(b.backNote).includes(q) && <small>{b.backNote.slice(0, 100)}</small>}
      </button>)}
    </section>)}
  </>;
}

export function Reader({ rule, block, rules, media }: {
  rule: RuleBlock; block?: PlacedBlock; rules: Record<string, RuleBlock>; media: Record<string, string>;
}) {
  const [scale, setScale] = useState(115);
  const back = block?.backRuleId && rules[block.backRuleId];
  return <>
    <div className="studio-actions">
      <button aria-label="Уменьшить текст" disabled={scale <= 85} onClick={() => setScale(scale - 15)}>А−</button>
      {scale}%
      <button aria-label="Увеличить текст" disabled={scale >= 235} onClick={() => setScale(scale + 15)}>А+</button>
    </div>
    <div className="studio-preview reader-content">
      <div style={{zoom: scale / 100}}>
        <RuleContentView rule={rule} userImagesById={media} npcCurrentHp={block?.npcCurrentHp}/>
        {back ? <><h3>{back.title}</h3><RuleContentView rule={back} userImagesById={media}/></>
          : rule.detailedBack && <><h3>{rule.detailedBack.title}</h3>
            {[...rule.detailedBack.paragraphs, ...rule.detailedBack.tips ?? []].map((p,i) => <p key={i}>{p}</p>)}</>}
        {block?.backNote && <><h3>Заметка мастера</h3><p style={{whiteSpace:'pre-wrap'}}>{block.backNote}</p></>}
      </div>
    </div>
  </>;
}
