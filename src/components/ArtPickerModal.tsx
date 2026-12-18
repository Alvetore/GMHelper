import React, { useRef, useState } from 'react';
import { Contrast, Image as ImageIcon, Shuffle, Sparkles, Trash2, Upload, X } from 'lucide-react';
import { EmptyCellFiller, PlacedBlock, UserImageRecord } from '../types';
import {
  ALL_RUNE_CATALOG,
  ALL_SKETCH_CATALOG,
  canPlaceFillerRect,
  resolveAspectKey,
} from '../utils/emptyCellFiller';
import { RuneSvg } from './RuneArt';

interface ArtPickerModalProps {
  filler: EmptyCellFiller | null;
  cols: number;
  rows: number;
  blocks: PlacedBlock[];
  allFillers: EmptyCellFiller[];
  userImages: UserImageRecord[];
  isDigitalMode: boolean;
  onClose: () => void;
  onSelect: (fillerId: string, patch: Partial<EmptyCellFiller>) => void;
  onUploadImage: (file: File) => Promise<UserImageRecord | null>;
  onDeleteUserImage: (imageId: string) => void;
  onRemoveFiller: (fillerId: string) => void;
}

const SIZE_PRESETS: Array<[number, number]> = [
  [1, 1],
  [2, 1],
  [1, 2],
  [2, 2],
  [3, 1],
  [1, 3],
];

