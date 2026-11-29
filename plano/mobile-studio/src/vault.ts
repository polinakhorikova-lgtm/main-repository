import type { ApartmentDoc } from "./Apartment";

const DB = "forma-mobile-studio-vault-v1";
const RECORD = "apartment";
const FORMAT = "forma-apartment-backup";
const rounds = 600_000;
export const backupLimit = 48 * 1024 * 1024;
type Asset = { key: string; png: string };
export type FitPose = { x: number; y: number; angle: number };
export type FitScene = {
  photo: string;
  ratio: number;
  cal: { points: { x: number; y: number }[]; cm: number };
};
type Fitting = { scene: FitScene; poses: Record<string, FitPose> };
let fitting: Fitting | undefined;
let savedDoc: ApartmentDoc | undefined;
export const readFitScene = () => fitting?.scene;
export const readFitPose = (id: string) => fitting?.poses[id];
export type Backup = {
  format: typeof FORMAT;
  version: 1;
  doc: ApartmentDoc;
  assets?: Asset[];
  asset?: Asset;
  fitting?: Fitting;
};
type Entry = { version: 1; revision: string } & (
  | { mode: "plain"; data: Backup }
  | { mode: "sealed"; salt: string; nonce: string; ciphertext: ArrayBuffer }
);
type Session = { key: CryptoKey; salt: string };
let revision: string | undefined;
let session: Session | undefined;
let sealed = false;
let images = new Map<string, Blob>();
let cachedAssets = new Map<string, Asset>();
let queue = Promise.resolve();
const encoder = new TextEncoder();
const message = (text: string) => new Error(text);
export const isVaultProtected = () => sealed;

function sequential<T>(work: () => Promise<T>): Promise<T> {
  const result = queue.then(work);
  queue = result.then(
    () => {},
    () => {},
  );
  return result;
}
function database(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DB, 1);
    request.onupgradeneeded = () => request.result.createObjectStore("state");
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
    request.onblocked = () =>
      reject(
        message(
          "Закройте другие вкладки приложения и повторите.",
        ),
      );
  });
}
async function entry(next?: Entry): Promise<Entry | undefined> {
  const db = await database();
  return new Promise((resolve, reject) => {
    const tx = db.transaction("state", next ? "readwrite" : "readonly");
    const store = tx.objectStore("state"),
      request = store.get(RECORD);
    let conflict = false;
    request.onsuccess = () => {
      if (next) {
        if (request.result?.revision !== revision) {
          conflict = true;
          tx.abort();
          return;
        }
        store.put(next, RECORD);
      }
    };
    tx.oncomplete = () => {
      db.close();
      if (next) revision = next.revision;
      resolve(request.result);
    };
    tx.onabort = () => {
      db.close();
      reject(
        conflict
          ? message(
              "Проект изменился в другой вкладке. Обновите страницу после экспорта своих изменений.",
            )
          : tx.error,
      );
    };
  });
}
const to64 = (bytes: Uint8Array) => {
  const chunks: string[] = [];
  for (let i = 0; i < bytes.length; i += 16384)
    chunks.push(String.fromCharCode(...bytes.subarray(i, i + 16384)));
  return btoa(chunks.join(""));
};
const from64 = (base64: string) =>
  Uint8Array.from(atob(base64), (c) => c.charCodeAt(0));
const object = (x: unknown): x is Record<string, unknown> =>
  typeof x === "object" && x !== null && !Array.isArray(x);
const str = (x: unknown) => typeof x === "string";
const text = (x: unknown) => typeof x === "string" && !!x.trim();
const finite = (x: unknown): x is number =>
  typeof x === "number" && Number.isFinite(x);
