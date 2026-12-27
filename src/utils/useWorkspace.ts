import { useCallback, useRef, useState } from 'react';
import { assertStorageCurrent, loadWorkspace, saveWorkspace, Workspace } from './storage';
import { usesImage } from './backup';

interface HistoryEntry {
  before: Workspace;
  noteKey?: string;
}

export function useWorkspace() {
  const [initial] = useState(loadWorkspace);
  const [workspace, setWorkspace] = useState(initial.workspace);
  const latest = useRef(workspace);
  const saved = useRef(initial.raw);
  const [damaged, setDamaged] = useState(initial.damaged);
  const [saveError, setSaveError] = useState('');
  const [future, setFuture] = useState<Workspace[]>([]);
  const [history, setHistory] = useState<HistoryEntry[]>([]);

  const persist = useCallback((next: Workspace) => {
    try {
      if (!saved.current) throw new Error('Хранилище недоступно.');
      saved.current = saveWorkspace(next, saved.current);
      setSaveError('');
      return true;
    } catch (error) {
      setSaveError(error instanceof Error && error.name === 'Error'
        ? error.message
        : 'Не удалось сохранить изменения. Проверьте свободное место и скачайте копию.');
      return false;
    }
  }, []);

  // All user edits, including edits to the library, share one chronological history.
  // Only transient views (flip/scroll) bypass it. A continuous note edit is one step.
  const change = useCallback((
    update: (prev: Workspace) => Workspace,
    options: { viewOnly?: boolean; noteKey?: string; requireSave?: boolean } = {},
  ) => {
    const before = latest.current;
    const next = update(before);
    if (before === next) return false;
    const persisted = !damaged && persist(next);
    if (options.requireSave && !persisted) return false;
    if (!options.viewOnly) {
      setFuture([]);
      setHistory(stack => options.noteKey && stack.at(-1)?.noteKey === options.noteKey
        ? stack
        : [...stack.slice(-24), { before, noteKey: options.noteKey }]);
    }
    latest.current = next;
    setWorkspace(next);
    return true;
  }, [damaged, persist]);

  const undo = useCallback(() => {
    const entry = history.at(-1);
    if (!entry) return;
    const current = latest.current;
    setFuture(stack => [...stack, current]);
    change(() => entry.before, { viewOnly: true });
    setHistory(stack => stack.slice(0, -1));
  }, [history, change]);

  const redo = useCallback(() => {
    const next = future.at(-1);
    if (!next) return;
    const before = latest.current;
    change(() => next, { viewOnly: true });
    setHistory(stack => [...stack, { before }]);
    setFuture(stack => stack.slice(0, -1));
  }, [future, change]);

  const resumeSaving = () => {
    if (persist(latest.current)) setDamaged(false);
  };

  const checkImageDeletion = (imageId: string) => {
    if (damaged || saveError) throw new Error('Сначала завершите восстановление и сохраните данные.');
    assertStorageCurrent(saved.current);
    if (usesImage(latest.current, imageId)) {
      throw new Error('Картинка используется. Сначала уберите её из артов и блоков библиотеки.');
    }
  };

  const forgetImage = (imageId: string) => {
    setFuture([]);
    // Deleting an unreferenced file invalidates older undo states that still need it.
    setHistory(stack => {
      for (let i = stack.length - 1; i >= 0; i--) {
        if (usesImage(stack[i].before, imageId)) return stack.slice(i + 1);
      }
      return stack;
    });
  };

  return {
    workspace, latest, change, undo, redo, canUndo: history.length > 0, canRedo: future.length > 0,
    damaged, saveError, resumeSaving, checkImageDeletion, forgetImage,
  };
}