export const ArtPickerModal: React.FC<ArtPickerModalProps> = ({
  filler,
  cols,
  rows,
  blocks,
  allFillers,
  userImages,
  isDigitalMode,
  onClose,
  onSelect,
  onUploadImage,
  onDeleteUserImage,
  onRemoveFiller,
}) => {
  const [tab, setTab] = useState<'recommended' | 'color' | 'bw' | 'mine' | 'runes'>('recommended');
  const [uploading, setUploading] = useState(false);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  if (!filler) return null;

  const preferredOrientation: 'square' | 'wide' | 'tall' =
    filler.w > filler.h ? 'wide' : filler.h > filler.w ? 'tall' : 'square';

  const colorArts = ALL_SKETCH_CATALOG.filter((s) => s.style === 'color');
  const bwArts = ALL_SKETCH_CATALOG.filter((s) => s.style === 'bw');

  const sketchesToShow =
    tab === 'recommended'
      ? ALL_SKETCH_CATALOG.filter((s) => s.orientation === preferredOrientation)
      : tab === 'color'
        ? colorArts
        : bwArts;

  const fullSheetFits = canPlaceFillerRect(
    cols,
    rows,
    blocks,
    allFillers,
    { x: 0, y: 0, w: cols, h: rows },
    filler.id,
  );

  const handleFileSelected = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files ?? []);
    e.target.value = '';
    if (files.length === 0) return;
    setUploading(true);
    try {
      let lastUploaded: UserImageRecord | null = null;
      for (const file of files) {
        const rec = await onUploadImage(file);
        if (rec) lastUploaded = rec;
      }
      if (lastUploaded) {
        onSelect(filler.id, {
          sketchSrc: `uimg:${lastUploaded.id}`,
          label: lastUploaded.name,
          displayMode: isDigitalMode ? 'sketch' : 'auto',
          delayMs: 0,
        });
        setTab('mine');
      }
    } finally {
      setUploading(false);
    }
  };

  const handlePickRandom = () => {
    const pool = ALL_SKETCH_CATALOG.filter((s) => s.orientation === preferredOrientation);
    const chosenSketch = pool[Math.floor(Math.random() * pool.length)] ?? ALL_SKETCH_CATALOG[0];
    const chosenRune = ALL_RUNE_CATALOG[Math.floor(Math.random() * ALL_RUNE_CATALOG.length)];
    onSelect(filler.id, {
      sketchSrc: chosenSketch.src,
      label: chosenSketch.label,
      runeId: chosenRune.id,
      delayMs: 0,
    });
  };

  return (
    <div className="modal-overlay" onClick={onClose}>
      <div className="modal-card art-picker-modal" onClick={(e) => e.stopPropagation()}>
        <div className="modal-head">
          <div>
            <h3>Выбор арта для ячейки {filler.w}×{filler.h}</h3>
            <small className="art-picker-sub">
              Текущий: {filler.label} · {colorArts.length} акварельных · {bwArts.length} Ч/Б · {userImages.length} своих
            </small>
          </div>
          <button type="button" className="icon-close" onClick={onClose} aria-label="Закрыть">
            <X size={18} />
          </button>
        </div>

        <div className="art-picker-bar">
          <div className="art-picker-tabs">
            <button
              type="button"
              className={tab === 'recommended' ? 'active' : ''}
              onClick={() => setTab('recommended')}
            >
              <Sparkles size={13} /> Под {filler.w}×{filler.h}
            </button>
            <button
              type="button"
              className={tab === 'bw' ? 'active' : ''}
              onClick={() => setTab('bw')}
            >
              <Contrast size={13} /> Ч/Б ({bwArts.length})
            </button>
            <button
              type="button"
              className={tab === 'color' ? 'active' : ''}
              onClick={() => setTab('color')}
            >
              <ImageIcon size={13} /> Акварель ({colorArts.length})
            </button>
            <button
              type="button"
              className={tab === 'mine' ? 'active' : ''}
              onClick={() => setTab('mine')}
            >
              <Upload size={13} /> Мои ({userImages.length})
            </button>
            {isDigitalMode && (
              <button
                type="button"
                className={tab === 'runes' ? 'active' : ''}
                onClick={() => setTab('runes')}
              >
                Руны ({ALL_RUNE_CATALOG.length})
              </button>
            )}
          </div>

          <div className="art-picker-subbar">
            <div className="art-size-row" title="Размер области арта в клетках">
              <span className="art-mini-label">Размер:</span>
              {SIZE_PRESETS.map(([sw, sh]) => {
                const fits = canPlaceFillerRect(
                  cols,
                  rows,
                  blocks,
                  allFillers,
                  { x: filler.x, y: filler.y, w: sw, h: sh },
                  filler.id,
                );
                const active = filler.w === sw && filler.h === sh;
                return (
                  <button
                    key={`${sw}x${sh}`}
                    type="button"
                    disabled={!fits}
                    className={active ? 'active' : ''}
                    onClick={() =>
                      onSelect(filler.id, {
                        w: sw,
                        h: sh,
                        aspectKey: resolveAspectKey(sw, sh),
                        delayMs: 0,
                      })
                    }
                  >
                    {sw}×{sh}
                  </button>
                );
              })}
              <button
                type="button"
                disabled={!fullSheetFits}
                className={filler.w === cols && filler.h === rows ? 'active' : ''}
                onClick={() =>
                  onSelect(filler.id, {
                    x: 0,
                    y: 0,
                    w: cols,
                    h: rows,
                    aspectKey: resolveAspectKey(cols, rows),
                    delayMs: 0,
                  })
                }
                title="Растянуть картинку или карту на весь лист (когда на листе нет блоков)"
              >
                Весь лист
              </button>
            </div>

            {isDigitalMode && (
              <div className="art-display-switch" title="Отображение на тёмной электронной ширме">
                <button
                  type="button"
                  className={(filler.displayMode ?? 'auto') === 'auto' ? 'active' : ''}
                  onClick={() => onSelect(filler.id, { displayMode: 'auto' })}
                >
                  Авто
                </button>
                <button
                  type="button"
                  className={filler.displayMode === 'carved' ? 'active' : ''}
                  onClick={() => onSelect(filler.id, { displayMode: 'carved' })}
                  title="Рисунок светится как резьба по тёмному камню"
                >
                  На камне
                </button>
                <button
                  type="button"
                  className={filler.displayMode === 'sketch' ? 'active' : ''}
                  onClick={() => onSelect(filler.id, { displayMode: 'sketch' })}
                  title="Картинка в оригинальных цветах"
                >
                  Оригинал
                </button>
                <button
                  type="button"
                  className={filler.displayMode === 'rune' ? 'active' : ''}
                  onClick={() => onSelect(filler.id, { displayMode: 'rune' })}
                >
                  Руна
                </button>
              </div>
            )}
          </div>
        </div>

        {/* Upload Bar for Custom Local Images / Maps / Arts (supports multiple files) */}
        <div className="art-upload-strip">
          <button
            type="button"
            className="btn-upload-local-img"
            disabled={uploading}
            onClick={() => fileInputRef.current?.click()}
          >
            <Upload size={14} />
            <span>
              {uploading
                ? 'Сохраняю арты в браузер…'
                : 'Загрузить свои арты или карту (можно сразу несколько, сохранятся локально)'}
            </span>
          </button>
          <input
            ref={fileInputRef}
            type="file"
            accept="image/*"
            multiple
            style={{ display: 'none' }}
            onChange={handleFileSelected}
          />
        </div>

        <div className="art-picker-grid">
          {tab === 'mine' ? (
            userImages.length === 0 ? (
              <div className="art-empty-mine">
                Вы ещё не загружали свои картинки. Нажмите кнопку выше, чтобы добавить карту
                региона, портрет НИП или любой арт — он сохранится прямо в этом браузере!
              </div>
            ) : (
              userImages.map((img) => {
                const srcKey = `uimg:${img.id}`;
                const isSelected = filler.sketchSrc === srcKey;
                return (
                  <div
                    key={img.id}
                    className={`art-tile-choice user-img-tile ${isSelected ? 'selected' : ''}`}
                    onClick={() => {
                      onSelect(filler.id, {
                        sketchSrc: srcKey,
                        label: img.name,
                        displayMode: isDigitalMode ? 'sketch' : 'auto',
                        delayMs: 0,
                      });
                      onClose();
                    }}
                  >
                    <div className="art-choice-img-wrap user-photo-wrap">
                      <img src={img.dataUrl} alt={img.name} loading="lazy" />
                      <button
                        type="button"
                        className="user-img-del"
                        onClick={(e) => {
                          e.stopPropagation();
                          onDeleteUserImage(img.id);
                        }}
                        title="Удалить картинку из браузера"
                      >
                        <Trash2 size={11} />
                      </button>
                    </div>
                    <span>{img.name}</span>
                  </div>
                );
              })
            )
          ) : tab === 'runes' ? (
            ALL_RUNE_CATALOG.map((rune) => {
              const isSelected = filler.runeId === rune.id && filler.displayMode === 'rune';
              return (
                <button
                  key={rune.id}
                  type="button"
                  className={`art-tile-choice rune-choice ${isSelected ? 'selected' : ''}`}
                  onClick={() => {
                    onSelect(filler.id, {
                      runeId: rune.id,
                      label: rune.label,
                      displayMode: 'rune',
                      delayMs: 0,
                    });
                    onClose();
                  }}
                >
                  <div className="art-choice-rune-preview">
                    <RuneSvg runeId={rune.id} w={1} h={1} />
                  </div>
                  <span>{rune.label}</span>
                </button>
              );
            })
          ) : (
            sketchesToShow.map((art) => {
              const isSelected = filler.sketchSrc === art.src;
              return (
                <button
                  key={art.id}
                  type="button"
                  className={`art-tile-choice ${isSelected ? 'selected' : ''}`}
                  onClick={() => {
                    onSelect(filler.id, {
                      sketchSrc: art.src,
                      label: art.label,
                      displayMode: isDigitalMode
                        ? filler.displayMode === 'sketch' || filler.displayMode === 'carved'
                          ? filler.displayMode
                          : art.style === 'bw'
                            ? 'carved'
                            : 'sketch'
                        : 'auto',
                      delayMs: 0,
                    });
                    onClose();
                  }}
                >
                  <div className="art-choice-img-wrap">
                    <img src={art.src} alt={art.label} loading="lazy" />
                    <em className={`art-style-tag ${art.style}`}>
                      {art.style === 'bw' ? 'Ч/Б' : 'Акварель'}
                    </em>
                  </div>
                  <span>{art.label}</span>
                </button>
              );
            })
          )}
        </div>

        <div className="art-picker-footer">
          <button
            type="button"
            className="btn-ghost danger-ghost"
            onClick={() => {
              onRemoveFiller(filler.id);
              onClose();
            }}
          >
            <Trash2 size={14} /> Убрать арт
          </button>

          <div className="art-picker-footer-right">
            <button type="button" className="btn-ghost" onClick={handlePickRandom}>
              <Shuffle size={14} /> Случайный
            </button>
            <button type="button" className="btn-primary" onClick={onClose}>
              Готово
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
