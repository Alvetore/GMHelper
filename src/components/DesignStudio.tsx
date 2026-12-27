import React, { useState } from 'react';
import { ImagePlus, Minus, Type, Captions } from 'lucide-react';
import type { Decoration, Design, PlacedBlock, RuleBlock, ScreenTemplate, SheetFace, UserImageRecord } from '../types';
import { ALL_SKETCH_CATALOG } from '../utils/emptyCellFiller';
import { COLOR_THEMES } from '../data/themes';
import { paperFor } from '../utils/print';
import { makeId } from '../utils/layout';
import { RuleContentView } from './RuleContentView';

type Media = Record<string, string>;
const fonts = { book: 'Spectral, Georgia, serif', serif: 'Georgia, serif', sans: 'Inter, Arial, sans-serif', mono: 'Consolas, monospace' };
const resolve = (src?: string, media?: Media) => src?.startsWith('uimg:') ? media?.[src.slice(5)] : src;

export function designStyle(d?: Design, media?: Media): React.CSSProperties {
  if (!d) return {};
  const url = resolve(d.src, media);
  return {
    '--studio-font': d.font && fonts[d.font],
    '--studio-ink': d.ink,
    '--studio-scale': d.scale && d.scale / 100,
    backgroundColor: d.paper || d.opacity != null
      ? (d.paper ?? '#fffbf1') + Math.round((d.opacity ?? 100) * 2.55).toString(16).padStart(2, '0') : undefined,
    backgroundImage: url ? 'url("' + url + '")' : undefined,
    backgroundSize: url && 'cover', backgroundPosition: url && 'center',
    border: d.frame ? (d.frame === 'double' ? '4px ' : '2px ') + d.frame + ' ' + (d.border ?? '#aa8550') : undefined,
  } as React.CSSProperties;
}

export function Decorations({ face, media, select }: {
  face: SheetFace; media?: Media; select?: (id: string) => void;
}) {
  return <>{face.decorations?.map(d =>
    <div key={d.id} data-layer={d.id} className={'decoration ' + d.kind + (d.behind ? ' behind' : '')}
      onPointerDown={select && (e => { if (e.currentTarget.setPointerCapture) e.currentTarget.setPointerCapture(e.pointerId); select(d.id); })}
      style={{
        left:d.x+'%', top:d.y+'%', width:d.w+'%', height:d.h+'%', opacity:d.opacity/100, color:d.color,
        fontSize:d.size, pointerEvents:select ? 'auto' : 'none', fontFamily:face.design?.font && fonts[face.design.font],
      }}>
      {d.kind === 'image' ? <img src={resolve(d.src, media)} alt={d.text} draggable={false}
        style={{ objectPosition:d.cropX+'% '+d.cropY+'%', transform:'scale('+d.zoom/100+')', transformOrigin:d.cropX+'% '+d.cropY+'%' }}/>
        : d.kind === 'line' ? <hr/> : d.text}
    </div>)}</>;
}

function Slider({ label, value, min=0, max=100, change }: {
  label: string; value: number; min?:number; max?:number; change:(value:number)=>void;
}) {
  return <label>{label} · {value}<input type="range" min={min} max={max} value={value}
    onChange={e => change(e.target.valueAsNumber)}/></label>;
}

