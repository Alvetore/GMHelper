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
  try {
    const db = await openMediaDb();
    return await new Promise((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readonly');
      const store = tx.objectStore(STORE_NAME);
      const req = store.getAll();
      req.onsuccess = () => {
        const list = (req.result as UserImageRecord[]) ?? [];
        list.sort((a, b) => b.createdAt - a.createdAt);
        resolve(list);
      };
      req.onerror = () => reject(req.error);
    });
  } catch {
    return [];
  }
}

export async function saveUserImageRecord(record: UserImageRecord): Promise<void> {
  const db = await openMediaDb();
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readwrite');
    tx.objectStore(STORE_NAME).put(record);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

export async function deleteUserImageRecord(id: string): Promise<void> {
  const db = await openMediaDb();
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readwrite');
    tx.objectStore(STORE_NAME).delete(id);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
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
  }>((resolve) => {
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
    img.onerror = () => resolve({ dataUrl: rawDataUrl, width: 800, height: 600 });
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

  await saveUserImageRecord(record);
  return record;
}
