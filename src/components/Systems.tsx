import React, { useState } from 'react';
import { BookOpen, Download, Plus, Upload } from 'lucide-react';
import type { GlossaryEntry, ScreenTemplate } from '../types';
import { collections, createCollection, DEFAULT_SYSTEM, systemKey, systemLabel } from '../data/collections';
import { makeId } from '../utils/layout';
import { collectionBundle } from '../utils/backup';
import { downloadJson, Workspace } from '../utils/storage';
import { loadAllUserImages } from '../utils/userImages';

export function Systems({ sheet, workspace, add, apply, blank, load }: {
  sheet:ScreenTemplate; workspace:Workspace; add:(data:Workspace)=>void;
  apply:(t:ScreenTemplate)=>void; blank:(system?:string)=>void; load:()=>void;
}) {
  const tabs=['Библиотека','Глоссарий','Готовые ширмы','Перенос'];
  const [tab,setTab]=useState(0);
  const [name,setName]=useState(sheet.system ?? DEFAULT_SYSTEM);
  const key=systemKey(name);
  const names=[...new Set([DEFAULT_SYSTEM,'', ...collections.map(c=>c.system),
    ...[...workspace.templates,...workspace.customRules].map(t=>t.system ?? DEFAULT_SYSTEM)])];
  const [ids,setIds]=useState([sheet.id]);
  const [include,setInclude]=useState(false);
  const [error,setError]=useState('');
  const [busy,setBusy]=useState(false);
  const exportFiles=async()=>{
    setBusy(true);setError('');
    try{
      const data=collectionBundle(workspace,ids,await loadAllUserImages().catch(()=>[]),include);
      downloadJson(data,'GMHelper-set-'+data.templates.length+'.json');
    }catch(e){ setError(e instanceof Error ? e.message : 'Не удалось экспортировать комплект.'); }
    finally{setBusy(false);}
  };
  return <>
    <div className="studio-actions">{tabs.map((t,i)=><button key={t} className={tab===i?'active':''} onClick={()=>setTab(i)}>{t}</button>)}</div>
    {tab===0 && <>
      <p>Система определяет библиотеку листа и подсказки в тексте. Созданные блоки попадут в выбранную библиотеку. При смене системы размещённые блоки сохраняются.</p>
      <div className="studio-actions">{names.map(n=><button key={n} className={n===name?'active':''}
        onClick={()=>setName(n)}>{systemLabel(n)}</button>)}</div>
      <label>Своя система или библиотека<input maxLength={80} value={name} onChange={e=>setName(e.target.value)} placeholder="Без системы"/></label>
      <div className="studio-actions">
        <button className="btn-primary" onClick={()=>blank(key)}><Plus size={16}/>Пустой лист · {systemLabel(key)}</button>
        <button disabled={sheet.system===key} onClick={()=>apply({...sheet,system:key})}>Применить к текущему листу</button>
      </div>
    </>}
    {tab===1 && <GlossaryEditor sheet={sheet} apply={apply}/>}
    {tab===2 && <>
      <p>Комплект добавляется отдельными вкладками. Пользовательские карточки можно редактировать.</p>
      <div className="search-section">
        <button onClick={()=>add(createCollection())}><BookOpen size={16}/>D&D 5e24 · Три ширмы и четыре печатных листа</button>
        {collections.map(pack=><button key={pack.name} onClick={()=>add(createCollection(pack))}>
          <Plus size={16}/>{pack.name}<small>Ширма и лист для печати</small>
        </button>)}
      </div>
    </>}
    {tab===3 && <>
      <p>Комплект включает выбранные шаблоны, их оформление, изображения, заметки мастера и обороты. Для показа игрокам используйте печать стороны игроков.</p>
      <div className="studio-actions">
        <button onClick={()=>setIds(workspace.templates.filter(t=>t.system===sheet.system).map(t=>t.id))}>Все · {systemLabel(sheet.system)}</button>
        <button onClick={()=>setIds([])}>Снять выбор</button>
      </div>
      {workspace.templates.map(t=><label key={t.id} className="studio-check">
        <input type="checkbox" checked={ids.includes(t.id)} onChange={e=>setIds(e.target.checked?[...ids,t.id]:ids.filter(i=>i!==t.id))}/>
        {t.mode==='print'?'Печать':'Ширма'} · {t.name} · {systemLabel(t.system)}
      </label>)}
      <label className="studio-check"><input type="checkbox" checked={include} onChange={e=>setInclude(e.target.checked)}/>Включить также неразмещённые блоки выбранных библиотек</label>
      <div className="studio-actions">
        <button className="btn-primary" disabled={busy || !ids.length} onClick={exportFiles}><Download size={16}/>Скачать комплект</button>
        <button disabled={busy} onClick={load}><Upload size={16}/>Импортировать JSON</button>
      </div>
      {error && <p role="alert">{error}</p>}
    </>}
  </>;
}

function GlossaryEditor({sheet,apply}:{sheet:ScreenTemplate;apply:(t:ScreenTemplate)=>void}) {
  const [items,setItems]=useState(sheet.glossary??[]);
  const [id,setId]=useState('');
  const [term,setTerm]=useState('');
  const [aliases,setAliases]=useState('');
  const [summary,setSummary]=useState('');
  const edit=(g?:GlossaryEntry)=>{
    setId(g?.id??''); setTerm(g?.term??''); setSummary(g?.summary??'');
    setAliases(g?.aliases.filter(a=>a!==g.term).join(', ')??'');
  };
  const words=[...new Set([term.trim(),...aliases.split(',').map(s=>s.trim()).filter(Boolean)])];
  const valid=!!term.trim() && !!summary.trim() && words.length<=20 && words.every(a=>a.length<=90)
    && (items.length<250 || !!id) && !items.some(i=>i.id!==id && i.term.toLowerCase()===term.trim().toLowerCase());
  return <>
    <p>Термины этого листа подсвечиваются в карточках. Для склонений добавьте варианты через запятую. У пользовательского термина приоритет перед встроенным.</p>
    <div className="studio-actions">
      {items.map(g=><button className={g.id===id?'active':''} key={g.id} onClick={()=>edit(g)}>{g.term}</button>)}
      <button onClick={()=>edit()}><Plus size={15}/>Новый термин</button>
    </div>
    <div className="studio-fields">
      <label>Термин<input maxLength={90} value={term} onChange={e=>setTerm(e.target.value)}/></label>
      <label>Варианты написания<input value={aliases} onChange={e=>setAliases(e.target.value)}/></label>
    </div>
    <label>Подсказка<textarea rows={4} value={summary} onChange={e=>setSummary(e.target.value)}/></label>
    <div className="studio-actions">
      <button disabled={!valid} onClick={()=>{
        const entry:GlossaryEntry={id:id||makeId('term'),term:term.trim(),aliases:words,summary:summary.trim(),category:'rule',enTerm:''};
        setItems([entry,...items.filter(g=>g.id!==id)]);edit();
      }}>{id?'Обновить термин':'Добавить термин'}</button>
      {id && <button onClick={()=>{setItems(items.filter(g=>g.id!==id));edit();}}>Удалить термин</button>}
      <button className="btn-primary" disabled={!!(term || summary || aliases)} onClick={()=>apply({...sheet,glossary:items})}>Сохранить глоссарий ({items.length})</button>
    </div>
    {(term || summary || aliases) && <p>Добавьте или обновите термин перед сохранением. Для отмены ввода нажмите «Новый термин».</p>}
  </>;
}
