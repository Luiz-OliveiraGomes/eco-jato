/** `diaInteiro`: pedido que não cabe em um dia ainda pode começar no primeiro horário. */
export type Turno = { inicios: number[]; fim: number; diaInteiro?: boolean };
/** Sem `cidade`, o CEP pode pedir, mas alguém confirma. Fora de todas as faixas, não atende. */
export type Faixa = { de: number; ate: number; cidade?: string };
export type Empresa = { turno: (diaDaSemana: number) => Turno | null; faixas: Faixa[] };

/** Valores FICTÍCIOS, usados só nos testes. O site e o aplicativo começam com `empresaDoSite`. */
const todoDia: Turno = { inicios: [480, 600, 780, 900], fim: 1080 };
export const empresa: Empresa = {
  turno: (dia) => (dia === 0 ? null : todoDia),
  faixas: [{ de: 59000, ate: 59139, cidade: 'Natal' }, { de: 59140, ate: 59999 }],
};
export const configurarEmpresa = (nova: Empresa) => void Object.assign(empresa, nova);

/** Informado pela sócia em 28/12/2026, valendo para o teste. O site e o aplicativo usam. A visita termina até o fim do expediente. */
const semana: Turno = { inicios: [540, 600, 660, 780, 840], fim: 960, diaInteiro: true };
const sabado: Turno = { inicios: [480, 540, 600], fim: 720 };
export const empresaDoSite: Empresa = {
  turno: (dia) => (dia === 0 ? null : dia === 6 ? sabado : semana),
  faixas: [
    { de: 59000, ate: 59139, cidade: 'Natal' }, { de: 59140, ate: 59161, cidade: 'Parnamirim' },
    { de: 59290, ate: 59299, cidade: 'São Gonçalo do Amarante' }, { de: 59575, ate: 59577, cidade: 'Extremoz' },
  ],
};
