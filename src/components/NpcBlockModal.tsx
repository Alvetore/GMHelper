import React, { useEffect, useMemo, useState } from 'react';
import { Dices, UserPlus, X } from 'lucide-react';
import {
  EMPTY_ABILITIES,
  formatAbilityMod,
  generateRandomNpcDraft,
  getNpcPrimarySection,
  NPC_PRESETS,
  NpcPresetTemplate,
} from '../data/npcPresets';
import { NpcAbilityScores, NpcContentSection, RuleBlock } from '../types';
import { RuleContentView } from './RuleContentView';
import { sound } from '../utils/sound';

interface NpcBlockModalProps {
  isOpen: boolean;
  editingRule?: RuleBlock | null;
  onClose: () => void;
  onSave: (rule: RuleBlock, isEdit: boolean) => void;
}

const ABILITY_FIELDS: Array<{ key: keyof NpcAbilityScores; label: string }> = [
  { key: 'str', label: 'СИЛ' },
  { key: 'dex', label: 'ЛОВ' },
  { key: 'con', label: 'ТЕЛ' },
  { key: 'int', label: 'ИНТ' },
  { key: 'wis', label: 'МДР' },
  { key: 'cha', label: 'ХАР' },
];

export const NpcBlockModal: React.FC<NpcBlockModalProps> = ({
  isOpen,
  editingRule,
  onClose,
  onSave,
}) => {
  const defaultPreset = NPC_PRESETS[0];

  const [title, setTitle] = useState(defaultPreset.label);
  const [enTitle, setEnTitle] = useState(defaultPreset.enTitle);
  const [w, setW] = useState(defaultPreset.defaultSize.w);
  const [h, setH] = useState(defaultPreset.defaultSize.h);
  const [role, setRole] = useState(defaultPreset.npc.role ?? '');
  const [cr, setCr] = useState(defaultPreset.npc.cr ?? '1/8 (25 ПО)');
  const [ac, setAc] = useState(defaultPreset.npc.ac);
  const [hp, setHp] = useState(defaultPreset.npc.hp);
  const [hpFormula, setHpFormula] = useState(defaultPreset.npc.hpFormula ?? '');
  const [speed, setSpeed] = useState(defaultPreset.npc.speed);
  const [initiative, setInitiative] = useState('');
  const [abilities, setAbilities] = useState<NpcAbilityScores>({
    ...defaultPreset.npc.abilities,
  });
  const [skills, setSkills] = useState(defaultPreset.npc.skills ?? '');
  const [senses, setSenses] = useState(defaultPreset.npc.senses ?? '');
  const [languages, setLanguages] = useState(defaultPreset.npc.languages ?? 'Общий');
  const [resistances, setResistances] = useState('');
  const [appearance, setAppearance] = useState(defaultPreset.npc.appearance ?? '');
  const [traits, setTraits] = useState(defaultPreset.npc.traits ?? '');
  const [actions, setActions] = useState(defaultPreset.npc.actions ?? '');
  const [reactions, setReactions] = useState(defaultPreset.npc.reactions ?? '');
  const [secretNote, setSecretNote] = useState(defaultPreset.secretNote);

  const applyPreset = (preset: NpcPresetTemplate) => {
    sound.playUiTick();
    setTitle(preset.label);
    setEnTitle(preset.enTitle);
    setW(preset.defaultSize.w);
    setH(preset.defaultSize.h);
    setRole(preset.npc.role ?? '');
    setCr(preset.npc.cr ?? '');
    setAc(preset.npc.ac);
    setHp(preset.npc.hp);
    setHpFormula(preset.npc.hpFormula ?? '');
    setSpeed(preset.npc.speed);
    setInitiative(preset.npc.initiative ?? '');
    setAbilities({ ...preset.npc.abilities });
    setSkills(preset.npc.skills ?? '');
    setSenses(preset.npc.senses ?? '');
    setLanguages(preset.npc.languages ?? '');
    setResistances(preset.npc.resistances ?? '');
    setAppearance(preset.npc.appearance ?? '');
    setTraits(preset.npc.traits ?? '');
    setActions(preset.npc.actions ?? '');
    setReactions(preset.npc.reactions ?? '');
    setSecretNote(preset.secretNote);
  };

  const handleRandomize = () => {
    sound.playRuneChime();
    const draft = generateRandomNpcDraft();
    setTitle(draft.title);
    setEnTitle(draft.enTitle);
    setW(draft.defaultSize.w);
    setH(draft.defaultSize.h);
    setRole(draft.npc.role ?? '');
    setCr(draft.npc.cr ?? '');
    setAc(draft.npc.ac);
    setHp(draft.npc.hp);
    setHpFormula(draft.npc.hpFormula ?? '');
    setSpeed(draft.npc.speed);
    setInitiative(draft.npc.initiative ?? '');
    setAbilities({ ...draft.npc.abilities });
    setSkills(draft.npc.skills ?? '');
    setSenses(draft.npc.senses ?? '');
    setLanguages(draft.npc.languages ?? '');
    setResistances(draft.npc.resistances ?? '');
    setAppearance(draft.npc.appearance ?? '');
    setTraits(draft.npc.traits ?? '');
    setActions(draft.npc.actions ?? '');
    setReactions(draft.npc.reactions ?? '');
    setSecretNote(draft.secretNote);
  };

  // Hydrate when opening
  useEffect(() => {
    if (!isOpen) return;
    const npcSec = getNpcPrimarySection(editingRule);
    if (editingRule && npcSec) {
      setTitle(editingRule.title);
      setEnTitle(editingRule.enTitle ?? '');
      setW(editingRule.defaultSize.w);
      setH(editingRule.defaultSize.h);
      setRole(npcSec.role ?? '');
      setCr(npcSec.cr ?? '');
      setAc(npcSec.ac);
      setHp(npcSec.hp);
      setHpFormula(npcSec.hpFormula ?? '');
      setSpeed(npcSec.speed);
      setInitiative(npcSec.initiative ?? '');
      setAbilities({ ...EMPTY_ABILITIES, ...npcSec.abilities });
      setSkills(npcSec.skills ?? '');
      setSenses(npcSec.senses ?? '');
      setLanguages(npcSec.languages ?? '');
      setResistances(npcSec.resistances ?? '');
      setAppearance(npcSec.appearance ?? '');
      setTraits(npcSec.traits ?? '');
      setActions(npcSec.actions ?? '');
      setReactions(npcSec.reactions ?? '');
      setSecretNote(editingRule.detailedBack?.paragraphs.join('\n') ?? '');
    } else {
      applyPreset(NPC_PRESETS[0]);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOpen, editingRule]);

  const previewRule = useMemo<RuleBlock>(() => {
    const npcSection: NpcContentSection = {
      type: 'npc',
      role: role.trim() || undefined,
      cr: cr.trim() || undefined,
      ac: ac.trim() || '10',
      hp: Math.max(1, Number(hp) || 1),
      hpFormula: hpFormula.trim() || undefined,
      speed: speed.trim() || '30 фт.',
      initiative: initiative.trim() || undefined,
      abilities,
      skills: skills.trim() || undefined,
      senses: senses.trim() || undefined,
      languages: languages.trim() || undefined,
      resistances: resistances.trim() || undefined,
      appearance: appearance.trim() || undefined,
      traits: traits.trim() || undefined,
      actions: actions.trim() || undefined,
      reactions: reactions.trim() || undefined,
    };

    return {
      id: editingRule?.id ?? 'preview-npc',
      title: title.trim() || 'Безымянный NPC',
      enTitle: enTitle.trim() || undefined,
      source: 'Свой блок',
      categories: ['npc', 'gm-tools'],
      isCustom: true,
      defaultSize: { w, h },
      sections: [npcSection],
      detailedBack: secretNote.trim()
        ? {
            title: `Секреты и заметки: ${title.trim() || 'NPC'}`,
            paragraphs: secretNote
              .split('\n')
              .map((l) => l.trim())
              .filter(Boolean),
          }
        : undefined,
    };
  }, [
    editingRule,
    title,
    enTitle,
    w,
    h,
    role,
    cr,
    ac,
    hp,
    hpFormula,
    speed,
    initiative,
    abilities,
    skills,
    senses,
    languages,
    resistances,
    appearance,
    traits,
    actions,
    reactions,
    secretNote,
  ]);

  // Close on Escape key
  useEffect(() => {
    if (!isOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const finalRule: RuleBlock = {
      ...previewRule,
      id: editingRule?.id ?? `npc-${Date.now()}`,
      title: title.trim() || 'Безымянный NPC',
    };
    onSave(finalRule, Boolean(editingRule));
    onClose();
  };

  return (
    <div className="modal-overlay" onClick={onClose}>
      <div className="modal-card modal-card-wide npc-modal-card" onClick={(e) => e.stopPropagation()}>
        <div className="modal-head">
          <h3>
            <UserPlus size={17} style={{ verticalAlign: '-3px', marginRight: 7 }} />
            {editingRule
              ? `Редактировать NPC: ${editingRule.title}`
              : 'Быстрый блок NPC для ширмы'}
          </h3>
          <button type="button" className="icon-close" onClick={onClose} aria-label="Закрыть">
            <X size={18} />
          </button>
        </div>

        {/* One-click D&D 5e24 Archetypes + Randomizer bar */}
        <div className="npc-presets-bar">
          <span className="npc-presets-lbl">Шаблон:</span>
          <div className="npc-presets-chips">
            {NPC_PRESETS.map((p) => (
              <button
                key={p.id}
                type="button"
                className="npc-preset-chip"
                onClick={() => applyPreset(p)}
                title={`Заполнить статблок: ${p.label} (ПО ${p.npc.cr}, КД ${p.npc.ac}, ХП ${p.npc.hp})`}
              >
                {p.label}
              </button>
            ))}
          </div>
          <button
            type="button"
            className="npc-random-btn"
            onClick={handleRandomize}
            title="Сгенерировать случайного NPC с именем, расой, манерой речи и секретом"
          >
            <Dices size={14} />
            <span>Случайный</span>
          </button>
        </div>

        <form onSubmit={handleSubmit} className="modal-composer-grid">
          {/* LEFT: COMPACT STATBLOCK FORM */}
          <div className="modal-form">
            <div className="modal-row-2">
              <label className="field-label">
                <span>Имя / Название NPC</span>
                <input
                  type="text"
                  required
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="Например: Капитан Гаррик"
                />
              </label>

              <label className="field-label">
                <span>Роль / Размер и вид</span>
                <input
                  type="text"
                  value={role}
                  onChange={(e) => setRole(e.target.value)}
                  placeholder="Средний гуманоид (человек), нейтральный"
                />
              </label>
            </div>

            <div className="npc-vitals-inputs">
              <label className="field-label">
                <span>КД</span>
                <input
                  type="text"
                  value={ac}
                  onChange={(e) => setAc(e.target.value)}
                  placeholder="16 (щит)"
                />
              </label>
              <label className="field-label">
                <span>Хиты (макс)</span>
                <input
                  type="number"
                  min={1}
                  max={9999}
                  value={hp}
                  onChange={(e) => setHp(Math.max(1, Number(e.target.value) || 1))}
                />
              </label>
              <label className="field-label">
                <span>Кость хитов</span>
                <input
                  type="text"
                  value={hpFormula}
                  onChange={(e) => setHpFormula(e.target.value)}
                  placeholder="2к8 + 2"
                />
              </label>
              <label className="field-label">
                <span>Скорость</span>
                <input
                  type="text"
                  value={speed}
                  onChange={(e) => setSpeed(e.target.value)}
                  placeholder="30 фт."
                />
              </label>
              <label className="field-label">
                <span>Опасность (ПО)</span>
                <input
                  type="text"
                  value={cr}
                  onChange={(e) => setCr(e.target.value)}
                  placeholder="1/8 (25 ПО)"
                />
              </label>
            </div>

            {/* 6 Ability Scores Row */}
            <div className="npc-ab-inputs-row">
              {ABILITY_FIELDS.map(({ key, label }) => (
                <label key={key} className="npc-ab-input-cell">
                  <span>{label}</span>
                  <input
                    type="number"
                    min={1}
                    max={30}
                    value={abilities[key]}
                    onChange={(e) =>
                      setAbilities((prev) => ({
                        ...prev,
                        [key]: Math.max(1, Math.min(30, Number(e.target.value) || 10)),
                      }))
                    }
                  />
                  <small>{formatAbilityMod(abilities[key])}</small>
                </label>
              ))}
            </div>

            <div className="modal-row-2">
              <label className="field-label">
                <span>Навыки</span>
                <input
                  type="text"
                  value={skills}
                  onChange={(e) => setSkills(e.target.value)}
                  placeholder="Внимательность +2, Обман +4"
                />
              </label>
              <label className="field-label">
                <span>Чувства и языки</span>
                <div className="npc-inline-pair">
                  <input
                    type="text"
                    value={senses}
                    onChange={(e) => setSenses(e.target.value)}
                    placeholder="Пасс. Вним. 12"
                  />
                  <input
                    type="text"
                    value={languages}
                    onChange={(e) => setLanguages(e.target.value)}
                    placeholder="Общий"
                  />
                </div>
              </label>
            </div>

            <label className="field-label">
              <span>Отыгрыш / Внешность / Манера речи</span>
              <input
                type="text"
                value={appearance}
                onChange={(e) => setAppearance(e.target.value)}
                placeholder="Шрам над бровью, говорит шёпотом, крутит монету..."
              />
            </label>

            <label className="field-label">
              <span>Действия и атаки (поддерживается **жирный**, `1к6+1` и глоссарий)</span>
              <textarea
                rows={3}
                value={actions}
                onChange={(e) => setActions(e.target.value)}
                placeholder="- **Копьё.** `+3`, 5 фт., `4 (1к6 + 1)` колющего урона."
              />
            </label>

            <div className="modal-row-2">
              <label className="field-label">
                <span>Особенности / Заклинания (опц.)</span>
                <textarea
                  rows={2}
                  value={traits}
                  onChange={(e) => setTraits(e.target.value)}
                  placeholder="- **Тонкий слух.** Преимущество на Внимательность..."
                />
              </label>
              <label className="field-label">
                <span>Бонусные / Реакции (опц.)</span>
                <textarea
                  rows={2}
                  value={reactions}
                  onChange={(e) => setReactions(e.target.value)}
                  placeholder="- **Парирование.** `+2` к КД против одной атаки..."
                />
              </label>
            </div>

            <div className="modal-row-3">
              <label className="field-label" style={{ gridColumn: 'span 1' }}>
                <span>Ширина (1–4)</span>
                <input
                  type="number"
                  min={1}
                  max={4}
                  value={w}
                  onChange={(e) => setW(Math.max(1, Math.min(4, Number(e.target.value) || 2)))}
                />
              </label>
              <label className="field-label" style={{ gridColumn: 'span 1' }}>
                <span>Высота (1–4)</span>
                <input
                  type="number"
                  min={1}
                  max={4}
                  value={h}
                  onChange={(e) => setH(Math.max(1, Math.min(4, Number(e.target.value) || 2)))}
                />
              </label>
              <label className="field-label" style={{ gridColumn: 'span 1' }}>
                <span>Инициатива (опц.)</span>
                <input
                  type="text"
                  value={initiative}
                  onChange={(e) => setInitiative(e.target.value)}
                  placeholder={`Авто (${formatAbilityMod(abilities.dex)})`}
                />
              </label>
            </div>

            <label className="field-label">
              <span>Секрет / Цель NPC (на оборотной стороне при 3D-перевороте)</span>
              <textarea
                rows={2}
                value={secretNote}
                onChange={(e) => setSecretNote(e.target.value)}
                placeholder="Тайная мотивация, взятка, зацепка квеста..."
              />
            </label>

            <div className="modal-footer">
              <button type="button" className="btn-ghost" onClick={onClose}>
                Отмена
              </button>
              <button type="submit" className="btn-primary">
                {editingRule ? 'Сохранить NPC' : 'Добавить NPC на ширму'}
              </button>
            </div>
          </div>

          {/* RIGHT: LIVE STATBLOCK PREVIEW */}
          <div className="modal-preview-pane">
            <div className="preview-label">Живой статблок NPC (D&D 5e24)</div>
            <div className="preview-parchment-card">
              <div className="preview-card-head">
                <span className="preview-card-title">{previewRule.title}</span>
                {previewRule.enTitle && (
                  <span className="rc-en-tag">[{previewRule.enTitle}]</span>
                )}
              </div>
              <div className="preview-card-body">
                <RuleContentView rule={previewRule} />
              </div>
            </div>
            <p className="preview-hint">
              На электронной ширме у каждого NPC автоматически появится{' '}
              <strong>живой трекер хитов</strong> (<code>−5 / −1 / +1</code>), а секреты и
              заметки будут спрятаны на оборотной стороне при 3D-перевороте!
            </p>
          </div>
        </form>
      </div>
    </div>
  );
};
