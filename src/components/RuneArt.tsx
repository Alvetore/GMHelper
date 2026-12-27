import React from 'react';
import { EmptyCellFiller } from '../types';

interface RuneArtProps {
  filler: EmptyCellFiller;
  mode: 'stone' | 'minimal' | 'parchment' | 'print';
  userImagesById?: Record<string, string>;
  onPickArt?: (filler: EmptyCellFiller) => void;
}

export const RuneSvg: React.FC<{ runeId: string; w: number; h: number }> = ({ runeId, w, h }) => {
  const isWide = w > h;
  const isTall = h > w;
  const vb = isWide ? '0 0 280 140' : isTall ? '0 0 140 280' : '0 0 180 180';
  const cx = isWide ? 140 : isTall ? 70 : 90;
  const cy = isWide ? 70 : isTall ? 140 : 90;

  return (
    <svg className="rune-svg" viewBox={vb} fill="none" aria-hidden="true">
      <g className="rune-frame-lines" stroke="currentColor" strokeWidth="1" opacity="0.32">
        <rect
          x="10"
          y="10"
          width={isWide ? 260 : isTall ? 120 : 160}
          height={isWide ? 120 : isTall ? 260 : 160}
          rx="8"
          strokeDasharray="4 6"
        />
        <circle cx={cx} cy={cy} r={isWide || isTall ? 46 : 58} strokeDasharray="3 5" />
      </g>

      <g
        className="rune-glyph-paths"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        {runeId === 'd20-sigil' && (
          <g transform={`translate(${cx - 50}, ${cy - 50})`}>
            <polygon points="50,6 90,28 90,72 50,94 10,72 10,28" />
            <polygon points="50,6 82,66 18,66" opacity="0.85" />
            <line x1="10" y1="28" x2="50" y2="6" />
            <line x1="90" y1="28" x2="82" y2="66" />
            <line x1="10" y1="28" x2="18" y2="66" />
            <line x1="18" y1="66" x2="50" y2="94" />
            <line x1="82" y1="66" x2="50" y2="94" />
            <circle cx="50" cy="48" r="10" opacity="0.65" />
          </g>
        )}

        {runeId === 'compass-star' && (
          <g transform={`translate(${cx - 50}, ${cy - 50})`}>
            <circle cx="50" cy="50" r="42" opacity="0.55" />
            <circle cx="50" cy="50" r="30" opacity="0.35" />
            <polygon points="50,4 58,42 96,50 58,58 50,96 42,58 4,50 42,42" />
            <polygon points="50,20 55,45 80,50 55,55 50,80 45,55 20,50 45,45" opacity="0.6" />
            <line x1="20" y1="20" x2="80" y2="80" opacity="0.5" />
            <line x1="80" y1="20" x2="20" y2="80" opacity="0.5" />
          </g>
        )}

        {runeId === 'twin-blades' && (
          <g transform={`translate(${cx - 60}, ${cy - 45})`}>
            <line x1="20" y1="78" x2="100" y2="12" strokeWidth="2.2" />
            <line x1="100" y1="78" x2="20" y2="12" strokeWidth="2.2" />
            <line x1="18" y1="62" x2="36" y2="78" />
            <line x1="102" y1="62" x2="84" y2="78" />
            <polygon points="60,8 78,45 60,82 42,45" opacity="0.7" />
            <circle cx="60" cy="45" r="8" />
          </g>
        )}

        {runeId === 'dragon-crest' && (
          <g transform={`translate(${cx - 64}, ${cy - 42})`}>
            <path d="M12,62 C26,32 48,16 64,20 C80,16 102,32 116,62" />
            <path d="M22,52 C38,38 50,36 64,46 C78,36 90,38 106,52" />
            <path d="M64,12 L74,40 L64,74 L54,40 Z" />
            <path d="M34,68 L64,54 L94,68" opacity="0.75" />
            <circle cx="64" cy="34" r="5" />
          </g>
        )}

        {runeId === 'warden-shield' && (
          <g transform={`translate(${cx - 44}, ${cy - 54})`}>
            <path d="M44,6 L80,20 L76,62 C74,84 58,98 44,104 C30,98 14,84 12,62 L8,20 Z" />
            <path d="M44,18 L68,28 L65,60 C63,76 53,86 44,91 C35,86 25,76 23,60 L20,28 Z" opacity="0.55" />
            <line x1="44" y1="18" x2="44" y2="91" opacity="0.75" />
            <line x1="22" y1="48" x2="66" y2="48" opacity="0.75" />
          </g>
        )}

        {runeId === 'lantern-key' && (
          <g transform={`translate(${cx - 46}, ${cy - 50})`}>
            <path d="M32,16 L60,16 L66,28 L26,28 Z" />
            <rect x="28" y="28" width="36" height="44" rx="4" />
            <path d="M24,72 L68,72 L62,84 L30,84 Z" />
            <path d="M46,38 C53,48 53,58 46,64 C39,58 39,48 46,38 Z" />
            <circle cx="46" cy="10" r="5" />
          </g>
        )}

        {runeId === 'arcane-eye' && (
          <g transform={`translate(${cx - 56}, ${cy - 44})`}>
            <path d="M8,44 Q56,4 104,44 Q56,84 8,44 Z" />
            <circle cx="56" cy="44" r="18" />
            <polygon points="56,30 64,44 56,58 48,44" />
            <line x1="56" y1="6" x2="56" y2="18" />
            <line x1="56" y1="70" x2="56" y2="82" />
          </g>
        )}

        {runeId === 'elder-scroll' && (
          <g transform={`translate(${cx - 62}, ${cy - 38})`}>
            <rect x="18" y="14" width="88" height="48" rx="4" />
            <ellipse cx="18" cy="38" rx="8" ry="24" />
            <ellipse cx="106" cy="38" rx="8" ry="24" />
            <line x1="36" y1="28" x2="88" y2="28" opacity="0.7" />
            <line x1="36" y1="38" x2="88" y2="38" opacity="0.7" />
            <line x1="36" y1="48" x2="72" y2="48" opacity="0.7" />
          </g>
        )}
      </g>
    </svg>
  );
};

