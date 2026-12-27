import React, { useEffect, useLayoutEffect, useRef, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  ChevronDown,
  ChevronUp,
  GripVertical,
  Maximize2,
  Minimize2,
  Pencil, MoreHorizontal, Lock,
  RotateCw,
  Trash2,
  MoveHorizontal,
  MoveVertical,
} from 'lucide-react';
import { DigitalSurfaceStyle, PlacedBlock, ResizeDirection, RuleBlock } from '../types';
import { RuleContentView } from './RuleContentView';
import { designStyle } from './DesignStudio';
import { sound } from '../utils/sound';

interface ScreenCardProps {
  block: PlacedBlock;
  rule: RuleBlock;
  allRules: RuleBlock[];
  userImagesById?: Record<string, string>;
  cols: number;
  rows: number;
  surfaceStyle: DigitalSurfaceStyle;
  isEditMode: boolean;
  isMobileStack?: boolean;
  canMoveUp?: boolean;
  canMoveDown?: boolean;
  onMoveOrder?: (instanceId: string, direction: -1 | 1) => void;
  onUpdate: (instanceId: string, patch: Partial<PlacedBlock>) => void;
  onResizeBlock: (instanceId: string, nextW: number, nextH: number) => void;
  onRead: (block: PlacedBlock) => void;
  onActions: (id: string) => void;
  onEditRule?: (rule: RuleBlock) => void;
  onRemove: (instanceId: string) => void;
  onStartDrag: (instanceId: string, e: React.PointerEvent) => void;
  onStartResize: (instanceId: string, dir: ResizeDirection, e: React.PointerEvent) => void;
  isDragging?: boolean;
}

const RESIZE_HANDLES: Array<{ dir: ResizeDirection; label: string }> = [
  { dir: 'n', label: 'Тянуть вверх' },
  { dir: 's', label: 'Тянуть вниз' },
  { dir: 'e', label: 'Тянуть вправо' },
  { dir: 'w', label: 'Тянуть влево' },
  { dir: 'nw', label: 'Тянуть за верхний левый угол' },
  { dir: 'ne', label: 'Тянуть за верхний правый угол' },
  { dir: 'sw', label: 'Тянуть за нижний левый угол' },
  { dir: 'se', label: 'Тянуть за нижний правый угол' },
];

