import React, { useLayoutEffect, useMemo, useRef, useState } from 'react';
import { Box, Download, Printer } from 'lucide-react';
import type { RuleBlock, ScreenTemplate } from '../types';
import { Paper, paperFor, printPages, renderPage, saveBook } from '../utils/print';
import { downloadBlob } from '../utils/storage';
import { Panel } from './EditorPanel';
import { fitBlocks, PrintCanvas } from './PrintSheetView';

export function PageSettings({paper, save}: {paper:Paper; save:(p:Paper)=>void}) {
  const [values,set] = useState(paper);
  const fields = {width:'Ширина, мм',height:'Высота, мм',margin:'Поля, мм',folds:'Линии сгиба'};
  const valid = 2*values.margin+20 <= Math.min(values.width,values.height);
  return <form className="studio-stack" onSubmit={e=>{ e.preventDefault(); if(valid) save(values); }}>
    <div className="studio-fields">{(Object.keys(fields) as (keyof typeof fields)[]).map(key=>
      <label key={key}>{fields[key]}<input type="number" required min={key==='width'||key==='height'?50:0}
        max={key==='folds'?5:key==='margin'?100:1000} step={key==='folds'?1:0.1} defaultValue={paper[key]}
        onChange={e=>set({...values,[key]:e.target.valueAsNumber})}/></label>)}</div>
    {!valid && <p role="alert">После вычета полей должно оставаться хотя бы 20 мм.</p>}
    <label className="studio-check"><input type="checkbox" checked={values.mono}
      onChange={e=>set({...values,mono:e.target.checked})}/>Чёрно-белый режим</label>
    <p>Линии сгиба делят лист на равные вертикальные панели. Задайте 0 для печати без разметки.</p>
    <button className="btn-primary" disabled={!valid}>Применить к листу</button>
  </form>;
}

function FoldedSheet({url,paper}:{url:string;paper:Paper}) {
  const [angle,setAngle] = useState(34);
  const [turn,setTurn] = useState(0);
  const count = paper.folds+1;
  const width = Math.min(570, 300*paper.width/paper.height);
  const height = width*paper.height/paper.width;
  const step = width/count;
  return <>
    <div className="fold-scene">
      <div style={{width, height, position:'relative', transformStyle:'preserve-3d',
        transform:'scale('+Math.min(1,(window.innerWidth-90)/width)+') rotateX(-9deg) rotateY('+turn+'deg)'}}>
        {Array.from({length:count},(_,i)=>{
          const deg=count===1?0:(i%2===0?angle:-angle);
          const rad=deg*Math.PI/180;
          const x=(i-(count-1)/2)*step*Math.cos(rad);
          return <div key={i} style={{width:step, height, position:'absolute', left:(width-step)/2,
            transform:'translateX('+x+'px) rotateY('+deg+'deg)',
            backgroundImage:'url('+url+')', backgroundSize:width+'px '+height+'px',
            backgroundPosition:-i*step+'px 0', boxShadow:'0 9px 14px #0005', filter:i%2?'brightness(.88)':'none'}}/>;
        })}
      </div>
    </div>
    <div className="studio-fields">
      {count>1 && <label>Сгиб · {angle}°<input type="range" min="0" max="68" value={angle} onChange={e=>setAngle(+e.target.value)}/></label>}
      <label>Поворот · {turn}°<input type="range" min="-55" max="55" value={turn} onChange={e=>setTurn(+e.target.value)}/></label>
    </div>
    {count===1 && <p>Для сложенной ширмы задайте линии сгиба в параметрах листа.</p>}
  </>;
}

