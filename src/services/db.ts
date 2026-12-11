import {
  StoredFrame,
  StudioSettings,
  StudyProject,
  StudyScene,
  StudyShot,
} from '../types/study';

const DB_NAME = 'frame_study_db';
const DB_VERSION = 1;

const STORES = {
  PROJECTS: 'projects',
  SCENES: 'scenes',
  SHOTS: 'shots',
  FRAMES: 'frames',
  SETTINGS: 'settings',
} as const;

export const DEFAULT_SETTINGS: StudioSettings = {
  fps: 24,
  captureFormat: 'image/png',
  jpegQuality: 0.92,
  defaultPlaybackSpeed: 1,
  autoPauseOnCapture: false,
};

function openDB(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORES.PROJECTS)) {
        db.createObjectStore(STORES.PROJECTS, { keyPath: 'id' });
      }
      if (!db.objectStoreNames.contains(STORES.SCENES)) {
        const sceneStore = db.createObjectStore(STORES.SCENES, { keyPath: 'id' });
        sceneStore.createIndex('projectId', 'projectId', { unique: false });
      }
      if (!db.objectStoreNames.contains(STORES.SHOTS)) {
        const shotStore = db.createObjectStore(STORES.SHOTS, { keyPath: 'id' });
        shotStore.createIndex('projectId', 'projectId', { unique: false });
      }
      if (!db.objectStoreNames.contains(STORES.FRAMES)) {
        const frameStore = db.createObjectStore(STORES.FRAMES, { keyPath: 'id' });
        frameStore.createIndex('projectId', 'projectId', { unique: false });
      }
      if (!db.objectStoreNames.contains(STORES.SETTINGS)) {
        db.createObjectStore(STORES.SETTINGS, { keyPath: 'key' });
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error || new Error('Failed to open IndexedDB'));
  });
}

function reqToPromise<T>(req: IDBRequest<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error || new Error('IndexedDB request failed'));
  });
}

function txDone(tx: IDBTransaction): Promise<void> {
  return new Promise((resolve, reject) => {
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error || new Error('IndexedDB transaction failed'));
    tx.onabort = () => reject(tx.error || new Error('IndexedDB transaction aborted'));
  });
}

