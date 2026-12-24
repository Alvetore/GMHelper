import React, { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import {
  BookOpen,
  Box,
  Bug,
  Download,
  Edit3,
  Eye,
  Heart,
  ImagePlus,
  Layers,
  LayoutGrid,
  LayoutList,
  Maximize,
  Monitor,
  MoreHorizontal,
  Palette,
  Plus,
  Printer,
  Sparkles,
  Trash2,
  Undo2,
  Upload,
  Volume2,
  VolumeX,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import { BUILTIN_RULES } from './data/rules';
import { COLOR_THEMES, PRINT_FORMATS } from './data/themes';
import {
  AppMode,
  ColorThemeId,
  DigitalSurfaceStyle,
  EmptyCellFiller,
  PlacedBlock,
  PrintFormatId,
  ResizeDirection,
  RuleBlock,
  ScreenTemplate,
  UserImageRecord,
} from './types';
import {
  computeEmptyCellFillers,
  computeGridOccupancy,
  createArtFillerAt,
  createFirstAvailableArtFiller,
  findBestFitSpot,
  hasCollisionWithOthers,
  hasOverlappingBlocks,
  reflowBlocksWithoutOverlap,
  resizeBlockWithPushDown,
  resizeRectWithPushDown,
} from './utils/emptyCellFiller';
import {
  deleteUserImageRecord,
  importUserImageFile,
  loadAllUserImages,
  saveUserImageRecord,
} from './utils/userImages';
import { createReferencePrintTemplates } from './data/presets';
import { sound } from './utils/sound';
import {
  exportTemplateBundle,
  loadCustomRules,
  loadSoundEnabled,
  loadTemplates,
  migrateTemplateArtPaths,
  saveCustomRules,
  saveSoundEnabled,
  saveTemplates,
} from './utils/storage';
import { handleExternalLinkClick } from './utils/externalLink';
import { GlossaryProvider } from './components/GlossaryTooltip';
import { RuleLibraryDrawer } from './components/RuleLibraryDrawer';
import { ScreenCard } from './components/ScreenCard';
import { RuneArt } from './components/RuneArt';
import { CustomBlockModal } from './components/CustomBlockModal';
import { NpcBlockModal } from './components/NpcBlockModal';
import { ArtPickerModal } from './components/ArtPickerModal';
import { PrintSheetView } from './components/PrintSheetView';
import { ConfirmDialogModal, DialogRequest } from './components/ConfirmDialogModal';
import { isNpcRule } from './data/npcPresets';

interface PointerOp {
  kind: 'drag' | 'resize';
  resizeDir?: ResizeDirection;
  instanceId: string;
  startX: number;
  startY: number;
  origX: number;
  origY: number;
  origW: number;
  origH: number;
  cellW: number;
  cellH: number;
}

export const App: React.FC = () => {
  const [templates, setTemplates] = useState<ScreenTemplate[]>(() => loadTemplates());
  const templatesRef = useRef<ScreenTemplate[]>(templates);
  templatesRef.current = templates;
  const [undoStack, setUndoStack] = useState<ScreenTemplate[][]>([]);
  const pushUndoSnapshot = useCallback((snapshot: ScreenTemplate[]) => {
    setUndoStack((stack) => [...stack.slice(-24), snapshot]);
  }, []);
  const [customRules, setCustomRules] = useState<RuleBlock[]>(() => loadCustomRules());
  const [userImages, setUserImages] = useState<UserImageRecord[]>([]);
  const [mode, setMode] = useState<AppMode>('digital');
  const [activeTemplateIdByMode, setActiveTemplateIdByMode] = useState<Record<AppMode, string>>(
    () => {
      const dig = templates.find((t) => t.mode === 'digital')?.id ?? templates[0]?.id ?? '';
      const prt = templates.find((t) => t.mode === 'print')?.id ?? templates[0]?.id ?? '';
      return { digital: dig, print: prt };
    },
  );
  const [dialogRequest, setDialogRequest] = useState<DialogRequest | null>(null);
  const [soundEnabled, setSoundEnabled] = useState<boolean>(() => {
    const enabled = loadSoundEnabled();
    sound.enabled = enabled;
    return enabled;
  });
  const [isLibraryOpen, setIsLibraryOpen] = useState<boolean>(() =>
    typeof window !== 'undefined' ? window.innerWidth >= 1024 : true,
  );
  const [isMobileViewport, setIsMobileViewport] = useState<boolean>(() =>
    typeof window !== 'undefined' ? window.innerWidth <= 768 : false,
  );
  const [mobileLayout, setMobileLayout] = useState<'stack' | 'grid'>('stack');
  const [isEditMode, setIsEditMode] = useState<boolean>(true);
  const [isCustomModalOpen, setIsCustomModalOpen] = useState<boolean>(false);
  const [editingCustomRule, setEditingCustomRule] = useState<RuleBlock | null>(null);
  const [isNpcModalOpen, setIsNpcModalOpen] = useState<boolean>(false);
  const [editingNpcRule, setEditingNpcRule] = useState<RuleBlock | null>(null);
  const [pickingFillerId, setPickingFillerId] = useState<string | null>(null);
  const [themeMenuOpen, setThemeMenuOpen] = useState<boolean>(false);
  const [tplMenuOpen, setTplMenuOpen] = useState<boolean>(false);
  const [toast, setToast] = useState<string | null>(null);
  const [sealSeed, setSealSeed] = useState<number>(0);

  // Drag/resize state
  const gridRef = useRef<HTMLDivElement | null>(null);
  const digitalScrollerRef = useRef<HTMLDivElement | null>(null);
  const [digitalFitZoom, setDigitalFitZoom] = useState<number>(1);
  const [digitalZoomMode, setDigitalZoomMode] = useState<'fit' | 'manual'>('fit');
  const [digitalManualZoom, setDigitalManualZoom] = useState<number>(1);
  const pointerOpRef = useRef<PointerOp | null>(null);
  const [dragGhost, setDragGhost] = useState<{
    instanceId: string;
    x: number;
    y: number;
    w: number;
    h: number;
    invalid?: boolean;
  } | null>(null);
  const importInputRef = useRef<HTMLInputElement | null>(null);

  const showToast = useCallback((msg: string) => {
    setToast(msg);
    window.setTimeout(() => {
      setToast((prev) => (prev === msg ? null : prev));
    }, 3200);
  }, []);

  // Persist changes (warn user cleanly if localStorage quota is exceeded)
  useEffect(() => {
    if (!saveTemplates(templates)) {
      showToast('Не хватило места в хранилище браузера — экспортируйте ширму в JSON!');
    }
  }, [templates, showToast]);

  useEffect(() => {
    if (!saveCustomRules(customRules)) {
      showToast('Не удалось сохранить пользовательские блоки: память браузера переполнена.');
    }
  }, [customRules, showToast]);

  useEffect(() => {
    sound.enabled = soundEnabled;
    saveSoundEnabled(soundEnabled);
  }, [soundEnabled]);

  useEffect(() => {
    loadAllUserImages().then(setUserImages).catch(() => {});
  }, []);

  useEffect(() => {
    const onResize = () => setIsMobileViewport(window.innerWidth <= 768);
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);

  const userImagesById = useMemo(
    () => Object.fromEntries(userImages.map((img) => [img.id, img.dataUrl])),
    [userImages],
  );

  const allRules = useMemo(() => [...customRules, ...BUILTIN_RULES], [customRules]);
  const rulesById = useMemo(
    () => Object.fromEntries(allRules.map((r) => [r.id, r])),
    [allRules],
  );

  const modeTemplates = useMemo(
    () => templates.filter((t) => t.mode === mode),
    [templates, mode],
  );

  const activeTemplate = useMemo(() => {
    const targetId = activeTemplateIdByMode[mode];
    return modeTemplates.find((t) => t.id === targetId) ?? modeTemplates[0];
  }, [modeTemplates, activeTemplateIdByMode, mode]);

  const useMobileStack = mode === 'digital' && isMobileViewport && mobileLayout === 'stack';

  // Natural pixel canvas for the Digital GM Screen
  const digitalBoardNaturalW = (activeTemplate?.cols ?? 6) * 218;
  const digitalBoardNaturalH = (activeTemplate?.rows ?? 4) * 190;
  const [digitalContainerSize, setDigitalContainerSize] = useState<{ w: number; h: number }>({
    w: 1360,
    h: 820,
  });

  useLayoutEffect(() => {
    if (mode !== 'digital') return;
    const el = digitalScrollerRef.current;
    if (!el) return;

    const recalc = () => {
      const availW = Math.max(260, el.clientWidth - 28);
      const availH = Math.max(240, el.clientHeight - 28);
      setDigitalContainerSize({ w: availW, h: availH });
      const scaleW = availW / digitalBoardNaturalW;
      const scaleH = availH / digitalBoardNaturalH;
      // Never upscale past 100% via zoom in auto-fit — instead let the grid expand natively at crisp 100%!
      const nextFit = Math.max(0.35, Math.min(scaleW, scaleH, 1));
      setDigitalFitZoom(nextFit);
    };

    recalc();
    const ro = new ResizeObserver(recalc);
    ro.observe(el);
    return () => ro.disconnect();
  }, [mode, digitalBoardNaturalW, digitalBoardNaturalH, isLibraryOpen]);

  const effectiveDigitalZoom =
    digitalZoomMode === 'fit' ? digitalFitZoom : digitalManualZoom;
  const digitalZoomPercent = Math.round(effectiveDigitalZoom * 100);

  // When fit-zoom is 100% on a large monitor, expand the grid natively up to 1640px for razor-sharp fonts!
  const isNativeFullFit = digitalZoomMode === 'fit' && digitalFitZoom >= 0.995;
  const renderedBoardW = isNativeFullFit
    ? Math.min(1640, Math.max(digitalBoardNaturalW, Math.floor(digitalContainerSize.w)))
    : digitalBoardNaturalW;
  const renderedBoardH = isNativeFullFit
    ? Math.max(digitalBoardNaturalH, Math.floor(digitalContainerSize.h))
    : digitalBoardNaturalH;

  const adjustDigitalZoom = useCallback(
    (delta: number) => {
      const base = digitalZoomMode === 'fit' ? digitalFitZoom : digitalManualZoom;
      const next = Math.max(0.35, Math.min(1.6, Math.round((base + delta) * 20) / 20));
      setDigitalZoomMode('manual');
      setDigitalManualZoom(next);
    },
    [digitalFitZoom, digitalManualZoom, digitalZoomMode],
  );

  const handleDigitalWheelZoom = useCallback(
    (e: React.WheelEvent) => {
      if (!e.ctrlKey && !e.metaKey) return;
      e.preventDefault();
      adjustDigitalZoom(e.deltaY < 0 ? 0.1 : -0.1);
    },
    [adjustDigitalZoom],
  );

  const theme = COLOR_THEMES[activeTemplate?.themeId ?? 'obsidian-gold'];

  const updateActiveTemplate = useCallback(
    (updater: (tpl: ScreenTemplate) => ScreenTemplate, recordUndo = true) => {
      if (!activeTemplate) return;
      if (recordUndo) {
        pushUndoSnapshot(templatesRef.current);
      }
      setTemplates((prev) =>
        prev.map((t) =>
          t.id === activeTemplate.id
            ? { ...updater(t), updatedAt: Date.now() }
            : t,
        ),
      );
    },
    [activeTemplate, pushUndoSnapshot],
  );

  const handleUndo = useCallback(() => {
    if (undoStack.length === 0) return;
    const previous = undoStack[undoStack.length - 1];
    setUndoStack((stack) => stack.slice(0, -1));
    setTemplates(previous);
    sound.playUiTick();
    showToast('Последнее изменение отменено');
  }, [undoStack, showToast]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (!(e.ctrlKey || e.metaKey) || e.shiftKey || e.key.toLowerCase() !== 'z') return;
      if (isCustomModalOpen || Boolean(pickingFillerId) || Boolean(dialogRequest)) return;
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT' ||
          target.isContentEditable)
      ) {
        return;
      }
      if (undoStack.length === 0) return;
      e.preventDefault();
      handleUndo();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [dialogRequest, handleUndo, isCustomModalOpen, pickingFillerId, undoStack.length]);

  const handleMoveMobileBlockOrder = useCallback(
    (instanceId: string, direction: -1 | 1) => {
      sound.playUiTick();
      updateActiveTemplate((tpl) => {
        const idx = tpl.blocks.findIndex((b) => b.instanceId === instanceId);
        const targetIdx = idx + direction;
        if (idx === -1 || targetIdx < 0 || targetIdx >= tpl.blocks.length) return tpl;
        const copy = [...tpl.blocks];
        [copy[idx], copy[targetIdx]] = [copy[targetIdx], copy[idx]];
        return { ...tpl, blocks: copy };
      });
    },
    [updateActiveTemplate],
  );

  // Placed rule counts & real-time occupancy summary
  const placedRuleCounts = useMemo(() => {
    const map = new Map<string, number>();
    for (const b of activeTemplate?.blocks ?? []) {
      map.set(b.ruleId, (map.get(b.ruleId) ?? 0) + 1);
    }
    return map;
  }, [activeTemplate]);

  const occupancy = useMemo(() => {
    if (!activeTemplate) {
      return { usedCells: 0, totalCells: 24, freeCells: 24, blockCount: 0, percent: 0 };
    }
    return computeGridOccupancy(activeTemplate.cols, activeTemplate.rows, activeTemplate.blocks);
  }, [activeTemplate]);

  const activePickingFiller = useMemo(() => {
    if (!pickingFillerId || !activeTemplate) return null;
    return activeTemplate.fillers.find((f) => f.id === pickingFillerId) ?? null;
  }, [pickingFillerId, activeTemplate]);

  // Add a rule block onto the current screen (NEVER silently overwrites occupied cells!)
  const handleAddRule = useCallback(
    (rule: RuleBlock, dropCoords?: { x: number; y: number }) => {
      if (!activeTemplate) return;
      const prefW = Math.min(rule.defaultSize.w, activeTemplate.cols);
      const prefH = Math.min(rule.defaultSize.h, activeTemplate.rows);

      let placedRect: { x: number; y: number; w: number; h: number; shrunk?: boolean } | null = null;

      if (dropCoords) {
        const cx = Math.max(0, Math.min(activeTemplate.cols - prefW, dropCoords.x));
        const cy = Math.max(0, Math.min(activeTemplate.rows - prefH, dropCoords.y));
        if (!hasCollisionWithOthers(activeTemplate.blocks, { x: cx, y: cy, w: prefW, h: prefH })) {
          placedRect = { x: cx, y: cy, w: prefW, h: prefH };
        }
      }

      if (!placedRect) {
        placedRect = findBestFitSpot(
          activeTemplate.cols,
          activeTemplate.rows,
          activeTemplate.blocks,
          prefW,
          prefH,
        );
      }

      if (!placedRect) {
        sound.playUiTick();
        showToast(
          `Страница заполнена (${occupancy.usedCells}/${occupancy.totalCells} яч.). Уменьшите/уберите блок или создайте новый лист!`,
        );
        return;
      }

      const newBlock: PlacedBlock = {
        instanceId: `blk-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        ruleId: rule.id,
        x: placedRect.x,
        y: placedRect.y,
        w: placedRect.w,
        h: placedRect.h,
      };

      sound.playStoneDrop();
      updateActiveTemplate((tpl) => ({
        ...tpl,
        blocks: [...tpl.blocks, newBlock],
        fillers: [],
        sealed: false,
      }));
      showToast(
        placedRect.shrunk
          ? `Добавлено «${rule.title}» в свободную зону (${placedRect.w}×${placedRect.h})`
          : `Добавлено: «${rule.title}» (${placedRect.w}×${placedRect.h})`,
      );
    },
    [activeTemplate, occupancy.totalCells, occupancy.usedCells, updateActiveTemplate, showToast],
  );

  const handleUpdateBlock = useCallback(
    (instanceId: string, patch: Partial<PlacedBlock>) => {
      const geometryChanged =
        patch.x !== undefined ||
        patch.y !== undefined ||
        patch.w !== undefined ||
        patch.h !== undefined ||
        patch.collapsed !== undefined;

      updateActiveTemplate(
        (tpl) => ({
          ...tpl,
          blocks: tpl.blocks.map((b) =>
            b.instanceId === instanceId ? { ...b, ...patch } : b,
          ),
          ...(geometryChanged ? { fillers: [], sealed: false } : {}),
        }),
        geometryChanged,
      );
    },
    [updateActiveTemplate],
  );

  const handleRemoveBlock = useCallback(
    (instanceId: string) => {
      updateActiveTemplate((tpl) => {
        const remaining = tpl.blocks.filter((b) => b.instanceId !== instanceId);
        const minRows = tpl.mode === 'print' ? PRINT_FORMATS[tpl.printFormat].rows : 4;
        const maxBottom = remaining.reduce(
          (m, b) => Math.max(m, b.y + (b.collapsed ? 1 : b.h)),
          minRows,
        );
        return {
          ...tpl,
          blocks: remaining,
          rows: tpl.mode === 'digital' ? Math.max(4, maxBottom) : tpl.rows,
          fillers: [],
          sealed: false,
        };
      });
    },
    [updateActiveTemplate],
  );

  const handleResizeRect = useCallback(
    (
      instanceId: string,
      targetRect: { x: number; y: number; w: number; h: number },
    ) => {
      if (!activeTemplate) return;
      if (activeTemplate.mode === 'digital') {
        const res = resizeRectWithPushDown(activeTemplate.blocks, instanceId, targetRect, 4);
        if (res.blocked) {
          sound.playUiTick();
          showToast('В этом направлении уже находится другой блок');
          return;
        }
        updateActiveTemplate((tpl) => ({
          ...tpl,
          blocks: res.blocks,
          rows: res.rows,
          fillers: [],
          sealed: false,
        }));
      } else {
        const conflict = hasCollisionWithOthers(activeTemplate.blocks, targetRect, instanceId);
        if (conflict) {
          sound.playUiTick();
          showToast('Эта область листа уже занята другим блоком');
          return;
        }
        handleUpdateBlock(instanceId, {
          x: targetRect.x,
          y: targetRect.y,
          w: targetRect.w,
          h: targetRect.h,
          scrollExpanded: 0,
        });
      }
    },
    [activeTemplate, handleUpdateBlock, showToast, updateActiveTemplate],
  );

  // Resize block via +/- buttons: in Digital mode, growing height pushes lower blocks smoothly downward!
  const handleResizeBlock = useCallback(
    (instanceId: string, nextW: number, nextH: number) => {
      if (!activeTemplate) return;
      if (activeTemplate.mode === 'digital') {
        const res = resizeBlockWithPushDown(
          activeTemplate.blocks,
          instanceId,
          nextW,
          nextH,
          4,
        );
        if (res.blockedHorizontally) {
          sound.playUiTick();
          showToast('Справа уже находится другой блок — освободите место по ширине');
          return;
        }
        updateActiveTemplate((tpl) => ({
          ...tpl,
          blocks: res.blocks,
          rows: res.rows,
          fillers: [],
          sealed: false,
        }));
      } else {
        const block = activeTemplate.blocks.find((b) => b.instanceId === instanceId);
        if (!block) return;
        handleResizeRect(instanceId, { x: block.x, y: block.y, w: nextW, h: nextH });
      }
    },
    [activeTemplate, handleResizeRect, showToast, updateActiveTemplate],
  );

  // Upload a user image to IndexedDB (shared between Art Picker and Map/Image Blocks)
  const handleUploadUserImage = useCallback(
    async (file: File): Promise<UserImageRecord | null> => {
      try {
        const record = await importUserImageFile(file);
        setUserImages((prev) => [record, ...prev]);
        sound.playRuneChime();
        showToast(`Картинка «${record.name}» сохранена локально в браузере`);
        return record;
      } catch {
        showToast('Не удалось загрузить картинку. Попробуйте другой файл (JPG/PNG/WebP).');
        return null;
      }
    },
    [showToast],
  );

  const handleDeleteUserImage = useCallback(
    (imageId: string) => {
      deleteUserImageRecord(imageId).catch(() => {});
      setUserImages((prev) => prev.filter((img) => img.id !== imageId));
      // Clean fillers referencing the deleted image
      setTemplates((prev) =>
        prev.map((t) => ({
          ...t,
          fillers: t.fillers.filter((f) => f.sketchSrc !== `uimg:${imageId}`),
        })),
      );
      showToast('Картинка удалена из локального хранилища');
    },
    [showToast],
  );

  // Upload a map/image directly as a movable, resizable RuleBlock (full-sheet if sheet is blank!)
  const handleUploadImageBlock = useCallback(
    async (file: File) => {
      const record = await handleUploadUserImage(file);
      if (!record || !activeTemplate) return;

      const isBlankSheet = activeTemplate.blocks.length === 0;
      const defaultW = isBlankSheet ? activeTemplate.cols : Math.min(3, activeTemplate.cols);
      const defaultH = isBlankSheet ? activeTemplate.rows : Math.min(2, activeTemplate.rows);

      const newRule: RuleBlock = {
        id: `imgblock-${record.id}`,
        title: record.name,
        source: 'Свой блок',
        categories: ['exploration', 'gm-tools'],
        isCustom: true,
        defaultSize: { w: defaultW, h: defaultH },
        sections: [
          {
            type: 'image',
            imageId: record.id,
            fit: 'contain',
          },
        ],
        detailedBack: {
          title: `Заметки к карте «${record.name}»`,
          paragraphs: [
            'На оборотной стороне можно записывать секреты, ловушки, Сл проверок и названия локаций.',
          ],
        },
      };

      setCustomRules((prev) => [newRule, ...prev]);
      handleAddRule(newRule);
    },
    [activeTemplate, handleAddRule, handleUploadUserImage],
  );

  // Magic "Заполнить артами" empty-cell filler trigger (strictly unique arts & runes!)
  const handleSealScreen = useCallback(() => {
    if (!activeTemplate) return;
    const nextSeed = sealSeed + 1;
    setSealSeed(nextSeed);
    const fillers = computeEmptyCellFillers(
      activeTemplate.cols,
      activeTemplate.rows,
      activeTemplate.blocks,
      nextSeed,
      userImages.map((u) => ({ id: u.id, name: u.name })),
    );

    sound.playSealScreen(fillers.length);
    updateActiveTemplate((tpl) => ({
      ...tpl,
      fillers,
      sealed: true,
    }));

    if (fillers.length === 0) {
      showToast('Все ячейки ширмы уже заняты правилами!');
    } else {
      showToast(
        mode === 'digital'
          ? `Заполнено пустых зон: ${fillers.length} (без повторов! Кликните по арту для выбора своего)`
          : `Лист заполнен уникальными артами: ${fillers.length} (без повторов, кликните для смены)`,
      );
    }
  }, [activeTemplate, sealSeed, mode, userImages, updateActiveTemplate, showToast]);

  const handlePickFillerArt = useCallback((filler: EmptyCellFiller) => {
    sound.playUiTick();
    setPickingFillerId(filler.id);
  }, []);

  // Direct "+ Арт" click on a specific empty cell (x, y)
  const handleAddArtAtCell = useCallback(
    (x: number, y: number) => {
      if (!activeTemplate) return;
      const created = createArtFillerAt(
        activeTemplate.cols,
        activeTemplate.rows,
        activeTemplate.blocks,
        activeTemplate.fillers,
        x,
        y,
      );
      if (!created) {
        showToast('Эта ячейка уже занята');
        return;
      }
      sound.playRuneChime();
      updateActiveTemplate((tpl) => ({
        ...tpl,
        fillers: [...tpl.fillers, created],
      }));
      setPickingFillerId(created.id);
    },
    [activeTemplate, showToast, updateActiveTemplate],
  );

  // Direct "+ Арт" toolbar button: places a new art tile in the first free slot & opens gallery
  const handleAddArtQuick = useCallback(() => {
    if (!activeTemplate) return;
    const created = createFirstAvailableArtFiller(
      activeTemplate.cols,
      activeTemplate.rows,
      activeTemplate.blocks,
      activeTemplate.fillers,
    );
    if (created) {
      sound.playRuneChime();
      updateActiveTemplate((tpl) => ({
        ...tpl,
        fillers: [...tpl.fillers, created],
      }));
      setPickingFillerId(created.id);
      return;
    }
    // If all empty cells already have art tiles, open the gallery on the first art tile to swap it!
    if (activeTemplate.fillers.length > 0) {
      sound.playUiTick();
      setPickingFillerId(activeTemplate.fillers[0].id);
      return;
    }
    sound.playUiTick();
    showToast('На странице нет пустых ячеек для арта — освободите 1 клетку или уменьшите блок.');
  }, [activeTemplate, showToast, updateActiveTemplate]);

  const handleUpdateFiller = useCallback(
    (fillerId: string, patch: Partial<EmptyCellFiller>) => {
      sound.playRuneChime();
      updateActiveTemplate((tpl) => ({
        ...tpl,
        fillers: tpl.fillers.map((f) => (f.id === fillerId ? { ...f, ...patch } : f)),
      }));
    },
    [updateActiveTemplate],
  );

  const handleRemoveFiller = useCallback(
    (fillerId: string) => {
      sound.playUiTick();
      updateActiveTemplate((tpl) => ({
        ...tpl,
        fillers: tpl.fillers.filter((f) => f.id !== fillerId),
      }));
    },
    [updateActiveTemplate],
  );

  // Pointer-based drag & 8-direction resize for placed blocks
  const startPointerOp = useCallback(
    (
      kind: 'drag' | 'resize',
      instanceId: string,
      e: React.PointerEvent,
      resizeDir: ResizeDirection = 'se',
    ) => {
      if (!activeTemplate || !gridRef.current) return;
      const block = activeTemplate.blocks.find((b) => b.instanceId === instanceId);
      if (!block) return;

      e.preventDefault();
      const rect = gridRef.current.getBoundingClientRect();
      const cellW = rect.width / activeTemplate.cols;
      const cellH = rect.height / activeTemplate.rows;

      if (kind === 'drag') sound.playStonePick();

      pointerOpRef.current = {
        kind,
        resizeDir,
        instanceId,
        startX: e.clientX,
        startY: e.clientY,
        origX: block.x,
        origY: block.y,
        origW: block.w,
        origH: block.h,
        cellW,
        cellH,
      };
      setDragGhost({
        instanceId,
        x: block.x,
        y: block.y,
        w: block.w,
        h: block.h,
      });
    },
    [activeTemplate],
  );

  useEffect(() => {
    const onPointerMove = (e: PointerEvent) => {
      const op = pointerOpRef.current;
      if (!op || !activeTemplate) return;

      const dx = Math.round((e.clientX - op.startX) / op.cellW);
      const dy = Math.round((e.clientY - op.startY) / op.cellH);

      if (op.kind === 'drag') {
        const nx = Math.max(0, Math.min(activeTemplate.cols - op.origW, op.origX + dx));
        const ny = Math.max(0, Math.min(activeTemplate.rows - op.origH, op.origY + dy));
        const invalid = hasCollisionWithOthers(
          activeTemplate.blocks,
          { x: nx, y: ny, w: op.origW, h: op.origH },
          op.instanceId,
        );
        setDragGhost({
          instanceId: op.instanceId,
          x: nx,
          y: ny,
          w: op.origW,
          h: op.origH,
          invalid,
        });
      } else {
        const dir = op.resizeDir ?? 'se';
        let nx = op.origX;
        let ny = op.origY;
        let nw = op.origW;
        let nh = op.origH;

        const origRight = op.origX + op.origW;
        const origBottom = op.origY + op.origH;

        if (dir.includes('e')) {
          nw = Math.max(1, Math.min(activeTemplate.cols - op.origX, op.origW + dx));
        }
        if (dir.includes('w')) {
          nx = Math.max(0, Math.min(origRight - 1, op.origX + dx));
          nw = origRight - nx;
        }
        if (dir.includes('s')) {
          const maxH = activeTemplate.mode === 'digital' ? 8 : activeTemplate.rows - op.origY;
          nh = Math.max(1, Math.min(maxH, op.origH + dy));
        }
        if (dir.includes('n')) {
          ny = Math.max(0, Math.min(origBottom - 1, op.origY + dy));
          nh = origBottom - ny;
        }

        let invalid = false;
        if (activeTemplate.mode === 'digital') {
          const preview = resizeRectWithPushDown(
            activeTemplate.blocks,
            op.instanceId,
            { x: nx, y: ny, w: nw, h: nh },
            4,
          );
          invalid = preview.blocked;
        } else {
          invalid = hasCollisionWithOthers(
            activeTemplate.blocks,
            { x: nx, y: ny, w: nw, h: nh },
            op.instanceId,
          );
        }
        setDragGhost({
          instanceId: op.instanceId,
          x: nx,
          y: ny,
          w: nw,
          h: nh,
          invalid,
        });
      }
    };

    const onPointerUp = () => {
      const op = pointerOpRef.current;
      if (!op) return;
      pointerOpRef.current = null;

      setDragGhost((current) => {
        if (current) {
          if (current.invalid) {
            sound.playUiTick();
            showToast('Эта область уже занята другим блоком');
            return null;
          }
          const changed =
            current.x !== op.origX ||
            current.y !== op.origY ||
            current.w !== op.origW ||
            current.h !== op.origH;
          if (changed) {
            sound.playStoneDrop();
            if (op.kind === 'resize') {
              handleResizeRect(current.instanceId, {
                x: current.x,
                y: current.y,
                w: current.w,
                h: current.h,
              });
            } else {
              handleUpdateBlock(current.instanceId, {
                x: current.x,
                y: current.y,
                w: current.w,
                h: current.h,
                scrollExpanded: 0,
              });
            }
          }
        }
        return null;
      });
    };

    window.addEventListener('pointermove', onPointerMove);
    window.addEventListener('pointerup', onPointerUp);
    return () => {
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerup', onPointerUp);
    };
  }, [activeTemplate, handleResizeRect, handleUpdateBlock, showToast]);

  // HTML5 drag-and-drop from the left library drawer onto the grid
  const handleDragStartLibraryRule = (rule: RuleBlock, e: React.DragEvent) => {
    e.dataTransfer.setData('text/gmhelper-rule-id', rule.id);
    e.dataTransfer.effectAllowed = 'copy';
  };

  const handleDropLibraryRule = (e: React.DragEvent) => {
    e.preventDefault();
    const ruleId = e.dataTransfer.getData('text/gmhelper-rule-id');
    if (!ruleId || !activeTemplate || !gridRef.current) return;
    const rule = rulesById[ruleId];
    if (!rule) return;

    const rect = gridRef.current.getBoundingClientRect();
    const col = Math.floor(((e.clientX - rect.left) / rect.width) * activeTemplate.cols);
    const row = Math.floor(((e.clientY - rect.top) / rect.height) * activeTemplate.rows);
    handleAddRule(rule, { x: col, y: row });
  };

  // Template management (unlimited templates per mode)
  const handleCreateTemplate = () => {
    sound.playUiTick();
    const id = `${mode}-tpl-${Date.now()}`;
    const newTpl: ScreenTemplate = {
      id,
      name: mode === 'digital' ? `Ширма #${modeTemplates.length + 1}` : `Лист #${modeTemplates.length + 1}`,
      mode,
      cols: 6,
      rows: 4,
      printFormat: 'a4-landscape',
      themeId: activeTemplate?.themeId ?? (mode === 'print' ? 'crimson-parchment' : 'obsidian-gold'),
      surfaceStyle: activeTemplate?.surfaceStyle ?? (mode === 'print' ? 'parchment' : 'hearthstone'),
      blocks: [],
      fillers: [],
      sealed: false,
      updatedAt: Date.now(),
    };
    setTemplates((prev) => [...prev, newTpl]);
    setActiveTemplateIdByMode((prev) => ({ ...prev, [mode]: id }));
  };

  const handleDeleteTemplate = (tplId: string) => {
    if (modeTemplates.length <= 1) {
      showToast('Должен остаться хотя бы один шаблон.');
      return;
    }
    sound.playUiTick();
    const remaining = modeTemplates.filter((t) => t.id !== tplId);
    pushUndoSnapshot(templatesRef.current);
    setTemplates((prev) => prev.filter((t) => t.id !== tplId));
    if (activeTemplate?.id === tplId && remaining[0]) {
      setActiveTemplateIdByMode((prev) => ({ ...prev, [mode]: remaining[0].id }));
    }
  };

  const handleRenameTemplate = () => {
    if (!activeTemplate) return;
    setDialogRequest({
      kind: 'prompt',
      title: 'Переименовать шаблон',
      initialValue: activeTemplate.name,
      placeholder: 'Название ширмы или листа...',
      confirmLabel: 'Сохранить',
      onConfirm: (next) => {
        if (next && next.trim()) {
          updateActiveTemplate((tpl) => ({ ...tpl, name: next.trim() }));
        }
      },
    });
  };

  const handleChangePrintFormat = (fmtId: PrintFormatId) => {
    if (!activeTemplate || activeTemplate.printFormat === fmtId) return;
    sound.playUiTick();
    const fmt = PRINT_FORMATS[fmtId];

    updateActiveTemplate((tpl) => {
      // Save current format's layout before switching (so returning restores exact positions!)
      const nextLayouts: Partial<Record<PrintFormatId, PlacedBlock[]>> = {
        ...(tpl.layoutsByFormat ?? {}),
        [tpl.printFormat]: tpl.blocks.map((b) => ({ ...b })),
      };

      const savedForTarget = nextLayouts[fmtId];
      let nextBlocks: PlacedBlock[];
      let nextRows = fmt.rows;

      if (savedForTarget && !hasOverlappingBlocks(savedForTarget)) {
        // Restore saved positions for matching blocks, and cleanly pack any newly added blocks
        const savedMap = new Map(savedForTarget.map((b) => [b.instanceId, b]));
        const restored: PlacedBlock[] = [];
        const extras: PlacedBlock[] = [];

        for (const cur of tpl.blocks) {
          const prev = savedMap.get(cur.instanceId);
          if (prev) {
            restored.push({ ...cur, x: prev.x, y: prev.y, w: prev.w, h: prev.h });
          } else {
            extras.push(cur);
          }
        }

        if (extras.length === 0 && !hasOverlappingBlocks(restored)) {
          nextBlocks = restored;
          const maxRow = restored.reduce((m, b) => Math.max(m, b.y + b.h), fmt.rows);
          nextRows = Math.max(fmt.rows, maxRow);
        } else {
          const isPortrait = fmt.heightMm > fmt.widthMm;
          const packed = reflowBlocksWithoutOverlap(
            [...restored, ...extras],
            fmt.cols,
            fmt.rows,
            isPortrait,
          );
          nextBlocks = packed.blocks;
          nextRows = packed.rows;
        }
      } else {
        // First time opening this print format: smart collision-free auto-reflow (compact in Portrait!)
        const isPortrait = fmt.heightMm > fmt.widthMm;
        const packed = reflowBlocksWithoutOverlap(tpl.blocks, fmt.cols, fmt.rows, isPortrait);
        nextBlocks = packed.blocks;
        nextRows = packed.rows;
      }

      return {
        ...tpl,
        printFormat: fmtId,
        cols: fmt.cols,
        rows: nextRows,
        blocks: nextBlocks,
        layoutsByFormat: nextLayouts,
        fillers: [],
        sealed: false,
      };
    });
  };

  const handleTidyPrintLayout = () => {
    if (!activeTemplate) return;
    sound.playRuneChime();
    const fmt = PRINT_FORMATS[activeTemplate.printFormat];
    const isPortrait = fmt.heightMm > fmt.widthMm;
    updateActiveTemplate((tpl) => {
      const packed = reflowBlocksWithoutOverlap(tpl.blocks, fmt.cols, fmt.rows, isPortrait);
      return {
        ...tpl,
        cols: fmt.cols,
        rows: packed.rows,
        blocks: packed.blocks,
        fillers: [],
        sealed: false,
      };
    });
    showToast('Блоки аккуратно расставлены без наложений');
  };

  const handleSaveCustomRule = (rule: RuleBlock, isEdit: boolean) => {
    if (isEdit) {
      setCustomRules((prev) => prev.map((r) => (r.id === rule.id ? rule : r)));
      showToast(`Блок «${rule.title}» обновлён`);
    } else {
      setCustomRules((prev) => [rule, ...prev]);
      handleAddRule(rule);
    }
    setEditingCustomRule(null);
    setEditingNpcRule(null);
  };

  const handleOpenEditRule = useCallback((rule: RuleBlock) => {
    if (isNpcRule(rule)) {
      setEditingNpcRule(rule);
      setIsNpcModalOpen(true);
    } else {
      setEditingCustomRule(rule);
      setIsCustomModalOpen(true);
    }
  }, []);

  const handleRestore4RefSheets = () => {
    setDialogRequest({
      kind: 'confirm',
      title: 'Загрузить 4 листа D&D 5e24',
      message:
        'Загрузить 4 шаблона печатных листов по референсам D&D 5e24? Текущие печатные шаблоны будут заменены (можно отменить через Ctrl+Z).',
      confirmLabel: 'Загрузить',
      danger: true,
      onConfirm: () => {
        sound.playRuneChime();
        const freshRefs = createReferencePrintTemplates();
        pushUndoSnapshot(templatesRef.current);
        setTemplates((prev) => [...prev.filter((t) => t.mode !== 'print'), ...freshRefs]);
        setActiveTemplateIdByMode((prev) => ({ ...prev, print: freshRefs[0].id }));
        showToast('Загружены 4 листа ширмы D&D 5e24 из референсов!');
      },
    });
  };

  const handleDeleteCustomRule = (ruleId: string) => {
    setCustomRules((prev) => prev.filter((r) => r.id !== ruleId));
    pushUndoSnapshot(templatesRef.current);
    setTemplates((prev) =>
      prev.map((t) => ({
        ...t,
        blocks: t.blocks.filter((b) => b.ruleId !== ruleId),
      })),
    );
  };

  const handleImportJson = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = async () => {
      try {
        const data = JSON.parse(String(reader.result));
        if (!data?.template?.blocks) throw new Error('invalid');

        // Restore any bundled local user images into IndexedDB so maps & custom arts appear immediately
        let restoredImagesCount = 0;
        if (Array.isArray(data.userImages) && data.userImages.length > 0) {
          const validImages = data.userImages.filter(
            (img: unknown): img is UserImageRecord =>
              Boolean(
                img &&
                  typeof img === 'object' &&
                  'id' in img &&
                  'dataUrl' in img &&
                  typeof (img as UserImageRecord).id === 'string' &&
                  typeof (img as UserImageRecord).dataUrl === 'string',
              ),
          );
          for (const img of validImages) {
            try {
              await saveUserImageRecord(img);
              restoredImagesCount++;
            } catch {
              // ignore individual IndexedDB failure
            }
          }
          if (validImages.length > 0) {
            setUserImages((prev) => {
              const map = new Map(prev.map((x) => [x.id, x]));
              for (const img of validImages) map.set(img.id, img);
              return Array.from(map.values()).sort((a, b) => b.createdAt - a.createdAt);
            });
          }
        }

        const imported: ScreenTemplate = migrateTemplateArtPaths({
          ...data.template,
          id: `imp-${Date.now()}`,
          mode,
          name: `${data.template.name} (импорт)`,
          updatedAt: Date.now(),
        });
        if (Array.isArray(data.customRules) && data.customRules.length > 0) {
          setCustomRules((prev) => {
            const existingIds = new Set(prev.map((r) => r.id));
            const fresh = data.customRules.filter((r: RuleBlock) => !existingIds.has(r.id));
            return [...fresh, ...prev];
          });
        }
        setTemplates((prev) => [...prev, imported]);
        setActiveTemplateIdByMode((prev) => ({ ...prev, [mode]: imported.id }));
        sound.playRuneChime();
        showToast(
          restoredImagesCount > 0
            ? `Импортирован набор «${data.template.name}» (+${restoredImagesCount} изобр.)`
            : `Импортирован набор «${data.template.name}»`,
        );
      } catch {
        showToast('Не удалось прочитать файл шаблона JSON.');
      }
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  return (
    <GlossaryProvider>
      <div
        className={`app-shell theme-${activeTemplate?.themeId ?? 'obsidian-gold'}`}
        style={{
          ['--accent' as string]: theme.accent,
          ['--accent-soft' as string]: theme.accentSoft,
          ['--heading-color' as string]: theme.headingColor,
          ['--table-stripe' as string]: theme.tableStripe,
          ['--table-header-bg' as string]: theme.tableHeaderBg,
          ['--rune-glow' as string]: theme.runeGlow,
        }}
      >
        {/* ================= TOP HEADER BAR ================= */}
        <header className="top-bar no-print">
          <div className="top-bar-left">
            <button
              type="button"
              className={`icon-pill-btn hide-mobile-top ${isLibraryOpen ? 'active' : ''}`}
              onClick={() => {
                sound.playUiTick();
                setIsLibraryOpen((v) => !v);
              }}
              title="Открыть/скрыть библиотеку правил"
            >
              <BookOpen size={16} />
              <span className="hide-sm">Правила</span>
            </button>

            <div className="brand-mark">
              <span className="brand-d20">20</span>
              <div className="brand-text">
                <strong>Скрижаль Мастера</strong>
                <small>D&D 5e 2024</small>
              </div>
            </div>

            <div className="mode-segmented">
              <button
                type="button"
                className={mode === 'digital' ? 'active' : ''}
                onClick={() => {
                  sound.playUiTick();
                  setMode('digital');
                }}
              >
                <Monitor size={14} />
                <span>Электронная</span>
              </button>
              <button
                type="button"
                className={mode === 'print' ? 'active' : ''}
                onClick={() => {
                  sound.playUiTick();
                  setMode('print');
                }}
                title="Печатная ширма A4 / A5"
              >
                <Printer size={14} />
                <span>Печатная</span>
              </button>
            </div>
          </div>

          <div className="top-bar-right">
            {mode === 'digital' && (
              <>
                <button
                  type="button"
                  className={`icon-pill-btn ${activeTemplate?.surfaceStyle === 'tablet-3d' ? 'active' : ''}`}
                  onClick={() => {
                    sound.playStoneDrop();
                    updateActiveTemplate((tpl) => ({
                      ...tpl,
                      surfaceStyle: tpl.surfaceStyle === 'tablet-3d' ? 'hearthstone' : 'tablet-3d',
                    }));
                  }}
                  title="Переключить объёмный режим Псевдо-3D скрижалей"
                >
                  <Box size={15} />
                  <span className="hide-sm">3D</span>
                </button>

                <button
                  type="button"
                  className={`icon-pill-btn hide-mobile-top ${!isEditMode ? 'active' : ''}`}
                  onClick={() => {
                    sound.playUiTick();
                    setIsEditMode((v) => !v);
                  }}
                  title={
                    isEditMode
                      ? 'Режим игры (скрыть сетку и кнопки редактирования)'
                      : 'Вернуться к редактированию'
                  }
                >
                  {isEditMode ? <Eye size={15} /> : <Edit3 size={15} />}
                  <span className="hide-sm">{isEditMode ? 'Игра' : 'Редактор'}</span>
                </button>

                <button
                  type="button"
                  className="icon-pill-btn btn-add-art-toolbar hide-mobile-top"
                  onClick={handleAddArtQuick}
                  title="Добавить или выбрать арт / гравюру в пустую ячейку"
                >
                  <ImagePlus size={15} />
                  <span className="hide-sm">+ Арт</span>
                </button>

                <button
                  type="button"
                  className="btn-seal-magic hide-mobile-top"
                  onClick={handleSealScreen}
                  title="Автоматически заполнить ВСЕ пустые ячейки уникальными артами и рунами без повторов"
                >
                  <Sparkles size={15} />
                  <span>{activeTemplate?.sealed ? 'Перемешать арты' : 'Заполнить артами'}</span>
                </button>
              </>
            )}

            {/* Theme & Surface Style Popover (consolidated so the top bar stays clean) */}
            <div className="theme-picker-wrap">
              <button
                type="button"
                className="icon-pill-btn"
                onClick={() => setThemeMenuOpen((v) => !v)}
                title="Цветовая схема и стиль блоков"
              >
                <Palette size={15} />
                <span className="hide-md">Стиль</span>
                <span
                  className="theme-dot"
                  style={{ background: theme.accent }}
                />
              </button>

              {themeMenuOpen && (
                <div className="theme-dropdown" onMouseLeave={() => setThemeMenuOpen(false)}>
                  {mode === 'digital' && (
                    <div className="theme-dropdown-surface">
                      <div className="theme-dropdown-title">Стиль блоков</div>
                      <div className="surface-mini-row surface-mini-grid">
                        {(
                          [
                            ['hearthstone', 'Скрижали'],
                            ['tablet-3d', 'Псевдо-3D'],
                            ['minimal', 'Минимал'],
                            ['parchment', 'Пергамент'],
                          ] as Array<[DigitalSurfaceStyle, string]>
                        ).map(([styleId, label]) => (
                          <button
                            key={styleId}
                            type="button"
                            className={activeTemplate?.surfaceStyle === styleId ? 'active' : ''}
                            onClick={() => {
                              sound.playUiTick();
                              updateActiveTemplate((tpl) => ({ ...tpl, surfaceStyle: styleId }));
                            }}
                          >
                            {label}
                          </button>
                        ))}
                      </div>
                    </div>
                  )}

                  <div className="theme-dropdown-title">Цветовая гамма</div>
                  {(Object.keys(COLOR_THEMES) as ColorThemeId[]).map((tid) => {
                    const t = COLOR_THEMES[tid];
                    return (
                      <button
                        key={tid}
                        type="button"
                        className={`theme-opt ${activeTemplate?.themeId === tid ? 'active' : ''}`}
                        onClick={() => {
                          sound.playUiTick();
                          updateActiveTemplate((tpl) => ({ ...tpl, themeId: tid }));
                          setThemeMenuOpen(false);
                        }}
                      >
                        <span
                          className="theme-swatch"
                          style={{
                            background: `linear-gradient(135deg, ${t.accent} 50%, ${t.headingColor} 50%)`,
                          }}
                        />
                        <div className="theme-opt-info">
                          <strong>{t.name}</strong>
                          <small>{t.description}</small>
                        </div>
                      </button>
                    );
                  })}
                </div>
              )}
            </div>

            <button
              type="button"
              className="icon-pill-btn"
              onClick={() => setSoundEnabled((v) => !v)}
              title={soundEnabled ? 'Выключить звуки камня и свитков' : 'Включить звуки'}
            >
              {soundEnabled ? <Volume2 size={15} /> : <VolumeX size={15} />}
            </button>
          </div>
        </header>

        {/* ================= COMPACT TEMPLATES TAB STRIP (UNLIMITED TEMPLATES) ================= */}
        <div className="templates-bar no-print">
          <div className="templates-left-wrap">
            <span
              className="tpl-badge"
              title={`Шаблонов в этом режиме: ${modeTemplates.length} (без ограничений)`}
            >
              <Layers size={12} />
              {modeTemplates.length}
            </span>

            <div className="templates-tabs">
              {modeTemplates.map((tpl) => {
                const isActive = tpl.id === activeTemplate?.id;
                return (
                  <div
                    key={tpl.id}
                    className={`tpl-tab ${isActive ? 'active' : ''}`}
                    onClick={() => {
                      sound.playUiTick();
                      setActiveTemplateIdByMode((prev) => ({ ...prev, [mode]: tpl.id }));
                    }}
                    title={tpl.name}
                  >
                    <span
                      className="tpl-tab-name"
                      onDoubleClick={(e) => {
                        e.stopPropagation();
                        handleRenameTemplate();
                      }}
                    >
                      {tpl.name}
                    </span>
                    {modeTemplates.length > 1 && (
                      <button
                        type="button"
                        className="tpl-del"
                        onClick={(e) => {
                          e.stopPropagation();
                          handleDeleteTemplate(tpl.id);
                        }}
                        title="Удалить шаблон"
                      >
                        <Trash2 size={11} />
                      </button>
                    )}
                  </div>
                );
              })}
            </div>

            <button
              type="button"
              className="tpl-add-btn"
              onClick={handleCreateTemplate}
              title="Создать новый шаблон"
            >
              <Plus size={13} />
            </button>
          </div>

          <div className="templates-utils">
            {mode === 'digital' && !useMobileStack && (
              <div
                className="print-zoom-group digital-zoom-group"
                title="Масштаб электронной ширмы (или Ctrl + колёсико мыши)"
              >
                <button
                  type="button"
                  className="zoom-btn"
                  onClick={() => adjustDigitalZoom(-0.1)}
                  title="Уменьшить масштаб"
                >
                  <ZoomOut size={13} />
                </button>
                <button
                  type="button"
                  className={`zoom-val-btn ${digitalZoomMode === 'fit' ? 'active' : ''}`}
                  onClick={() => setDigitalZoomMode('fit')}
                  title="Вписать всю ширму в экран (Авто)"
                >
                  {digitalZoomPercent}%
                </button>
                <button
                  type="button"
                  className="zoom-btn"
                  onClick={() => adjustDigitalZoom(0.1)}
                  title="Увеличить масштаб"
                >
                  <ZoomIn size={13} />
                </button>
                <button
                  type="button"
                  className={`zoom-btn ${digitalZoomMode === 'fit' ? 'active' : ''}`}
                  onClick={() => {
                    sound.playUiTick();
                    setDigitalZoomMode('fit');
                  }}
                  title="Подогнать под размер экрана"
                >
                  <Maximize size={12} />
                </button>
              </div>
            )}

            <div
              className={`occupancy-pill ${
                occupancy.freeCells === 0
                  ? 'is-full'
                  : occupancy.percent >= 80
                    ? 'is-near-full'
                    : ''
              }`}
              title={`На текущей странице размещено блоков: ${occupancy.blockCount}. Занято ${occupancy.usedCells} из ${occupancy.totalCells} ячеек сетки.`}
            >
              <span><strong>{occupancy.blockCount}</strong> бл.</span>
              <span className="occ-sep">·</span>
              <span>
                <strong>{occupancy.usedCells}/{occupancy.totalCells}</strong> яч.
              </span>
            </div>

            <button
              type="button"
              className="tpl-util-btn tpl-undo-btn"
              onClick={handleUndo}
              disabled={undoStack.length === 0}
              title={
                undoStack.length > 0
                  ? 'Отменить последнее изменение (Ctrl+Z)'
                  : 'Нет действий для отмены'
              }
              aria-label="Отменить"
            >
              <Undo2 size={14} />
            </button>

            <div className="tpl-menu-wrap">
              <button
                type="button"
                className="tpl-util-btn"
                onClick={() => setTplMenuOpen((v) => !v)}
                title="Действия с шаблоном (переименовать, экспорт, импорт)"
              >
                <MoreHorizontal size={15} />
              </button>

              {tplMenuOpen && (
                <div className="tpl-menu-dropdown" onMouseLeave={() => setTplMenuOpen(false)}>
                  <button
                    type="button"
                    onClick={() => {
                      setTplMenuOpen(false);
                      handleRenameTemplate();
                    }}
                  >
                    <Edit3 size={13} /> Переименовать шаблон
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setTplMenuOpen(false);
                      if (activeTemplate) {
                        exportTemplateBundle(activeTemplate, customRules, userImages);
                      }
                    }}
                  >
                    <Download size={13} /> Экспорт набора (JSON)
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setTplMenuOpen(false);
                      importInputRef.current?.click();
                    }}
                  >
                    <Upload size={13} /> Импорт набора (JSON)
                  </button>
                  {mode === 'print' && (
                    <button
                      type="button"
                      onClick={() => {
                        setTplMenuOpen(false);
                        handleRestore4RefSheets();
                      }}
                    >
                      <Layers size={13} /> Загрузить 4 листа 5e24
                    </button>
                  )}
                </div>
              )}
            </div>

            <input
              ref={importInputRef}
              type="file"
              accept="application/json"
              style={{ display: 'none' }}
              onChange={handleImportJson}
            />
          </div>
        </div>

        {/* ================= MAIN WORKSPACE ================= */}
        <div className="workspace-body">
          <div className="no-print">
            <RuleLibraryDrawer
              rules={allRules}
              placedRuleCounts={placedRuleCounts}
              occupancy={occupancy}
              isOpen={isLibraryOpen}
              onClose={() => setIsLibraryOpen(false)}
              onAddRule={(r) => handleAddRule(r)}
              onDragStartRule={handleDragStartLibraryRule}
              onOpenCustomModal={() => {
                setEditingCustomRule(null);
                setIsCustomModalOpen(true);
              }}
              onOpenNpcModal={() => {
                setEditingNpcRule(null);
                setIsNpcModalOpen(true);
              }}
              onUploadImageBlock={handleUploadImageBlock}
              onEditCustomRule={handleOpenEditRule}
              onDeleteCustomRule={handleDeleteCustomRule}
            />
          </div>

          <main className="canvas-stage">
            {mode === 'digital' && activeTemplate && useMobileStack ? (
              <div className={`mobile-deck-scroller bg-${activeTemplate.surfaceStyle}`}>
                <div className={`mobile-cards-deck style-${activeTemplate.surfaceStyle}`}>
                  {activeTemplate.blocks.length === 0 ? (
                    <div className="empty-board-prompt mobile-empty-prompt">
                      <Sparkles size={26} />
                      <h3>Пустая ширма готова</h3>
                      <p>
                        Нажмите <strong>«Правила»</strong> внизу, чтобы добавить таблицы 5e24,
                        свои заметки или карту.
                      </p>
                      <button
                        type="button"
                        className="btn-primary"
                        onClick={() => setIsLibraryOpen(true)}
                      >
                        Открыть библиотеку правил
                      </button>
                    </div>
                  ) : (
                    activeTemplate.blocks.map((block, bIdx) => {
                      const rule = rulesById[block.ruleId];
                      if (!rule) return null;
                      return (
                        <ScreenCard
                          key={block.instanceId}
                          block={block}
                          rule={rule}
                          allRules={allRules}
                          userImagesById={userImagesById}
                          cols={activeTemplate.cols}
                          rows={activeTemplate.rows}
                          surfaceStyle={activeTemplate.surfaceStyle}
                          isEditMode={isEditMode}
                          isMobileStack
                          canMoveUp={bIdx > 0}
                          canMoveDown={bIdx < activeTemplate.blocks.length - 1}
                          onMoveOrder={handleMoveMobileBlockOrder}
                          onUpdate={handleUpdateBlock}
                          onResizeBlock={handleResizeBlock}
                          onEditRule={handleOpenEditRule}
                          onRemove={handleRemoveBlock}
                          onStartDrag={(id, e) => startPointerOp('drag', id, e)}
                          onStartResize={(id, dir, e) => startPointerOp('resize', id, e, dir)}
                        />
                      );
                    })
                  )}

                  {/* Decorative Arts / Runes strip at the bottom of the mobile deck */}
                  {activeTemplate.fillers.length > 0 && (
                    <div className="mobile-art-gallery-strip">
                      {activeTemplate.fillers.map((filler) => (
                        <div key={filler.id} className="mobile-art-slot">
                          <RuneArt
                            filler={filler}
                            mode={
                              activeTemplate.surfaceStyle === 'parchment'
                                ? 'parchment'
                                : activeTemplate.surfaceStyle === 'minimal'
                                  ? 'minimal'
                                  : 'stone'
                            }
                            userImagesById={userImagesById}
                            onPickArt={handlePickFillerArt}
                          />
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            ) : mode === 'digital' && activeTemplate ? (
              <div
                ref={digitalScrollerRef}
                className={`digital-board-scroller bg-${activeTemplate.surfaceStyle}`}
                onWheel={handleDigitalWheelZoom}
              >
                <div
                  className="digital-board-stage"
                  style={{
                    width: renderedBoardW,
                    height: renderedBoardH,
                    zoom: isNativeFullFit ? undefined : effectiveDigitalZoom,
                  }}
                >
                  <div
                    ref={gridRef}
                    className={`digital-grid ${isEditMode ? 'edit-mode' : 'play-mode'} style-${activeTemplate.surfaceStyle} ${
                      activeTemplate.blocks.some((b) => (b.scrollExpanded ?? 0) > 0)
                        ? 'has-unrolled-scroll'
                        : ''
                    }`}
                    style={{
                      width: '100%',
                      height: '100%',
                      gridTemplateColumns: `repeat(${activeTemplate.cols}, minmax(0, 1fr))`,
                      gridTemplateRows: `repeat(${activeTemplate.rows}, minmax(0, 1fr))`,
                    }}
                    onDragOver={(e) => e.preventDefault()}
                    onDrop={handleDropLibraryRule}
                  >
                    {/* Clickable empty cells in edit mode so users can add art directly! */}
                    {isEditMode && (
                      <div
                        className="grid-guides-layer"
                        style={{
                          gridTemplateColumns: `repeat(${activeTemplate.cols}, minmax(0, 1fr))`,
                          gridTemplateRows: `repeat(${activeTemplate.rows}, minmax(0, 1fr))`,
                        }}
                      >
                      {Array.from({ length: activeTemplate.cols * activeTemplate.rows }).map(
                        (_, idx) => {
                          const cx = idx % activeTemplate.cols;
                          const cy = Math.floor(idx / activeTemplate.cols);
                          return (
                            <button
                              key={`cell-${idx}`}
                              type="button"
                              className="grid-guide-cell clickable-empty-cell"
                              onClick={() => handleAddArtAtCell(cx, cy)}
                              title="Нажмите, чтобы добавить арт или руну в эту пустую ячейку"
                            >
                              <span className="empty-cell-art-cue">
                                <ImagePlus size={15} /> + Арт
                              </span>
                            </button>
                          );
                        },
                      )}
                    </div>
                  )}

                  {/* Drag / resize snap preview */}
                  {dragGhost && (
                    <div
                      className={`grid-drag-ghost ${dragGhost.invalid ? 'is-invalid' : ''}`}
                      style={{
                        gridColumn: `${dragGhost.x + 1} / span ${dragGhost.w}`,
                        gridRow: `${dragGhost.y + 1} / span ${dragGhost.h}`,
                      }}
                    >
                      <span>
                        {dragGhost.invalid ? 'Занято!' : `${dragGhost.w}×${dragGhost.h}`}
                      </span>
                    </div>
                  )}

                  {/* Manifested Runes / Stone Bas-Reliefs in empty cells */}
                  {activeTemplate.fillers.map((filler) => (
                    <RuneArt
                      key={filler.id}
                      filler={filler}
                      mode={
                        activeTemplate.surfaceStyle === 'parchment'
                          ? 'parchment'
                          : activeTemplate.surfaceStyle === 'minimal'
                            ? 'minimal'
                            : 'stone'
                      }
                      userImagesById={userImagesById}
                      onPickArt={handlePickFillerArt}
                    />
                  ))}

                  {/* Placed Stone Tablet / Scroll Rule Cards */}
                  {activeTemplate.blocks.map((block) => {
                    const rule = rulesById[block.ruleId];
                    if (!rule) return null;
                    return (
                      <ScreenCard
                        key={block.instanceId}
                        block={block}
                        rule={rule}
                        allRules={allRules}
                        userImagesById={userImagesById}
                        cols={activeTemplate.cols}
                        rows={activeTemplate.rows}
                        surfaceStyle={activeTemplate.surfaceStyle}
                        isEditMode={isEditMode}
                        onUpdate={handleUpdateBlock}
                        onResizeBlock={handleResizeBlock}
                        onEditRule={handleOpenEditRule}
                        onRemove={handleRemoveBlock}
                        onStartDrag={(id, e) => startPointerOp('drag', id, e)}
                        onStartResize={(id, dir, e) => startPointerOp('resize', id, e, dir)}
                        isDragging={dragGhost?.instanceId === block.instanceId}
                      />
                    );
                  })}

                  {/* Empty canvas prompt if no blocks placed */}
                  {activeTemplate.blocks.length === 0 && (
                    <div className="empty-board-prompt">
                      <Sparkles size={28} />
                      <h3>Пустая ширма готова к сборке</h3>
                      <p>
                        Перетащите правила из левой библиотеки или нажмите <strong>+</strong>,
                        затем нажмите <strong>«Создать ширму»</strong>, чтобы проявить руны в
                        пустых ячейках.
                      </p>
                      <button
                        type="button"
                        className="btn-primary"
                        onClick={() => setIsLibraryOpen(true)}
                      >
                        Открыть библиотеку правил
                      </button>
                    </div>
                  )}
                  </div>
                </div>
              </div>
            ) : (
              activeTemplate && (
                <PrintSheetView
                  template={activeTemplate}
                  rulesById={rulesById}
                  userImagesById={userImagesById}
                  onChangeFormat={handleChangePrintFormat}
                  onTidyLayout={handleTidyPrintLayout}
                  onResizeBlock={handleResizeBlock}
                  onRemoveBlock={handleRemoveBlock}
                  onSealScreen={handleSealScreen}
                  onAddArtQuick={handleAddArtQuick}
                  onAddArtAtCell={handleAddArtAtCell}
                  onPickFillerArt={handlePickFillerArt}
                  onStartDrag={(id, e) => startPointerOp('drag', id, e)}
                  onStartResize={(id, dir, e) => startPointerOp('resize', id, e, dir)}
                  dragGhost={dragGhost}
                  gridRef={gridRef}
                  onDropLibraryRule={handleDropLibraryRule}
                />
              )
            )}
          </main>
        </div>

        {/* Custom Block / Table Modal */}
        <CustomBlockModal
          isOpen={isCustomModalOpen}
          editingRule={editingCustomRule}
          userImagesById={userImagesById}
          onClose={() => {
            setIsCustomModalOpen(false);
            setEditingCustomRule(null);
          }}
          onSave={handleSaveCustomRule}
        />

        {/* Quick NPC Statblock Modal */}
        <NpcBlockModal
          isOpen={isNpcModalOpen}
          editingRule={editingNpcRule}
          onClose={() => {
            setIsNpcModalOpen(false);
            setEditingNpcRule(null);
          }}
          onSave={handleSaveCustomRule}
        />

        {/* Styled Prompt / Confirm Dialog Modal */}
        <ConfirmDialogModal
          dialog={dialogRequest}
          onClose={() => setDialogRequest(null)}
        />

        {/* Visual Art & Rune Picker Modal */}
        <ArtPickerModal
          filler={activePickingFiller}
          cols={activeTemplate?.cols ?? 6}
          rows={activeTemplate?.rows ?? 4}
          blocks={activeTemplate?.blocks ?? []}
          allFillers={activeTemplate?.fillers ?? []}
          userImages={userImages}
          isDigitalMode={mode === 'digital'}
          onClose={() => setPickingFillerId(null)}
          onSelect={handleUpdateFiller}
          onUploadImage={handleUploadUserImage}
          onDeleteUserImage={handleDeleteUserImage}
          onRemoveFiller={handleRemoveFiller}
        />

        {/* Mobile Bottom Thumb Navigation Bar (only on phones/narrow tablets <= 768px) */}
        <nav className="mobile-bottom-bar no-print" aria-label="Быстрые действия">
          <button
            type="button"
            className={`mob-nav-btn ${isLibraryOpen ? 'active' : ''}`}
            onClick={() => {
              sound.playUiTick();
              setIsLibraryOpen((v) => !v);
            }}
          >
            <BookOpen size={18} />
            <span>Правила</span>
          </button>

          <button
            type="button"
            className="mob-nav-btn"
            onClick={handleAddArtQuick}
          >
            <ImagePlus size={18} />
            <span>+ Арт</span>
          </button>

          <button
            type="button"
            className="mob-nav-btn accent"
            onClick={handleSealScreen}
          >
            <Sparkles size={18} />
            <span>{activeTemplate?.sealed ? 'Арты ↻' : 'Арты'}</span>
          </button>

          {mode === 'digital' ? (
            <>
              <button
                type="button"
                className={`mob-nav-btn ${mobileLayout === 'grid' ? 'active' : ''}`}
                onClick={() => {
                  sound.playUiTick();
                  setMobileLayout((prev) => (prev === 'stack' ? 'grid' : 'stack'));
                }}
                title="Переключить между мобильной лентой и сеткой 6×4"
              >
                {mobileLayout === 'stack' ? <LayoutGrid size={18} /> : <LayoutList size={18} />}
                <span>{mobileLayout === 'stack' ? 'Сетка' : 'Лента'}</span>
              </button>

              <button
                type="button"
                className={`mob-nav-btn ${!isEditMode ? 'active' : ''}`}
                onClick={() => {
                  sound.playUiTick();
                  setIsEditMode((v) => !v);
                }}
              >
                {isEditMode ? <Eye size={18} /> : <Edit3 size={18} />}
                <span>{isEditMode ? 'Игра' : 'Ред.'}</span>
              </button>
            </>
          ) : (
            <button
              type="button"
              className="mob-nav-btn"
              onClick={handleTidyPrintLayout}
            >
              <LayoutGrid size={18} />
              <span>Ровно</span>
            </button>
          )}
        </nav>

        {/* Floating Support & Feedback Dock (desktop only; on mobile moved to Library drawer footer) */}
        <div className="community-dock no-print">
          <a
            href="https://t.me/AlvetorChat"
            target="_blank"
            rel="noopener noreferrer"
            onClick={(e) => handleExternalLinkClick(e, 'https://t.me/AlvetorChat')}
            className="community-btn community-bug"
            title="Сообщить об ошибке или предложить идею в Telegram-чате"
          >
            <Bug size={14} />
            <span className="hide-sm">Нашёл ошибку / Что-то поломалось</span>
            <span className="show-sm-inline">Ошибка?</span>
          </a>
          <a
            href="https://boosty.to/alvetor"
            target="_blank"
            rel="noopener noreferrer"
            onClick={(e) => handleExternalLinkClick(e, 'https://boosty.to/alvetor')}
            className="community-btn community-boosty"
            title="Поддержать развитие Скрижали Мастера на Boosty"
          >
            <Heart size={14} />
            <span>Поддержать</span>
          </a>
        </div>

        {/* Floating Toast */}
        {toast && <div className="toast-banner no-print">{toast}</div>}
      </div>
    </GlossaryProvider>
  );
};

export default App;
