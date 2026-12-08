"use client";

interface Item { amostra: string; classe?: string; nome: string; texto: string }
interface Grupo { titulo: string; itens: Item[] }

const GRUPOS: Grupo[] = [
  {
    titulo: "Células",
    itens: [
      { amostra: "✔ Trab", classe: "leg-trab", nome: "Trabalha", texto: "A pessoa está escalada no dia." },
      { amostra: "– Folga", classe: "leg-folga", nome: "Folga", texto: "A pessoa não trabalha no dia." },
      { amostra: "Férias", classe: "leg-ind", nome: "Indisponível", texto: "Admissão, desligamento, férias, atestado ou imprevisto. A célula fica bloqueada." },
    ],
  },
  {
    titulo: "Marcações",
    itens: [
      { amostra: "🔒", classe: "leg-trava", nome: "Travada", texto: "Fixada à mão: a sugestão automática não altera." },
      { amostra: "📌", nome: "Folga fixa", texto: "Dia da semana em que a pessoa sempre folga." },
    ],
  },
  {
    titulo: "Alertas",
    itens: [
      { amostra: "Folga", classe: "leg-borda", nome: "Borda vermelha", texto: "Ponto de atenção naquela célula. Passe o mouse para ver o motivo." },
      { amostra: "Semana", classe: "leg-semana", nome: "Faixa na linha", texto: "Semana da pessoa fora do regime de folgas." },
      { amostra: "Dia", classe: "leg-col", nome: "Coluna destacada", texto: "Dia abaixo da cobertura mínima." },
      { amostra: "⚠ 2/3", classe: "leg-baixo", nome: "Cobertura baixa", texto: "No rodapé: cobertura do dia / mínimo. Meio período conta 0,5 na cobertura." },
    ],
  },
];

export default function Legenda() {
  return (
    <section className="legenda" aria-label="Legenda da grade">
      {GRUPOS.map((g) => (
        <div key={g.titulo} className="leg-grupo">
          <h3 className="leg-titulo">{g.titulo}</h3>
          <ul>
            {g.itens.map((i) => (
              <li key={i.nome}>
                <span className={`leg-amostra ${i.classe ?? ""}`} aria-hidden>{i.amostra}</span>
                <span className="leg-desc"><strong>{i.nome}</strong><span>{i.texto}</span></span>
              </li>
            ))}
          </ul>
        </div>
      ))}
    </section>
  );
}
