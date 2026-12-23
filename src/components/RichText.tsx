import React, { useMemo } from 'react';
import { GLOSSARY_BY_ID, GLOSSARY_CATEGORY_META, GLOSSARY_ENTRIES } from '../data/glossary';
import { useGlossaryTooltip } from './GlossaryTooltip';

interface RichTextProps {
  text: string;
  disableAutoMatch?: boolean;
  isPrint?: boolean;
}

// Build a single sorted alias lookup table (longest aliases first so multi-word phrases win)
const ALIAS_MAP = new Map<string, string>();
const SORTED_ALIASES: string[] = [];

for (const entry of GLOSSARY_ENTRIES) {
  for (const alias of entry.aliases) {
    const low = alias.toLowerCase();
    if (!ALIAS_MAP.has(low)) {
      ALIAS_MAP.set(low, entry.id);
      SORTED_ALIASES.push(low);
    }
  }
}
SORTED_ALIASES.sort((a, b) => b.length - a.length);

function escapeRegex(s: string) {
  return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

const AUTO_REGEX = new RegExp(
  `(?<![\\p{L}\\p{N}_])(${SORTED_ALIASES.map(escapeRegex).join('|')})(?![\\p{L}\\p{N}_])`,
  'giu',
);

export type Segment =
  | { kind: 'text'; value: string }
  | { kind: 'term'; entryId: string; label: string };

export function tokenize(text: string, disableAutoMatch: boolean): Segment[] {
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
    if (GLOSSARY_BY_ID[entryId]) {
      explicitParts.push({ kind: 'term', entryId, label });
    } else {
      explicitParts.push({ kind: 'text', value: label });
    }
    lastIndex = match.index + match[0].length;
  }
  if (lastIndex < text.length) {
    explicitParts.push({ kind: 'text', value: text.slice(lastIndex) });
  }

  if (disableAutoMatch) return explicitParts;

  // Then run auto-keyword detection on remaining plain text chunks
  const result: Segment[] = [];
  for (const part of explicitParts) {
    if (part.kind !== 'text') {
      result.push(part);
      continue;
    }
    let idx = 0;
    AUTO_REGEX.lastIndex = 0;
    let m: RegExpExecArray | null;
    while ((m = AUTO_REGEX.exec(part.value)) !== null) {
      if (m.index > idx) {
        result.push({ kind: 'text', value: part.value.slice(idx, m.index) });
      }
      const matched = m[0];
      const entryId = ALIAS_MAP.get(matched.toLowerCase());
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
    const { openTooltip, scheduleClose } = useGlossaryTooltip();
    const segments = useMemo(
      () => tokenize(text, disableAutoMatch || isPrint),
      [text, disableAutoMatch, isPrint],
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
          const entry = GLOSSARY_BY_ID[seg.entryId];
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
