// Impacto de ausencias e sugestao de cobertura (modo reparo). Nao grava nada.
import { diaSemana } from './datas.js';
import { reparar } from './sugerir.js';
import { verificar } from './verificar.js';

export function cobrir({ loja, colaboradores, escala, travas = {} }) {
  const completo = verificar(escala, loja, colaboradores);
  const semAusencias = verificar(escala, loja, colaboradores.map((c) => ({ ...c, ausencias: [] })));
  const antes = new Map(semAusencias.filter((p) => p.tipo === 'cobertura_minima').map((p) => [p.data, p.faltam]));
  const impacto = [];
  for (const p of completo) {
    if (p.tipo === 'cobertura_minima' && p.faltam > (antes.get(p.data) ?? 0)) {
      impacto.push({ data: p.data, tipo: 'cobertura_minima', faltam: p.faltam, minimo: p.minimo, atual: p.atual });
    } else if (p.tipo === 'indisponivel') {
      const c = colaboradores.find((x) => x.id === p.colaborador);
      if ((c?.ausencias ?? []).some((a) => p.data >= a.inicio && p.data <= a.fim)) {
        impacto.push({ data: p.data, tipo: 'indisponivel', colaborador: p.colaborador });
      }
    }
  }
  impacto.sort((a, b) => a.data.localeCompare(b.data));

  const { escala: nova, pontos, mudancas, inviavel, avisos } = reparar({ loja, colaboradores, escala, travas });
  const candidatos = mudancas.filter((m) => m.para === 'trabalha').map((m) => ({
    data: m.data, colaborador: m.colaborador,
    motivo: `estava de folga em ${diaSemana(m.data)}; a sugestão não quebra 5 dias seguidos nem folga fixa`,
  }));
  return { impacto, candidatos, sugestao: { escala: nova, pontos, mudancas }, inviavel, avisos };
}
