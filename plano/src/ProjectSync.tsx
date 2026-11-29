import { useState } from "react";
import { decodeProject, type Project } from "./model";

type Draft = { revision: number; project: Project };
export type Target = { id: string; token: string; key: string };
export type ProjectConnection = { target: Target; revision: number };
const same = (a: Project, b: Project) => JSON.stringify(decodeProject(a)) === JSON.stringify(decodeProject(b));

async function request(target: Target, draft?: Draft): Promise<Draft | null> {
  const response = await fetch("/api/projects/" + target.id, {
    method: draft ? "PUT" : "GET",
    headers: { Authorization: "Bearer " + target.token, "Content-Type": "application/json" },
    body: draft && JSON.stringify({ baseRevision: draft.revision, document: draft.project }),
    signal: AbortSignal.timeout(8000),
  });
  if (!draft && response.status === 404) return null;
  if (response.status === 409) throw new Error("conflict");
  if (response.status === 401) throw new Error("access");
  if (!response.ok) throw new Error("server");
  const { document, revision, id } = await response.json();
  const project = decodeProject(document);
  if (!project || id !== target.id || !Number.isSafeInteger(revision) || revision < 1)
    throw new Error("invalid");
  return { project, revision };
}

export default function ProjectSync({ project, open, active, setActive }: {
  project: Project;
  open: (project: Project) => void;
  active?: ProjectConnection;
  setActive: (connection: ProjectConnection) => void;
}) {
  const [owner, setOwner] = useState(active?.target.key.split(":")[1] ?? "");
  const [id, setId] = useState(active?.target.id ?? "");
  const [token, setToken] = useState(active?.target.token ?? "");

  const [conflict, setConflict] = useState<{ target: Target; remote: Draft; local: Draft }>();
  const [localChoice, setLocalChoice] = useState<{ target: Target; cached: Draft; remote?: Draft }>();
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");


  async function target(): Promise<Target> {
    const fields = [owner.trim(), id.trim()];
    if (!fields.every((field) => /^[A-Za-z0-9_-]{1,128}$/.test(field)) || !token.trim())
      throw new Error("fields");
    const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(token.trim()));
    const fingerprint = Array.from(new Uint8Array(digest), (byte) => byte.toString(16).padStart(2, "0")).join("");
    return { id: fields[1], token: token.trim(), key: "forma-sync:" + [...fields, fingerprint].join(":") };
  }

  function activate(target: Target, draft: Draft) {
    setActive({ target, revision: draft.revision });
    open(draft.project);
    setLocalChoice(undefined);
    setConflict(undefined);
  }

  async function run(action: "open" | "save" | "copy") {
    setBusy(true);
    setMessage("");
    try {
      const destination = await target();
      const serialized = localStorage.getItem(destination.key);
      const cached: Draft | null = serialized ? JSON.parse(serialized) : null;
      if (action === "open") {
        const remote = await request(destination).catch((error: unknown) => {
          if (cached && error instanceof Error && !["access", "invalid"].includes(error.message)) return null;
          throw error;
        });
        if (cached && (!remote || !same(cached.project, remote.project))) {
          setLocalChoice({ target: destination, cached, remote: remote ?? undefined });
          setMessage("На устройстве есть черновик этого проекта.");
        } else if (remote) {
          activate(destination, remote);
          setMessage("Проект загружен с сервера.");
        } else {
          setMessage("На сервере такого проекта пока нет.");
        }
        return;
      }
      if (action === "copy" && (!conflict || destination.id === conflict.target.id))
        throw new Error("copy");
      const local = {
        project: action === "copy" ? conflict!.local.project : project,
        revision: active?.target.key === destination.key && action === "save" ? active.revision : 0,
      };
      if (cached && active?.target.key !== destination.key && !same(cached.project, local.project))
        throw new Error("draft");
      localStorage.setItem(destination.key, JSON.stringify(local));
      let saved: Draft | null;
      try {
        saved = await request(destination, local);
      } catch (error) {
        if (error instanceof Error && error.message === "access") throw error;
        const remote = await request(destination).catch(() => null);
        if (!remote) throw error;
        if (!same(remote.project, local.project)) {
          setConflict({ target: destination, remote, local });
          setMessage("На сервере другая версия. Обе версии сохранены.");
          return;
        }
        saved = remote;
      }
      if (!saved) throw new Error("server");
      if (action === "copy") open(saved.project);
      setActive({ target: destination, revision: saved.revision });
      setConflict(undefined);
      setLocalChoice(undefined);
      setMessage("Проект сохранён на сервере.");
    } catch (error) {
      const code = error instanceof Error ? error.message : "";
      setMessage(code === "fields" ? "Введите имя владельца, ID проекта и токен. Для имени и ID используйте латиницу, цифры, дефис или подчёркивание."
        : code === "access" ? "Сервер отклонил токен."
        : code === "invalid" ? "Формат проекта на сервере не поддерживается."
        : code === "copy" ? "Введите новый ID проекта."
        : code === "draft" ? "С этим ID уже есть черновик. Сначала откройте его или выберите другой ID."
        : "Не удалось связаться с сервером. Проверьте состояние локального сохранения.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <details>
      <summary>Сервер проектов</summary>
      <fieldset disabled={busy}>
        <label>Владелец <input value={owner} onChange={(e) => setOwner(e.target.value)} /></label>
        <label>ID проекта <input value={id} onChange={(e) => setId(e.target.value)} /></label>
        <label>Токен <input type="password" autoComplete="off" value={token} onChange={(e) => setToken(e.target.value)} /></label>
        <button onClick={() => void run("open")}>Открыть проект</button>
        <button disabled={Boolean(conflict)} onClick={() => void run("save")}>Сохранить на сервере</button>
        {localChoice && <>
          <button onClick={() => activate(localChoice.target, localChoice.cached)}>Открыть черновик</button>
          {localChoice.remote && <button onClick={() => activate(localChoice.target, localChoice.remote!)}>Открыть серверную версию</button>}
        </>}
        {conflict && <>
          <button onClick={() => activate(conflict.target, conflict.remote)}>Открыть серверную версию</button>
          <button onClick={() => void run("copy")}>Сохранить мою версию под новым ID</button>
        </>}
      </fieldset>
      <p role="status">{message}</p>
    </details>
  );
}
