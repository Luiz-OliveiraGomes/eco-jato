import type { Dia } from '@/dominio/agenda';
import type { Horario, TipoPeca } from '@/dominio/tipos';
import type { Parceiro } from './tipos';

/** O que o cliente vê. Sem bloqueios de agenda, sem indicadores internos. */
export type Profissional = Omit<Parceiro, 'disponibilidade' | 'motivo' | 'indicadores' | 'situacao' | 'pausado'> & {
  km: number;
  atendeArea: boolean;
  atendePecas: boolean;
  /** Preço do pedido montado, ou nulo quando ainda não há peças. */
  centavos: number | null;
  proxima: Horario | null;
  dias: Dia[];
};

export type Quando = 'qualquer' | 'amanha' | 'semana';
export type Turno = 'qualquer' | 'manha' | 'tarde';
export type Filtros = { quando: Quando; turno: Turno; kmMax: number | null; especialidade: TipoPeca | null; precoMax: number | null; notaMin: number | null };
export const semFiltros: Filtros = { quando: 'qualquer', turno: 'qualquer', kmMax: null, especialidade: null, precoMax: null, notaMin: null };
export const quantosFiltros = (f: Filtros) => (Object.keys(f) as (keyof Filtros)[]).filter((k) => f[k] !== semFiltros[k]).length;

const media = (p: Profissional) => (p.resumo.total ? p.resumo.soma / p.resumo.total : null);

function temHorario(p: Profissional, f: Filtros) {
  const dias = f.quando === 'amanha' ? p.dias.slice(0, 2) : f.quando === 'semana' ? p.dias.slice(0, 7) : p.dias;
  return dias.some((d) => d.janelas.some((j) => f.turno === 'qualquer' || (f.turno === 'manha') === j.inicio < 720));
}

export type Resultado = {
  lista: Profissional[];
  /** Por que não apareceu ninguém. Falha de conexão nunca chega aqui. */
  vazio: null | 'sem_cobertura' | 'ninguem_faz_tudo' | 'agenda_cheia' | 'filtros';
};

/** Mapa e lista usam esta mesma função. Ordem: cabe no pedido, depois distância; quem é novo não fica escondido. */
export function buscar(todos: Profissional[], f: Filtros): Resultado {
  const area = todos.filter((p) => p.atendeArea);
  if (!area.length) return { lista: [], vazio: 'sem_cobertura' };
  const pecas = area.filter((p) => p.atendePecas);
  if (!pecas.length) return { lista: [], vazio: 'ninguem_faz_tudo' };
  const livres = pecas.filter((p) => p.proxima);
  if (!livres.length) return { lista: [], vazio: 'agenda_cheia' };
  const lista = livres.filter((p) => {
    const nota = media(p);
    return (
      temHorario(p, f) &&
      (f.kmMax === null || p.km <= f.kmMax) &&
      (f.especialidade === null || p.especialidades.includes(f.especialidade)) &&
      (f.precoMax === null || p.centavos === null || p.centavos <= f.precoMax) &&
      (f.notaMin === null || (nota !== null && nota >= f.notaMin))
    );
  });
  // Alcance de 2 km empata: assim quem está começando aparece junto dos vizinhos.
  const faixa = (p: Profissional) => Math.floor(p.km / 2);
  lista.sort((a, b) => faixa(a) - faixa(b) || a.servicos - b.servicos || a.id.localeCompare(b.id));
  return { lista, vazio: lista.length ? null : 'filtros' };
}