export async function getAllProjects(): Promise<StudyProject[]> {
  const db = await openDB();
  const tx = db.transaction(STORES.PROJECTS, 'readonly');
  const items = await reqToPromise(tx.objectStore(STORES.PROJECTS).getAll() as IDBRequest<StudyProject[]>);
  db.close();
  return items.sort((a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime());
}

export async function saveProject(project: StudyProject): Promise<void> {
  const db = await openDB();
  const tx = db.transaction(STORES.PROJECTS, 'readwrite');
  tx.objectStore(STORES.PROJECTS).put(project);
  await txDone(tx);
  db.close();
}

export async function getProjectScenes(projectId: string): Promise<StudyScene[]> {
  const db = await openDB();
  const tx = db.transaction(STORES.SCENES, 'readonly');
  const idx = tx.objectStore(STORES.SCENES).index('projectId');
  const items = await reqToPromise(idx.getAll(projectId) as IDBRequest<StudyScene[]>);
  db.close();
  return items.sort((a, b) => a.order - b.order);
}

export async function saveScene(scene: StudyScene): Promise<void> {
  const db = await openDB();
  const tx = db.transaction(STORES.SCENES, 'readwrite');
  tx.objectStore(STORES.SCENES).put(scene);
  await txDone(tx);
  db.close();
}

export async function deleteSceneRecord(sceneId: string): Promise<void> {
  const db = await openDB();
  const tx = db.transaction(STORES.SCENES, 'readwrite');
  tx.objectStore(STORES.SCENES).delete(sceneId);
  await txDone(tx);
  db.close();
}

export async function getAllShots(): Promise<StudyShot[]> {
  const db = await openDB();
  const tx = db.transaction(STORES.SHOTS, 'readonly');
  const items = await reqToPromise(tx.objectStore(STORES.SHOTS).getAll() as IDBRequest<StudyShot[]>);
  db.close();
  return items;
}

export async function getProjectShots(projectId: string): Promise<StudyShot[]> {
  const db = await openDB();
  const tx = db.transaction(STORES.SHOTS, 'readonly');
  const idx = tx.objectStore(STORES.SHOTS).index('projectId');
  const items = await reqToPromise(idx.getAll(projectId) as IDBRequest<StudyShot[]>);
  db.close();
  return items.sort((a, b) => {
    if (a.timestampSeconds !== b.timestampSeconds) {
      return a.timestampSeconds - b.timestampSeconds;
    }
    return a.order - b.order;
  });
}

export async function saveShot(shot: StudyShot): Promise<void> {
  const db = await openDB();
  const tx = db.transaction(STORES.SHOTS, 'readwrite');
  tx.objectStore(STORES.SHOTS).put(shot);
  await txDone(tx);
  db.close();
}

export async function saveShotsBatch(shots: StudyShot[]): Promise<void> {
  if (shots.length === 0) return;
  const db = await openDB();
  const tx = db.transaction(STORES.SHOTS, 'readwrite');
  const store = tx.objectStore(STORES.SHOTS);
  for (const s of shots) {
    store.put(s);
  }
  await txDone(tx);
  db.close();
}

export async function deleteShotRecord(shotId: string, frameId?: string): Promise<void> {
  const db = await openDB();
  const stores = frameId ? [STORES.SHOTS, STORES.FRAMES] : [STORES.SHOTS];
  const tx = db.transaction(stores, 'readwrite');
  tx.objectStore(STORES.SHOTS).delete(shotId);
  if (frameId) {
    tx.objectStore(STORES.FRAMES).delete(frameId);
  }
  await txDone(tx);
  db.close();
}

export async function saveFrame(frame: StoredFrame): Promise<void> {
  const db = await openDB();
  const tx = db.transaction(STORES.FRAMES, 'readwrite');
  tx.objectStore(STORES.FRAMES).put(frame);
  await txDone(tx);
  db.close();
}

export async function getFrame(frameId: string): Promise<StoredFrame | undefined> {
  const db = await openDB();
  const tx = db.transaction(STORES.FRAMES, 'readonly');
  const result = await reqToPromise(tx.objectStore(STORES.FRAMES).get(frameId) as IDBRequest<StoredFrame | undefined>);
  db.close();
  return result;
}

export async function getProjectFrames(projectId: string): Promise<StoredFrame[]> {
  const db = await openDB();
  const tx = db.transaction(STORES.FRAMES, 'readonly');
  const idx = tx.objectStore(STORES.FRAMES).index('projectId');
  const result = await reqToPromise(idx.getAll(projectId) as IDBRequest<StoredFrame[]>);
  db.close();
  return result;
}

export async function deleteProjectCascade(projectId: string): Promise<void> {
  const db = await openDB();
  const tx = db.transaction(
    [STORES.PROJECTS, STORES.SCENES, STORES.SHOTS, STORES.FRAMES],
    'readwrite'
  );

  tx.objectStore(STORES.PROJECTS).delete(projectId);

  const deleteByProject = async (storeName: string) => {
    const store = tx.objectStore(storeName);
    const idx = store.index('projectId');
    const keys = await reqToPromise(idx.getAllKeys(projectId));
    for (const key of keys) {
      store.delete(key);
    }
  };

  await Promise.all([
    deleteByProject(STORES.SCENES),
    deleteByProject(STORES.SHOTS),
    deleteByProject(STORES.FRAMES),
  ]);

  await txDone(tx);
  db.close();
}

export async function seedDatabaseData(
  projects: StudyProject[],
  scenes: StudyScene[],
  shots: StudyShot[]
): Promise<void> {
  const db = await openDB();
  const tx = db.transaction(
    [STORES.PROJECTS, STORES.SCENES, STORES.SHOTS],
    'readwrite'
  );
  const pStore = tx.objectStore(STORES.PROJECTS);
  const scStore = tx.objectStore(STORES.SCENES);
  const shStore = tx.objectStore(STORES.SHOTS);

  for (const p of projects) pStore.put(p);
  for (const sc of scenes) scStore.put(sc);
  for (const sh of shots) shStore.put(sh);

  await txDone(tx);
  db.close();
}

export async function getSettings(): Promise<StudioSettings> {
  const db = await openDB();
  const tx = db.transaction(STORES.SETTINGS, 'readonly');
  const row = await reqToPromise(
    tx.objectStore(STORES.SETTINGS).get('studio_settings') as IDBRequest<{ key: string; value: StudioSettings } | undefined>
  );
  db.close();
  return row?.value ? { ...DEFAULT_SETTINGS, ...row.value } : DEFAULT_SETTINGS;
}

export async function saveSettings(settings: StudioSettings): Promise<void> {
  const db = await openDB();
  const tx = db.transaction(STORES.SETTINGS, 'readwrite');
  tx.objectStore(STORES.SETTINGS).put({ key: 'studio_settings', value: settings });
  await txDone(tx);
  db.close();
}
