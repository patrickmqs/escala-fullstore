import "./globals.css";
import Link from "next/link";
import { Space_Grotesk } from "next/font/google";
import type { ReactNode } from "react";
import Nav from "@/components/Nav";

const space = Space_Grotesk({ subsets: ["latin"], weight: ["300", "400", "500", "600", "700"], variable: "--font-space", display: "swap" });

export const metadata = { title: "Escala 5x2 - Loja L004 | FullStore" };

export default function Layout({ children }: { children: ReactNode }) {
  return (
    <html lang="pt-BR" className={space.variable}>
      <body>
        <header className="topo">
          <div className="topo-in">
            <Link href="/" className="marca" aria-label="FullStore, início">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src="/logo-fullstore.png" alt="" width={34} height={34} />
              <span>FullStore</span>
              <small>Escala da loja</small>
            </Link>
            <Nav />
          </div>
        </header>
        <main>{children}</main>
        <footer className="rodape">FullStore · Escala 5x2 · Dados fictícios para o desafio de estágio</footer>
      </body>
    </html>
  );
}
