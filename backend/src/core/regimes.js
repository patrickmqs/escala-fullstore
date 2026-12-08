// Catalogo de regimes (dados, nao codigo espalhado). 6x1 existe so para ser recusado.
export const CATALOGO = [
  { id: '5x2', rotulo: '5x2', trabalho: 5, folga: 2 },
  { id: '4x3', rotulo: '4x3', trabalho: 4, folga: 3 },
  { id: '3x4', rotulo: '3x4', trabalho: 3, folga: 4 },
  { id: '2x5', rotulo: '2x5', trabalho: 2, folga: 5 },
  { id: '1x6', rotulo: '1x6', trabalho: 1, folga: 6 },
  { id: '6x1', rotulo: '6x1', trabalho: 6, folga: 1, proibido: true },
];
export const REGIME_PADRAO = '5x2';
export const MAX_SEGUIDOS = 5;

export const regimePorId = (id) => CATALOGO.find((r) => r.id === id) ?? null;
export const regimeProibido = (r) => !r || r.proibido === true || r.trabalho > MAX_SEGUIDOS;
export const regimesPublicos = () =>
  CATALOGO.filter((r) => !regimeProibido(r)).map(({ id, rotulo, trabalho, folga }) => ({ id, rotulo, trabalho, folga }));

/** Devolve null se ok, ou {erro, mensagem}. */
export function validarRegime(id) {
  const r = regimePorId(id);
  if (!r) return { erro: 'regime_inexistente', mensagem: `Regime "${id}" não existe.` };
  if (regimeProibido(r)) return { erro: 'regime_proibido', mensagem: `O regime ${id} é proibido (6 ou mais dias de trabalho por semana).` };
  return null;
}
