import "@fontsource-variable/inter";
import "./globals.css";

export const metadata = {
  title: "Haber Masası",
  description: "Seçtiğin kaynaklardan yerel ve ulusal haberleri tek masada toplayan kişisel haber paneli.",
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
      </head>
      <body>{children}</body>
    </html>
  );
}