const positive = (x: unknown) => finite(x) && x > 0;
const safeUrl = (x: unknown) =>
  typeof x === "string" && (!x || /^https?:\/\//i.test(x));
const kinds = new Set([
  "lamp",
  "pillow",
  "throw",
  "plant",
  "rug",
  "vase",
  "sofa",
  "table",
  "cabinet",
  "chair",
  "desk",
  "shelf",
]);
function identifiable(
  a: unknown,
  check: (v: Record<string, unknown>) => boolean,
) {
  return (
    Array.isArray(a) &&
    new Set(a.map((o) => o?.id)).size === a.length &&
    a.every((v) => object(v) && text(v.id) && check(v))
  );
}
function validExtras(p: Record<string, unknown>) {
  const r = p.purchaseRules,
    s = p.survey;
  const points = (v: unknown) =>
    Array.isArray(v) &&
    v.every((pt) => object(pt) && finite(pt.x) && finite(pt.y));
  if (
    s !== undefined &&
    (!object(s) ||
      !text(s.key) ||
      !str(s.name) ||
      !positive(s.ratio) ||
      (s.scale !== undefined && !positive(s.scale)) ||
      (s.corners !== undefined && !points(s.corners)) ||
      (s.reference !== undefined && !points(s.reference)))
  )
    return false;
  if (
    p.features !== undefined &&
    !identifiable(
      p.features,
      (f) =>
        ["door", "window", "outlet"].includes(String(f.kind)) &&
        ["top", "bottom", "left", "right"].includes(String(f.wall)) &&
        finite(f.offset) &&
        positive(f.width),
    )
  )
    return false;
  if (
    r !== undefined &&
    (!object(r) ||
      !["Новая", "Б/у", "Тендер"].includes(String(r.mode)) ||
      !str(r.material) ||
      !Array.isArray(r.needs) ||
      !r.needs.every(
        (n) =>
          object(n) &&
          kinds.has(String(n.kind)) &&
          finite(n.count) &&
          n.count >= 0 &&
          n.count <= 1000 &&
          finite(n.cap) &&
          n.cap >= 0,
      ) ||
      !Array.isArray(r.offers) ||
      !r.offers.every(
        (o) =>
          object(o) &&
          kinds.has(String(o.kind)) &&
          text(o.name) &&
          safeUrl(o.url) &&
          positive(o.w) &&
          positive(o.d) &&
          finite(o.h) &&
          finite(o.price) &&
          str(o.material),
      ))
  )
    return false;
  return true;
}
function validProject(p: unknown) {
  return (
    object(p) &&
    validExtras(p) &&
    [p.w, p.d, p.h].every(positive) &&
    finite(p.budget) &&
    p.budget >= 0 &&
    ["source", "purpose", "person", "article"].every((k) => str(p[k])) &&
    typeof p.tender === "boolean" &&
    identifiable(
      p.items,
      (i) =>
        kinds.has(String(i.kind)) &&
        text(i.name) &&
        positive(i.w) &&
        positive(i.d) &&
        finite(i.h) &&
        i.h >= 0 &&
        finite(i.price) &&
        i.price >= 0 &&
        [i.x, i.y, i.angle].every(finite) &&
        (!i.photo ||
          (typeof i.photo === "string" &&
            /^data:image\/jpeg;base64,[A-Za-z0-9+/]+=*$/.test(i.photo))) &&
        safeUrl(i.url) &&
        (!i.sourceUrl || safeUrl(i.sourceUrl)) &&
        [
          "material",
          "shop",
          "type",
          "source",
          "supplier",
          "quote",
          "reason",
        ].every((k) => str(i[k])) &&
        typeof i.owned === "boolean" &&
        typeof i.locked === "boolean",
    ) &&
    identifiable(p.pins, (v) => str(v.text) && finite(v.x) && finite(v.y))
  );
}
function validDoc(d: unknown): d is ApartmentDoc {
  if (
    !object(d) ||
    !text(d.active) ||
    !identifiable(
      d.rooms,
      (r) =>
        text(r.name) && finite(r.x) && finite(r.y) && validProject(r.project),
    )
  )
    return false;
  if (!(d.rooms as { id: string }[]).some((r) => r.id === d.active))
    return false;
  const b = d.background;
  return (
    b === undefined ||
    (object(b) &&
      text(b.key) &&
      str(b.name) &&
      finite(b.x) &&
      finite(b.y) &&
      positive(b.w) &&
      positive(b.d) &&
      typeof b.calibrated === "boolean")
  );
}
export function parseBackup(value: unknown): Backup {
  if (
    !object(value) ||
    value.format !== FORMAT ||
    value.version !== 1 ||
    !validDoc(value.doc)
  )
    throw message(
      "Структура файла повреждена или версия проекта не поддерживается.",
    );
  if (value.fitting !== undefined) {
    const f = value.fitting;
    if (
      !object(f) ||
      !object(f.poses) ||
      !Object.values(f.poses).every(
        (p) => object(p) && [p.x, p.y, p.angle].every(finite),
      ) ||
      !object(f.scene) ||
      !positive(f.scene.ratio) ||
      typeof f.scene.photo !== "string" ||
      (f.scene.photo !== "" &&
        !/^data:image\/jpeg;base64,[A-Za-z0-9+/]+=*$/.test(f.scene.photo)) ||
      !object(f.scene.cal) ||
      !positive(f.scene.cal.cm) ||
      !Array.isArray(f.scene.cal.points) ||
      !f.scene.cal.points.every(
        (pt) => object(pt) && finite(pt.x) && finite(pt.y),
      )
    )
      throw message("Некорректные данные примерки.");
  }
  const keys = imageKeys(value.doc),
    assets = value.assets ?? (value.asset ? [value.asset] : []);
  if (
    !Array.isArray(assets) ||
    assets.length !== keys.length ||
    new Set(assets.map((a) => a?.key)).size !== keys.length ||
    !assets.every(
      (a) =>
        object(a) &&
        typeof a.key === "string" &&
        keys.includes(a.key) &&
        typeof a.png === "string" &&
        a.png.length <= backupLimit &&
        a.png.startsWith("iVBORw0KGgo") &&
        a.png.length % 4 === 0 &&
        !/[^A-Za-z0-9+/=]/.test(a.png),
    )
  )
    throw message(
      "Фотографии и подложки в копии квартиры отсутствуют или повреждены.",
    );
  return value as unknown as Backup;
}
function imageKeys(doc: ApartmentDoc) {
  return [
    ...new Set(
      [
        doc.background?.key,
        ...doc.rooms.map((r) => r.project.survey?.key),
      ].filter((k): k is string => !!k),
    ),
  ];
}
function install(data: Backup) {
  images = new Map();
  cachedAssets = new Map();
  fitting = data.fitting;
  savedDoc = data.doc;
  for (const asset of data.assets ?? (data.asset ? [data.asset] : [])) {
    images.set(asset.key, new Blob([from64(asset.png)], { type: "image/png" }));
    cachedAssets.set(asset.key, asset);
  }
  return data.doc;
}
export async function readVaultImage(key: string): Promise<Blob | undefined> {
  if (images.has(key)) return images.get(key);
  if (sealed && !session) return undefined;
  if (key.startsWith("studio-img-")) return undefined;
  // The previous prototype owns this database. Read a particular image only when its draft references it.
  return new Promise((resolve, reject) => {
    const req = indexedDB.open("forma-plan-images");
    req.onupgradeneeded = () => req.transaction?.abort();
    req.onerror = () => resolve(undefined);
    req.onsuccess = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains("images")) {
        db.close();
        resolve(undefined);
        return;
      }
      const tx = db.transaction("images"),
        q = tx.objectStore("images").get(key);
      tx.oncomplete = () => {
        db.close();
        resolve(q.result);
      };
      tx.onabort = () => {
        db.close();
        reject(tx.error);
      };
    };
  });
}
export async function storeVaultImage(blob: Blob) {
  if (sealed && !session)
    throw message("Сначала разблокируйте проект.");
  const key = "studio-img-" + crypto.randomUUID();
  images.set(key, blob);
  return key;
}
export async function makeBackup(doc: ApartmentDoc): Promise<Backup> {
  const assets: Asset[] = [];
  for (const key of imageKeys(doc)) {
    let asset = cachedAssets.get(key);
    if (!asset) {
      const blob = await readVaultImage(key);
      if (!blob)
        throw message(
          "Не удалось сохранить фотографию замера или подложку. Повторно загрузите изображение.",
        );
      asset = { key, png: to64(new Uint8Array(await blob.arrayBuffer())) };
      cachedAssets.set(key, asset);
    }
    assets.push(asset);
  }
  return {
    format: FORMAT,
    version: 1,
    doc,
    assets,
    ...(fitting ? { fitting } : {}),
  };
}
async function derive(password: string, salt: string): Promise<Session> {
  if (!globalThis.crypto?.subtle)
    throw message(
      "Для шифрования откройте приложение в защищённом контексте браузера.",
    );
  const secret = await crypto.subtle.importKey(
    "raw",
    encoder.encode(password),
    "PBKDF2",
    false,
    ["deriveKey"],
  );
  const key = await crypto.subtle.deriveKey(
    { name: "PBKDF2", hash: "SHA-256", salt: from64(salt), iterations: rounds },
    secret,
    { name: "AES-GCM", length: 256 },
    false,
    ["encrypt", "decrypt"],
  );
  return { key, salt };
}
async function write(doc: ApartmentDoc, protection: Session | undefined) {
  if (!validDoc(doc))
    throw message(
      "Проверьте размеры и обязательные поля проекта перед сохранением.",
    );
  const data = await makeBackup(doc),
    header = { version: 1 as const, revision: crypto.randomUUID() };
  if (!protection) {
    if (sealed)
      throw message("Сначала разблокируйте проект.");
    await entry({ ...header, mode: "plain", data });
    savedDoc = doc;
    return;
  }
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const ciphertext = await crypto.subtle.encrypt(
    { name: "AES-GCM", iv },
    protection.key,
    encoder.encode(JSON.stringify(data)),
  );
  await entry({
    ...header,
    mode: "sealed",
    salt: protection.salt,
    nonce: to64(iv),
    ciphertext,
  });
  savedDoc = doc;
}
export async function bootstrapVault(): Promise<{
  locked: boolean;
  doc?: ApartmentDoc;
  migrated?: boolean;
}> {
  const e = await entry();
  if (e && (e.version !== 1 || !["sealed", "plain"].includes(e.mode)))
    throw message(
      "Формат хранилища не поддерживается.",
    );
  revision = e?.revision;
  sealed = e?.mode === "sealed";
  session = undefined;
  if (!e) {
    const legacy = localStorage.getItem("forma-apartment-v1");
    if (legacy) {
      const old = JSON.parse(legacy);
      if (!validDoc(old))
        throw message(
          "Не удалось проверить данные квартиры предыдущей версии.",
        );
      return { locked: false, doc: old, migrated: true };
    }
  }
  return {
    locked: sealed,
    doc: e?.mode === "plain" ? install(parseBackup(e.data)) : undefined,
  };
}
export const persistVault = (doc: ApartmentDoc) =>
  sequential(() => write(doc, session));