export function PrintBook({sheet,sheets,rulesById,userImagesById,close}:{
  sheet:ScreenTemplate; sheets:ScreenTemplate[]; rulesById:Record<string,RuleBlock>;
  userImagesById?:Record<string,string>; close:()=>void;
}) {
  const [ids,setIds]=useState([sheet.id]);
  const [sides,setSides]=useState<'master'|'players'|'both'>('master');
  const pages=useMemo(()=>printPages(sheets,ids,sides),[sheets,ids,sides]);
  const output=useRef<HTMLDivElement>(null);
  const [warnings,setWarnings]=useState<string[]>([]);
  const [error,setError]=useState('');
  const [busy,setBusy]=useState(false);
  const [preview,setPreview]=useState<{url:string;paper:Paper}|null>(null);
  const fonts=useRef<string | undefined>(undefined);
  const nodes=()=>Array.from(output.current!.querySelectorAll<HTMLElement>('.print-paper'));
  const check=()=>{
    const problems:string[]=[];
    nodes().forEach((node,i)=>{
      const {sheet,player}=pages[i];
      const face=sheet.playerFace;
      if(player && !face?.decorations?.length && !face?.design?.src && !face?.design?.paper) {
        problems.push('Пустой оборот · '+sheet.name);
      }
      const clipped=fitBlocks(node);
      if(clipped.length) problems.push('Обрезка · '+sheet.name+' · '+clipped.join(', '));
      const small=Array.from(node.querySelectorAll<HTMLElement>('.print-block')).filter(card=>{
        const text=card.querySelector<HTMLElement>('.rule-content');
        if(!text) return false;
        const el=text.querySelector('td,p,li') ?? text;
        return parseFloat(getComputedStyle(el).fontSize)*Number(text.style.zoom)*.75 < 6;
      });
      if(small.length) problems.push('Текст меньше 6 пт · '+sheet.name+' · '+small.map(c=>c.querySelector('h3')?.textContent).join(', '));
    });
    setWarnings(problems);
    return problems;
  };
  useLayoutEffect(()=>{
    let live=true;
    setPreview(null); setError('');
    check();
    document.fonts?.ready.then(()=>{if(live)check();});
    return ()=>{live=false;};
  },[pages]);
  async function produce(kind:'print'|'pdf'|'preview',index=0) {
    setBusy(true);setError('');
    try {
      await document.fonts?.ready;
      const targets=nodes();
      await Promise.all(targets.flatMap(n=>[...n.querySelectorAll('img')].map(img=>img.decode())));
      const issues=check();
      if(kind!=='preview' && issues.length && !window.confirm(issues.join('\n')+'\nПродолжить вывод?')) return;
      if(kind==='print'){ window.print(); return; }
      const {getFontEmbedCSS}=await import('html-to-image');
      fonts.current ??= await getFontEmbedCSS(output.current!);
      if(kind==='preview') {
        const canvas=await renderPage(targets[index],fonts.current,1);
        setPreview({url:canvas.toDataURL(),paper:paperFor(pages[index].sheet)});
      } else {
        const pdf=await saveBook(targets,pages.map(p=>paperFor(p.sheet)),fonts.current);
        downloadBlob(pdf,'GMHelper-'+pages.length+'-pages.pdf');
      }
    } catch (e) {
      console.error(e);
      setError('Не удалось подготовить страницы. Проверьте изображения или выберите системную печать.');
    } finally {setBusy(false);}
  }
  return <>
    <Panel title="Печать и PDF" close={()=>{if(!busy)close();}} wide>
      <fieldset disabled={busy} className="studio-stack book-options">
        <div className="studio-actions">
          <button onClick={()=>setIds(sheets.map(s=>s.id))}>Все листы</button>
          <button onClick={()=>setIds([sheet.id])}>Только текущий</button>
        </div>
        {sheets.map(t=><label key={t.id} className="studio-check">
          <input type="checkbox" checked={ids.includes(t.id)} onChange={e=>setIds(e.target.checked?[...ids,t.id]:ids.filter(id=>id!==t.id))}/>
          {t.name} · {paperFor(t).width} × {paperFor(t).height} мм</label>)}
        <label>Стороны<select value={sides} onChange={e=>setSides(e.target.value as typeof sides)}>
          <option value="master">Только мастер</option><option value="players">Только игроки</option>
          <option value="both">Двусторонняя · мастер, затем игроки</option></select></label>
        {sides==='both' && <p>Включите двустороннюю печать на принтере. Для альбомного листа выберите переворот по короткому краю, для книжного — по длинному.</p>}
        {warnings.length>0 && <div role="alert">{warnings.map((w,i)=><p key={i}>{w}</p>)}</div>}
        <div className="studio-actions">
          {pages.map((p,i)=><button key={i} title={p.sheet.name} onClick={()=>produce('preview',i)}><Box size={14}/>3D · {i+1} {p.player?'игроки':'мастер'}</button>)}
        </div>
        {preview && <FoldedSheet {...preview}/>}
        <p>Страниц в порядке вкладок — {pages.length}. Для выделяемого текста используйте системную печать. Быстрый PDF сохраняет страницы как изображения.</p>
        <div className="studio-actions">
          <button className="btn-primary" disabled={!pages.length} onClick={()=>produce('pdf')}><Download size={15}/>Скачать PDF</button>
          <button disabled={!pages.length} onClick={()=>produce('print')}><Printer size={15}/>Системная печать</button>
        </div>
        {busy && <p role="status">Подготовка страниц…</p>}
        {error && <p role="alert">{error}</p>}
      </fieldset>
    </Panel>
    <div ref={output} className="book-output" aria-hidden="true">
      {pages.map(({sheet,player},i)=>{
        const paper=paperFor(sheet);
        return <div className="book-page" key={i} style={{page:'sheet'+i}}>
          <style>{'@page sheet'+i+' {size:'+paper.width+'mm '+paper.height+'mm;margin:0;}'}</style>
          <PrintCanvas template={sheet} rulesById={rulesById} userImagesById={userImagesById} player={player}/>
        </div>;
      })}
    </div>
  </>;
}
