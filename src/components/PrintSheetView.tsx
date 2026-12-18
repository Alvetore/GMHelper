import React, { useEffect, useLayoutEffect, useRef, useState } from 'react';
import {
  GripVertical,
  ImagePlus,
  LayoutGrid,
  Maximize,
  MoveHorizontal,
  MoveVertical,
  Printer,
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
import { sound } from '../utils/sound';

interface PrintSheetViewProps {
  template: ScreenTemplate;
  rulesById: Record<string, RuleBlock>;
  userImagesById?: Record<string, string>;
  onChangeFormat: (fmt: PrintFormatId) => void;
  onTidyLayout: () => void;
  onUpdateBlock: (instanceId: string, patch: Partial<PlacedBlock>) => void;
  onRemoveBlock: (instanceId: string) => void;
  onSealScreen: () => void;
  onAddArtQuick: () => void;
  onAddArtAtCell: (x: number, y: number) => void;
  onPickFillerArt: (filler: EmptyCellFiller) => void;
  onStartDrag: (instanceId: string, e: React.PointerEvent) => void;
  onStartResize: (instanceId: string, dir: ResizeDirection, e: React.PointerEvent) => void;
  dragGhost: { x: number; y: number; w: number; h: number; invalid?: boolean } | null;
  gridRef: React.RefObject<HTMLDivElement | null>;
  onDropLibraryRule: (e: React.DragEvent) => void;
}

const PRINT_RESIZE_DIRS: ResizeDirection[] = ['n', 's', 'e', 'w', 'nw', 'ne', 'sw', 'se'];

export const PrintSheetView: React.FC<PrintSheetViewProps> = ({
  template,
  rulesById,
  userImagesById,
  onChangeFormat,
  onTidyLayout,
  onUpdateBlock,
  onRemoveBlock,
  onSealScreen,
  onAddArtQuick,
  onAddArtAtCell,
  onPickFillerArt,
  onStartDrag,
  onStartResize,
  dragGhost,
  gridRef,
  onDropLibraryRule,
}) => {
  const fmt = PRINT_FORMATS[template.printFormat];
  const theme = COLOR_THEMES[template.themeId];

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
      const scaleW = cw / fmt.paperWidthPx;
      const scaleH = ch / fmt.paperHeightPx;
      const nextFit = Math.max(0.32, Math.min(scaleW, scaleH, 1.05));
      setFitZoom(nextFit);
    };

    recalc();
    const ro = new ResizeObserver(recalc);
    ro.observe(el);
    return () => ro.disconnect();
  }, [fmt.paperWidthPx, fmt.paperHeightPx]);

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

  const handlePrint = () => {
    sound.playUiTick();
    let styleEl = document.getElementById('dynamic-print-page-style') as HTMLStyleElement | null;
    if (!styleEl) {
      styleEl = document.createElement('style');
      styleEl.id = 'dynamic-print-page-style';
      document.head.appendChild(styleEl);
    }
    const isLandscape = fmt.widthMm > fmt.heightMm;
    const paper = template.printFormat.startsWith('a5') ? 'A5' : 'A4';
    styleEl.textContent = `@page { size: ${paper} ${isLandscape ? 'landscape' : 'portrait'}; margin: 6mm; }`;
    window.print();
  };

  const nudgeSize = (block: PlacedBlock, dw: number, dh: number) => {
    const nextW = Math.max(1, Math.min(template.cols - block.x, block.w + dw));
    const nextH = Math.max(1, Math.min(template.rows - block.y, block.h + dh));
    if (nextW !== block.w || nextH !== block.h) {
      sound.playUiTick();
      onUpdateBlock(block.instanceId, { w: nextW, h: nextH });
    }
  };

  const scaledW = Math.round(fmt.paperWidthPx * effectiveZoom);
  const scaledH = Math.round(fmt.paperHeightPx * effectiveZoom);

  return (
    <div className="print-workspace">
      <div className="print-controls-bar no-print">
        <div className="print-format-group">
          <span className="pc-label">Лист:</span>
          {(Object.keys(PRINT_FORMATS) as PrintFormatId[]).map((id) => (
            <button
              key={id}
              type="button"
              className={`fmt-btn ${template.printFormat === id ? 'active' : ''}`}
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

          <button type="button" className="btn-print-export" onClick={handlePrint}>
            <Printer size={15} />
            <span>Печать / PDF</span>
          </button>
        </div>
      </div>

      <div
        ref={scrollerRef}
        className="print-sheet-scroller"
        onWheel={handleWheelZoom}
      >
        <div
          className="print-paper-stage"
          style={{ width: scaledW, height: scaledH }}
        >
          <div
            className="print-paper"
            style={{
              width: fmt.paperWidthPx,
              height: fmt.paperHeightPx,
              transform: `scale(${effectiveZoom})`,
              ['--print-bg' as string]: theme.printBg,
              ['--print-heading' as string]: theme.headingColor,
              ['--print-stripe' as string]: theme.tableStripe,
              ['--print-header-bg' as string]: theme.tableHeaderBg,
              ['--print-border' as string]: theme.printBorder,
            }}
          >
            <div
              ref={gridRef}
              className="print-grid"
              style={{
                gridTemplateColumns: `repeat(${template.cols}, minmax(0, 1fr))`,
                gridTemplateRows: `repeat(${template.rows}, minmax(0, 1fr))`,
              }}
              onDragOver={(e) => e.preventDefault()}
              onDrop={onDropLibraryRule}
            >
              {/* Clickable empty guide cells rendered in a dedicated background layer (hidden on print) */}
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
                      onClick={() => onAddArtAtCell(cx, cy)}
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
                  className={`grid-drag-ghost print-ghost no-print ${dragGhost.invalid ? 'is-invalid' : ''}`}
                  style={{
                    gridColumn: `${dragGhost.x + 1} / span ${dragGhost.w}`,
                    gridRow: `${dragGhost.y + 1} / span ${dragGhost.h}`,
                  }}
                />
              )}

              {/* Empty-cell watercolor art fillers */}
              {template.fillers.map((filler) => (
                <RuneArt
                  key={filler.id}
                  filler={filler}
                  mode="print"
                  userImagesById={userImagesById}
                  onPickArt={onPickFillerArt}
                />
              ))}

              {/* Placed rule blocks styled directly after references/1-4.jpg */}
              {template.blocks.map((block) => {
                const rule = rulesById[block.ruleId];
                if (!rule) return null;
                return (
                  <div
                    key={block.instanceId}
                    className="print-block"
                    style={{
                      gridColumn: `${block.x + 1} / span ${block.w}`,
                      gridRow: `${block.y + 1} / span ${block.h}`,
                    }}
                  >
                    <div
                      className="print-block-head"
                      onPointerDown={(e) => {
                        if ((e.target as HTMLElement).closest('button')) return;
                        onStartDrag(block.instanceId, e);
                      }}
                    >
                      <h3 className="print-block-title">
                        <span className="print-drag-grip no-print">
                          <GripVertical size={12} />
                        </span>
                        {rule.title}
                      </h3>
                      <div className="print-block-tools no-print">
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
                            onRemoveBlock(block.instanceId);
                          }}
                          title="Убрать с листа"
                        >
                          <Trash2 size={12} />
                        </button>
                      </div>
                    </div>
                    <div className="print-block-body">
                      <RuleContentView
                        rule={rule}
                        isPrint
                        blockWidth={block.w}
                        userImagesById={userImagesById}
                      />
                    </div>
                    {PRINT_RESIZE_DIRS.map((dir) => (
                      <div
                        key={dir}
                        className={`resize-handle print-rh resize-${dir} no-print`}
                        onPointerDown={(e) => {
                          e.stopPropagation();
                          onStartResize(block.instanceId, dir, e);
                        }}
                        title="Потяните, чтобы изменить размер блока"
                      />
                    ))}
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
