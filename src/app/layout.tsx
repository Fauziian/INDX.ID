import type { Metadata } from "next";
import "@fontsource/plus-jakarta-sans/400.css";
import "@fontsource/plus-jakarta-sans/500.css";
import "@fontsource/plus-jakarta-sans/600.css";
import "@fontsource/plus-jakarta-sans/700.css";
import "@fontsource/jetbrains-mono/400.css";
import "@fontsource/jetbrains-mono/500.css";
import "@fontsource/jetbrains-mono/600.css";
import "./globals.css";

export const metadata: Metadata = {
  title: "INDX.ID - Portal Pantauan Harga Pangan Pokok, IHSG, & saham Global",
  description:
    "INDX.ID - Portal Pantauan Harga Pangan Pokok, IHSG, & saham Global dengan data harga kebutuhan sehari-hari, pergerakan saham Indonesia (IDX), kurs USD/IDR, serta saham Global.",
  icons: {
    icon: [
      { url: "/images/indx-icon.png", type: "image/png" },
      { url: "/favicon.ico" },
    ],
    shortcut: "/images/indx-icon.png",
    apple: "/images/indx-icon.png",
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="id">
      <body className="min-h-screen bg-[#F6F5F2] text-[#141413] antialiased selection:bg-[#1E3A5F] selection:text-white">
        {children}
      </body>
    </html>
  );
}
