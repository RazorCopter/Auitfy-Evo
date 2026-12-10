import type { Metadata } from "next";
import { Plus_Jakarta_Sans } from "next/font/google";
import { Toaster } from "sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import { AuditDegradedListener } from "@/components/shell/AuditDegradedListener";
import { APP_VERSION } from "@/lib/version";
import "./globals.css";

const plusJakarta = Plus_Jakarta_Sans({
  subsets: ["latin"],
  variable: "--font-plus-jakarta",
  weight: ["400", "500", "600", "700", "800"],
});

export const metadata: Metadata = {
  title: `Autify Evo v${APP_VERSION}`,
  description:
    "Piattaforma educativa multidimensionale per la valutazione e il supporto nell'autismo",
  icons: {
    icon: "/favicon.png",
    apple: "/icons/Icon-192.png",
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="it" className={plusJakarta.variable}>
      <head>
        <link rel="manifest" href="/manifest.json" crossOrigin="use-credentials" />
      </head>
      <body className="min-h-screen bg-background text-foreground antialiased">
        <TooltipProvider delayDuration={250}>
          <AuditDegradedListener />
          {children}
          <Toaster position="top-right" richColors closeButton />
        </TooltipProvider>
      </body>
    </html>
  );
}
