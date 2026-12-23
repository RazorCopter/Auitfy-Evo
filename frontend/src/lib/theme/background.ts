export type ThemeMode = "light" | "dark";

export type BackgroundPresetId =
  | "puzzle"
  | "architectural"
  | "abstract"
  | "costellazione"
  | "incastro"
  | "infinito"
  | "percorso"
  | "mosaico"
  | "minimal"
  | "custom";

export interface BackgroundSettings {
  preset: BackgroundPresetId;
  customDataUrl: string | null;
  opacity: number; // 0.25 .. 1.0
  blur: number; // 0 .. 12 px
}

export const DEFAULT_BACKGROUND_SETTINGS: BackgroundSettings = {
  preset: "puzzle",
  customDataUrl: null,
  opacity: 0.96,
  blur: 0,
};

export const BACKGROUND_MAX_BYTES = 2 * 1024 * 1024; // 2 MB
export const BACKGROUND_RECOMMENDED_RESOLUTION =
  "1920 × 1080 px (o 2560 × 1440 px)";

export const BACKGROUND_PRESETS: {
  id: Exclude<BackgroundPresetId, "custom">;
  label: string;
  description: string;
  lightImageUrl: string | null;
  darkImageUrl: string | null;
}[] = [
  {
    id: "puzzle",
    label: "Puzzle Glass (Auto Light/Dark)",
    description: "Predefinito Autify-Evo: si adatta automaticamente a tema chiaro e scuro",
    lightImageUrl: "/images/bg_puzzle_light.jpg",
    darkImageUrl: "/images/bg_puzzle_dark.jpg",
  },
  {
    id: "architectural",
    label: "Architectural Glass",
    description: "Onde minimali in vetro satinato",
    lightImageUrl: "/images/bg_architectural_light.jpg",
    darkImageUrl: "/images/bg_architectural_dark.jpg",
  },
  {
    id: "abstract",
    label: "Seta Astratta",
    description: "Sfondo a velature morbide",
    lightImageUrl: "/images/dashboard/10_canvas_abstract.jpg",
    darkImageUrl: "/images/bg_abstract_dark.jpg",
  },
  {
    id: "costellazione",
    label: "Costellazione",
    description: "Tasselli di puzzle uniti da fili di luce",
    lightImageUrl: "/images/bg_costellazione_light.jpg",
    darkImageUrl: "/images/bg_costellazione_dark.jpg",
  },
  {
    id: "incastro",
    label: "Incastro",
    description: "Due tasselli che si uniscono",
    lightImageUrl: "/images/bg_incastro_light.jpg",
    darkImageUrl: "/images/bg_incastro_dark.jpg",
  },
  {
    id: "infinito",
    label: "Infinito",
    description: "Il simbolo della neurodiversità in vetro colorato",
    lightImageUrl: "/images/bg_infinito_light.jpg",
    darkImageUrl: "/images/bg_infinito_dark.jpg",
  },
  {
    id: "percorso",
    label: "Percorso",
    description: "Passi in crescita lungo una scia luminosa",
    lightImageUrl: "/images/bg_percorso_light.jpg",
    darkImageUrl: "/images/bg_percorso_dark.jpg",
  },
  {
    id: "mosaico",
    label: "Mosaico",
    description: "Tessere esagonali in vetro",
    lightImageUrl: "/images/bg_mosaico_light.jpg",
    darkImageUrl: "/images/bg_mosaico_dark.jpg",
  },
  {
    id: "minimal",
    label: "Minimal Clean",
    description: "Sfondo neutro senza immagine fotografica",
    lightImageUrl: null,
    darkImageUrl: null,
  },
];

const BG_STORAGE_KEY = "autify_evo_background_v2";
const BG_CHANGE_EVENT = "autify-background-changed";

const THEME_STORAGE_KEY = "autify_evo_theme_mode_v1";
const THEME_CHANGE_EVENT = "autify-theme-mode-changed";

export function loadThemeMode(): ThemeMode {
  if (typeof window === "undefined") return "light";
  try {
    const raw = window.localStorage.getItem(THEME_STORAGE_KEY);
    return raw === "dark" ? "dark" : "light";
  } catch {
    return "light";
  }
}

export function applyThemeModeToDom(mode: ThemeMode): void {
  if (typeof document === "undefined") return;
  const root = document.documentElement;
  if (mode === "dark") {
    root.classList.add("dark");
    root.style.colorScheme = "dark";
  } else {
    root.classList.remove("dark");
    root.style.colorScheme = "light";
  }
}

export function saveThemeMode(mode: ThemeMode): void {
  if (typeof window === "undefined") return;
  window.localStorage.setItem(THEME_STORAGE_KEY, mode);
  applyThemeModeToDom(mode);
  window.dispatchEvent(new CustomEvent(THEME_CHANGE_EVENT, { detail: mode }));
}

export function subscribeThemeMode(cb: (mode: ThemeMode) => void): () => void {
  if (typeof window === "undefined") return () => {};
  const handler = (e: Event) => {
    const custom = e as CustomEvent<ThemeMode>;
    cb(custom.detail ?? loadThemeMode());
  };
  window.addEventListener(THEME_CHANGE_EVENT, handler);
  return () => window.removeEventListener(THEME_CHANGE_EVENT, handler);
}

export function loadBackgroundSettings(): BackgroundSettings {
  if (typeof window === "undefined") return DEFAULT_BACKGROUND_SETTINGS;
  try {
    const raw = window.localStorage.getItem(BG_STORAGE_KEY);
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
  window.localStorage.setItem(BG_STORAGE_KEY, JSON.stringify(next));
  window.dispatchEvent(new CustomEvent(BG_CHANGE_EVENT, { detail: next }));
}

export function subscribeBackgroundSettings(
  cb: (settings: BackgroundSettings) => void
): () => void {
  if (typeof window === "undefined") return () => {};
  const handler = (e: Event) => {
    const custom = e as CustomEvent<BackgroundSettings>;
    cb(custom.detail ?? loadBackgroundSettings());
  };
  window.addEventListener(BG_CHANGE_EVENT, handler);
  return () => window.removeEventListener(BG_CHANGE_EVENT, handler);
}

export function resolveBackgroundImageUrl(
  settings: BackgroundSettings,
  mode: ThemeMode = "light"
): string | null {
  if (settings.preset === "custom") {
    return (
      settings.customDataUrl ||
      (mode === "dark"
        ? "/images/bg_puzzle_dark.jpg"
        : "/images/bg_puzzle_light.jpg")
    );
  }
  const found = BACKGROUND_PRESETS.find((p) => p.id === settings.preset);
  if (!found) {
    return mode === "dark"
      ? "/images/bg_puzzle_dark.jpg"
      : "/images/bg_puzzle_light.jpg";
  }
  return mode === "dark" ? found.darkImageUrl : found.lightImageUrl;
}
