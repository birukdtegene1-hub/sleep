import type { Metadata } from "next";
import { LullProvider } from "@/components/LullProvider";
import AmbientBackground from "@/components/layout/AmbientBackground";
import Header from "@/components/layout/Header";
import Navigation from "@/components/layout/Navigation";
import RingingOverlay from "@/components/layout/RingingOverlay";
import siteContent from "@/content/site.json";
import "./globals.css";

export const metadata: Metadata = {
  title: siteContent.title,
  description: siteContent.description,
  icons: { icon: "/icon.svg" },
};

const THEME_INIT_SCRIPT = `
(() => {
  try {
    const saved = localStorage.getItem('lull.theme.v1');
    const prefersDark = window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches;
    const dark = saved === 'dark' || ((saved === 'system' || !saved) && prefersDark);
    document.documentElement.classList.toggle('dark', dark);
    const meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.setAttribute('content', dark ? '#202136' : '#fcfaf6');
  } catch {}
})();
`;

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en" suppressHydrationWarning>
      <head>
        <meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover" />
        <meta name="theme-color" content="#fcfaf6" />
        <script dangerouslySetInnerHTML={{ __html: THEME_INIT_SCRIPT }} />
      </head>
      <body>
        <LullProvider>
          <AmbientBackground />
          <div className="relative mx-auto flex min-h-dvh w-full max-w-md flex-col px-5 pb-32 pt-5">
            <Header />
            {children}
          </div>
          <Navigation />
          <RingingOverlay />
        </LullProvider>
      </body>
    </html>
  );
}
