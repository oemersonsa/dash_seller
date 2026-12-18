import type { Metadata } from "next";
import { IBM_Plex_Sans } from "next/font/google";
import type { ReactNode } from "react";
import "./globals.css";

export const metadata: Metadata = {
  title: "Dash Seller",
  description: "Controle de vendas de marketplaces",
  icons: {
    icon: "/images/icone-dash-seller.png",
    apple: "/images/icone-dash-seller.png",
  },
};

const ibmPlexSans = IBM_Plex_Sans({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-ibm-plex-sans",
  display: "swap",
});

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="pt-BR" className={ibmPlexSans.variable}>
      <body className="bg-fundo font-sans text-tinta antialiased">
        {children}
      </body>
    </html>
  );
}
