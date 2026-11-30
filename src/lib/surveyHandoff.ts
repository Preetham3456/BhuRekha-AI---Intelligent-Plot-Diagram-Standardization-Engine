export type SurveyHandoffPhoto = {
  id: string;
  dataUrl: string;
  name: string;
  label: string;
};

type SurveyHandoff = { id: string; photos: SurveyHandoffPhoto[]; createdAt: number };

const DB_NAME = "bhurekha-survey-handoffs";
const STORE_NAME = "handoffs";

function openHandoffDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, 1);
    request.onupgradeneeded = () => {
      if (!request.result.objectStoreNames.contains(STORE_NAME)) {
        request.result.createObjectStore(STORE_NAME, { keyPath: "id" });
      }
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error ?? new Error("Could not open local survey storage."));
  });
}

export async function saveSurveyHandoff(photos: SurveyHandoffPhoto[]): Promise<string> {
  const id = crypto.randomUUID();
  const db = await openHandoffDb();
  await new Promise<void>((resolve, reject) => {
    const transaction = db.transaction(STORE_NAME, "readwrite");
    transaction.objectStore(STORE_NAME).put({ id, photos, createdAt: Date.now() } satisfies SurveyHandoff);
    transaction.oncomplete = () => resolve();
    transaction.onerror = () => reject(transaction.error ?? new Error("Could not store survey photos on this device."));
    transaction.onabort = () => reject(transaction.error ?? new Error("Could not store survey photos on this device."));
  });
  db.close();
  return id;
}

export async function readSurveyHandoff(id: string): Promise<SurveyHandoffPhoto[]> {
  const db = await openHandoffDb();
  const result = await new Promise<SurveyHandoff | undefined>((resolve, reject) => {
    const request = db.transaction(STORE_NAME, "readonly").objectStore(STORE_NAME).get(id);
    request.onsuccess = () => resolve(request.result as SurveyHandoff | undefined);
    request.onerror = () => reject(request.error ?? new Error("Could not read survey photos from this device."));
  });
  db.close();
  return result?.photos ?? [];
}

export async function deleteSurveyHandoff(id: string): Promise<void> {
  const db = await openHandoffDb();
  await new Promise<void>((resolve, reject) => {
    const transaction = db.transaction(STORE_NAME, "readwrite");
    transaction.objectStore(STORE_NAME).delete(id);
    transaction.oncomplete = () => resolve();
    transaction.onerror = () => reject(transaction.error ?? new Error("Could not clear the local survey handoff."));
    transaction.onabort = () => reject(transaction.error ?? new Error("Could not clear the local survey handoff."));
  });
  db.close();
}

export async function photoUploadBlob(dataUrl: string): Promise<Blob> {
  const source = await (await fetch(dataUrl)).blob();
  let image: CanvasImageSource;
  let imageWidth: number;
  let imageHeight: number;
  let closeImage: (() => void) | null = null;
  if (typeof createImageBitmap === "function") {
    const bitmap = await createImageBitmap(source);
    image = bitmap;
    imageWidth = bitmap.width;
    imageHeight = bitmap.height;
    closeImage = () => bitmap.close();
  } else {
    const objectUrl = URL.createObjectURL(source);
    try {
      const fallbackImage = await new Promise<HTMLImageElement>((resolve, reject) => {
        const element = new Image();
        element.onload = () => resolve(element);
        element.onerror = () => reject(new Error("Your browser could not open this photo."));
        element.src = objectUrl;
      });
      image = fallbackImage;
      imageWidth = fallbackImage.naturalWidth;
      imageHeight = fallbackImage.naturalHeight;
    } finally {
      URL.revokeObjectURL(objectUrl);
    }
  }
  const maxDimension = 1600;
  const scale = Math.min(1, maxDimension / Math.max(imageWidth, imageHeight));
  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, Math.round(imageWidth * scale));
  canvas.height = Math.max(1, Math.round(imageHeight * scale));
  const context = canvas.getContext("2d");
  if (!context) {
    closeImage?.();
    throw new Error("Your browser could not prepare the photo for upload.");
  }
  context.drawImage(image, 0, 0, canvas.width, canvas.height);
  closeImage?.();

  let quality = 0.82;
  let output = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/jpeg", quality));
  while (output && output.size > 3 * 1024 * 1024 && quality > 0.5) {
    quality -= 0.1;
    output = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/jpeg", quality));
  }
  if (!output) throw new Error("Your browser could not prepare the photo for upload.");
  if (output.size > 3 * 1024 * 1024) throw new Error("This photo is too large to upload. Choose a smaller image.");
  return output;
}
