import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { X } from 'lucide-react';
import { standardGlossary, glossaryIndex } from '../utils/glossaryIndex';
import { GLOSSARY_CATEGORY_META } from '../data/glossary';
import { GlossaryEntry } from '../types';
import { RichText } from './RichText';

interface TooltipState {
  entry: GlossaryEntry;
  x: number;
  y: number;
  pinned: boolean;
}

interface GlossaryContextValue {
  index: typeof standardGlossary;
  openTooltip: (entryId: string, anchorRect: DOMRect, pinned?: boolean) => void;
  scheduleClose: () => void;
  cancelClose: () => void;
  closeTooltip: () => void;
}

const GlossaryContext = createContext<GlossaryContextValue>({
  index: standardGlossary,
  openTooltip: () => {},
  scheduleClose: () => {},
  cancelClose: () => {},
  closeTooltip: () => {},
});

export function useGlossaryTooltip() {
  return useContext(GlossaryContext);
}

export function GlossaryProvider({children,entries,standard}: {
  children:React.ReactNode; entries?:GlossaryEntry[]; standard:boolean;
}) {
  const index = React.useMemo(() => standard && !entries?.length ? standardGlossary :
    glossaryIndex([...(entries ?? []), ...standard ? standardGlossary.entries : []]), [entries,standard]);
  const [tooltip, setTooltip] = useState<TooltipState | null>(null);
  const closeTimerRef = useRef<number | null>(null);
  const cardRef = useRef<HTMLDivElement | null>(null);

  const cancelClose = useCallback(() => {
    if (closeTimerRef.current !== null) {
      window.clearTimeout(closeTimerRef.current);
      closeTimerRef.current = null;
    }
  }, []);

  const closeTooltip = useCallback(() => {
    cancelClose();
    setTooltip(null);
  }, [cancelClose]);

  const scheduleClose = useCallback(() => {
    cancelClose();
    closeTimerRef.current = window.setTimeout(() => {
      setTooltip((prev) => (prev && prev.pinned ? prev : null));
    }, 180);
  }, [cancelClose]);

  const openTooltip = useCallback(
    (entryId: string, anchorRect: DOMRect, pinned = false) => {
      const entry = index.byId.get(entryId);
      if (!entry) return;
      cancelClose();

      const isMobile = window.innerWidth <= 680;
      const cardWidth = Math.min(340, window.innerWidth - 24);
      let x = anchorRect.left + anchorRect.width / 2 - cardWidth / 2;
      x = Math.max(12, Math.min(window.innerWidth - cardWidth - 12, x));

      const spaceBelow = window.innerHeight - anchorRect.bottom;
      const y = isMobile
        ? 0
        : spaceBelow > 210
          ? anchorRect.bottom + 8
          : Math.max(12, anchorRect.top - 190);

      setTooltip({ entry, x, y, pinned: isMobile ? true : pinned });
    },
    [cancelClose, index],
  );

  // Close pinned tooltip when clicking outside or pressing Escape
  useEffect(() => {
    const onPointerDown = (e: PointerEvent) => {
      if (!tooltip) return;
      const target = e.target as HTMLElement | null;
      if (cardRef.current?.contains(target)) return;
      if (target?.closest('[data-glossary-term]')) return;
      setTooltip(null);
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setTooltip(null);
    };
    window.addEventListener('pointerdown', onPointerDown);
    window.addEventListener('keydown', onKeyDown);
    return () => {
      window.removeEventListener('pointerdown', onPointerDown);
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [tooltip]);

  const meta = tooltip ? GLOSSARY_CATEGORY_META[tooltip.entry.category] : null;

  return (
    <GlossaryContext.Provider value={{ index, openTooltip, scheduleClose, cancelClose, closeTooltip }}>
      {children}
      {tooltip && meta && (
        <div
          ref={cardRef}
          className={`glossary-popover ${meta.colorClass}`}
          style={
            typeof window !== 'undefined' && window.innerWidth <= 680
              ? undefined
              : { left: tooltip.x, top: tooltip.y }
          }
          onMouseEnter={cancelClose}
          onMouseLeave={scheduleClose}
          role="tooltip"
        >
          <div className="glossary-popover-head">
            <div>
              <span className="glossary-badge">{meta.label}</span>
              <h4 className="glossary-title">
                {tooltip.entry.term}{' '}
                {tooltip.entry.enTerm && <span className="glossary-en">[{tooltip.entry.enTerm}]</span>}
              </h4>
            </div>
            <button
              type="button"
              className="glossary-close"
              onClick={closeTooltip}
              aria-label="Закрыть подсказку"
            >
              <X size={14} />
            </button>
          </div>
          <p className="glossary-summary">
            <RichText text={tooltip.entry.summary} disableAutoMatch />
          </p>
          {tooltip.entry.bullets && tooltip.entry.bullets.length > 0 && (
            <ul className="glossary-bullets">
              {tooltip.entry.bullets.map((b, i) => (
                <li key={i}>
                  <RichText text={b} disableAutoMatch />
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
    </GlossaryContext.Provider>
  );
};
