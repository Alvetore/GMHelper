import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Bold,
  BookMarked,
  Code,
  FileText,
  Heading2,
  Heading3,
  Highlighter,
  Image as ImageIcon,
  Italic,
  LayoutList,
  List,
  Minus,
  Plus,
  Quote,
  Table2,
  Trash2,
  X,
} from 'lucide-react';
import { useGlossaryTooltip } from './GlossaryTooltip';
import { RULE_CATEGORY_LABELS } from '../data/themes';
import { RuleBlock, RuleCategory, RuleContentSection } from '../types';
import { RuleContentView } from './RuleContentView';

interface CustomBlockModalProps {
  isOpen: boolean;
  standard: boolean;
  editingRule?: RuleBlock | null;
  userImagesById?: Record<string, string>;
  onClose: () => void;
  onSave: (rule: RuleBlock, isEdit: boolean) => void;
}

const DEFAULT_FREE_TEXT = `## Правило локации
### Древний алтарь [Ancient Altar]
Существо, коснувшееся алтаря, проходит спасбросок Мудрости \`Сл 15\`.
- **Успех.** Вы получаете ==преимущество== на следующую проверку Магии.
- **Провал.** Вы получаете состояние ослеплённый до конца следующего хода.

> **Подсказка Мастера:** Во время короткого отдыха алтарь восстанавливает \`1к4\` заряда.`;

const DEFAULT_HEADERS = ['1к6', 'Событие / Эффект', 'Сл / Урон'];
const DEFAULT_ROWS = [
  ['1–2', 'Густой туман (слабо заслонённая область)', '—'],
  ['3–4', 'Камнепад на тропе (лежащий ничком при провале)', 'Сл 13 / `2к6`'],
  ['5–6', 'Тайник путника с зельем лечения', 'Анализ Сл 12'],
];