export function DesignStudio({ sheet, templates, block, rule, player, media, images, upload, save }: {
  sheet: ScreenTemplate; templates: ScreenTemplate[]; block?: PlacedBlock; rule?: RuleBlock; player?: boolean;
  media: Media; images: UserImageRecord[]; upload:(file: File)=>Promise<UserImageRecord | null>;
  save:(next:ScreenTemplate)=>void;
}) {
  const face = player ? sheet.playerFace : sheet;
  const [design, setDesign] = useState<Design>((block ? block.design : face?.design) ?? {});
  const [layers, setLayers] = useState(face?.decorations ?? []);
  const [selected, setSelected] = useState(layers.at(-1)?.id);
  const [name, setName] = useState('');
  const [sending, setSending] = useState(false);
  const layer = layers.find(d => d.id === selected);
  const patch = (p: Partial<Design>) => setDesign(d => ({ ...d, ...p }));
  const edit = (p: Partial<Decoration>) => setLayers(list => list.map(d => d.id === selected ? { ...d, ...p } : d));
  const options = [...images.map(i => ({src:'uimg:'+i.id,label:i.name})), ...ALL_SKETCH_CATALOG];
  const saved = templates.flatMap(t => t.savedStyles ?? []);
  const add = (kind: Decoration['kind'], src?: string) => {
    const id = makeId('art');
    const text = kind === 'title' ? 'Заголовок' : kind === 'caption' ? 'Подпись' : '';
    setLayers(list => [...list, {
      id, kind, src, text, color: sheet.mode === 'digital' ? '#f0d7a2' : '#582419',
      x: 10, y: 10, w: 80, h: kind === 'image' ? 65 : kind === 'line' ? 3 : 18,
      cropX: 50, cropY: 50, zoom: 100, opacity:100, size: kind === 'title' ? 32 : 16,
    }]);
    setSelected(id);
  };
  const submit = () => {
    const next = { ...sheet };
    if (name.trim()) {
      next.savedStyles = [...(sheet.savedStyles ?? []).filter(s => s.name !== name.trim()), { name: name.trim(), design }];
    }
    const settings = { design, decorations: layers };
    if (player) next.playerFace = settings;
    else if (block) next.blocks = sheet.blocks.map(b => b === block ? { ...b, design } : b);
    else Object.assign(next, settings);
    save(next);
  };
  const chooseImage = (title: string, value: string, update: (s: string) => void, optional=false) =>
    <label>{title}<select value={value} onChange={e=>update(e.target.value)}>
      {optional && <option value="">Без рисунка</option>}
      {options.map(o => <option key={o.src} value={o.src}>{o.label}</option>)}
    </select></label>;

  const paper = sheet.mode === 'print' ? paperFor(sheet) : undefined;
  const ratio = paper ? paper.width / paper.height : sheet.cols*218/(sheet.rows*190);
  const previewStyle = designStyle(design, media);
  return <>
    <div className="design-columns">
      <div className="design-preview">
        {block && rule ? <div className="studio-preview custom-design" style={designStyle(design,media)}>
          <RuleContentView rule={rule} userImagesById={media} blockWidth={block.w}/>
        </div> :
          <div className="design-canvas" style={{
            aspectRatio:ratio, maxWidth:Math.min(420,420*ratio), ...previewStyle,
            backgroundColor: previewStyle.backgroundColor ?? (paper ? COLOR_THEMES[sheet.themeId].printBg : '#1c202b'),
            filter: paper?.mono ? 'grayscale(1)' : undefined,
          }}
            onPointerMove={e => {
              if (!layer || !e.buttons || !(e.target as Element).closest('[data-layer]')) return;
              const bounds = e.currentTarget.getBoundingClientRect();
              const pos = (offset: number, extent: number, size: number) => Math.round(Math.max(0, Math.min(100 - size, offset/extent*100-size/2)));
              edit({ x: pos(e.clientX-bounds.left,bounds.width,layer.w), y: pos(e.clientY-bounds.top,bounds.height,layer.h) });
            }}>
            {!player && sheet.blocks.map(b => <span className="design-placeholder" key={b.instanceId} style={{
              left:b.x/sheet.cols*100+'%', top:b.y/sheet.rows*100+'%', width:b.w/sheet.cols*100+'%',
              height:(b.collapsed?1:b.h)/sheet.rows*100+'%',
            }}/>)}
            <Decorations face={{ design, decorations:layers }} media={media} select={setSelected}/>
          </div>}
        {!block && <p>Перетаскивайте объекты на макете. Контуры показывают занятые карточками области.</p>}
        <div className="studio-actions">
          <button onClick={()=>setDesign({})}>Сбросить стиль</button>
          <button className="btn-primary" disabled={sending} onClick={submit}>Применить</button>
        </div>
      </div>
      <div className="studio-stack">
        {saved.length > 0 && <label>Мои стили<select value="" onChange={e=>{ if(e.target.value) setDesign(saved[Number(e.target.value)].design); }}>
          <option value="">Выбрать стиль…</option>
          {saved.map((s,i)=><option key={i} value={i}>{s.name}</option>)}
        </select></label>}
        <div className="studio-fields">
          <label>Шрифт<select value={design.font ?? ''} onChange={e=>patch({font:e.target.value as Design['font'] || undefined})}>
            <option value="">Как в теме</option><option value="book">Книжный</option><option value="serif">Georgia</option>
            <option value="sans">Inter</option><option value="mono">Моноширинный</option></select></label>
          <label>Рамка<select value={design.frame ?? ''} onChange={e=>patch({frame:e.target.value as Design['frame'] || undefined})}>
            <option value="">Как в теме</option><option value="none">Нет</option><option value="solid">Линия</option>
            <option value="double">Двойная</option><option value="dashed">Пунктир</option></select></label>
        </div>
        <div className="studio-fields colors">
          <label>Текст<input type="color" value={design.ink ?? '#2b2118'} onChange={e=>patch({ink:e.target.value})}/></label>
          <label>Фон<input type="color" value={design.paper ?? '#fffbf1'} onChange={e=>patch({paper:e.target.value})}/></label>
          <label>Рамка<input type="color" value={design.border ?? '#aa8550'} onChange={e=>patch({border:e.target.value, frame:design.frame || 'solid'})}/></label>
        </div>
        {chooseImage('Фоновая иллюстрация', design.src ?? '', src=>patch({src:src || undefined}), true)}
        <div className="studio-fields">
          <Slider label="Размер текста, %" value={design.scale ?? 100} min={50} max={200} change={scale=>patch({scale})}/>
          <Slider label="Плотность фона, %" value={design.opacity ?? 100} change={opacity=>patch({opacity})}/>
        </div>
        <label>Сохранить стиль под именем<input value={name} onChange={e=>setName(e.target.value)} placeholder="Необязательно"/></label>
        <label>Загрузить свою иллюстрацию<input type="file" accept="image/*" disabled={sending} onChange={async e=>{
          const file=e.target.files?.[0]; if (!file) return;
          setSending(true);
          const img=await upload(file);
          if(img) { if(block) patch({src:'uimg:'+img.id}); else add('image','uimg:'+img.id); }
          setSending(false);
        }}/></label>
        {!block && <>
          <div className="studio-actions">
            <button onClick={()=>add('image',options[0].src)}><ImagePlus size={14}/>Рисунок</button>
            <button onClick={()=>add('title')}><Type size={14}/>Заголовок</button>
            <button onClick={()=>add('line')}><Minus size={14}/>Линия</button>
            <button onClick={()=>add('caption')}><Captions size={14}/>Подпись</button>
          </div>
          {layer && <>
            <label>Объекты<select value={selected} onChange={e=>setSelected(e.target.value)}>
              {layers.map((l,i)=><option key={l.id} value={l.id}>{i+1} · {l.text || (l.kind==='line'?'Линия':'Иллюстрация')}</option>)}
            </select></label>
            {layer.kind==='image' ? chooseImage('Иллюстрация',layer.src!,src=>edit({src})) :
              <>
                {layer.kind!=='line' && <label>Текст<textarea value={layer.text} onChange={e=>edit({text:e.target.value})}/></label>}
                <div className="studio-fields">
                  <label>Цвет<input type="color" value={layer.color} onChange={e=>edit({color:e.target.value})}/></label>
                  {layer.kind!=='line' && <Slider label="Кегль, px" value={layer.size} min={6} max={160} change={size=>edit({size})}/>}
                </div>
              </>}
            <div className="studio-fields">
              <Slider label="Ширина" value={layer.w} min={1} change={w=>edit({w,x:Math.min(layer.x,100-w)})}/>
              <Slider label="Высота" value={layer.h} min={1} change={h=>edit({h,y:Math.min(layer.y,100-h)})}/>
              <Slider label="Слева" value={layer.x} max={100-layer.w} change={x=>edit({x})}/>
              <Slider label="Сверху" value={layer.y} max={100-layer.h} change={y=>edit({y})}/>
              <Slider label="Непрозрачность" value={layer.opacity} change={opacity=>edit({opacity})}/>
              {layer.kind==='image' && <>
                <Slider label="Кадр, %" value={layer.zoom} min={100} max={400} change={zoom=>edit({zoom})}/>
                <Slider label="Центр по X" value={layer.cropX} change={cropX=>edit({cropX})}/>
                <Slider label="Центр по Y" value={layer.cropY} change={cropY=>edit({cropY})}/>
              </>}
            </div>
            <div className="studio-actions">
              {!player && <button onClick={()=>edit({behind:!layer.behind})}>{layer.behind?'Поверх блоков':'За блоками'}</button>}
              <button onClick={()=>{const rest=layers.filter(d=>d!==layer);setLayers(rest);setSelected(rest.at(-1)?.id);}}>Удалить объект</button>
            </div>
          </>}
        </>}
      </div>
    </div>
    <button className="btn-primary" disabled={sending} onClick={submit}>Применить оформление</button>
  </>;
}
