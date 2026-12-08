/**
 * Ridimensiona e ritaglia al centro un'immagine profilo utente in un DataURL compatto (256×256 px).
 */
export async function resizeUserAvatarFile(
  file: File,
  size = 256,
  quality = 0.85
): Promise<string> {
  if (!["image/jpeg", "image/png", "image/webp"].includes(file.type)) {
    throw new Error("Formato non supportato. Usa JPEG, PNG o WebP.");
  }
  if (file.size > 5 * 1024 * 1024) {
    throw new Error("L'immagine supera i 5 MB massimi.");
  }

  const rawDataUrl = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () =>
      typeof reader.result === "string"
        ? resolve(reader.result)
        : reject(new Error("Lettura file fallita."));
    reader.onerror = () => reject(new Error("Errore di lettura del file."));
    reader.readAsDataURL(file);
  });

  const img = await new Promise<HTMLImageElement>((resolve, reject) => {
    const el = new Image();
    el.onload = () => resolve(el);
    el.onerror = () => reject(new Error("Immagine non valida."));
    el.src = rawDataUrl;
  });

  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Canvas 2D non disponibile.");

  const minSide = Math.min(img.naturalWidth, img.naturalHeight);
  const sx = Math.max(0, (img.naturalWidth - minSide) / 2);
  const sy = Math.max(0, (img.naturalHeight - minSide) / 2);

  ctx.drawImage(img, sx, sy, minSide, minSide, 0, 0, size, size);
  return canvas.toDataURL("image/jpeg", quality);
}
