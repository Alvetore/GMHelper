import React, { useMemo } from 'react';
import { standardGlossary } from '../utils/glossaryIndex';
import { GLOSSARY_CATEGORY_META } from '../data/glossary';
import { useGlossaryTooltip } from './GlossaryTooltip';

interface RichTextProps {
  text: string;
  disableAutoMatch?: boolean;
  isPrint?: boolean;
}

export type Segment =
  | { kind: 'text'; value: string }
  | { kind: 'term'; entryId: string; label: string };

export function tokenize(text: string, disableAutoMatch: boolean, index = standardGlossary): Segment[] {
  // First parse explicit [[id|label]] links
  const explicitParts: Segment[] = [];
  const explicitRegex = /\[\[([a-z0-9-]+)\|([^\]]+)\]\]/gi;
  let lastIndex = 0;
  let match: RegExpExecArray | null;

  while ((match = explicitRegex.exec(text)) !== null) {
    if (match.index > lastIndex) {
      explicitParts.push({ kind: 'text', value: text.slice(lastIndex, match.index) });
    }
    const [, entryId, label] = match;
    if (index.byId.has(entryId)) {
      explicitParts.push({ kind: 'term', entryId, label });
    } else {
      explicitParts.push({ kind: 'text', value: label });
    }
    lastIndex = match.index + match[0].length;
  }
  if (lastIndex < text.length) {
    explicitParts.push({ kind: 'text', value: text.slice(lastIndex) });
  }

  if (disableAutoMatch || !index.pattern) return explicitParts;

  // Then run auto-keyword detection on remaining plain text chunks
  const result: Segment[] = [];
  for (const part of explicitParts) {
    if (part.kind !== 'text') {
      result.push(part);
      continue;
    }
    let idx = 0;
    index.pattern.lastIndex = 0;
    let m: RegExpExecArray | null;
    while ((m = index.pattern.exec(part.value)) !== null) {
      if (m.index > idx) {
        result.push({ kind: 'text', value: part.value.slice(idx, m.index) });
      }
      const matched = m[0];
      const entryId = index.aliases.get(matched.toLowerCase());
      if (entryId) {
        result.push({ kind: 'term', entryId, label: matched });
      } else {
        result.push({ kind: 'text', value: matched });
      }
      idx = m.index + matched.length;
    }
    if (idx < part.value.length) {
      result.push({ kind: 'text', value: part.value.slice(idx) });
    }
  }

  return result;
}

export const RichText: React.FC<RichTextProps> = React.memo(
  ({ text, disableAutoMatch = false, isPrint = false }) => {
    const { openTooltip, scheduleClose, index } = useGlossaryTooltip();
    const segments = useMemo(
      () => tokenize(text, disableAutoMatch || isPrint, index),
      [text, disableAutoMatch, isPrint, index],
    );

    if (isPrint) {
      // Strip explicit tags cleanly for crisp printed sheets
      return <>{text.replace(/\[\[[a-z0-9-]+\|([^\]]+)\]\]/gi, '$1')}</>;
    }

    return (
      <>
        {segments.map((seg, i) => {
          if (seg.kind === 'text') {
            return <React.Fragment key={i}>{seg.value}</React.Fragment>;
          }
          const entry = index.byId.get(seg.entryId);
          const meta = entry ? GLOSSARY_CATEGORY_META[entry.category] : null;
          return (
            <span
              key={i}
              data-glossary-term={seg.entryId}
              className={`glossary-kw ${meta?.colorClass ?? ''}`}
              tabIndex={0}
              onMouseEnter={(e) => {
                openTooltip(seg.entryId, e.currentTarget.getBoundingClientRect(), false);
              }}
              onMouseLeave={scheduleClose}
              onClick={(e) => {
                e.stopPropagation();
                openTooltip(seg.entryId, e.currentTarget.getBoundingClientRect(), true);
              }}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  openTooltip(seg.entryId, e.currentTarget.getBoundingClientRect(), true);
                }
              }}
            >
              {seg.label}
            </span>
          );
        })}
      </>
    );
  },
);
