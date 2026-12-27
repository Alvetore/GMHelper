import React, { useEffect, useRef, useState } from 'react';
import { ArrowRightLeft, Copy, Lock, LockOpen, X } from 'lucide-react';
import type { PlacedBlock, ScreenTemplate } from '../types';
import { changeGrid } from '../utils/layout';

export function Panel({ title, children, close, wide = false }: {
  title: string; children: React.ReactNode; close: () => void; wide?: boolean;
}) {
  const panel = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const prev = document.activeElement;
    const el = panel.current!;
    (el.querySelector<HTMLElement>('[data-focus]') ?? el).focus();
    return () => { if (prev instanceof HTMLElement) prev.focus(); };
  }, []);
  return <div className="modal-overlay studio-overlay no-print"
    onMouseDown={e => { if (e.target === e.currentTarget) close(); }}>
    <div ref={panel} tabIndex={-1} role="dialog" aria-modal="true" aria-label={title}
      className={'modal-card studio-panel' + (wide ? ' wide' : '')}
      onKeyDown={e => {
        if (e.key === 'Escape') { e.stopPropagation(); close(); }
        if (e.key !== 'Tab') return;
        const items = panel.current!.querySelectorAll<HTMLElement>('button:enabled,input:enabled,textarea:enabled,select:enabled,[tabindex="0"]');
        const edge = e.shiftKey ? items[0] : items[items.length - 1];
        if (document.activeElement === edge || document.activeElement === panel.current) {
          e.preventDefault();
          (e.shiftKey ? items[items.length - 1] : items[0])?.focus();
        }
      }}>
      <div className="modal-head"><h3>{title}</h3>
        <button type="button" className="icon-close" aria-label="Закрыть" onClick={close}><X size={18}/></button>
      </div>
      <div className="studio-body">{children}</div>
    </div>
  </div>;
}

export function GridForm({ sheet, apply }: { sheet: ScreenTemplate; apply: (sheet: ScreenTemplate) => void }) {
  const [cols, setCols] = useState(String(sheet.cols));
  const [rows, setRows] = useState(String(sheet.rows));
  const result = changeGrid(sheet, Number(cols), Number(rows));
  return <form className="studio-stack" onSubmit={e => { e.preventDefault(); if (result) apply(result); }}>
    <div className="studio-fields">
      <label>Столбцы<input data-focus type="number" min="1" max="512" value={cols} onChange={e => setCols(e.target.value)}/></label>
      <label>Строки<input type="number" min="1" max="512" value={rows} onChange={e => setRows(e.target.value)}/></label>
    </div>
    {result ? <p>Размеры и позиции блоков в ячейках сохранятся. Всего ячеек — {result.cols * result.rows}.</p>
      : <p role="alert">Проверьте границы блоков и иллюстраций. Допустимо до 512 строк и столбцов, всего до 8192 ячеек.</p>}
    <button className="btn-primary" disabled={!result}>Применить сетку</button>
  </form>;
}

export function BlockActions({ block, sheet, templates, transfer, lock, children }: {
  block: PlacedBlock; sheet: ScreenTemplate; templates: ScreenTemplate[];
  transfer: (target: ScreenTemplate, move: boolean) => boolean;
  lock: () => void; children?: React.ReactNode;
}) {
  const [id, setId] = useState(sheet.id);
  const target = templates.find(t => t.id === id)!;
  const [failed, setFailed] = useState(false);
  return <div className="studio-stack">
    <div className="studio-actions">
      <button onClick={lock}>{block.locked ? <LockOpen size={16}/> : <Lock size={16}/>}
        {block.locked ? 'Открепить' : 'Закрепить позицию'}</button>
      {children}
    </div>
    <label>Куда поместить блок
      <select value={id} onChange={e => { setId(e.target.value); setFailed(false); }}>
        {templates.map(t => <option key={t.id} value={t.id}>
          {t === sheet ? 'Здесь' : t.mode === 'digital' ? 'Ширма' : 'Печать'} · {t.name}
        </option>)}
      </select>
    </label>
    <p>Заметка, оборот и оформление переносятся вместе с блоком. Содержимое правила общее для всех копий.</p>
    {failed && <p role="alert">На выбранном листе нет места. Освободите ячейку или увеличьте сетку.</p>}
    <div className="studio-actions">
      <button className="btn-primary" onClick={() => setFailed(!transfer(target, false))}>
        <Copy size={16}/>{sheet === target ? 'Дублировать блок' : 'Копировать'}</button>
      {sheet !== target && <button disabled={block.locked} onClick={() => setFailed(!transfer(target, true))}>
        <ArrowRightLeft size={16}/>Перенести</button>}
    </div>
  </div>;
}
