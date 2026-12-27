import { Favorite } from './Reader';
import React, { useMemo, useRef, useState } from 'react';
import { BookOpen, Bug, Heart, ImagePlus, Pencil, Plus, Search, Sparkles, Star, UserPlus, X } from 'lucide-react';
import { RULE_CATEGORY_LABELS } from '../data/themes';
import { RuleBlock, RuleCategory, RuleSource } from '../types';
import { handleExternalLinkClick } from '../utils/externalLink';

interface OccupancySummary {
  usedCells: number;
  totalCells: number;
  freeCells: number;
  blockCount: number;
  percent: number;
}

interface RuleLibraryDrawerProps {
  rules: RuleBlock[];
  favorites: string[];
  toggleFavorite: (id: string) => void;
  readOnly: boolean;
  systemName: string;
  standard: boolean;
  openSystems: () => void;
  placedRuleCounts: Map<string, number>;
  occupancy: OccupancySummary;
  isOpen: boolean;
  onClose: () => void;
  onPreview: (rule: RuleBlock) => void;
  onAddRule: (rule: RuleBlock) => void;
  onDragStartRule: (rule: RuleBlock, e: React.DragEvent) => void;
  onOpenCustomModal: () => void;
  onOpenNpcModal: () => void;
  onUploadImageBlock: (file: File) => void;
  onEditCustomRule: (rule: RuleBlock) => void;
  onDeleteCustomRule: (ruleId: string) => void;
}

type QuickFilter = 'all' | 'popular' | 'favorite' | RuleSource;