export const RuneArt: React.FC<RuneArtProps> = ({
  filler,
  mode,
  userImagesById,
  onPickArt,
}) => {
  const resolvedSketchSrc = filler.sketchSrc.startsWith('uimg:')
    ? userImagesById?.[filler.sketchSrc.slice(5)] ?? ''
    : filler.sketchSrc;
  const isUserUpload = filler.sketchSrc.startsWith('uimg:');
  const isCarved = filler.displayMode === 'carved' && mode !== 'print';
  const effectiveMode =
    filler.displayMode === 'sketch'
      ? mode === 'print'
        ? 'print'
        : 'parchment'
      : filler.displayMode === 'rune'
        ? 'stone'
        : isCarved
          ? 'carved'
          : mode;

  const showSketchPrimary = effectiveMode === 'print' || effectiveMode === 'parchment';

  return (
    <div
      className={`empty-filler-tile filler-mode-${effectiveMode} ${isUserUpload ? 'is-user-upload' : ''}`}
      style={{
        gridColumn: `${filler.x + 1} / span ${filler.w}`,
        gridRow: `${filler.y + 1} / span ${filler.h}`,
        ['--manifest-delay' as string]: `${filler.delayMs}ms`,
      }}
      onClick={() => onPickArt?.(filler)}
      title={`${filler.label} (${filler.w}×${filler.h}) — нажмите, чтобы сменить арт, размер или стиль`}
    >
      <div className="filler-light-sweep" />

      {showSketchPrimary ? (
        <div className="filler-sketch-wrap">
          {resolvedSketchSrc && (
            <img
              src={resolvedSketchSrc}
              alt={filler.label}
              className={`filler-sketch-img ${isUserUpload ? 'filler-user-photo' : ''}`}
              loading={mode === 'print' ? 'eager' : 'lazy'}
              draggable={false}
            />
          )}
          <span className="filler-variant-hint no-print">
            {filler.w}×{filler.h} · сменить арт
          </span>
        </div>
      ) : isCarved ? (
        <div className="filler-carved-wrap">
          {resolvedSketchSrc && (
            <img
              src={resolvedSketchSrc}
              alt={filler.label}
              className="filler-carved-img"
              loading="lazy"
              draggable={false}
            />
          )}
          <span className="filler-rune-caption">{filler.label}</span>
          <span className="filler-variant-hint no-print">
            {filler.w}×{filler.h} · сменить арт
          </span>
        </div>
      ) : (
        <div className="filler-rune-wrap">
          {resolvedSketchSrc && (
            <img
              src={resolvedSketchSrc}
              alt=""
              aria-hidden="true"
              className="filler-stone-ghost-art"
              loading="lazy"
              draggable={false}
            />
          )}
          <RuneSvg runeId={filler.runeId} w={filler.w} h={filler.h} />
          <span className="filler-rune-caption">{filler.label}</span>
          <span className="filler-variant-hint no-print">выбрать арт / руну</span>
        </div>
      )}
    </div>
  );
};
