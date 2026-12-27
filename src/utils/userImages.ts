import { UserImageRecord } from '../types';

const DB_NAME = 'gmhelper_media_db_v1';
const STORE_NAME = 'user_images';
const DB_VERSION = 1;

function openMediaDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') {
      reject(new Error('IndexedDB unavailable'));
      return;
    }
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME, { keyPath: 'id' });
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

export async function loadAllUserImages(): Promise<UserImageRecord[]> {
  const db = await openMediaDb();
  try {
    return await new Promise<UserImageRecord[]>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readonly');
      const req = tx.objectStore(STORE_NAME).getAll();
      tx.oncomplete = () => resolve(req.result.sort((a, b) => b.createdAt - a.createdAt));
      tx.onabort = () => reject(tx.error);
    });
  } finally {
    db.close();
  }
}

async function changeImages(update: (store: IDBObjectStore) => void) {
  const db = await openMediaDb();
  try {
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      tx.oncomplete = () => resolve();
      tx.onabort = () => reject(tx.error);
      try {
        update(tx.objectStore(STORE_NAME));
      } catch (error) {
        tx.abort();
        reject(error);
      }
    });
  } finally {
    db.close();
  }
}

export function addUserImages(records: UserImageRecord[]) {
  // A collision, including one caused by another tab, aborts the whole batch.
  return changeImages(store => records.forEach(record => store.add(record)));
}

export function deleteUserImages(ids: string[]) {
  return changeImages(store => ids.forEach(id => store.delete(id)));
}

/**
 * Reads an uploaded image File, optionally scales very huge photos down to max 2048px
 * while preserving crisp detail for D&D maps, and persists it in IndexedDB.
 */
export async function importUserImageFile(file: File): Promise<UserImageRecord> {
  const rawDataUrl = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(reader.error ?? new Error('Read failed'));
    reader.readAsDataURL(file);
  });

  // Measure and optimize oversized images (> 2048px) so maps stay crisp & fast offline
  const { dataUrl, width, height } = await new Promise<{
    dataUrl: string;
    width: number;
    height: number;
  }>((resolve, reject) => {
    const img = new Image();
    img.onload = () => {
      const maxDim = 2048;
      let targetW = img.naturalWidth || 800;
      let targetH = img.naturalHeight || 600;

      if (targetW <= maxDim && targetH <= maxDim && file.size <= 2_500_000) {
        resolve({ dataUrl: rawDataUrl, width: targetW, height: targetH });
        return;
      }

      const scale = Math.min(1, maxDim / Math.max(targetW, targetH));
      targetW = Math.max(1, Math.round(targetW * scale));
      targetH = Math.max(1, Math.round(targetH * scale));

      const canvas = document.createElement('canvas');
      canvas.width = targetW;
      canvas.height = targetH;
      const ctx = canvas.getContext('2d');
      if (!ctx) {
        resolve({ dataUrl: rawDataUrl, width: targetW, height: targetH });
        return;
      }
      ctx.drawImage(img, 0, 0, targetW, targetH);
      const isPng = file.type === 'image/png' || file.type === 'image/webp';
      const out = isPng
        ? canvas.toDataURL('image/webp', 0.9)
        : canvas.toDataURL('image/jpeg', 0.88);
      resolve({ dataUrl: out, width: targetW, height: targetH });
    };
    img.onerror = () => reject(new Error('Файл не является изображением'));
    img.src = rawDataUrl;
  });

  const cleanName = file.name.replace(/\.[^.]+$/, '').trim() || 'Моя картинка';
  const record: UserImageRecord = {
    id: `uimg-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    name: cleanName,
    dataUrl,
    width,
    height,
    createdAt: Date.now(),
  };

  await addUserImages([record]);
  return record;
}