export const protectVault = (
  doc: ApartmentDoc,
  password: string,
  consent: boolean,
) =>
  sequential(async () => {
    if (!consent || password.length < 8)
      throw message(
        "Подтвердите замену открытой копии и задайте пароль от 8 символов.",
      );
    const next = await derive(
      password,
      to64(crypto.getRandomValues(new Uint8Array(16))),
    );
    await write(doc, next);
    session = next;
    sealed = true;
  });
export const unlockVault = (password: string) =>
  sequential(async () => {
    const e = await entry();
    if (!e || e.mode !== "sealed")
      throw message(
        "Зашифрованный проект отсутствует.",
      );
    const next = await derive(password, e.salt);
    let plaintext: ArrayBuffer;
    try {
      plaintext = await crypto.subtle.decrypt(
        { name: "AES-GCM", iv: from64(e.nonce) },
        next.key,
        e.ciphertext,
      );
    } catch {
      throw message(
        "Неверный пароль или повреждена зашифрованная копия.",
      );
    }
    const data = parseBackup(JSON.parse(new TextDecoder().decode(plaintext)));
    const doc = install(data);
    revision = e.revision;
    session = next;
    sealed = true;
    return doc;
  });
export const lockVault = (doc: ApartmentDoc) =>
  sequential(async () => {
    if (!session) throw message("Сначала задайте пароль.");
    await write(doc, session);
    session = undefined;
    images.clear();
    cachedAssets.clear();
    fitting = undefined;
    savedDoc = undefined;
  });
