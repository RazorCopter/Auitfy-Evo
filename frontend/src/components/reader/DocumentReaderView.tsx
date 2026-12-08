"use client";

import { useMemo, useState } from "react";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import {
  ArrowLeft,
  Copy,
  Download,
  Minus,
  Plus,
  ZoomIn,
  ZoomOut,
} from "lucide-react";
import { toast } from "sonner";
import type { Patient } from "@/lib/types";
import { Button } from "@/components/ui/button";

type ReaderTheme = "standard" | "warm" | "dark";

interface DocumentReaderViewProps {
  patient: Patient;
  report: string;
  isExportingPdf?: boolean;
  onExportPdf: () => void;
  onBack: () => void;
}

const THEME_STYLES: Record<
  ReaderTheme,
  { bg: string; sheet: string; text: string; border: string; label: string }
> = {
  standard: {
    bg: "bg-slate-100",
    sheet: "bg-white",
    text: "text-slate-800",
    border: "border-slate-200",
    label: "Standard",
  },
  warm: {
    bg: "bg-[#F7F5F0]",
    sheet: "bg-[#FFFDF9]",
    text: "text-[#2C241E]",
    border: "border-[#EFE9DC]",
    label: "Avorio",
  },
  dark: {
    bg: "bg-slate-900",
    sheet: "bg-slate-800",
    text: "text-slate-100",
    border: "border-slate-700",
    label: "Notturno",
  },
};

export function DocumentReaderView({
  patient,
  report,
  isExportingPdf = false,
  onExportPdf,
  onBack,
}: DocumentReaderViewProps) {
  const [theme, setTheme] = useState<ReaderTheme>("standard");
  const [fontSize, setFontSize] = useState(15);
  const [zoom, setZoom] = useState(1);

  const pages = useMemo(() => {
    const split = report.split(/\n---\s*\n|\n---\n/);
    const clean = split.filter((p) => p.trim().length > 0);
    return clean.length > 0 ? clean : [report];
  }, [report]);

  const style = THEME_STYLES[theme];

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(report);
      toast.success("Testo della relazione copiato negli appunti!");
    } catch {
      toast.error("Impossibile copiare negli appunti.");
    }
  };

  return (
    <div className={`min-h-[calc(100vh-4rem)] ${style.bg} transition-colors`}>
      {/* Toolbar */}
      <div className="sticky top-0 z-10 flex flex-wrap items-center justify-between gap-3 border-b border-border bg-card px-4 py-3 shadow-xs">
        <div className="flex items-center gap-3">
          <Button
            variant="ghost"
            size="sm"
            onClick={onBack}
            className="gap-1.5 rounded-xl"
          >
            <ArrowLeft className="h-4 w-4" />
            Chiudi Lettore
          </Button>
          <span className="text-sm font-extrabold text-foreground">
            Relazione Educativa — {patient.cognome} {patient.nome}
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center rounded-xl border border-border bg-secondary/40 p-0.5 text-xs">
            {(Object.keys(THEME_STYLES) as ReaderTheme[]).map((key) => (
              <button
                key={key}
                type="button"
                onClick={() => setTheme(key)}
                className={`rounded-lg px-2.5 py-1 font-bold ${
                  theme === key
                    ? "bg-card text-primary shadow-xs"
                    : "text-muted-foreground"
                }`}
              >
                {THEME_STYLES[key].label}
              </button>
            ))}
          </div>

          <div className="flex items-center gap-1 rounded-xl border border-border bg-card px-2 py-1 text-xs">
            <button
              type="button"
              onClick={() => setFontSize((f) => Math.max(12, f - 1))}
              aria-label="Riduci testo"
            >
              <Minus className="h-3.5 w-3.5" />
            </button>
            <span className="px-1 font-bold">{fontSize}px</span>
            <button
              type="button"
              onClick={() => setFontSize((f) => Math.min(22, f + 1))}
              aria-label="Ingrandisci testo"
            >
              <Plus className="h-3.5 w-3.5" />
            </button>
          </div>

          <div className="flex items-center gap-1 rounded-xl border border-border bg-card px-2 py-1 text-xs">
            <button
              type="button"
              onClick={() => setZoom((z) => Math.max(0.8, Number((z - 0.1).toFixed(1))))}
              aria-label="Zoom out"
            >
              <ZoomOut className="h-3.5 w-3.5" />
            </button>
            <span className="px-1 font-bold">{Math.round(zoom * 100)}%</span>
            <button
              type="button"
              onClick={() => setZoom((z) => Math.min(1.4, Number((z + 0.1).toFixed(1))))}
              aria-label="Zoom in"
            >
              <ZoomIn className="h-3.5 w-3.5" />
            </button>
          </div>

          <Button
            variant="outline"
            size="sm"
            onClick={handleCopy}
            className="gap-1.5 rounded-xl text-xs font-semibold"
          >
            <Copy className="h-3.5 w-3.5" />
            Copia
          </Button>
          <Button
            size="sm"
            onClick={onExportPdf}
            disabled={isExportingPdf}
            className="gap-1.5 rounded-xl text-xs font-bold"
          >
            <Download className="h-3.5 w-3.5" />
            {isExportingPdf ? "Esportazione..." : "Esporta PDF"}
          </Button>
        </div>
      </div>

      {/* Pagine */}
      <div className="mx-auto max-w-4xl space-y-6 p-4 sm:p-8">
        {pages.map((pageText, idx) => (
          <article
            key={idx}
            style={{
              fontSize: `${fontSize * zoom}px`,
              lineHeight: 1.65,
            }}
            className={`rounded-2xl border ${style.border} ${style.sheet} ${style.text} p-6 sm:p-10 shadow-sm`}
          >
            <div className="mb-4 flex items-center justify-between border-b border-current/10 pb-2 text-[11px] opacity-60 font-semibold">
              <span>
                Autify Evo · {patient.cognome} {patient.nome}
              </span>
              <span>
                Pagina {idx + 1} di {pages.length}
              </span>
            </div>
            <div className="space-y-3 [&_h1]:text-xl [&_h1]:font-extrabold [&_h2]:text-lg [&_h2]:font-extrabold [&_h2]:mt-5 [&_h3]:text-base [&_h3]:font-bold [&_h3]:mt-4 [&_ul]:list-disc [&_ul]:pl-5 [&_ol]:list-decimal [&_ol]:pl-5 [&_strong]:font-bold [&_table]:w-full [&_table]:border-collapse [&_th]:border [&_th]:border-current/20 [&_th]:p-2 [&_td]:border [&_td]:border-current/20 [&_td]:p-2">
              <ReactMarkdown remarkPlugins={[remarkGfm]}>
                {pageText.trim()}
              </ReactMarkdown>
            </div>
          </article>
        ))}
      </div>
    </div>
  );
}
