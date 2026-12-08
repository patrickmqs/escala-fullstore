"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";

const LINKS = [
  { href: "/", rotulo: "Início" },
  { href: "/colaboradores", rotulo: "Colaboradores" },
  { href: "/escala", rotulo: "Escala" },
];

export default function Nav() {
  const path = usePathname() || "/";
  const ativo = (h: string) => (h === "/" ? path === "/" : path === h || path.startsWith(h + "/"));
  return (
    <nav className="nav" aria-label="Principal">
      {LINKS.map((l) => (
        <Link key={l.href} href={l.href} aria-current={ativo(l.href) ? "page" : undefined}>{l.rotulo}</Link>
      ))}
    </nav>
  );
}