export const RuleLibraryDrawer: React.FC<RuleLibraryDrawerProps> = ({
  rules, favorites, toggleFavorite, readOnly, standard, systemName, openSystems,
  placedRuleCounts,
  occupancy,
  isOpen,
  onClose,
  onAddRule, onPreview,
  onDragStartRule,
  onOpenCustomModal,
  onOpenNpcModal,
  onUploadImageBlock,
  onEditCustomRule,
  onDeleteCustomRule,
}) => {
  const [query, setQuery] = useState('');
  const [quickFilter, setQuickFilter] = useState<QuickFilter>('all');
  const [activeCategory, setActiveCategory] = useState<RuleCategory | 'all'>('all');
  const imgInputRef = useRef<HTMLInputElement | null>(null);

  const isPageFull = occupancy.freeCells === 0;

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return rules.filter((r) => {
      if (quickFilter === 'favorite' && !favorites.includes(r.id)) return false;
      if (quickFilter === 'popular' && !r.popular) return false;
      if (
        quickFilter !== 'all' &&
        quickFilter !== 'favorite' && quickFilter !== 'popular' &&
        r.source !== quickFilter
      ) {
        return false;
      }
      if (activeCategory !== 'all' && !r.categories.includes(activeCategory)) {
        return false;
      }
      if (!q) return true;
      const inTitle =
        r.title.toLowerCase().includes(q) ||
        (r.enTitle?.toLowerCase().includes(q) ?? false);
      if (inTitle) return true;
      const inCats = r.categories.some((c) =>
        RULE_CATEGORY_LABELS[c].toLowerCase().includes(q),
      );
      if (inCats) return true;
      return JSON.stringify(r.sections).toLowerCase().includes(q);
    });
  }, [rules, query, quickFilter, activeCategory, favorites]);

  const fillStateClass =
    occupancy.freeCells === 0
      ? 'is-full'
      : occupancy.percent >= 80
        ? 'is-near-full'
        : '';

  return (
    <>
      {isOpen && <div className="drawer-backdrop" onClick={onClose} />}
      <aside className={`library-drawer ${isOpen ? 'is-open' : ''}`}>
        <div className="library-header">
          <div className="library-title-row">
            <BookOpen size={17} className="accent-icon" />
            <h2 title={systemName}>Библиотека · {systemName}</h2>
            <button
              type="button"
              className="drawer-close-btn"
              onClick={onClose}
              aria-label="Скрыть библиотеку"
            >
              <X size={17} />
            </button>
          </div>

          {!readOnly && <button className="studio-action" onClick={openSystems}><BookOpen size={14}/>Системы и комплекты</button>}

          {/* Clear page capacity & block count meter */}
          <div className={`library-capacity-box ${fillStateClass}`}>
            <div className="cap-row">
              <span>
                Блоков: <strong>{occupancy.blockCount}</strong>
              </span>
              <span>
                {isPageFull ? (
                  <strong>Лист заполнен ({occupancy.usedCells}/{occupancy.totalCells})</strong>
                ) : (
                  <>
                    Свободно: <strong>{occupancy.freeCells}</strong> из {occupancy.totalCells} яч.
                  </>
                )}
              </span>
            </div>
            <div className="cap-bar-track">
              <div
                className="cap-bar-fill"
                style={{ width: `${Math.min(100, occupancy.percent)}%` }}
              />
            </div>
          </div>

          <div className="library-search-box">
            <Search size={15} className="search-icon" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={standard ? 'Поиск: укрытие, погоня, клинок…' : 'Поиск по библиотеке…'}
            />
            {query && (
              <button
                type="button"
                className="clear-search"
                onClick={() => setQuery('')}
                aria-label="Очистить поиск"
              >
                <X size={13} />
              </button>
            )}
          </div>

          <div className="quick-filter-tabs">
            {(
              [
                ['all', 'Все'],
                ['favorite', 'Избранное'],
                ['popular', 'Популярные'],
                ['PHB 2024', 'PHB'],
                ['DMG 2024', 'DMG'],
                ['Свой блок', 'Свои'],
              ] as Array<[QuickFilter, string]>
            ).filter(([val])=>standard || !['PHB 2024','DMG 2024','popular'].includes(val)).map(([val, label]) => (
              <button
                key={val}
                type="button"
                className={`qf-tab ${quickFilter === val ? 'active' : ''}`}
                onClick={() => setQuickFilter(val)}
              >
                {val === 'popular' && <Star size={11} />}
                {label}
              </button>
            ))}
          </div>

          <div className="category-chips">
            <button
              type="button"
              className={`cat-chip ${activeCategory === 'all' ? 'active' : ''}`}
              onClick={() => setActiveCategory('all')}
            >
              Все темы
            </button>
            {(Object.keys(RULE_CATEGORY_LABELS) as RuleCategory[]).filter(cat =>
              standard || activeCategory === cat || rules.some(rule => rule.categories.includes(cat))
            ).map((cat) => (
              <button
                key={cat}
                type="button"
                className={`cat-chip ${activeCategory === cat ? 'active' : ''}`}
                onClick={() =>
                  setActiveCategory((prev) => (prev === cat ? 'all' : cat))
                }
              >
                {RULE_CATEGORY_LABELS[cat]}
              </button>
            ))}
          </div>
        </div>

        <div className="library-create-bar" style={readOnly ? {display:"none"} : undefined}>
          {standard && <button
            type="button"
            className="btn-create-npc"
            onClick={onOpenNpcModal}
            title="Быстро создать карточку NPC со статблоком, трекером хитов и готовыми архетипами"
          >
            <UserPlus size={15} />
            <span>Быстрый блок NPC</span>
          </button>}
          <button
            type="button"
            className="btn-create-custom"
            onClick={onOpenCustomModal}
          >
            <Sparkles size={15} />
            <span>Создать свой блок / таблицу</span>
          </button>
          <button
            type="button"
            className="btn-upload-map-block"
            onClick={() => imgInputRef.current?.click()}
            title="Загрузить карту, портрет или схему с диска — сохранится локально в браузере как полноценный блок"
          >
            <ImagePlus size={15} />
            <span>Загрузить карту / картинку</span>
          </button>
          <input
            ref={imgInputRef}
            type="file"
            accept="image/*"
            style={{ display: 'none' }}
            onChange={(e) => {
              const f = e.target.files?.[0];
              e.target.value = '';
              if (f) onUploadImageBlock(f);
            }}
          />
        </div>

        <div className="library-list">
          {filtered.length === 0 ? (
            <div className="library-empty">
              Ничего не найдено по запросу. Попробуйте сбросить фильтры или создайте свой
              блок!
            </div>
          ) : (
            filtered.map((rule) => {
              const countOnBoard = placedRuleCounts.get(rule.id) ?? 0;
              const isOnBoard = countOnBoard > 0;
              const cellsNeeded = rule.defaultSize.w * rule.defaultSize.h;
              return (
                <div
                  key={rule.id}
                  className={`library-item ${isOnBoard ? 'is-placed' : ''} ${isPageFull ? 'no-room' : ''}`}
                  draggable={!readOnly && !isPageFull}
                  onDragStart={(e) => onDragStartRule(rule, e)}
                >
                  <div className="library-item-main">
                    <div className="library-item-top">
                      <button className="library-item-title preview-link" title="Предпросмотр правила" onClick={() => onPreview(rule)}>{rule.title}</button>
                      <span
                        className="library-item-size"
                        title={`Рекомендуемый размер: ${rule.defaultSize.w}×${rule.defaultSize.h} (${cellsNeeded} яч.)`}
                      >
                        {rule.defaultSize.w}×{rule.defaultSize.h}
                      </span>
                    </div>
                    <div className="library-item-meta">
                      <span className="source-pill">{rule.source}</span>
                      {rule.popular && <span className="pop-pill">★ Популярное</span>}
                      {isOnBoard && (
                        <span className="placed-pill">
                          На ширме{countOnBoard > 1 ? ` ×${countOnBoard}` : ''}
                        </span>
                      )}
                      {isPageFull && <span className="full-pill">Нет места</span>}
                    </div>
                  </div>
                  <div className="library-item-btns">
                    <Favorite rule={rule} favorites={favorites} toggle={toggleFavorite}/>
                    {rule.isCustom && !readOnly && (
                      <>
                        <button
                          type="button"
                          className="lib-edit-btn"
                          onClick={() => onEditCustomRule(rule)}
                          title="Редактировать свой блок"
                        >
                          <Pencil size={12} />
                        </button>
                        <button
                          type="button"
                          className="lib-del-btn"
                          onClick={() => onDeleteCustomRule(rule.id)}
                          title="Удалить свой блок"
                        >
                          <X size={13} />
                        </button>
                      </>
                    )}
                    {!readOnly && <button
                      type="button"
                      className={`lib-add-btn ${isPageFull ? 'is-disabled' : ''}`}
                      onClick={() => onAddRule(rule)}
                      title={
                        isPageFull
                          ? 'Страница заполнена — освободите место или создайте новый шаблон'
                          : 'Добавить на ширму (или перетащите мышью)'
                      }
                    >
                      <Plus size={15} />
                    </button>}
                  </div>
                </div>
              );
            })
          )}
        </div>

        {/* Mobile-only community links tucked cleanly inside drawer footer */}
        <div className="library-mobile-footer">
          <a
            href="https://t.me/AlvetorChat"
            target="_blank"
            rel="noopener noreferrer"
            onClick={(e) => handleExternalLinkClick(e, 'https://t.me/AlvetorChat')}
            className="lib-foot-btn lib-foot-bug"
          >
            <Bug size={14} /> Ошибка / Чат
          </a>
          <a
            href="https://boosty.to/alvetor"
            target="_blank"
            rel="noopener noreferrer"
            onClick={(e) => handleExternalLinkClick(e, 'https://boosty.to/alvetor')}
            className="lib-foot-btn lib-foot-boosty"
          >
            <Heart size={14} /> Поддержать
          </a>
        </div>
      </aside>
    </>
  );
};
