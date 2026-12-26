// Banco de dados LOCAL do NutriRumin Pro V2.
//
// Todas as informações inseridas (animais, alimentos, lotes e dietas) são
// gravadas primeiro neste banco local (IndexedDB, dentro do próprio aparelho),
// funcionando offline e sobrevivendo ao fechamento do app. Se o usuário estiver
// logado com Google, o mesmo registro também é sincronizado com o Firestore
// (users/{uid}/{colecao}/{id}), sem quebrar o comportamento anterior.

import { auth, db } from './firebase';
import { collection, doc, setDoc, deleteDoc, onSnapshot } from 'firebase/firestore';

export type LocalCollection = 'animals' | 'foods' | 'lotes' | 'diets';

const DB_NAME = 'nutrirumin-local-v1';
const STORE = 'records';
const LS_PREFIX = 'nutrirumin-local:';
export const LOCAL_MODE_KEY = 'nutrirumin:localMode';

type Listener = (docs: any[]) => void;
const listeners = new Map<LocalCollection, Set<Listener>>();

function sanitize<T>(value: T): T {
  if (Array.isArray(value)) return value.map(sanitize) as T;
  if (value && typeof value === 'object') {
    const out: any = {};
    for (const [k, v] of Object.entries(value as any)) {
      if (v !== undefined) out[k] = sanitize(v);
    }
    return out;
  }
  return value;
}