export const CustomBlockModal: React.FC<CustomBlockModalProps> = ({
  isOpen,
  standard,
  editingRule,
  userImagesById,
  onClose,
  onSave,
}) => {
  const [kind, setKind] = useState<'text' | 'table' | 'both' | 'image'>('text');
  const [title, setTitle] = useState('');
  const [enTitle, setEnTitle] = useState('');
  const [category, setCategory] = useState<RuleCategory>('gm-tools');
  const [w, setW] = useState(2);
  const [h, setH] = useState(2);
  const [richMarkdown, setRichMarkdown] = useState(DEFAULT_FREE_TEXT);
  const [backNote, setBackNote] = useState('');
  const [tableCaption, setTableCaption] = useState('');
  const [headers, setHeaders] = useState<string[]>(DEFAULT_HEADERS);
  const [rows, setRows] = useState<string[][]>(DEFAULT_ROWS);
  const { index: { entries: glossary } } = useGlossaryTooltip();
  const [imageId, setImageId] = useState<string | undefined>(undefined);
  const [imageSrc, setImageSrc] = useState<string | undefined>(undefined);
  const [imageCaption, setImageCaption] = useState('');
  const [imageFit, setImageFit] = useState<'contain' | 'cover'>('contain');

  const textareaRef = useRef<HTMLTextAreaElement | null>(null);

  // Hydrate form when opening for edit or fresh creation
  useEffect(() => {
    if (!isOpen) return;
    setHeaders(standard ? DEFAULT_HEADERS : ['Название', 'Описание']);
    setRows(standard ? DEFAULT_ROWS : [['', '']]);
    setTableCaption('');
    if (editingRule) {
      setTitle(editingRule.title);
      setEnTitle(editingRule.enTitle ?? '');
      setCategory(editingRule.categories[0] ?? 'gm-tools');
      setW(editingRule.defaultSize.w);
      setH(editingRule.defaultSize.h);
      setBackNote(editingRule.detailedBack?.paragraphs.join('\n') ?? '');

      const imgSec = editingRule.sections.find((s) => s.type === 'image');
      const textSec = editingRule.sections.find((s) => s.type === 'text');
      const tblSec = editingRule.sections.find((s) => s.type === 'table');

      if (imgSec && imgSec.type === 'image') {
        setKind('image');
        setImageId(imgSec.imageId);
        setImageSrc(imgSec.src);
        setImageCaption(imgSec.caption ?? '');
        setImageFit(imgSec.fit ?? 'contain');
      } else {
        setImageId(undefined);
        setImageSrc(undefined);
        setImageCaption('');
        setImageFit('contain');
        if (textSec && tblSec) setKind('both');
        else if (tblSec) setKind('table');
        else setKind('text');
      }

      if (textSec && textSec.type === 'text') {
        setRichMarkdown(
          textSec.richMarkdown ??
            [...textSec.paragraphs, textSec.callout ? `> ${textSec.callout}` : '']
              .filter(Boolean)
              .join('\n\n'),
        );
      } else {
        setRichMarkdown(standard ? DEFAULT_FREE_TEXT : '');
      }

      if (tblSec && tblSec.type === 'table') {
        setTableCaption(tblSec.caption ?? '');
        setHeaders(tblSec.headers);
        setRows(
          tblSec.rows
            .filter((r): r is { kind: 'row'; cells: string[] } => r.kind === 'row')
            .map((r) => r.cells),
        );
      }
    } else {
      setKind('text');
      setTitle('');
      setEnTitle('');
      setCategory('gm-tools');
      setW(2);
      setH(2);
      setRichMarkdown(standard ? DEFAULT_FREE_TEXT : '');
      setBackNote('');
      setImageId(undefined);
      setImageSrc(undefined);
      setImageCaption('');
      setImageFit('contain');
    }
  }, [isOpen, editingRule, standard]);

  const previewRule = useMemo<RuleBlock>(() => {
    const sections: RuleContentSection[] = [];
    if (kind === 'image') {
      sections.push({
        type: 'image',
        imageId,
        src: imageSrc,
        caption: imageCaption.trim() || undefined,
        fit: imageFit,
      });
    } else {
      if (kind === 'text' || kind === 'both') {
        sections.push({
          type: 'text',
          paragraphs: [],
          richMarkdown: richMarkdown.trim(),
        });
      }
      if (kind === 'table' || kind === 'both') {
        sections.push({
          type: 'table',
          compact: true,
          caption: tableCaption.trim() || undefined,
          headers: headers.map((col, idx) => col.trim() || `Кол. ${idx + 1}`),
          rows: rows.map((r) => ({ kind: 'row' as const, cells: r })),
        });
      }
    }

    return {
      id: editingRule?.id ?? 'preview-custom',
      title: title.trim() || 'Название вашего блока',
      enTitle: enTitle.trim() || undefined,
      source: 'Свой блок',
      categories: [category],
      isCustom: true,
      defaultSize: { w, h },
      sections,
      detailedBack: backNote.trim()
        ? {
            title: kind === 'image' ? `Заметки к карте «${title.trim() || 'Карта'}»` : 'Комментарий Мастера',
            paragraphs: backNote
              .split('\n')
              .map((l) => l.trim())
              .filter(Boolean),
          }
        : undefined,
    };
  }, [
    kind,
    title,
    enTitle,
    category,
    w,
    h,
    richMarkdown,
    backNote,
    tableCaption,
    headers,
    rows,
    imageId,
    imageSrc,
    imageCaption,
    imageFit,
    editingRule,
  ]);

  if (!isOpen) return null;

  const insertWrap = (before: string, after = '', placeholder = 'текст') => {
    const el = textareaRef.current;
    if (!el) {
      setRichMarkdown((prev) => `${prev}\n${before}${placeholder}${after}`);
      return;
    }
    const start = el.selectionStart;
    const end = el.selectionEnd;
    const selected = richMarkdown.slice(start, end) || placeholder;
    const next =
      richMarkdown.slice(0, start) + before + selected + after + richMarkdown.slice(end);
    setRichMarkdown(next);
    requestAnimationFrame(() => {
      el.focus();
      el.setSelectionRange(start + before.length, start + before.length + selected.length);
    });
  };

  const insertLinePrefix = (prefix: string, placeholder: string) => {
    const el = textareaRef.current;
    if (!el) {
      setRichMarkdown((prev) => `${prev}\n${prefix}${placeholder}`);
      return;
    }
    const start = el.selectionStart;
    const end = el.selectionEnd;
    const selected = richMarkdown.slice(start, end) || placeholder;
    const needsNewline = start > 0 && richMarkdown[start - 1] !== '\n' ? '\n' : '';
    const insertion = `${needsNewline}${prefix}${selected}`;
    const next = richMarkdown.slice(0, start) + insertion + richMarkdown.slice(end);
    setRichMarkdown(next);
    requestAnimationFrame(() => {
      el.focus();
      const cursorPos = start + insertion.length;
      el.setSelectionRange(cursorPos, cursorPos);
    });
  };

  const handleHeaderChange = (idx: number, val: string) => {
    setHeaders((prev) => prev.map((hItem, i) => (i === idx ? val : hItem)));
  };

  const handleCellChange = (rIdx: number, cIdx: number, val: string) => {
    setRows((prev) =>
      prev.map((row, ri) =>
        ri === rIdx ? row.map((cell, ci) => (ci === cIdx ? val : cell)) : row,
      ),
    );
  };

  const addColumn = () => {
    if (headers.length >= 6) return;
    setHeaders((prev) => [...prev, `Колонка ${prev.length + 1}`]);
    setRows((prev) => prev.map((r) => [...r, '']));
  };

  const removeColumn = (idx: number) => {
    if (headers.length <= 2) return;
    setHeaders((prev) => prev.filter((_, i) => i !== idx));
    setRows((prev) => prev.map((r) => r.filter((_, i) => i !== idx)));
  };

  const addRow = () => {
    setRows((prev) => [...prev, headers.map(() => '')]);
  };

  const removeRow = (rIdx: number) => {
    if (rows.length <= 1) return;
    setRows((prev) => prev.filter((_, i) => i !== rIdx));
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const finalRule: RuleBlock = {
      ...previewRule,
      id: editingRule?.id ?? `custom-${Date.now()}`,
      title: title.trim() || 'Мой блок правил',
    };
    onSave(finalRule, Boolean(editingRule));
    onClose();
  };

  return (
    <div className="modal-overlay" onClick={onClose}>
      <div className="modal-card modal-card-wide" onClick={(e) => e.stopPropagation()}>
        <div className="modal-head">
          <h3>
            {editingRule
              ? `Редактировать блок: ${editingRule.title}`
              : 'Конструктор своего блока правил'}
          </h3>
          <button type="button" className="icon-close" onClick={onClose} aria-label="Закрыть">
            <X size={18} />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="modal-composer-grid">
          {/* LEFT: EDITOR */}
          <div className="modal-form">
            {kind === 'image' ? (
              <div className="modal-kind-switch">
                <button type="button" className="kind-btn active" disabled>
                  <ImageIcon size={14} /> Карта / Изображение
                </button>
              </div>
            ) : (
              <div className="modal-kind-switch modal-kind-3">
                <button
                  type="button"
                  className={`kind-btn ${kind === 'text' ? 'active' : ''}`}
                  onClick={() => setKind('text')}
                >
                  <FileText size={14} /> Свободный текст
                </button>
                <button
                  type="button"
                  className={`kind-btn ${kind === 'table' ? 'active' : ''}`}
                  onClick={() => setKind('table')}
                >
                  <Table2 size={14} /> Таблица
                </button>
                <button
                  type="button"
                  className={`kind-btn ${kind === 'both' ? 'active' : ''}`}
                  onClick={() => setKind('both')}
                >
                  <LayoutList size={14} /> Текст + Таблица
                </button>
              </div>
            )}

            <div className="modal-row-2">
              <label className="field-label">
                <span>Заголовок блока</span>
                <input
                  type="text"
                  required
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="Например: Правила таверны"
                />
              </label>

              <label className="field-label">
                <span>Тег [English] (по желанию)</span>
                <input
                  type="text"
                  value={enTitle}
                  onChange={(e) => setEnTitle(e.target.value)}
                  placeholder="Например: Tavern Rules"
                />
              </label>
            </div>

            <div className="modal-row-3">
              <label className="field-label">
                <span>Категория</span>
                <select
                  value={category}
                  onChange={(e) => setCategory(e.target.value as RuleCategory)}
                >
                  {(Object.keys(RULE_CATEGORY_LABELS) as RuleCategory[]).map((cat) => (
                    <option key={cat} value={cat}>
                      {RULE_CATEGORY_LABELS[cat]}
                    </option>
                  ))}
                </select>
              </label>

              <label className="field-label">
                <span>Ширина (1–6)</span>
                <input
                  type="number"
                  min={1}
                  max={6}
                  value={w}
                  onChange={(e) => setW(Math.max(1, Math.min(6, Number(e.target.value) || 2)))}
                />
              </label>

              <label className="field-label">
                <span>Высота (1–6)</span>
                <input
                  type="number"
                  min={1}
                  max={6}
                  value={h}
                  onChange={(e) => setH(Math.max(1, Math.min(6, Number(e.target.value) || 2)))}
                />
              </label>
            </div>

            {kind === 'image' && (
              <div className="modal-row-2">
                <label className="field-label">
                  <span>Подпись под картой (необязательно)</span>
                  <input
                    type="text"
                    value={imageCaption}
                    onChange={(e) => setImageCaption(e.target.value)}
                    placeholder="Например: Подземелье 1 клетка = 5 фт"
                  />
                </label>

                <label className="field-label">
                  <span>Масштабирование картинки</span>
                  <select
                    value={imageFit}
                    onChange={(e) => setImageFit(e.target.value as 'contain' | 'cover')}
                  >
                    <option value="contain">Вписать целиком (без обрезки)</option>
                    <option value="cover">Заполнить весь блок (обрезка краёв)</option>
                  </select>
                </label>
              </div>
            )}

            {(kind === 'text' || kind === 'both') && (
              <div className="rich-editor-box">
                <div className="rich-toolbar">
                  <button
                    type="button"
                    title="Подзаголовок раздела (##)"
                    onClick={() => insertLinePrefix('## ', 'Раздел')}
                  >
                    <Heading2 size={13} />
                    <span>Раздел</span>
                  </button>
                  <button
                    type="button"
                    title="Заголовок термина с [English]-тегом (###)"
                    onClick={() => insertLinePrefix('### ', 'Название [English]')}
                  >
                    <Heading3 size={13} />
                    <span>Термин</span>
                  </button>
                  <button
                    type="button"
                    title="Жирный (**текст**)"
                    onClick={() => insertWrap('**', '**', 'жирный')}
                  >
                    <Bold size={13} />
                  </button>
                  <button
                    type="button"
                    title="Курсив (*текст*)"
                    onClick={() => insertWrap('*', '*', 'курсив')}
                  >
                    <Italic size={13} />
                  </button>
                  <button
                    type="button"
                    title="Цветное выделение (==текст==)"
                    onClick={() => insertWrap('==', '==', 'важное')}
                  >
                    <Highlighter size={13} />
                  </button>
                  <button
                    type="button"
                    title="Кости / формула (`2к6 + 3`)"
                    onClick={() => insertWrap('`', '`', '2к6')}
                  >
                    <Code size={13} />
                    <span>Кости</span>
                  </button>
                  <button
                    type="button"
                    title="Пункт списка (-)"
                    onClick={() => insertLinePrefix('- **Эффект.** ', 'Описание пункта')}
                  >
                    <List size={13} />
                  </button>
                  <button
                    type="button"
                    title="Врезка / памятка (>)"
                    onClick={() => insertLinePrefix('> ', 'Важная памятка Мастера')}
                  >
                    <Quote size={13} />
                    <span>Врезка</span>
                  </button>
                  <button
                    type="button"
                    title="Декоративный разделитель (---)"
                    onClick={() => insertLinePrefix('---', '')}
                  >
                    <Minus size={13} />
                  </button>

                  <label className="glossary-insert-wrap" title="Вставить термин с тултипом">
                    <BookMarked size={12} />
                    <select
                      defaultValue=""
                      onChange={(e) => {
                        const entry = glossary.find((g) => g.id === e.target.value);
                        if (entry) {
                          insertWrap(`[[${entry.id}|`, ']]', entry.term.toLowerCase());
                        }
                        e.target.value = '';
                      }}
                    >
                      <option value="">+ Термин…</option>
                      {glossary.map((g) => (
                        <option key={g.id} value={g.id}>
                          {g.term}{g.enTerm && ' [' + g.enTerm + ']'}
                        </option>
                      ))}
                    </select>
                  </label>
                </div>

                <textarea
                  ref={textareaRef}
                  required={kind === 'text'}
                  className="rich-textarea"
                  rows={kind === 'both' ? 6 : 9}
                  value={richMarkdown}
                  onChange={(e) => setRichMarkdown(e.target.value)}
                  placeholder="Введите текст. Термины из глоссария ширмы подсветятся автоматически."
                />
              </div>
            )}

            {(kind === 'table' || kind === 'both') && (
              <div className="custom-table-editor">
                <div className="cte-bar">
                  <input
                    type="text"
                    className="cte-caption-input"
                    value={tableCaption}
                    onChange={(e) => setTableCaption(e.target.value)}
                    placeholder="Подзаголовок таблицы (необязательно)"
                  />
                  <div className="cte-btns">
                    <button type="button" className="btn-xs" onClick={addColumn}>
                      <Plus size={12} /> Колонка
                    </button>
                    <button type="button" className="btn-xs" onClick={addRow}>
                      <Plus size={12} /> Строка
                    </button>
                  </div>
                </div>
                <div className="cte-scroll">
                  <table className="cte-table">
                    <thead>
                      <tr>
                        {headers.map((col, cIdx) => (
                          <th key={cIdx}>
                            <div className="cte-th-inner">
                              <input
                                type="text"
                                value={col}
                                onChange={(e) => handleHeaderChange(cIdx, e.target.value)}
                              />
                              {headers.length > 2 && (
                                <button
                                  type="button"
                                  className="cte-del"
                                  onClick={() => removeColumn(cIdx)}
                                  title="Удалить колонку"
                                >
                                  <X size={11} />
                                </button>
                              )}
                            </div>
                          </th>
                        ))}
                        <th className="cte-act-col" />
                      </tr>
                    </thead>
                    <tbody>
                      {rows.map((row, rIdx) => (
                        <tr key={rIdx}>
                          {row.map((cell, cIdx) => (
                            <td key={cIdx}>
                              <input
                                type="text"
                                value={cell}
                                onChange={(e) => handleCellChange(rIdx, cIdx, e.target.value)}
                              />
                            </td>
                          ))}
                          <td className="cte-act-col">
                            <button
                              type="button"
                              className="cte-del"
                              onClick={() => removeRow(rIdx)}
                              title="Удалить строку"
                            >
                              <Trash2 size={12} />
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}

            <label className="field-label">
              <span>Оборотная сторона скрижали (необязательно)</span>
              <textarea
                rows={2}
                value={backNote}
                onChange={(e) => setBackNote(e.target.value)}
                placeholder="Заметка Мастера, которая откроется при 3D-перевороте блока..."
              />
            </label>

            <div className="modal-footer">
              <button type="button" className="btn-ghost" onClick={onClose}>
                Отмена
              </button>
              <button type="submit" className="btn-primary">
                {editingRule ? 'Сохранить изменения' : 'Сохранить и добавить на ширму'}
              </button>
            </div>
          </div>

          {/* RIGHT: LIVE D&D 5e24 PREVIEW */}
          <div className="modal-preview-pane">
            <div className="preview-label">Живой предпросмотр</div>
            <div className="preview-parchment-card">
              <div className="preview-card-head">
                <span className="preview-card-title">{previewRule.title}</span>
                {previewRule.enTitle && (
                  <span className="rc-en-tag">[{previewRule.enTitle}]</span>
                )}
              </div>
              <div className="preview-card-body">
                <RuleContentView rule={previewRule} userImagesById={userImagesById} />
              </div>
            </div>
            <p className="preview-hint">
              {kind === 'image'
                ? 'Изображение хранится локально в браузере (IndexedDB) и автоматически включается при экспорте набора в JSON.'
                : (
                  <>
                    Совет: можно смешивать <code>## Раздел</code>, <code>### Термин [EN]</code>,{' '}
                    <code>**жирный**</code>, <code>==акцент==</code>, <code>`2к6`</code>, списки{' '}
                    <code>-</code> и врезки <code>&gt;</code>. Все термины глоссария работают
                    автоматически!
                  </>
                )}
            </p>
          </div>
        </form>
      </div>
    </div>
  );
};
