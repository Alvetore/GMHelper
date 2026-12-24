import React from 'react';
import { Heart, RotateCcw, Shield, Footprints, Zap } from 'lucide-react';
import { RuleBlock } from '../types';
import { formatAbilityMod } from '../data/npcPresets';
import { RichText } from './RichText';

interface RuleContentViewProps {
  rule: RuleBlock;
  isPrint?: boolean;
  blockWidth?: number;
  userImagesById?: Record<string, string>;
  npcCurrentHp?: number;
  onNpcHpChange?: (nextHp: number) => void;
}

/**
 * Renders inline rich formatting (**bold**, *italic*, ==accent==, `dice/code`)
 * while preserving interactive glossary tooltips via RichText.
 */
function renderInlineFormatted(text: string, isPrint: boolean): React.ReactNode {
  const tokenRegex = /(\*\*[^*]+\*\*|==[^=]+==|`[^`]+`|\*[^*]+\*)/g;
  const parts = text.split(tokenRegex);

  return parts.map((part, idx) => {
    if (!part) return null;
    if (part.startsWith('**') && part.endsWith('**') && part.length > 4) {
      return (
        <strong key={idx} className="rf-bold">
          <RichText text={part.slice(2, -2)} isPrint={isPrint} />
        </strong>
      );
    }
    if (part.startsWith('==') && part.endsWith('==') && part.length > 4) {
      return (
        <mark key={idx} className="rf-accent">
          <RichText text={part.slice(2, -2)} isPrint={isPrint} />
        </mark>
      );
    }
    if (part.startsWith('`') && part.endsWith('`') && part.length > 2) {
      return (
        <code key={idx} className="rf-dice">
          {part.slice(1, -1)}
        </code>
      );
    }
    if (part.startsWith('*') && part.endsWith('*') && part.length > 2) {
      return (
        <em key={idx} className="rf-italic">
          <RichText text={part.slice(1, -1)} isPrint={isPrint} />
        </em>
      );
    }
    return <RichText key={idx} text={part} isPrint={isPrint} />;
  });
}

/**
 * Parses D&D 5e24 styled free-text markdown into rich handbook elements:
 *  ## Section Heading
 *  ### Entry Title [English Tag]
 *  - Bullet item
 *  > Callout box
 *  --- Divider
 */
const RichMarkdownBlock: React.FC<{ markdown: string; isPrint: boolean }> = ({
  markdown,
  isPrint,
}) => {
  const lines = markdown.split(/\r?\n/);
  const nodes: React.ReactNode[] = [];
  let i = 0;

  while (i < lines.length) {
    const raw = lines[i];
    const line = raw.trim();

    if (!line) {
      i++;
      continue;
    }

    if (line === '---' || line === '***') {
      nodes.push(<hr key={`hr-${i}`} className="rf-divider" />);
      i++;
      continue;
    }

    if (line.startsWith('## ')) {
      nodes.push(
        <div key={`h2-${i}`} className="rc-subheading rf-h2">
          {line.slice(3).trim()}
        </div>,
      );
      i++;
      continue;
    }

    if (line.startsWith('### ')) {
      const rest = line.slice(4).trim();
      const tagMatch = rest.match(/^(.*?)\s*\[([^\]]+)\]\s*$/);
      nodes.push(
        <div key={`h3-${i}`} className="rc-entry-title rf-h3">
          <span>{tagMatch ? tagMatch[1].trim() : rest}</span>
          {tagMatch && <span className="rc-en-tag">[{tagMatch[2].trim()}]</span>}
        </div>,
      );
      i++;
      continue;
    }

    // Group consecutive bullets (- or • or *)
    if (/^([-•*])\s+/.test(line)) {
      const items: string[] = [];
      const start = i;
      while (i < lines.length && /^([-•*])\s+/.test(lines[i].trim())) {
        items.push(lines[i].trim().replace(/^([-•*])\s+/, ''));
        i++;
      }
      nodes.push(
        <ul key={`ul-${start}`} className="rc-entry-bullets rf-list">
          {items.map((item, idx) => (
            <li key={idx}>{renderInlineFormatted(item, isPrint)}</li>
          ))}
        </ul>,
      );
      continue;
    }

    // Group consecutive callout quote lines (> ...)
    if (line.startsWith('>')) {
      const quoteLines: string[] = [];
      const start = i;
      while (i < lines.length && lines[i].trim().startsWith('>')) {
        quoteLines.push(lines[i].trim().replace(/^>\s?/, ''));
        i++;
      }
      nodes.push(
        <div key={`q-${start}`} className="rc-callout">
          {quoteLines.map((ql, idx) => (
            <div key={idx}>{renderInlineFormatted(ql, isPrint)}</div>
          ))}
        </div>,
      );
      continue;
    }

    nodes.push(
      <p key={`p-${i}`} className="rc-paragraph">
        {renderInlineFormatted(line, isPrint)}
      </p>,
    );
    i++;
  }

  return <div className="rf-root">{nodes}</div>;
};

export const RuleContentView: React.FC<RuleContentViewProps> = React.memo(
  ({ rule, isPrint = false, blockWidth = 2, userImagesById, npcCurrentHp, onNpcHpChange }) => {
    const isThreeCol = blockWidth >= 5;
    const isImageOnly =
      rule.sections.length === 1 && rule.sections[0]?.type === 'image';

    return (
      <div
        className={`rule-content ${isPrint ? 'rule-content-print' : ''} ${
          isImageOnly ? 'rule-content-image-only' : ''
        }`}
      >
        {rule.sections.map((section, sIdx) => {
          if (section.type === 'table') {
            return (
              <div key={sIdx} className="rc-table-wrap">
                {section.caption && <div className="rc-subheading">{section.caption}</div>}
                <table className={`rc-table ${section.compact ? 'rc-table-compact' : ''}`}>
                  <thead>
                    <tr>
                      {section.headers.map((h, i) => (
                        <th key={i}>{h}</th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {section.rows.map((row, rIdx) => {
                      if (row.kind === 'group') {
                        return (
                          <tr key={rIdx} className="rc-table-group-row">
                            <td colSpan={section.headers.length}>{row.label}</td>
                          </tr>
                        );
                      }
                      return (
                        <tr key={rIdx}>
                          {row.cells.map((cell, cIdx) => (
                            <td key={cIdx}>
                              {renderInlineFormatted(cell, isPrint)}
                            </td>
                          ))}
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            );
          }

          if (section.type === 'entries') {
            return (
              <div key={sIdx} className="rc-entries-wrap">
                {section.heading && <div className="rc-subheading">{section.heading}</div>}
                <div
                  className={[
                    'rc-entries',
                    isThreeCol
                      ? 'rc-entries-three-col'
                      : section.columns === 2
                        ? 'rc-entries-two-col'
                        : '',
                  ]
                    .filter(Boolean)
                    .join(' ')}
                >
                  {section.items.map((item, i) => (
                    <div key={i} className="rc-entry-item">
                      <div className="rc-entry-title">
                        <span>{item.title}</span>
                        {item.enTag && <span className="rc-en-tag">[{item.enTag}]</span>}
                      </div>
                      {item.text && (
                        <p className="rc-entry-text">
                          {renderInlineFormatted(item.text, isPrint)}
                        </p>
                      )}
                      {item.bullets && item.bullets.length > 0 && (
                        <ul className="rc-entry-bullets">
                          {item.bullets.map((b, bIdx) => (
                            <li key={bIdx}>
                              {renderInlineFormatted(b, isPrint)}
                            </li>
                          ))}
                        </ul>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            );
          }

          if (section.type === 'grid-list') {
            return (
              <div key={sIdx} className="rc-grid-list">
                {section.groups.map((g, gIdx) => (
                  <div key={gIdx} className="rc-grid-list-group">
                    <div className="rc-grid-list-title">{g.title}</div>
                    <ul>
                      {g.items.map((item, iIdx) => (
                        <li key={iIdx}>{item}</li>
                      ))}
                    </ul>
                  </div>
                ))}
              </div>
            );
          }

          if (section.type === 'text') {
            return (
              <div key={sIdx} className="rc-text-wrap">
                {section.heading && <div className="rc-subheading">{section.heading}</div>}
                {section.richMarkdown ? (
                  <RichMarkdownBlock markdown={section.richMarkdown} isPrint={isPrint} />
                ) : (
                  <>
                    {section.paragraphs.map((p, pIdx) => (
                      <p key={pIdx} className="rc-paragraph">
                        {renderInlineFormatted(p, isPrint)}
                      </p>
                    ))}
                    {section.callout && (
                      <div className="rc-callout">
                        {renderInlineFormatted(section.callout, isPrint)}
                      </div>
                    )}
                  </>
                )}
              </div>
            );
          }

          if (section.type === 'image') {
            const resolvedSrc =
              (section.imageId && userImagesById?.[section.imageId]) || section.src || '';
            return (
              <div
                key={sIdx}
                className={`rc-image-wrap ${section.fit === 'cover' ? 'fit-cover' : 'fit-contain'}`}
              >
                {resolvedSrc ? (
                  <img
                    src={resolvedSrc}
                    alt={section.caption || rule.title}
                    className="rc-image-el"
                    draggable={false}
                  />
                ) : (
                  <div className="rc-image-missing">
                    Изображение не найдено в локальном хранилище этого браузера
                  </div>
                )}
                {section.caption && <div className="rc-image-caption">{section.caption}</div>}
              </div>
            );
          }

          if (section.type === 'npc') {
            const maxHp = Math.max(1, section.hp || 1);
            const curHp = typeof npcCurrentHp === 'number' ? npcCurrentHp : maxHp;
            const isBloodied = curHp > 0 && curHp <= Math.floor(maxHp / 2);
            const isDown = curHp <= 0;
            const initText =
              section.initiative?.trim() || formatAbilityMod(section.abilities.dex);

            const abilityList: Array<{ label: string; score: number }> = [
              { label: 'СИЛ', score: section.abilities.str },
              { label: 'ЛОВ', score: section.abilities.dex },
              { label: 'ТЕЛ', score: section.abilities.con },
              { label: 'ИНТ', score: section.abilities.int },
              { label: 'МДР', score: section.abilities.wis },
              { label: 'ХАР', score: section.abilities.cha },
            ];

            const adjustHp = (delta: number) => {
              if (!onNpcHpChange) return;
              const next = Math.max(0, Math.min(maxHp * 2, curHp + delta));
              onNpcHpChange(next);
            };

            return (
              <div
                key={sIdx}
                className={`rc-npc-card ${isBloodied ? 'is-bloodied' : ''} ${isDown ? 'is-down' : ''}`}
              >
                {/* Role / Size / Type + CR */}
                <div className="npc-meta-banner">
                  <span className="npc-role-text">
                    {section.role || 'Средний гуманоид'}
                  </span>
                  {section.cr && <span className="npc-cr-badge">ПО {section.cr}</span>}
                </div>

                {/* Vitals strip: AC, HP (interactive on digital!), Speed, Initiative */}
                <div className="npc-vitals-grid">
                  <div className="npc-vital-box" title="Класс Доспеха">
                    <span className="npc-vital-lbl">
                      <Shield size={11} /> КД
                    </span>
                    <strong className="npc-vital-val">{section.ac || '10'}</strong>
                  </div>

                  <div
                    className={`npc-vital-box npc-hp-box ${isBloodied ? 'bloodied' : ''} ${isDown ? 'down' : ''}`}
                    title="Хиты"
                  >
                    <span className="npc-vital-lbl">
                      <Heart size={11} /> Хиты
                    </span>
                    {!isPrint && onNpcHpChange ? (
                      <div className="npc-hp-tracker">
                        <button
                          type="button"
                          className="npc-hp-btn"
                          onClick={(e) => {
                            e.stopPropagation();
                            adjustHp(-5);
                          }}
                          title="−5 хитов"
                        >
                          −5
                        </button>
                        <button
                          type="button"
                          className="npc-hp-btn"
                          onClick={(e) => {
                            e.stopPropagation();
                            adjustHp(-1);
                          }}
                          title="−1 хит"
                        >
                          −1
                        </button>
                        <strong className="npc-hp-num">
                          {curHp}/{maxHp}
                        </strong>
                        <button
                          type="button"
                          className="npc-hp-btn plus"
                          onClick={(e) => {
                            e.stopPropagation();
                            adjustHp(1);
                          }}
                          title="+1 хит"
                        >
                          +1
                        </button>
                        {curHp !== maxHp && (
                          <button
                            type="button"
                            className="npc-hp-btn reset"
                            onClick={(e) => {
                              e.stopPropagation();
                              onNpcHpChange(maxHp);
                            }}
                            title="Восстановить полные хиты"
                          >
                            <RotateCcw size={10} />
                          </button>
                        )}
                      </div>
                    ) : (
                      <strong className="npc-vital-val">
                        {maxHp}
                        {section.hpFormula ? ` (${section.hpFormula})` : ''}
                      </strong>
                    )}
                  </div>

                  <div className="npc-vital-box" title="Скорость">
                    <span className="npc-vital-lbl">
                      <Footprints size={11} /> Скор.
                    </span>
                    <strong className="npc-vital-val">{section.speed || '30 фт.'}</strong>
                  </div>

                  <div className="npc-vital-box" title="Инициатива">
                    <span className="npc-vital-lbl">
                      <Zap size={11} /> Иниц.
                    </span>
                    <strong className="npc-vital-val">{initText}</strong>
                  </div>
                </div>

                {/* 6 Ability Scores */}
                <div className="npc-abilities-grid">
                  {abilityList.map((ab) => (
                    <div key={ab.label} className="npc-ab-cell">
                      <span className="npc-ab-lbl">{ab.label}</span>
                      <strong className="npc-ab-mod">{formatAbilityMod(ab.score)}</strong>
                      <span className="npc-ab-score">{ab.score}</span>
                    </div>
                  ))}
                </div>

                {/* Secondary properties */}
                {(section.skills || section.senses || section.languages || section.resistances) && (
                  <div className="npc-props-list">
                    {section.skills && (
                      <div>
                        <strong>Навыки:</strong> {renderInlineFormatted(section.skills, isPrint)}
                      </div>
                    )}
                    {section.resistances && (
                      <div>
                        <strong>Сопр./Иммун.:</strong>{' '}
                        {renderInlineFormatted(section.resistances, isPrint)}
                      </div>
                    )}
                    {section.senses && (
                      <div>
                        <strong>Чувства:</strong> {renderInlineFormatted(section.senses, isPrint)}
                      </div>
                    )}
                    {section.languages && (
                      <div>
                        <strong>Языки:</strong> {section.languages}
                      </div>
                    )}
                  </div>
                )}

                {section.appearance && (
                  <div className="npc-appearance-cue">
                    <strong>Отыгрыш:</strong> {renderInlineFormatted(section.appearance, isPrint)}
                  </div>
                )}

                {section.traits && (
                  <div className="npc-section-block">
                    <div className="rc-subheading npc-subhead">Особенности</div>
                    <RichMarkdownBlock markdown={section.traits} isPrint={isPrint} />
                  </div>
                )}

                {section.actions && (
                  <div className="npc-section-block">
                    <div className="rc-subheading npc-subhead">Действия</div>
                    <RichMarkdownBlock markdown={section.actions} isPrint={isPrint} />
                  </div>
                )}

                {section.reactions && (
                  <div className="npc-section-block">
                    <div className="rc-subheading npc-subhead">Бонусные / Реакции</div>
                    <RichMarkdownBlock markdown={section.reactions} isPrint={isPrint} />
                  </div>
                )}
              </div>
            );
          }

          return null;
        })}
      </div>
    );
  },
);
