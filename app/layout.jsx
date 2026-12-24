import "@fontsource-variable/inter";
import "./globals.css";

export const metadata = {
  title: { default: "El Turco 24", template: "%s · El Turco 24" },
  applicationName: "El Turco 24",
  icons: {
    icon: [{ url: "/favicon.png", type: "image/png" }, { url: "/favicon.ico", sizes: "any" }],
    shortcut: "/favicon.png",
    apple: "/apple-touch-icon.png",
  },
  description: "El Turco 24: seçtiğin kaynaklardan yerel ve ulusal haberleri, canlı yayınları ve piyasaları tek ekranda toplayan haber paneli.",
  robots: { index: false, follow: false },
};

export const viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#1558C0" },
    { media: "(prefers-color-scheme: dark)", color: "#0A1730" },
  ],
};

// Sayfa boyanmadan önce gece/gündüz modunu uygula (yanıp sönmeyi önler)
const THEME_SCRIPT = `try{var t=localStorage.getItem("hm-theme");if(!t)t=matchMedia("(prefers-color-scheme: dark)").matches?"dark":"light";document.documentElement.dataset.theme=t}catch(e){document.documentElement.dataset.theme="light"}`;

export default function RootLayout({ children }) {
  return (
    <html lang="tr" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: THEME_SCRIPT }} />
        <link rel="dns-prefetch" href="https://www.youtube-nocookie.com" />
      </head>
      <body>{children}</body>
    </html>
  );
}
