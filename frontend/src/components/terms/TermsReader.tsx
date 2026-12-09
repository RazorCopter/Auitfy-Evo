"use client";

import { useId, useRef } from "react";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import { Button } from "@/components/ui/button";
import { triggerBrowserDownload } from "@/lib/api/client";
import { termsDate, type TermsDocument } from "./terms-api";

export function TermsReader({ document: terms }: { document: TermsDocument }) {
  const sectionId = useId();
  const article = useRef<HTMLElement>(null);
  const index = [...terms.markdown.matchAll(/^## (\d+)\. (.+)$/gm)];
  const headingId = (number: string) => sectionId + "-articolo-" + number;

  function print() {
    if (!article.current) return;
    const frame = document.createElement("iframe");
    frame.title = "Anteprima di stampa dei termini";
    frame.className = "fixed bottom-0 right-0 h-0 w-0 border-0";
    document.body.appendChild(frame);
    const target = frame.contentDocument;
    const printer = frame.contentWindow;
    if (!target || !printer) {
      frame.remove();
      return;
    }
    target.documentElement.lang = "it";
    target.title = "Autify · Termini " + terms.version;
    target.body.append(target.importNode(article.current, true));
    printer.addEventListener("afterprint", () => frame.remove(), { once: true });
    printer.focus();
    printer.print();
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm text-muted-foreground">
          {terms.effective_at ? "Versione " + terms.version + " · " : ""}Ultimo aggiornamento {termsDate(terms.published_at)}
        </p>
        <div className="flex flex-wrap gap-2">
          <Button type="button" variant="outline" size="sm" onClick={() =>
            triggerBrowserDownload(new Blob([terms.markdown], { type: "text/markdown;charset=utf-8" }),
              "autify-termini-" + terms.version + ".md")
          }>Scarica Markdown</Button>
          <Button type="button" variant="outline" size="sm" onClick={print}>Stampa</Button>
        </div>
      </div>
      <div className="grid gap-5 md:grid-cols-[minmax(12rem,1fr)_minmax(0,3fr)]">
        {index.length > 0 && (
          <nav aria-label="Indice degli articoli" tabIndex={0} className="max-h-44 overflow-y-auto rounded-xl border bg-muted/30 p-4 md:max-h-none md:self-start">
            <p className="mb-2 text-sm font-semibold">Indice degli articoli</p>
            <ol className="space-y-1.5 text-sm">
              {index.map(([, number, title]) => (
                <li key={number}>
                  <a className="inline-block rounded py-0.5 text-foreground underline-offset-4 hover:underline focus-visible:outline-2 focus-visible:outline-ring"
                    href={"#" + headingId(number)}
                    onClick={(event) => {
                      const heading = document.getElementById(headingId(number));
                      if (heading) {
                        event.preventDefault();
                        heading.focus();
                        heading.scrollIntoView({ block: "start" });
                      }
                    }}>{number}. {title.trim()}</a>
                </li>
              ))}
            </ol>
          </nav>
        )}
        <article ref={article} className="min-w-0 space-y-3 break-words rounded-xl border bg-background p-4 text-sm leading-7 sm:p-6">
          <ReactMarkdown
            remarkPlugins={[remarkGfm]}
            skipHtml
            disallowedElements={["img"]}
            components={{
              h1: ({ children }) => <h2 className="text-xl font-bold">{children}</h2>,
              h2: ({ children }) => {
                const number = typeof children === "string" ? /^(\d+)\./.exec(children)?.[1] : undefined;
                return <h3 id={number ? headingId(number) : undefined} tabIndex={-1}
                  className="scroll-mt-4 pt-3 text-base font-semibold focus-visible:outline-2">{children}</h3>;
              },
              ul: ({ children }) => <ul className="list-disc space-y-1 pl-6">{children}</ul>,
              ol: ({ children }) => <ol className="list-decimal space-y-1 pl-6">{children}</ol>,
              a: ({ children, href }) => <a href={href} className="underline">{children}</a>,
            }}
          >{terms.markdown}</ReactMarkdown>
        </article>
      </div>
    </div>
  );
}
