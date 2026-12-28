import type { Horario, Ocupacao } from './tipos';

/** FICTÍCIO até a empresa definir expediente, janelas e antecedência. */
const expediente = { inicios: [480, 600, 780, 900], janela: 60, fim: 1080, antecedencia: 120 };

const dois = (n: number) => String(n).padStart(2, '0');
export const dataLocal = (d: Date) => `${d.getFullYear()}-${dois(d.getMonth() + 1)}-${dois(d.getDate())}`;
const lerData = (s: string) => {
  const [a, m, d] = s.split('-').map(Number);
  return new Date(a, m - 1, d);
};
export function somarDias(data: string, dias: number) {
  const d = lerData(data);
  d.setDate(d.getDate() + dias);
  return dataLocal(d);
}

export const ocupacaoDe = (h: Horario, duracaoMin: number): Ocupacao => ({
  data: h.data, inicio: h.inicio, fim: h.fim + duracaoMin,
});

export function janelasDoDia(data: string, ocupadas: Ocupacao[], duracaoMin: number, agora: Date): Horario[] {
  const hoje = dataLocal(agora);
  if (data < hoje || lerData(data).getDay() === 0) return [];
  const minimo = data === hoje ? agora.getHours() * 60 + agora.getMinutes() + expediente.antecedencia : 0;
  return expediente.inicios
    .map((inicio) => ({ data, inicio, fim: inicio + expediente.janela }))
    .filter((j) => {
      const o = ocupacaoDe(j, duracaoMin);
      return (
        j.inicio >= minimo &&
        o.fim <= expediente.fim &&
        !ocupadas.some((x) => x.data === data && x.inicio < o.fim && o.inicio < x.fim)
      );
    });
}

export const janelaLivre = (h: Horario, ocupadas: Ocupacao[], duracaoMin: number, agora: Date) =>
  janelasDoDia(h.data, ocupadas, duracaoMin, agora).some((j) => j.inicio === h.inicio);

/** Até quantos dias à frente se marca: seis semanas. */
export const diasDaAgenda = 42;

export type Dia = { data: string; janelas: Horario[] };
export function diasDisponiveis(ocupadas: Ocupacao[], duracaoMin: number, agora: Date, quantos: number): Dia[] {
  return Array.from({ length: quantos }, (_, i) => {
    const data = somarDias(dataLocal(agora), i);
    return { data, janelas: janelasDoDia(data, ocupadas, duracaoMin, agora) };
  });
}

const semana = ['Domingo', 'Segunda', 'Terça', 'Quarta', 'Quinta', 'Sexta', 'Sábado'];
const meses = [
  'janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho',
  'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro',
];
export const diaCurto = (data: string) => {
  const d = lerData(data);
  return { semana: semana[d.getDay()].slice(0, 3), dia: d.getDate(), mes: meses[d.getMonth()] };
};
export function nomeDoDia(data: string, agora: Date): string {
  const hoje = dataLocal(agora);
  if (data === hoje) return 'Hoje';
  if (data === somarDias(hoje, 1)) return 'Amanhã';
  const d = lerData(data);
  return `${semana[d.getDay()]}, ${d.getDate()} de ${meses[d.getMonth()]}`;
}
export const horaCurta = (min: number) => `${Math.floor(min / 60)}h${min % 60 ? dois(min % 60) : ''}`;
export const textoDaJanela = (h: Horario) => `entre ${horaCurta(h.inicio)} e ${horaCurta(h.fim)}`;
export const horaDe = (iso: string) => {
  const d = new Date(iso);
  return `${d.getHours()}h${dois(d.getMinutes())}`;
};
