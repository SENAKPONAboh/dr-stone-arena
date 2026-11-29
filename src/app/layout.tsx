import type { Metadata, Viewport } from "next";
import localFont from "next/font/local";
import "./globals.css";
import "@/styles/monetise.css";
import "@/styles/boutique-fx.css";
import "@/styles/logo.css";
import "@/styles/grade-fx.css";
import ThemeProvider from '@/components/ThemeProvider';
import PwaRegistrar from '@/components/PwaRegistrar';
import LaunchSplash from '@/components/LaunchSplash';
import NextTopLoader from 'nextjs-toploader';

// Polices embarquées dans le projet (fichiers woff2 variables, licence OFL, issus de @fontsource-variable) :
// le build ne télécharge plus rien chez Google Fonts (le build Render échouait sur ce téléchargement).
const inter = localFont({ src: "./fonts/inter-latin-wght-normal.woff2", weight: "100 900" });
const unbounded = localFont({ src: "./fonts/unbounded-latin-wght-normal.woff2", weight: "200 900", variable: "--font-unbounded", display: "swap" });
const figtree = localFont({ src: "./fonts/figtree-latin-wght-normal.woff2", weight: "300 900", variable: "--font-figtree", display: "swap" });

export const metadata: Metadata = {
  title: "Dr. Stone Arena",
  description: "Plateforme intelligente de progression médicale",
  manifest: "/manifest.json",
  appleWebApp: {
    capable: true,
    statusBarStyle: 'black',
    title: 'Dr. Stone Arena',
  },
  icons: {
    icon: '/icon-192.png',
    apple: '/apple-icon.png',
  }
};

export const viewport: Viewport = {
  themeColor: "#04070e",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="fr" suppressHydrationWarning>
      <body className={`${inter.className} ${unbounded.variable} ${figtree.variable}`}>
        {/* Décide avant l'affichage si l'écran d'ouverture animé doit jouer (1 fois par session ; pas sur l'intro « / » qui a déjà le logo animé) */}
        <script dangerouslySetInnerHTML={{ __html: "try{if(!sessionStorage.getItem('arena-splash')&&location.pathname!=='/')document.documentElement.dataset.splash='1'}catch(e){}" }} />
        <LaunchSplash />
        <NextTopLoader
          color="#3b82f6"
          height={4}
          showSpinner={false}
          crawlSpeed={200}
        />
        <ThemeProvider>
          <PwaRegistrar />
          {children}
        </ThemeProvider>
      </body>
    </html>
  );
}