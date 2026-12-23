"use client";

import { useEffect, useState, type ChangeEvent } from "react";
import {
  ImageIcon,
  RotateCcw,
  Upload,
  CheckCircle2,
  Info,
  Sun,
  Moon,
} from "lucide-react";
import { toast } from "sonner";
import {
  BACKGROUND_MAX_BYTES,
  BACKGROUND_PRESETS,
  BACKGROUND_RECOMMENDED_RESOLUTION,
  DEFAULT_BACKGROUND_SETTINGS,
  loadBackgroundSettings,
  loadThemeMode,
  saveBackgroundSettings,
  saveThemeMode,
  subscribeThemeMode,
  type BackgroundSettings,
  type ThemeMode,
} from "@/lib/theme/background";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";

export function BackgroundSettingsPanel() {
  const [settings, setSettings] = useState<BackgroundSettings>(
    DEFAULT_BACKGROUND_SETTINGS
  );
  const [themeMode, setThemeMode] = useState<ThemeMode>("light");
  const [customDimensions, setCustomDimensions] = useState<string | null>(null);

  useEffect(() => {
    setSettings(loadBackgroundSettings());
    setThemeMode(loadThemeMode());
    return subscribeThemeMode(setThemeMode);
  }, []);

  const updateAndSave = (next: BackgroundSettings) => {
    setSettings(next);
    saveBackgroundSettings(next);
  };

  const handleThemeChange = (next: ThemeMode) => {
    setThemeMode(next);
    saveThemeMode(next);
  };

  const handleFileChange = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;

    if (!["image/jpeg", "image/png", "image/webp"].includes(file.type)) {
      toast.error("Formato non supportato. Usa WebP, JPEG o PNG.");
      return;
    }

    if (file.size > BACKGROUND_MAX_BYTES) {
      toast.error(
        `Immagine troppo pesante (${(file.size / 1024 / 1024).toFixed(
          2
        )} MB). Limite massimo: 2 MB.`
      );
      return;
    }

    const reader = new FileReader();
    reader.onload = () => {
      const dataUrl = typeof reader.result === "string" ? reader.result : null;
      if (!dataUrl) {
        toast.error("Impossibile leggere il file selezionato.");
        return;
      }
      const img = new Image();
      img.onload = () => {
        setCustomDimensions(`${img.naturalWidth} × ${img.naturalHeight} px`);
        updateAndSave({
          ...settings,
          preset: "custom",
          customDataUrl: dataUrl,
        });
        toast.success("Sfondo personalizzato applicato!");
      };
      img.onerror = () => {
        toast.error("Il file non risulta un'immagine valida.");
      };
      img.src = dataUrl;
    };
    reader.readAsDataURL(file);
  };

  return (
    <div className="autify-surface-card p-6 space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-blue-600 to-indigo-600 text-white shadow-sm shadow-blue-500/20">
            <ImageIcon className="h-5 w-5" />
          </div>
          <div>
            <h2 className="text-base font-extrabold text-foreground">
              Tema &amp; Sfondo Interfaccia
            </h2>
            <p className="text-xs text-muted-foreground">
              Scegli tra Liquid Glass Chiaro e Obsidian Executive Dark e personalizza lo sfondo
            </p>
          </div>
        </div>
        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={() => {
            setCustomDimensions(null);
            updateAndSave(DEFAULT_BACKGROUND_SETTINGS);
            toast.success("Sfondo predefinito ripristinato.");
          }}
          className="cursor-pointer gap-1.5 rounded-xl bg-card/80 hover:bg-card"
        >
          <RotateCcw className="h-3.5 w-3.5" />
          Ripristina predefinito
        </Button>
      </div>

      {/* Light / Dark Mode Selector */}
      <div className="space-y-2.5">
        <Label className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
          Modalità Tema
        </Label>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <button
            type="button"
            onClick={() => handleThemeChange("light")}
            className={`cursor-pointer flex items-center gap-3.5 rounded-2xl border p-4 text-left transition-all ${
              themeMode === "light"
                ? "border-primary bg-primary/8 ring-2 ring-primary/25 shadow-xs"
                : "border-border/80 bg-card/60 hover:bg-card"
            }`}
          >
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-amber-400 to-orange-500 text-white shadow-sm">
              <Sun className="h-5 w-5" />
            </div>
            <div>
              <p className="text-sm font-extrabold text-foreground">
                Tema Chiaro — Liquid Glass
              </p>
              <p className="text-[11px] text-muted-foreground">
                Vetro traslucido chiaro con sfondo Puzzle Light e Hero a contrasto
              </p>
            </div>
          </button>

          <button
            type="button"
            onClick={() => handleThemeChange("dark")}
            className={`cursor-pointer flex items-center gap-3.5 rounded-2xl border p-4 text-left transition-all ${
              themeMode === "dark"
                ? "border-primary bg-primary/12 ring-2 ring-primary/30 shadow-xs"
                : "border-border/80 bg-card/60 hover:bg-card"
            }`}
          >
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-slate-800 to-indigo-900 text-blue-300 shadow-sm border border-slate-700">
              <Moon className="h-5 w-5" />
            </div>
            <div>
              <p className="text-sm font-extrabold text-foreground">
                Tema Scuro — Obsidian Executive
              </p>
              <p className="text-[11px] text-muted-foreground">
                Vetro fumé scuro OLED con sfondo Puzzle Obsidian coordinato
              </p>
            </div>
          </button>
        </div>
      </div>

      {/* Preset Grid */}
      <div className="space-y-2.5 border-t border-border/70 pt-5">
        <Label className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
          Sfondi Predefiniti
        </Label>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {BACKGROUND_PRESETS.map((preset) => {
            const active = settings.preset === preset.id;
            const previewUrl =
              themeMode === "dark" ? preset.darkImageUrl : preset.lightImageUrl;
            return (
              <button
                key={preset.id}
                type="button"
                onClick={() =>
                  updateAndSave({ ...settings, preset: preset.id })
                }
                className={`cursor-pointer group overflow-hidden rounded-2xl border text-left transition-all ${
                  active
                    ? "border-primary bg-card ring-2 ring-primary/25 shadow-sm"
                    : "border-border/80 bg-card/70 hover:border-primary/35 hover:bg-card"
                }`}
              >
                <div className="relative aspect-video w-full overflow-hidden bg-gradient-to-br from-slate-100 via-blue-50/50 to-slate-200 dark:from-slate-900 dark:via-slate-800/50 dark:to-slate-800">
                  {previewUrl ? (
                    <img
                      src={previewUrl}
                      alt={preset.label}
                      className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
                    />
                  ) : (
                    <div className="flex h-full w-full items-center justify-center text-xs font-semibold text-muted-foreground">
                      Sfondo neutro pulito
                    </div>
                  )}
                  {active && (
                    <span className="absolute right-2.5 top-2.5 inline-flex items-center gap-1 rounded-full bg-primary px-2.5 py-0.5 text-[10px] font-bold text-white shadow-xs">
                      <CheckCircle2 className="h-3 w-3" />
                      Attivo
                    </span>
                  )}
                </div>
                <div className="p-3.5">
                  <p className="text-sm font-extrabold text-foreground">
                    {preset.label}
                  </p>
                  <p className="mt-0.5 text-[11px] text-muted-foreground leading-snug">
                    {preset.description}
                  </p>
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {/* Custom Upload + Specifiche tecniche */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12 border-t border-border/70 pt-5">
        <div className="lg:col-span-7 space-y-3">
          <Label className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
            Carica un&apos;immagine personalizzata
          </Label>
          <div className="flex flex-wrap items-center gap-3">
            <label className="inline-flex cursor-pointer items-center gap-2 rounded-xl border border-primary/30 bg-primary/10 px-4 py-2.5 text-xs font-bold text-primary transition-colors hover:bg-primary/15">
              <Upload className="h-4 w-4" />
              <span>Cambia sfondo da file...</span>
              <input
                type="file"
                accept="image/webp,image/jpeg,image/png"
                className="hidden"
                onChange={handleFileChange}
              />
            </label>
            {settings.customDataUrl && (
              <Button
                type="button"
                variant={settings.preset === "custom" ? "default" : "outline"}
                size="sm"
                onClick={() =>
                  updateAndSave({ ...settings, preset: "custom" })
                }
                className="cursor-pointer rounded-xl text-xs font-bold"
              >
                {settings.preset === "custom"
                  ? "Sfondo personalizzato attivo"
                  : "Usa immagine caricata"}
              </Button>
            )}
          </div>

          <div className="rounded-2xl border border-blue-200/80 dark:border-blue-500/25 bg-blue-50/70 dark:bg-blue-950/40 p-3.5 text-xs text-foreground/85 space-y-1">
            <div className="flex items-center gap-1.5 font-extrabold text-primary">
              <Info className="h-4 w-4" />
              Requisiti immagine consigliati
            </div>
            <p>
              • <strong>Risoluzione consigliata:</strong>{" "}
              {BACKGROUND_RECOMMENDED_RESOLUTION} (formato 16:9)
            </p>
            <p>
              • <strong>Dimensione massima file:</strong>{" "}
              <strong>2 MB</strong> (formati WebP, JPEG, PNG)
            </p>
            {customDimensions && (
              <p className="text-emerald-700 dark:text-emerald-400 font-semibold pt-0.5">
                Immagine caricata: {customDimensions}
              </p>
            )}
          </div>
        </div>

        {/* Fine-tuning sliders */}
        <div className="lg:col-span-5 space-y-4 rounded-2xl border border-border/80 bg-card/60 p-4">
          <div className="space-y-1.5">
            <div className="flex items-center justify-between text-xs font-bold">
              <span>Intensità / Opacità Sfondo</span>
              <span className="tabular-nums text-primary">
                {Math.round(settings.opacity * 100)}%
              </span>
            </div>
            <input
              type="range"
              min={20}
              max={100}
              step={5}
              value={Math.round(settings.opacity * 100)}
              onChange={(e) =>
                updateAndSave({
                  ...settings,
                  opacity: Number(e.target.value) / 100,
                })
              }
              className="w-full accent-primary cursor-pointer"
            />
          </div>

          <div className="space-y-1.5">
            <div className="flex items-center justify-between text-xs font-bold">
              <span>Sfocatura Sfondo</span>
              <span className="tabular-nums text-primary">{settings.blur} px</span>
            </div>
            <input
              type="range"
              min={0}
              max={12}
              step={1}
              value={settings.blur}
              onChange={(e) =>
                updateAndSave({
                  ...settings,
                  blur: Number(e.target.value),
                })
              }
              className="w-full accent-primary cursor-pointer"
            />
          </div>
        </div>
      </div>
    </div>
  );
}