export const restoreVault = (backup: Backup) =>
  sequential(async () => {
    const data = parseBackup(backup),
      oldAssets = cachedAssets,
      oldImages = images,
      oldFit = fitting,
      oldDoc = savedDoc;
    try {
      const doc = install(data);
      await write(doc, session);
      return doc;
    } catch (error) {
      cachedAssets = oldAssets;
      images = oldImages;
      fitting = oldFit;
      savedDoc = oldDoc;
      throw error;
    }
  });

export const saveFit = (id: string, pose: FitPose, scene: FitScene) =>
  sequential(async () => {
    if (!savedDoc)
      throw message(
        "Дождитесь первого сохранения квартиры.",
      );
    const previous = fitting;
    fitting = { poses: { ...fitting?.poses, [id]: pose }, scene };
    try {
      await write(savedDoc, session);
    } catch (error) {
      fitting = previous;
      throw error;
    }
  });

export async function mergeVault(current: ApartmentDoc, imported: Backup) {
  const base = await makeBackup(current);
  const incoming = parseBackup(imported);
  const remap = new Map<string, string>();
  const attached = (
    incoming.assets ?? (incoming.asset ? [incoming.asset] : [])
  ).map((a) => {
    const key = "studio-img-" + crypto.randomUUID();
    remap.set(a.key, key);
    return { ...a, key };
  });
  const left = Math.min(...incoming.doc.rooms.map((r) => r.x)),
    right = Math.max(...current.rooms.map((r) => r.x + r.project.w));
  const rooms = incoming.doc.rooms.map((r) => ({
    ...r,
    id: crypto.randomUUID(),
    x: r.x - left + right + 40,
    project: r.project.survey
      ? {
          ...r.project,
          survey: {
            ...r.project.survey,
            key: remap.get(r.project.survey.key)!,
          },
        }
      : r.project,
  }));
  const bg = incoming.doc.background;
  const doc = {
    ...current,
    rooms: [...current.rooms, ...rooms],
    background:
      current.background ??
      (bg ? { ...bg, key: remap.get(bg.key)! } : undefined),
  };
  const used = imageKeys(doc);
  return restoreVault({
    ...base,
    doc,
    assets: [
      ...(base.assets ?? []),
      ...attached.filter((a) => used.includes(a.key)),
    ],
  });
}
