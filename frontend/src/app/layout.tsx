import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "JujuyPoly — Monopoly de la Quebrada",
  description:
    "Juego de mesa online multijugador con temática de Jujuy, hitos provinciales, cartas rotas balanceadas, Pozo Comunitario y Modo Caos.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="es">
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        <link
          href="https://fonts.googleapis.com/css2?family=Outfit:wght@300;400;500;600;700;800&family=Playfair+Display:wght@600;700&display=swap"
          rel="stylesheet"
        />
      </head>
      <body className="min-h-screen bg-[#161210] text-[#f6efe4] font-[family-name:var(--font-outfit)] antialiased selection:bg-[#e09f3e]/30 selection:text-[#f6efe4]">
        {children}
      </body>
    </html>
  );
}
