import { getDocument, GlobalWorkerOptions } from "pdfjs-dist";
import workerSource from "pdfjs-dist/build/pdf.worker.min.mjs?raw";

export type PlanImage = {
  key: string;
  name: string;
  x: number;
  y: number;
  w: number;
  d: number;
  calibrated: boolean;
};

function database(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open("forma-plan-images", 1);
    request.onupgradeneeded = () => request.result.createObjectStore("images");
    request.onerror = () => reject(request.error);
    request.onsuccess = () => resolve(request.result);
  });
}

export async function readImage(key: string): Promise<Blob | undefined> {
  const db = await database();
  return new Promise((resolve, reject) => {
    const tx = db.transaction("images");
    const request = tx.objectStore("images").get(key);
    tx.oncomplete = () => {
      db.close();
      resolve(request.result);
    };
    tx.onabort = () => {
      db.close();
      reject(tx.error);
    };
  });
}

export async function importImage(file: File, pageNumber = 1) {
  const canvas = document.createElement("canvas");
  let pages = 1;
  if (file.type === "application/pdf" || /\.pdf$/i.test(file.name)) {
    if (!GlobalWorkerOptions.workerSrc.startsWith("blob:")) {
      GlobalWorkerOptions.workerSrc = URL.createObjectURL(
        new Blob([workerSource], { type: "text/javascript" }),
      );
    }
    const pdf = await getDocument({
      data: await file.arrayBuffer(),
      useSystemFonts: true,
      isEvalSupported: false,
    }).promise;
    try {
      pages = pdf.numPages;
      if (pageNumber < 1 || pageNumber > pages)
        throw Error("Укажите страницу от 1 до " + pages + ".");
      const page = await pdf.getPage(pageNumber);
      const natural = page.getViewport({ scale: 1 });
      const viewport = page.getViewport({
        scale: Math.min(3, 2400 / Math.max(natural.width, natural.height)),
      });
      canvas.width = Math.ceil(viewport.width);
      canvas.height = Math.ceil(viewport.height);
      await page.render({ canvasContext: canvas.getContext("2d")!, viewport })
        .promise;
    } finally {
      await pdf.destroy();
    }
  } else {
    const url = URL.createObjectURL(file);
    try {
      const image = new Image();
      image.src = url;
      await image.decode();
      const scale = Math.min(1, 2400 / Math.max(image.width, image.height));
      canvas.width = Math.max(1, Math.round(image.width * scale));
      canvas.height = Math.max(1, Math.round(image.height * scale));
      const context = canvas.getContext("2d")!;
      context.fillStyle = "white";
      context.fillRect(0, 0, canvas.width, canvas.height);
      context.drawImage(image, 0, 0, canvas.width, canvas.height);
    } finally {
      URL.revokeObjectURL(url);
    }
  }
  const blob = await new Promise<Blob>((resolve, reject) =>
    canvas.toBlob((b) => (b ? resolve(b) : reject(Error())), "image/png"),
  );
  const key = crypto.randomUUID();
  const db = await database();
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction("images", "readwrite");
    tx.objectStore("images").put(blob, key);
    tx.oncomplete = () => {
      db.close();
      resolve();
    };
    tx.onabort = () => {
      db.close();
      reject(tx.error);
    };
  });
  return { key, ratio: canvas.height / canvas.width, pages };
}