function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, 1);
    req.onupgradeneeded = () => {
      const idb = req.result;
      if (!idb.objectStoreNames.contains(STORE)) {
        const store = idb.createObjectStore(STORE, { keyPath: 'key' });
        store.createIndex('collection', 'collection', { unique: false });
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

async function idbAll(coll: LocalCollection): Promise<any[]> {
  const idb = await openDb();
  return new Promise((resolve, reject) => {
    const tx = idb.transaction(STORE, 'readonly');
    const idx = tx.objectStore(STORE).index('collection');
    const req = idx.getAll(coll);
    req.onsuccess = () => resolve((req.result || []).map((r: any) => r.data));
    req.onerror = () => reject(req.error);
  });
}

async function idbPut(coll: LocalCollection, id: string, data: any): Promise<void> {
  const idb = await openDb();
  return new Promise((resolve, reject) => {
    const tx = idb.transaction(STORE, 'readwrite');
    tx.objectStore(STORE).put({ key: `${coll}:${id}`, collection: coll, id, data });
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

async function idbDelete(coll: LocalCollection, id: string): Promise<void> {
  const idb = await openDb();
  return new Promise((resolve, reject) => {
    const tx = idb.transaction(STORE, 'readwrite');
    tx.objectStore(STORE).delete(`${coll}:${id}`);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

// Fallback para ambientes sem IndexedDB (não é o caso do APK/WebView).
function lsAll(coll: LocalCollection): any[] {
  try {
    return JSON.parse(localStorage.getItem(LS_PREFIX + coll) || '[]');
  } catch {
    return [];
  }
}
function lsWrite(coll: LocalCollection, docs: any[]) {
  try {
    localStorage.setItem(LS_PREFIX + coll, JSON.stringify(docs));
  } catch (e) {
    console.warn('Banco local (fallback) cheio/indisponível:', e);
  }
}

const hasIdb = typeof indexedDB !== 'undefined';

export async function localList(coll: LocalCollection): Promise<any[]> {
  if (!hasIdb) return lsAll(coll);
  try {
    return await idbAll(coll);
  } catch {
    return lsAll(coll);
  }
}

async function notify(coll: LocalCollection) {
  const set = listeners.get(coll);
  if (!set || set.size === 0) return;
  const docs = await localList(coll);
  set.forEach((cb) => {
    try { cb(docs); } catch (e) { console.error(e); }
  });
}

export async function localPut(coll: LocalCollection, id: string, data: any): Promise<void> {
  const clean = sanitize({ ...data, id });
  if (hasIdb) {
    try {
      await idbPut(coll, id, clean);
    } catch {
      const docs = lsAll(coll).filter((d) => d.id !== id);
      docs.push(clean);
      lsWrite(coll, docs);
    }
  } else {
    const docs = lsAll(coll).filter((d) => d.id !== id);
    docs.push(clean);
    lsWrite(coll, docs);
  }
  await notify(coll);
}

export async function localDelete(coll: LocalCollection, id: string): Promise<void> {
  if (hasIdb) {
    try { await idbDelete(coll, id); } catch { /* segue para o fallback */ }
  }
  lsWrite(coll, lsAll(coll).filter((d) => d.id !== id));
  await notify(coll);
}

/** Grava no banco local e, se houver login Google, sincroniza com o Firestore. */
export async function saveRecord(coll: LocalCollection, id: string, data: any): Promise<void> {
  const clean = sanitize({ ...data, id });
  await localPut(coll, id, clean);
  const user = auth.currentUser;
  if (user) {
    try {
      await setDoc(doc(db, 'users', user.uid, coll, id), clean);
    } catch (e) {
      // Offline/sem rede: o registro já está salvo localmente e o cache
      // persistente do Firestore sincroniza quando houver conexão.
      console.warn('Sincronização Firestore pendente (salvo localmente):', e);
    }
  }
}

/** Atualiza campos de um registro local (e do Firestore, se logado). */
export async function updateRecord(
  coll: LocalCollection,
  id: string,
  partial: any,
  base?: any,
): Promise<void> {
  const existing = (await localList(coll)).find((d) => d.id === id);
  const merged = sanitize({ ...(base || {}), ...(existing || {}), ...partial, id });
  await saveRecord(coll, id, merged);
}

/** Exclui do banco local e, se houver login Google, do Firestore. */
export async function deleteRecord(coll: LocalCollection, id: string): Promise<void> {
  await localDelete(coll, id);
  const user = auth.currentUser;
  if (user) {
    try {
      await deleteDoc(doc(db, 'users', user.uid, coll, id));
    } catch (e) {
      console.warn('Exclusão no Firestore pendente (excluído localmente):', e);
    }
  }
}

/**
 * Assina uma coleção: entrega primeiro o que está no banco local (offline,
 * imediato) e mantém atualizado. Se houver login Google, também escuta o
 * Firestore, baixa o que veio da nuvem para o banco local e sobe registros
 * locais que ainda não existem na nuvem.
 */
export function subscribeRecords(coll: LocalCollection, cb: Listener): () => void {
  if (!listeners.has(coll)) listeners.set(coll, new Set());
  listeners.get(coll)!.add(cb);
  localList(coll).then((docs) => cb(docs)).catch(() => cb([]));

  let unsubFirestore: (() => void) | null = null;
  const user = auth.currentUser;
  if (user) {
    let firstSnapshot = true;
    unsubFirestore = onSnapshot(
      collection(db, 'users', user.uid, coll),
      async (snapshot) => {
        const remoteIds = new Set<string>();
        for (const d of snapshot.docs) {
          remoteIds.add(d.id);
          await localPut(coll, d.id, { id: d.id, ...d.data() });
        }
        if (firstSnapshot) {
          firstSnapshot = false;
          // Sobe para a nuvem o que foi criado offline/no banco local.
          const localDocs = await localList(coll);
          for (const local of localDocs) {
            if (local?.id && !remoteIds.has(local.id)) {
              try {
                await setDoc(doc(db, 'users', user.uid, coll, local.id), sanitize(local));
              } catch (e) {
                console.warn('Upload do banco local pendente:', e);
              }
            }
          }
        }
        await notify(coll);
      },
      (error) => console.warn(`Firestore ${coll} indisponível, usando banco local:`, error),
    );
  }

  return () => {
    listeners.get(coll)?.delete(cb);
    if (unsubFirestore) unsubFirestore();
  };
}
