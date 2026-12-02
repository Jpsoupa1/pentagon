import { SerwistProvider } from "@serwist/turbopack/react";
import { GeistMono } from "geist/font/mono";
import type { Metadata, Viewport } from "next";
import { Inter } from "next/font/google";
import "@/styles/globals.css";
import { aparenciaDoUsuario } from "@/server/aparencia";

// Inter variável cobre os pesos 400 a 800 do design; a Geist Mono fica só para trechos de código.
const inter = Inter({ subsets: ["latin"], variable: "--font-inter", display: "swap" });

export const metadata: Metadata = {
  applicationName: "Pentagon",
  title: { default: "Pentagon", template: "%s · Pentagon" },
  description: "Aulas, provas, estudos, estágio e rotina pessoal num lugar só.",
  appleWebApp: { capable: true, title: "Pentagon", statusBarStyle: "default" },
  formatDetection: { telephone: false },
  icons: {
    icon: [{ url: "/icons/icon.svg", type: "image/svg+xml" }],
    apple: [{ url: "/icons/apple-touch-icon.png", sizes: "180x180" }],
  },
};

export const viewport: Viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#EEF0F6" },
    { media: "(prefers-color-scheme: dark)", color: "#0B0C10" },
  ],
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
};

export default async function RootLayout({ children }: LayoutProps<"/">) {
  // Os atributos vêm do servidor para a página já chegar com o tema certo, sem piscar.
  const { tema, destaque, movimento } = await aparenciaDoUsuario();
  return (
    <html
      lang="pt-BR"
      className={`${inter.variable} ${GeistMono.variable}`}
      data-tema={tema}
      data-destaque={destaque}
      data-movimento={movimento}
    >
      <body>
        <SerwistProvider
          swUrl="/serwist/sw.js"
          disable={process.env.NODE_ENV === "development"}
          reloadOnOnline={false}
        >
          {children}
        </SerwistProvider>
      </body>
    </html>
  );
}
