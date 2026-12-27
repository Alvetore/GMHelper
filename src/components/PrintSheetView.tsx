import React, { useEffect, useLayoutEffect, useRef, useState } from 'react';
import {
  GripVertical,
  ImagePlus,
  LayoutGrid,
  Maximize,
  MoveHorizontal,
  MoveVertical,
  Printer, Lock, MoreHorizontal,
  Sparkles,
  Trash2,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import { COLOR_THEMES, PRINT_FORMATS } from '../data/themes';
import {
  EmptyCellFiller,
  PlacedBlock,
  PrintFormatId,
  ResizeDirection,
  RuleBlock,
  ScreenTemplate,
} from '../types';
import { RuleContentView } from './RuleContentView';
import { RuneArt } from './RuneArt';
import { designStyle, Decorations } from './DesignStudio';
import { paperFor, Paper } from '../utils/print';
import { PageSettings, PrintBook } from './PrintBook';
import { Panel } from './EditorPanel';
import { sound } from '../utils/sound';

interface PrintSheetViewProps {
  template: ScreenTemplate;
  sheets: ScreenTemplate[];
  onPlayer: () => void;
  onPaper: (paper: Paper) => void;
  rulesById: Record<string, RuleBlock>;
  userImagesById?: Record<string, string>;
  onChangeFormat: (fmt: PrintFormatId) => void;
  onTidyLayout: () => void;
  onResizeBlock: (instanceId: string, nextW: number, nextH: number) => void;
  onActions: (id: string) => void;
  onRemoveBlock: (instanceId: string) => void;
  onSealScreen: () => void;
  onAddArtQuick: () => void;
  onAddArtAtCell: (x: number, y: number) => void;
  onPickFillerArt: (filler: EmptyCellFiller) => void;
  onStartDrag: (instanceId: string, e: React.PointerEvent) => void;
  onStartResize: (instanceId: string, dir: ResizeDirection, e: React.PointerEvent) => void;
  dragGhost: { swap?: boolean; x: number; y: number; w: number; h: number; invalid?: boolean } | null;
  gridRef: React.RefObject<HTMLDivElement | null>;
  onDropLibraryRule: (e: React.DragEvent) => void;
}

// Measure the rendered content, including wrapping, at the actual paper width.
export function fitBlocks(grid: HTMLElement) {
  const clipped: string[] = [];
  for (const body of grid.querySelectorAll<HTMLElement>('.print-block-body')) {
    const content = body.querySelector<HTMLElement>('.rule-content');
    const card = body.parentElement!;
    if (!content) continue;
    const base = Number(getComputedStyle(card).getPropertyValue('--studio-scale')) || 1;
    const fits = (scale: number) => {
      content.style.zoom = String(base * scale / 100);
      return body.scrollHeight <= body.clientHeight && body.scrollWidth <= body.clientWidth;
    };
    if (!fits(100)) {
      let low = 50;
      let high = 99;
      while (low < high) {
        const mid = Math.ceil((low + high) / 2);
        if (fits(mid)) low = mid;
        else high = mid - 1;
      }
      fits(Math.max(50, low - 2));
    }
    // The drag handles intentionally extend beyond the card. Only test printable elements.
    const header = card.querySelector('h3')!;
    const overflow = body.scrollHeight > body.clientHeight || body.scrollWidth > body.clientWidth ||
      header.scrollWidth > header.clientWidth || header.getBoundingClientRect().bottom > card.getBoundingClientRect().bottom;
    card.classList.toggle('print-overflow', overflow);
    if (overflow) clipped.push(header.textContent ?? 'Блок');
  }
  for (const d of grid.querySelectorAll<HTMLElement>('.decoration')) {
    if (!d.classList.contains('image') && (d.scrollHeight > d.clientHeight+1 || d.scrollWidth > d.clientWidth+1)) {
      clipped.push(d.textContent || 'Подпись');
    }
  }
  return clipped;
}

const PRINT_RESIZE_DIRS: ResizeDirection[] = ['n', 's', 'e', 'w', 'nw', 'ne', 'sw', 'se'];

export const PrintSheetView: React.FC<PrintSheetViewProps> = props => {
  const {template, sheets, rulesById, userImagesById, gridRef, onChangeFormat, onTidyLayout, onAddArtQuick, onSealScreen} = props;
  const [dialog, setDialog] = useState<'paper'|'book'|null>(null);
  const paper = paperFor(template);

  const scrollerRef = useRef<HTMLDivElement | null>(null);
  const [fitZoom, setFitZoom] = useState<number>(0.85);
  const [zoomMode, setZoomMode] = useState<'fit' | 'manual'>('fit');
  const [manualZoom, setManualZoom] = useState<number>(1);

  // Always auto-fit cleanly when user switches paper orientation/size
  useEffect(() => {
    setZoomMode('fit');
  }, [template.printFormat]);

  // Measure viewport around the paper and compute exact fit-to-screen scale
  useLayoutEffect(() => {
    const el = scrollerRef.current;
    if (!el) return;

    const recalc = () => {
      const cw = Math.max(240, el.clientWidth - 36);
      const ch = Math.max(240, el.clientHeight - 36);
      const scaleW = cw / (paper.width*96/25.4);
      const scaleH = ch / (paper.height*96/25.4);
      const nextFit = Math.min(scaleW, scaleH, 1.05);
      setFitZoom(nextFit);
    };

    recalc();
    const ro = new ResizeObserver(recalc);
    ro.observe(el);
    return () => ro.disconnect();
  }, [(paper.width*96/25.4), (paper.height*96/25.4)]);

  const effectiveZoom = zoomMode === 'fit' ? fitZoom : manualZoom;
  const zoomPercent = Math.round(effectiveZoom * 100);

  const adjustZoom = (delta: number) => {
    const base = zoomMode === 'fit' ? fitZoom : manualZoom;
    const next = Math.max(0.35, Math.min(1.8, Math.round((base + delta) * 20) / 20));
    setZoomMode('manual');
    setManualZoom(next);
  };

  const handleWheelZoom = (e: React.WheelEvent) => {
    if (!e.ctrlKey && !e.metaKey) return;
    e.preventDefault();
    adjustZoom(e.deltaY < 0 ? 0.1 : -0.1);
  };

  const [overflow, setOverflow] = useState<string[]>([]);

  useLayoutEffect(() => {
    const grid = gridRef.current;
    if (!grid) return;
    let active = true;
    const measure = () => {
      if (active) setOverflow(fitBlocks(grid));
    };
    measure();
    document.fonts?.ready.then(measure);
    window.addEventListener('beforeprint', measure);
    window.addEventListener('afterprint', measure);
    return () => {
      active = false;
      window.removeEventListener('beforeprint', measure);
      window.removeEventListener('afterprint', measure);
    };
  }, [template, rulesById, userImagesById, effectiveZoom, gridRef]);


  return (
    <div className="print-workspace">
      <style>{`@page { size: ${paper.width}mm ${paper.height}mm; margin: 0; }`}</style>
      {dialog === 'paper' && <Panel title="Размер и печать листа" close={()=>setDialog(null)}>
        <PageSettings paper={paper} save={p=>{ props.onPaper(p); setDialog(null); }}/>
      </Panel>}
      {dialog === 'book' && <PrintBook sheet={template} sheets={sheets} rulesById={rulesById}
        userImagesById={userImagesById} close={()=>setDialog(null)}/>}
      <div className="print-controls-bar no-print">
        <div className="print-format-group">
          <span className="pc-label">Лист:</span>
          {(Object.keys(PRINT_FORMATS) as PrintFormatId[]).map((id) => (
            <button
              key={id}
              type="button"
              className={`fmt-btn ${paper.width === PRINT_FORMATS[id].widthMm && paper.height === PRINT_FORMATS[id].heightMm && template.printFormat === id ? 'active' : ''}`}
              onClick={() => onChangeFormat(id)}
              title={PRINT_FORMATS[id].label}
            >
              {PRINT_FORMATS[id].shortLabel}
            </button>
          ))}
        </div>

        {/* Zoom Controls (auto-fit + manual zoom) */}
        <div className="print-zoom-group" title="Масштаб предпросмотра (или Ctrl + колесо мыши)">
          <button
            type="button"
            className="zoom-btn"
            onClick={() => adjustZoom(-0.1)}
            title="Уменьшить масштаб"
          >
            <ZoomOut size={14} />
          </button>
          <button
            type="button"
            className={`zoom-val-btn ${zoomMode === 'fit' ? 'active' : ''}`}
            onClick={() => setZoomMode('fit')}
            title="Вписать лист целиком в окно"
          >
            {zoomPercent}%
          </button>
          <button
            type="button"
            className="zoom-btn"
            onClick={() => adjustZoom(0.1)}
            title="Увеличить масштаб"
          >
            <ZoomIn size={14} />
          </button>
          <button
            type="button"
            className={`zoom-btn ${zoomMode === 'fit' ? 'active' : ''}`}
            onClick={() => setZoomMode('fit')}
            title="Подогнать под размер окна"
          >
            <Maximize size={13} />
          </button>
        </div>

        <div className="print-action-group">
          <button
            type="button"
            className="fmt-btn"
            onClick={onTidyLayout}
            title="Аккуратно расставить все блоки без наложений"
          >
            <LayoutGrid size={14} style={{ verticalAlign: '-2px', marginRight: 5 }} />
            Упорядочить
          </button>

          <button
            type="button"
            className="fmt-btn btn-add-art-toolbar"
            onClick={onAddArtQuick}
            title="Добавить или выбрать арт из галереи (акварель и Ч/Б гравюры)"
          >
            <ImagePlus size={14} style={{ verticalAlign: '-2px', marginRight: 5 }} />
            + Арт
          </button>

          <button
            type="button"
            className="btn-seal-magic"
            onClick={onSealScreen}
            title="Автоматически заполнить ВСЕ пустые ячейки уникальными артами без повторов"
          >
            <Sparkles size={15} />
            <span>{template.sealed ? 'Перемешать арты' : 'Заполнить артами'}</span>
          </button>

          <button className="fmt-btn paper-option" onClick={() => setDialog('paper')}>
            <span>{paper.width} × {paper.height} мм · </span>Поля и размер
          </button>
          <button className="fmt-btn paper-option" onClick={props.onPlayer}>Сторона игроков</button>
          <button type="button" className="btn-print-export" onClick={()=>setDialog('book')}>
            <Printer size={15} />
            <span>Печать / PDF</span>
          </button>
        </div>
      </div>

      {overflow.length > 0 && (
        <div className="storage-warning no-print" role="status">
          Не помещается текст в блоках «{overflow.join('», «')}». Увеличьте блок или выберите другой формат.
        </div>
      )}
      <div
        ref={scrollerRef}
        className="print-sheet-scroller"
        onWheel={handleWheelZoom}
      >
        <div className="print-paper-stage">
          <PrintCanvas template={template} rulesById={rulesById} userImagesById={userImagesById} editor={props} effectiveZoom={effectiveZoom}/>
        </div>
      </div>
    </div>
  );
};

export function PrintCanvas({template, rulesById, userImagesById, editor, player = false, effectiveZoom = 1}:
  Pick<PrintSheetViewProps, 'template' | 'rulesById' | 'userImagesById'> &
  {editor?:PrintSheetViewProps; player?:boolean; effectiveZoom?: number}) {
  const theme = COLOR_THEMES[template.themeId];
  const fmt = PRINT_FORMATS[template.printFormat];
  const paper = paperFor(template);
  const face = player ? template.playerFace ?? {} : template;
  const dragGhost = editor?.dragGhost;
  const nudgeSize = (block: PlacedBlock, dw: number, dh: number) => {
    const nextW = Math.max(1, Math.min(template.cols - block.x, block.w + dw));
    const nextH = Math.max(1, Math.min(template.rows - block.y, block.h + dh));
    if (nextW !== block.w || nextH !== block.h) {
      sound.playUiTick();
      editor?.onResizeBlock(block.instanceId, nextW, nextH);
    }
  };
  return (
    <div
      className={`print-paper ${paper.mono ? 'monochrome' : ''} ${fmt.id.startsWith('a5') ? 'paper-a5' : ''}`}
      style={{
        padding: paper.margin + "mm",
        width: `calc(${paper.width}mm - 1px)`,
        height: `calc(${paper.height}mm - 1px)`,
        zoom: effectiveZoom,
        ...designStyle(face.design, userImagesById),
        ['--print-bg' as string]: theme.printBg,
        ['--print-heading' as string]: theme.headingColor,
        ['--print-stripe' as string]: theme.tableStripe,
        ['--print-header-bg' as string]: theme.tableHeaderBg,
        ['--print-border' as string]: theme.printBorder,
      }}
    >
      <div
        ref={editor?.gridRef}
        className="print-grid"
        style={{
          gridTemplateColumns: `repeat(${template.cols}, minmax(0, 1fr))`,
          gridTemplateRows: `repeat(${template.rows}, minmax(0, 1fr))`,
        }}
        onDragOver={(e) => e.preventDefault()}
        onDrop={editor?.onDropLibraryRule}
      >
        <Decorations face={face} media={userImagesById}/>
        {!player && <>
          {editor && <>
        <div
          className="grid-guides-layer print-guides-layer no-print"
          style={{
            gridTemplateColumns: `repeat(${template.cols}, minmax(0, 1fr))`,
            gridTemplateRows: `repeat(${template.rows}, minmax(0, 1fr))`,
          }}
        >
          {Array.from({ length: template.cols * template.rows }).map((_, i) => {
            const cx = i % template.cols;
            const cy = Math.floor(i / template.cols);
            return (
              <button
                key={`pg-${i}`}
                type="button"
                className={`print-guide-cell clickable-empty-cell ${template.sealed ? 'is-subtle' : ''}`}
                onClick={() => editor.onAddArtAtCell(cx, cy)}
                title="Нажмите, чтобы добавить арт в эту пустую ячейку"
              >
                <span className="empty-cell-art-cue">
                  <ImagePlus size={14} /> + Арт
                </span>
              </button>
            );
          })}
        </div>

        {/* Ghost preview during drag/resize */}
        {dragGhost && (
          <div
            className={`grid-drag-ghost print-ghost no-print ${dragGhost.swap ? 'is-swap' : ''} ${dragGhost.invalid ? 'is-invalid' : ''}`}
            style={{
              gridColumn: `${dragGhost.x + 1} / span ${dragGhost.w}`,
              gridRow: `${dragGhost.y + 1} / span ${dragGhost.h}`,
            }}
          />
        )}

        </>}
        {template.fillers.map((filler) => (
          <RuneArt
            key={filler.id}
            filler={filler}
            mode="print"
            userImagesById={userImagesById}
            onPickArt={editor?.onPickFillerArt}
          />
        ))}

        {/* Placed rule blocks styled directly after references/1-4.jpg */}
        {template.blocks.map((block) => {
          const rule = rulesById[block.ruleId];
          if (!rule) return null;
          return (
            <div
              key={block.instanceId}
              className={block.design ? "print-block custom-design" : "print-block"}
              style={{
                ...designStyle(block.design, userImagesById),
                gridColumn: `${block.x + 1} / span ${block.w}`,
                gridRow: `${block.y + 1} / span ${block.h}`,
              }}
            >
              <div
                className="print-block-head"
                onPointerDown={(e) => {
                  if ((e.target as HTMLElement).closest('button')) return;
                  editor?.onStartDrag(block.instanceId, e);
                }}
              >
                <h3 className="print-block-title">
                  {editor && <span className="print-drag-grip no-print">
                    <GripVertical size={12} />
                  </span>}
                  {rule.title}
                </h3>
                {editor && <div className="print-block-tools no-print">
                  <button title="Действия с блоком" aria-label={'Действия с блоком ' + rule.title}
                    onClick={() => editor.onActions(block.instanceId)}>
                    {block.locked ? <Lock size={12}/> : <MoreHorizontal size={14}/>}
                  </button>
                  {!block.locked && <>
                  <button
                    type="button"
                    onClick={() => nudgeSize(block, -1, 0)}
                    disabled={block.w <= 1}
                    title="Уже"
                  >
                    <MoveHorizontal size={11} />−
                  </button>
                  <button
                    type="button"
                    onClick={() => nudgeSize(block, 1, 0)}
                    disabled={block.x + block.w >= template.cols}
                    title="Шире"
                  >
                    <MoveHorizontal size={11} />+
                  </button>
                  <button
                    type="button"
                    onClick={() => nudgeSize(block, 0, -1)}
                    disabled={block.h <= 1}
                    title="Ниже"
                  >
                    <MoveVertical size={11} />−
                  </button>
                  <button
                    type="button"
                    onClick={() => nudgeSize(block, 0, 1)}
                    disabled={block.y + block.h >= template.rows}
                    title="Выше"
                  >
                    <MoveVertical size={11} />+
                  </button>
                  <button
                    type="button"
                    className="danger"
                    onClick={() => {
                      sound.playUiTick();
                      editor.onRemoveBlock(block.instanceId);
                    }}
                    title="Убрать с листа"
                  >
                    <Trash2 size={12} />
                  </button></>}
                </div>}
              </div>
              <div className="print-block-body">
                <RuleContentView
                  rule={rule}
                  isPrint
                  blockWidth={block.w}
                  userImagesById={userImagesById}
                />
              </div>
              {editor && !block.locked && PRINT_RESIZE_DIRS.map((dir) => (
                <div
                  key={dir}
                  className={`resize-handle print-rh resize-${dir} no-print`}
                  onPointerDown={(e) => {
                    e.stopPropagation();
                    editor.onStartResize(block.instanceId, dir, e);
                  }}
                  title="Потяните, чтобы изменить размер блока"
                />
              ))}
            </div>
          );
        })}
        </>}
      </div>
      {Array.from({ length:paper.folds }, (_,i) =>
        <i key={i} className="fold-mark" style={{left:(i+1)*100/(paper.folds+1)+'%'}}/>)}
    </div>
  );
}
