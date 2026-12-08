export type Dia = "seg" | "ter" | "qua" | "qui" | "sex" | "sab" | "dom";
export const DIAS: Dia[] = ["seg", "ter", "qua", "qui", "sex", "sab", "dom"];

export interface Regime { id: string; rotulo: string; trabalho: number; folga: number }

export interface Colaborador {
  id: string;
  nome: string;
  cargo: "gerente" | "vendedor";
  admissao: string;
  desligamento: string | null;
  anotacao: string;
  regime: string;
  jornada: "integral" | "meio";
  folgasFixas: Dia[];
  origem: "csv" | "cadastro" | "oficial";
  ferias: { inicio: string; fim: string }[];
}
export type NovoColaborador = Omit<Colaborador, "id" | "origem" | "ferias">;

export interface Loja {
  id: string; nome: string; cidade: string; uf: string; gerente: string;
  abreDomingo: boolean;
  periodo: { inicio: string; fim: string };
  coberturaMinima: Record<Dia, number>;
  contaGerente?: boolean;     // padrão true
  pesoMeioPeriodo?: number;   // padrão 1
}

export interface Escala {
  loja: string; inicio: string; fim: string;
  trabalham: Record<string, string[]>;
}

export type TipoPonto =
  | "folgas_semana" | "dias_seguidos" | "domingo_no_mes" | "cobertura_minima"
  | "indisponivel" | "folga_fixa" | "regime_proibido";

export interface PontoAtencao {
  tipo: TipoPonto;
  data: string | null;
  colaborador: string | null;
  mensagem?: string;
  // presentes em pontos de cobertura_minima
  atual?: number; minimo?: number; faltam?: number;
}

export type Travas = Record<string, Record<string, "folga" | "trabalho">>;

export interface AvisoSugestao { codigo: string; mensagem?: string; data?: string | null; colaborador?: string | null }

export interface RespSugerir {
  escala: Escala; pontos: PontoAtencao[]; inviavel: boolean; avisos: AvisoSugestao[];
}

export interface Ausencia {
  id: string; colaborador: string; inicio: string; fim: string;
  motivo: "atestado" | "imprevisto"; observacao?: string;
}
export type NovaAusencia = Omit<Ausencia, "id">;

export interface Mudanca { colaborador: string; data: string; de: string; para: string }

export interface RespCobrir {
  impacto: { data: string; tipo: string; faltam?: number; minimo?: number; atual?: number; colaborador?: string }[];
  candidatos: { data: string; colaborador: string; motivo: string }[];
  sugestao: { escala: Escala; pontos: PontoAtencao[]; mudancas: Mudanca[] };
  inviavel: boolean;
  avisos: AvisoSugestao[];
}

export interface MudancaCorrecao { colaborador: string; data: string; de: "trabalha" | "folga" | "ausente"; para: "trabalha" | "folga" }

export interface SugestaoCorrecao {
  id: string;
  ponto: PontoAtencao;
  titulo: string;
  explicacao: string;
  mudancas: MudancaCorrecao[];
  inviavel: boolean;
  avisos: AvisoSugestao[];
}
export interface RespCorrigir { sugestoes: SugestaoCorrecao[] }

export interface ErroApi { erro: string; mensagem: string; campos?: Record<string, string> }