export const ScreenCard: React.FC<ScreenCardProps> = ({
  block,
  rule,
  allRules,
  userImagesById,
  cols,
  surfaceStyle,
  isEditMode,
  isMobileStack = false,
  canMoveUp = false,
  canMoveDown = false,
  onMoveOrder,
  onUpdate,
  onResizeBlock,
  onEditRule, onActions, onRead,
  onRemove,
  onStartDrag,
  onStartResize,
  isDragging = false,
}) => {
  const cardSlotRef = useRef<HTMLDivElement | null>(null);
  const scrollBodyRef = useRef<HTMLDivElement | null>(null);
  const [hasOverflow, setHasOverflow] = useState(false);

  const isExpanded = (block.scrollExpanded ?? 0) > 0;
  const isCollapsed = Boolean(block.collapsed);
  const isFlipped = Boolean(block.flipped);
  const isPseudo3D = surfaceStyle === 'tablet-3d';

  const handle3DPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!isPseudo3D || isExpanded || isFlipped || isDragging) return;
    const el = cardSlotRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const px = (e.clientX - rect.left) / rect.width; // 0..1
    const py = (e.clientY - rect.top) / rect.height; // 0..1
    const tiltY = (px - 0.5) * 9; // subtle ±4.5deg
    const tiltX = (0.5 - py) * 8; // subtle ±4deg
    el.style.setProperty('--tilt-x', `${tiltX.toFixed(2)}deg`);
    el.style.setProperty('--tilt-y', `${tiltY.toFixed(2)}deg`);
    el.style.setProperty('--glare-x', `${(px * 100).toFixed(1)}%`);
    el.style.setProperty('--glare-y', `${(py * 100).toFixed(1)}%`);
  };

  const reset3DTilt = () => {
    const el = cardSlotRef.current;
    if (!el) return;
    el.style.setProperty('--tilt-x', '0deg');
    el.style.setProperty('--tilt-y', '0deg');
    el.style.setProperty('--glare-x', '50%');
    el.style.setProperty('--glare-y', '18%');
  };

  useEffect(() => {
    if (isExpanded || isFlipped || !isPseudo3D) {
      reset3DTilt();
    }
  }, [isExpanded, isFlipped, isPseudo3D]);

  const backRule = block.backRuleId
    ? allRules.find((r) => r.id === block.backRuleId)
    : undefined;

  // Measure whether rule content exceeds the scroll viewport height
  useLayoutEffect(() => {
    const el = scrollBodyRef.current;
    if (!el || isCollapsed || isFlipped) return;

    const check = () => {
      if (!scrollBodyRef.current) return;
      // When already expanded, keep ribbon visible so user can roll it back up
      if (isExpanded) {
        setHasOverflow(true);
        return;
      }
      setHasOverflow(scrollBodyRef.current.scrollHeight > scrollBodyRef.current.clientHeight + 8);
    };

    check();
    const ro = new ResizeObserver(check);
    ro.observe(el);
    return () => ro.disconnect();
  }, [block.w, block.h, isCollapsed, isExpanded, isFlipped, rule.id, block.design]);

  // Ensure wheel scrolling inside an unrolled scroll doesn't bubble awkwardly
  useEffect(() => {
    if (!isExpanded && scrollBodyRef.current) {
      scrollBodyRef.current.scrollTop = 0;
    }
  }, [isExpanded]);

  // Allow closing an unrolled scroll with Escape as well
  useEffect(() => {
    if (!isExpanded) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        sound.playScrollUnroll(false);
        onUpdate(block.instanceId, { scrollExpanded: 0 });
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isExpanded, block.instanceId, onUpdate]);

  const toggleScrollUnroll = (e?: React.MouseEvent) => {
    e?.stopPropagation();
    const next = isExpanded ? 0 : 2;
    sound.playScrollUnroll(next > 0);
    onUpdate(block.instanceId, { scrollExpanded: next });
  };

  const toggleCollapse = () => {
    sound.playScrollUnroll(isCollapsed);
    onUpdate(block.instanceId, {
      collapsed: !isCollapsed,
      scrollExpanded: 0,
    });
  };

  const toggleFlip = () => {
    sound.playCardFlip();
    onUpdate(block.instanceId, {
      flipped: !isFlipped,
      scrollExpanded: 0,
    });
  };

  const nudgeSize = (dw: number, dh: number) => {
    const nextW = Math.max(1, Math.min(cols - block.x, block.w + dw));
    // Height can freely grow (up to 6 cells); blocks underneath will smoothly shift down!
    const nextH = Math.max(1, Math.min(6, block.h + dh));
    if (nextW !== block.w || nextH !== block.h) {
      sound.playUiTick();
      onResizeBlock(block.instanceId, nextW, nextH);
    }
  };

  const effectiveRowSpan = isCollapsed ? 1 : block.h;

  return (
    <div
      ref={cardSlotRef}
      onDoubleClick={e => {
        if (!(e.target as HTMLElement).closest('button,input,textarea,select,.glossary-kw')) onRead(block);
      }}
      className={[
        'screen-card-slot',
        `surface-${surfaceStyle}`,
        isMobileStack ? 'is-mobile-stack-card' : '',
        isDragging ? 'is-dragging' : '',
        isExpanded ? 'is-scroll-unrolled' : '',
        isCollapsed ? 'is-collapsed' : '',
        isFlipped ? 'is-flipped' : '',
      ]
        .filter(Boolean)
        .join(' ')}
      style={
        isMobileStack
          ? undefined
          : {
              gridColumn: `${block.x + 1} / span ${block.w}`,
              gridRow: `${block.y + 1} / span ${effectiveRowSpan}`,
              ['--extra-rows' as string]: isExpanded ? block.scrollExpanded ?? 2 : 0,
            }
      }
      onPointerMove={isPseudo3D && !isMobileStack ? handle3DPointerMove : undefined}
      onPointerLeave={isPseudo3D && !isMobileStack ? reset3DTilt : undefined}
    >
      <div className="tablet-flip-stage">
        {/* ================= FRONT FACE ================= */}
        <div className="tablet-face tablet-front">
          {/* Dynamic torchlight sheen & extruded stone thickness rim for Pseudo-3D */}
          {isPseudo3D && <div className="tablet-3d-glare" aria-hidden="true" />}
          {isPseudo3D && <div className="tablet-3d-thickness" aria-hidden="true" />}
          {/* Stone Tablet Frame Corners */}
          <span className="stone-rivet tl" aria-hidden="true" />
          <span className="stone-rivet tr" aria-hidden="true" />
          <span className="stone-rivet bl" aria-hidden="true" />
          <span className="stone-rivet br" aria-hidden="true" />

          {/* Header Bar (also Drag Handle on desktop, tap-friendly on mobile) */}
          <div
            className="tablet-header"
            onPointerDown={(e) => {
              if (isMobileStack || !isEditMode || block.locked) return;
              if ((e.target as HTMLElement).closest('button')) return;
              onStartDrag(block.instanceId, e);
            }}
          >
            <div className="tablet-title-group">
              {!isMobileStack && isEditMode && !block.locked && (
                <span className="drag-grip" title="Перетащить скрижаль">
                  <GripVertical size={14} />
                </span>
              )}
              <div className="tablet-title-text">
                <span className="tablet-title" title={rule.title}>
                  {rule.title}
                </span>
                {rule.enTitle && (isMobileStack || block.w >= 3) && (
                  <span className="tablet-en">[{rule.enTitle}]</span>
                )}
              </div>
            </div>

            <div className="tablet-actions">
              {!isEditMode && <button className="tablet-icon-btn" title="Открыть для чтения" onClick={() => onRead(block)}><Maximize2 size={14}/></button>}
              {isEditMode && <button className="tablet-icon-btn block-actions" title="Действия с блоком"
                aria-label={'Действия с блоком ' + rule.title} onClick={() => onActions(block.instanceId)}>
                {block.locked ? <Lock size={13}/> : <MoreHorizontal size={15}/>}
              </button>}
              {isMobileStack && isEditMode && !block.locked && onMoveOrder && (
                <>
                  <button
                    type="button"
                    className="tablet-icon-btn"
                    onClick={() => onMoveOrder(block.instanceId, -1)}
                    disabled={!canMoveUp}
                    title="Поднять выше"
                  >
                    <ArrowUp size={13} />
                  </button>
                  <button
                    type="button"
                    className="tablet-icon-btn"
                    onClick={() => onMoveOrder(block.instanceId, 1)}
                    disabled={!canMoveDown}
                    title="Опустить ниже"
                  >
                    <ArrowDown size={13} />
                  </button>
                </>
              )}
              {isEditMode && rule.isCustom && onEditRule && (
                <button
                  type="button"
                  className="tablet-icon-btn"
                  onClick={() => {
                    sound.playUiTick();
                    onEditRule(rule);
                  }}
                  title="Редактировать этот блок"
                >
                  <Pencil size={12} />
                </button>
              )}
              <button
                type="button"
                className="tablet-icon-btn"
                onClick={toggleFlip}
                title="Перевернуть скрижаль (подробности / второе правило)"
              >
                <RotateCw size={13} />
              </button>
              {isEditMode && <button
                type="button"
                className="tablet-icon-btn"
                disabled={block.locked}
                onClick={toggleCollapse}
                title={isCollapsed ? 'Развернуть свиток' : 'Свернуть до заголовка'}
              >
                {isCollapsed ? <Maximize2 size={13} /> : <Minimize2 size={13} />}
              </button>}
              {isEditMode && !block.locked && (
                <button
                  type="button"
                  className="tablet-icon-btn danger"
                  onClick={() => {
                    sound.playUiTick();
                    onRemove(block.instanceId);
                  }}
                  title="Убрать с ширмы"
                >
                  <Trash2 size={13} />
                </button>
              )}
            </div>
          </div>

          {/* Parchment Scroll Body */}
          {!isCollapsed && (
            <div style={designStyle(block.design, userImagesById)} className={`scroll-sheet ${isExpanded ? 'scroll-sheet-unrolled' : ''}`}>
              <div
                ref={scrollBodyRef}
                className={`scroll-body ${isExpanded ? 'is-scrollable' : ''}`}
              >
                <RuleContentView
                  rule={rule}
                  blockWidth={block.w}
                  userImagesById={userImagesById}
                  npcCurrentHp={block.npcCurrentHp}
                  onNpcHpChange={!isEditMode ? undefined : (nextHp) => {
                    sound.playUiTick();
                    onUpdate(block.instanceId, { npcCurrentHp: nextHp });
                  }}
                />
              </div>

              {/* Bottom Rolled Scroll Edge with Hanging Ribbon & Down Arrow */}
              {(hasOverflow || isExpanded) && (
                <div
                  className={`scroll-roller-footer ${isExpanded ? 'is-open-footer' : ''}`}
                  onClick={toggleScrollUnroll}
                >
                  <div className="scroll-roller-cylinder" aria-hidden="true" />
                  <button
                    type="button"
                    className={`scroll-ribbon-btn ${isExpanded ? 'is-open' : ''}`}
                    onClick={toggleScrollUnroll}
                    title={
                      isExpanded
                        ? 'Свернуть свиток обратно (или Esc)'
                        : 'Развернуть свиток ниже и включить прокрутку'
                    }
                  >
                    <span className="ribbon-tail">
                      {isExpanded ? (
                        <>
                          <ChevronUp size={13} />
                          <span className="ribbon-close-label">Свернуть</span>
                        </>
                      ) : (
                        <ChevronDown size={14} />
                      )}
                    </span>
                  </button>
                </div>
              )}
            </div>
          )}

          {/* Quick mobile/desktop size controls + 8-direction resize handles (grid mode only) */}
          {isEditMode && !block.locked && !isCollapsed && !isMobileStack && (
            <>
              <div className="touch-resize-bar">
                <span className="size-pill" title="Размер в клетках">
                  {block.w}×{block.h}
                </span>
                <button
                  type="button"
                  className="mini-nudge"
                  onClick={() => nudgeSize(-1, 0)}
                  disabled={block.w <= 1}
                  title="Уменьшить ширину"
                >
                  <MoveHorizontal size={11} />−
                </button>
                <button
                  type="button"
                  className="mini-nudge"
                  onClick={() => nudgeSize(1, 0)}
                  disabled={block.x + block.w >= cols}
                  title="Увеличить ширину"
                >
                  <MoveHorizontal size={11} />+
                </button>
                <button
                  type="button"
                  className="mini-nudge"
                  onClick={() => nudgeSize(0, -1)}
                  disabled={block.h <= 1}
                  title="Уменьшить высоту"
                >
                  <MoveVertical size={11} />−
                </button>
                <button
                  type="button"
                  className="mini-nudge"
                  onClick={() => nudgeSize(0, 1)}
                  disabled={block.h >= 6}
                  title="Увеличить высоту (нижние блоки сдвинутся вниз)"
                >
                  <MoveVertical size={11} />+
                </button>
              </div>
              {RESIZE_HANDLES.map(({ dir, label }) => (
                <div
                  key={dir}
                  className={`resize-handle resize-${dir}`}
                  onPointerDown={(e) => {
                    e.stopPropagation();
                    onStartResize(block.instanceId, dir, e);
                  }}
                  title={label}
                />
              ))}
            </>
          )}
        </div>

        {/* ================= BACK FACE (Оборотная сторона) ================= */}
        <div className="tablet-face tablet-back">
          <div className="tablet-header back-header">
            <div className="tablet-title-group">
              <span className="tablet-title">
                Оборот: {backRule ? backRule.title : rule.title}
              </span>
            </div>
            <div className="tablet-actions">
              <button
                type="button"
                className="tablet-icon-btn accent"
                onClick={toggleFlip}
                title="Перевернуть обратно на лицевую сторону"
              >
                <RotateCw size={13} />
              </button>
            </div>
          </div>

          {isEditMode && <div className="tablet-back-toolbar">
            <label className="back-picker-label">
              <span>На обороте:</span>
              <select
                className="back-picker-select"
                value={block.backRuleId ?? ''}
                onChange={(e) => {
                  sound.playUiTick();
                  onUpdate(block.instanceId, {
                    backRuleId: e.target.value || undefined,
                  });
                }}
              >
                <option value="">Подробности и заметка ГМ</option>
                {allRules
                  .filter((r) => r.id !== rule.id)
                  .map((r) => (
                    <option key={r.id} value={r.id}>
                      Правило: {r.title}
                    </option>
                  ))}
              </select>
            </label>
          </div>}

          <div className="tablet-back-body" style={designStyle(block.design,userImagesById)}>
            {backRule ? (
              <RuleContentView rule={backRule} userImagesById={userImagesById} />
            ) : (
              <div className="back-details-content">
                {rule.detailedBack ? (
                  <>
                    <h4 className="back-details-title">{rule.detailedBack.title}</h4>
                    {rule.detailedBack.paragraphs.map((p, idx) => (
                      <p key={idx} className="back-details-p">
                        {p}
                      </p>
                    ))}
                    {rule.detailedBack.tips && (
                      <ul className="back-details-tips">
                        {rule.detailedBack.tips.map((t, idx) => (
                          <li key={idx}>{t}</li>
                        ))}
                      </ul>
                    )}
                  </>
                ) : (
                  <p className="back-details-p muted">
                    Здесь можно закрепить второе правило из списка выше или оставить личную
                    заметку Мастера.
                  </p>
                )}

                <div className="gm-note-box">
                  <label className="gm-note-label">Личная заметка ГМ</label>
                  <textarea
                    readOnly={!isEditMode}
                    className="gm-note-input"
                    rows={3}
                    placeholder="Например: домашнее правило, Сл для текущей локации или имена НИП..."
                    value={block.backNote ?? ''}
                    onChange={(e) =>
                      onUpdate(block.instanceId, { backNote: e.target.value })
                    }
                  />
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
