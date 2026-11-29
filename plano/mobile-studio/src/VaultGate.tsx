import {
  Fragment,
  useEffect,
  useRef,
  useState,
  type Dispatch,
  type ReactNode,
  type SetStateAction,
} from "react";
import {
  Archive,
  Download,
  HardDrive,
  LockKeyhole,
  ShieldCheck,
  Upload,
  X,
} from "lucide-react";
import type { ApartmentDoc } from "./Apartment";
import {
  backupLimit,
  bootstrapVault,
  isVaultProtected,
  lockVault,
  makeBackup,
  mergeVault,
  parseBackup,
  persistVault,
  protectVault,
  restoreVault,
  unlockVault,
  type Backup,
} from "./vault";
import "./vault.css";

const failure = (error: unknown) =>
  error instanceof Error
    ? error.message
    : "Не удалось выполнить операцию. Проверьте доступное место на устройстве.";
type Props = {
  fallback: () => ApartmentDoc;
  children: (
    doc: ApartmentDoc,
    setDoc: Dispatch<SetStateAction<ApartmentDoc>>,
    panel: ReactNode,
    status: string,
  ) => ReactNode;
};
type Screen = "boot" | "locked" | "ready" | "error";

export function VaultGate({ fallback, children }: Props) {
  const [restores, countRestore] = useState(0);
  const [screen, setScreen] = useState<Screen>("boot");
  const [doc, setDoc] = useState<ApartmentDoc | null>(null);
  const [open, setOpen] = useState(false),
    [busy, setBusy] = useState(false);
  const [status, setStatus] = useState("Открываем проект…"),
    [error, setError] = useState("");
  const [password, setPassword] = useState(""),
    [repeat, setRepeat] = useState("");
  const [consent, setConsent] = useState(false),
    [exportConsent, setExportConsent] = useState(false);
  const [pending, setPending] = useState<Backup | null>(null);
  const [notice, setNotice] = useState("");
  const initial = useRef(fallback),
    saved = useRef<ApartmentDoc | null>(null);
  const dialog = useRef<HTMLDialogElement>(null),
    file = useRef<HTMLInputElement>(null);
  const protectedProject = isVaultProtected();
  const savedStatus = () =>
    isVaultProtected()
      ? "Сохранено под паролем"
      : "Сохранено на устройстве";
  useEffect(() => {
    let active = true;
    bootstrapVault()
      .then((result) => {
        if (!active) return;
        if (result.locked) {
          setScreen("locked");
          return;
        }
        const apartment = result.doc ?? initial.current();
        saved.current = result.migrated ? null : (result.doc ?? null);
        setDoc(apartment);
        setStatus(savedStatus());
        setScreen("ready");
      })
      .catch((e) => {
        if (active) {
          setError(failure(e));
          setScreen("error");
        }
      });
    return () => {
      active = false;
    };
  }, []);
  useEffect(() => {
    if (!doc || screen !== "ready" || saved.current === doc) return;
    let active = true;
    setStatus("Сохраняем…");
    persistVault(doc)
      .then(() => {
        if (active) {
          saved.current = doc;
          setStatus(savedStatus());
        }
      })
      .catch((e) => {
        if (active) {
          setStatus("Ошибка сохранения");
          setError(failure(e));
        }
      });
    return () => {
      active = false;
    };
  }, [doc, screen]);
  useEffect(() => {
    if (open) dialog.current?.showModal();
    else dialog.current?.close();
  }, [open, restores]);
  const reset = () => {
    setPassword("");
    setRepeat("");
    setConsent(false);
    setExportConsent(false);
    setPending(null);
    setNotice("");
    setError("");
  };
  const close = () => {
    if (!busy) {
      setOpen(false);
      reset();
    }
  };
  const run = async (action: () => Promise<void>) => {
    setBusy(true);
    setError("");
    setNotice("");
    try {
      await action();
    } catch (e) {
      setError(failure(e));
    } finally {
      setBusy(false);
    }
  };
  if (screen === "boot" || screen === "error")
    return (
      <main className="vault-screen">
        <section className="vault-card">
          <HardDrive />
          <h1>
            {screen === "boot"
              ? "Открываем квартиру…"
              : "Хранилище недоступно"}
          </h1>
          {error && <p role="alert">{error}</p>}
          {screen === "error" && (
            <button onClick={() => location.reload()}>
              Повторить
            </button>
          )}
        </section>
      </main>
    );
  if (screen === "locked")
    return (
      <main className="vault-screen">
        <form
          className="vault-card"
          onSubmit={(e) => {
            e.preventDefault();
            void run(async () => {
              const apartment = await unlockVault(password);
              saved.current = apartment;
              setDoc(apartment);
              setStatus(savedStatus());
              setScreen("ready");
              reset();
            });
          }}
        >
          <LockKeyhole />
          <h1>Разблокировать проект</h1>
          <p>
            Введите пароль от квартиры на этом
            устройстве.
          </p>
          <label>
            Пароль
            <input
              autoFocus
              required
              type="password"
              autoComplete="current-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
            />
          </label>
          {error && <p role="alert">{error}</p>}
          <button className="vault-primary" disabled={busy}>
            Открыть квартиру
          </button>
        </form>
      </main>
    );
  if (!doc) return null;
  const apartment = doc;
  const download = () =>
    run(async () => {
      if (protectedProject && !exportConsent)
        throw Error(
          "Подтвердите экспорт открытой копии.",
        );
      const data = await makeBackup(apartment),
        fileBlob = new Blob([JSON.stringify(data)], {
          type: "application/json",
        });
      if (fileBlob.size > backupLimit)
        throw Error(
          "Размер экспорта превышает 48 МБ. Уменьшите размер изображений.",
        );
      const url = URL.createObjectURL(fileBlob);
      const a = document.createElement("a");
      a.href = url;
      a.download =
        "Квартира-" + new Date().toISOString().slice(0, 10) + ".json";
      a.click();
      setTimeout(() => URL.revokeObjectURL(url), 30000);
      setExportConsent(false);
      setNotice("Файл подготовлен к скачиванию.");
    });
  const panel = (
    <>
      <button
        className="vault-entry"
        type="button"
        title="Хранилище проекта"
        onClick={() => {
          reset();
          setOpen(true);
        }}
      >
        <HardDrive size={17} />
        Хранилище
      </button>
      <dialog
        ref={dialog}
        className="vault-dialog"
        aria-labelledby="vault-title"
        onCancel={(e) => {
          e.preventDefault();
          close();
        }}
      >
        <div className="vault-content">
          <div className="vault-head">
            <div>
              <h2 id="vault-title">Хранилище проекта</h2>
              <p>{status}</p>
            </div>
            <button
              aria-label="Закрыть хранилище"
              disabled={busy}
              onClick={close}
            >
              <X size={20} />
            </button>
          </div>
          <section>
            <h3>
              <ShieldCheck size={18} />
              Защита паролем
            </h3>
            {protectedProject ? (
              <>
                <p>
                  Квартира, подложка плана и
                  сохранённая примерка зашифрованы
                  на устройстве. При следующем
                  открытии потребуется пароль.
                </p>
                <button
                  disabled={busy}
                  onClick={() =>
                    void run(async () => {
                      await lockVault(apartment);
                      saved.current = null;
                      setDoc(null);
                      setOpen(false);
                      reset();
                      setScreen("locked");
                    })
                  }
                >
                  <LockKeyhole size={16} />
                  Заблокировать сейчас
                </button>
              </>
            ) : (
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  void run(async () => {
                    if (password !== repeat)
                      throw Error("Пароли не совпадают.");
                    await protectVault(apartment, password, consent);
                    saved.current = apartment;
                    setStatus(savedStatus());
                    reset();
                    setNotice("Защита включена.");
                  });
                }}
              >
                <p>
                  Запомните пароль. Восстановить
                  его через сервис невозможно.
                  Данные прежней версии приложения
                  и ранее скачанные файлы сохраняют
                  прежний режим доступа.
                </p>
                <label>
                  Новый пароль
                  <input
                    type="password"
                    autoComplete="new-password"
                    minLength={8}
                    required
                    placeholder="От 8 символов"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                  />
                </label>
                <label>
                  Повторите пароль
                  <input
                    type="password"
                    autoComplete="new-password"
                    required
                    value={repeat}
                    onChange={(e) => setRepeat(e.target.value)}
                  />
                </label>
                <label className="vault-check">
                  <input
                    type="checkbox"
                    checked={consent}
                    onChange={(e) => setConsent(e.target.checked)}
                  />
                  Заменить открытую копию этого
                  проекта в хранилище студии
                  зашифрованной.
                </label>
                <button disabled={busy || !consent} className="vault-primary">
                  Включить защиту
                </button>
              </form>
            )}
          </section>
          <section>
            <h3>
              <Archive size={18} />
              Резервная копия
            </h3>
            <p>
              JSON-файл содержит все комнаты,
              мебель, заметки, подложку и
              сохранённую примерку. Его можно
              перенести на другое устройство.
            </p>
            {protectedProject && (
              <label className="vault-check">
                <input
                  type="checkbox"
                  checked={exportConsent}
                  onChange={(e) => setExportConsent(e.target.checked)}
                />
                Скачать копию без пароля. Любой, у
                кого есть файл, сможет его
                прочитать.
              </label>
            )}
            <div className="vault-actions">
              <button
                disabled={busy || (protectedProject && !exportConsent)}
                onClick={() => void download()}
              >
                <Download size={16} />
                Скачать JSON
              </button>
              <button disabled={busy} onClick={() => file.current?.click()}>
                <Upload size={16} />
                Открыть файл
              </button>
            </div>
            <input
              ref={file}
              type="file"
              accept=".json,application/json"
              hidden
              onChange={(e) => {
                const picked = e.target.files?.[0];
                e.target.value = "";
                if (!picked) return;
                setPending(null);
                void run(async () => {
                  if (picked.size > backupLimit)
                    throw Error("Файл превышает 48 МБ.");
                  let value: unknown;
                  try {
                    value = JSON.parse(await picked.text());
                  } catch {
                    throw Error(
                      "Выберите корректный JSON-файл квартиры.",
                    );
                  }
                  setPending(parseBackup(value));
                });
              }}
            />
            {pending && (
              <div className="vault-confirm">
                <strong>
                  Как восстановить квартиру?
                </strong>
                <p>
                  Комнат в файле: {pending.doc.rooms.length}.
                  Сейчас в проекте: {apartment.rooms.length}.
                  Можно добавить комнаты с их
                  фотографиями замера рядом с
                  текущими. При добавлении
                  сохраняются текущие примерка и
                  подложка квартиры. Полная замена
                  восстановит всю квартиру из
                  файла.
                </p>
                <div className="vault-actions">
                  <button
                    disabled={busy}
                    className="vault-primary"
                    onClick={() =>
                      void run(async () => {
                        const restored = await mergeVault(apartment, pending);
                        saved.current = restored;
                        setDoc(restored);
                        countRestore((n) => n + 1);
                        setPending(null);
                        setStatus(savedStatus());
                        setNotice("Комнаты добавлены.");
                      })
                    }
                  >
                    Добавить комнаты
                  </button>
                  <button
                    disabled={busy}
                    onClick={() =>
                      void run(async () => {
                        const restored = await restoreVault(pending);
                        saved.current = restored;
                        setDoc(restored);
                        countRestore((n) => n + 1);
                        setPending(null);
                        setStatus(savedStatus());
                        setNotice(
                          "Квартира восстановлена.",
                        );
                      })
                    }
                  >
                    Заменить квартиру
                  </button>
                  <button disabled={busy} onClick={() => setPending(null)}>
                    Отмена
                  </button>
                </div>
              </div>
            )}
          </section>
          {error && (
            <p className="vault-error" role="alert">
              {error}
            </p>
          )}
          {notice && <p role="status">{notice}</p>}
        </div>
      </dialog>
    </>
  );
  const change: Dispatch<SetStateAction<ApartmentDoc>> = (update) =>
    setDoc((previous) =>
      previous
        ? typeof update === "function"
          ? update(previous)
          : update
        : previous,
    );
  return (
    <Fragment key={restores}>
      {children(apartment, change, panel, status)}
    </Fragment>
  );
}
export default VaultGate;
