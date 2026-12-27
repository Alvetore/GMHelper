import type { GlossaryEntry } from '../types';
import { GLOSSARY_ENTRIES } from '../data/glossary';

export function glossaryIndex(entries: GlossaryEntry[]) {
  const aliases = new Map<string,string>();
  for (const entry of entries) {
    for (const word of [entry.term, ...entry.aliases]) {
      const key = word.toLowerCase();
      if (key && !aliases.has(key)) aliases.set(key, entry.id);
    }
  }
  const escaped = [...aliases.keys()].sort((a,b)=>b.length-a.length)
    .map(s => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'));
  const pattern = escaped.length ? new RegExp(
    `(?<![\\p{L}\\p{N}_])(${escaped.join('|')})(?![\\p{L}\\p{N}_])`, 'giu',
  ) : null;
  const byId = new Map(entries.map(g=>[g.id,g]));
  return { entries, aliases, pattern, byId };
}

export const standardGlossary = glossaryIndex(GLOSSARY_ENTRIES);
