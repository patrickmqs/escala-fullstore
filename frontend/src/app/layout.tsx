import "./globals.css";
import Link from "next/link";
import type { ReactNode } from "react";

export const metadata = { title: "Escala 5x2 - Loja L004" };

export default function Layout({ children }: { children: ReactNode }) {
  return (
    <html lang="pt-BR">
      <body>
        <header className="topo">
          <strong>Escala da loja</strong>
          <nav aria-label="Principal" style={{ display: "flex", gap: 8 }}>
            <Link href="/">Início</Link>
            <Link href="/colaboradores">Colaboradores</Link>
            <Link href="/escala">Escala</Link>
          </nav>
        </header>
        <main>{children}</main>
      </body>
    </html>
  );
}
