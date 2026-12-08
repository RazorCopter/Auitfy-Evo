export type BackgroundPresetId =
  | "architectural"
  | "minimal"
  | "abstract"
  | "custom";

export interface BackgroundSettings {
  preset: BackgroundPresetId;
  customDataUrl: string | null;
  opacity: number; // 0.25 .. 1.0
  blur: number; // 0 .. 12 px
}

export const DEFAULT_BACKGROUND_SETTINGS: BackgroundSettings = {
  preset: "architectural",
  customDataUrl: null,
  opacity: 0.92,
  blur: 0,
};

export const BACKGROUND_MAX_BYTES = 2 * 1024 * 1024; // 2 MB
export const BACKGROUND_RECOMMENDED_RESOLUTION = "1920 × 1080 px (o 2560 × 1440 px)";

export const BACKGROUND_PRESETS: {
  id: Exclude<BackgroundPresetId, "custom">;
  label: string;
  description: string;
  imageUrl: string | null;
}[] = [
  {
    id: "architectural",
    label: "Architectural Glass",
    description: "Predefinito istituzionale con onde in vetro satinato",
    imageUrl: "/images/bg_architectural_light.jpg",
  },
  {
    id: "abstract",
    label: "Seta Astratta",
    description: "Sfondo chiaro a velature morbide",
    imageUrl: "/images/dashboard/10_canvas_abstract.jpg",
  },
  {
    id: "minimal",
    label: "Minimal Clean",
    description: "Sfondo neutro senza immagine fotografica",
    imageUrl: null,
  },
];

const STORAGE_KEY = "autify_evo_background_v1";
const CHANGE_EVENT = "autify-background-changed";

export function loadBackgroundSettings(): BackgroundSettings {
  if (typeof window === "undefined") return DEFAULT_BACKGROUND_SETTINGS;
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return DEFAULT_BACKGROUND_SETTINGS;
    const parsed = JSON.parse(raw) as Partial<BackgroundSettings>;
    return {
      preset: parsed.preset ?? DEFAULT_BACKGROUND_SETTINGS.preset,
      customDataUrl: parsed.customDataUrl ?? null,
      opacity:
        typeof parsed.opacity === "number"
          ? Math.min(1, Math.max(0.2, parsed.opacity))
          : DEFAULT_BACKGROUND_SETTINGS.opacity,
      blur:
        typeof parsed.blur === "number"
          ? Math.min(12, Math.max(0, parsed.blur))
          : DEFAULT_BACKGROUND_SETTINGS.blur,
    };
  } catch {
    return DEFAULT_BACKGROUND_SETTINGS;
  }
}

export function saveBackgroundSettings(next: BackgroundSettings): void {
  if (typeof window === "undefined") return;
  window.localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
  window.dispatchEvent(new CustomEvent(CHANGE_EVENT, { detail: next }));
}

export function subscribeBackgroundSettings(
  cb: (settings: BackgroundSettings) => void
): () => void {
  if (typeof window === "undefined") return () => {};
  const handler = (e: Event) => {
    const custom = e as CustomEvent<BackgroundSettings>;
    cb(custom.detail ?? loadBackgroundSettings());
  };
  window.addEventListener(CHANGE_EVENT, handler);
  return () => window.removeEventListener(CHANGE_EVENT, handler);
}

export function resolveBackgroundImageUrl(
  settings: BackgroundSettings
): string | null {
  if (settings.preset === "custom") {
    return settings.customDataUrl || "/images/bg_architectural_light.jpg";
  }
  const found = BACKGROUND_PRESETS.find((p) => p.id === settings.preset);
  return found ? found.imageUrl : "/images/bg_architectural_light.jpg";
}
