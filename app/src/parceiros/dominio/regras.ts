import { diasDaAgenda, janelasDoDia, ocupacaoDe, somarDias, dataLocal, type Dia } from '@/dominio/agenda';
import type { Horario, Ocupacao, Peca, Pedido } from '@/dominio/tipos';
import { bairros, mundo, type Bairro } from '../dados/bairros';
import type { Atribuicao, Condicoes, Parceiro } from './tipos';

type Ponto = { x: number; y: number };

const semAcento = (t: string) => t.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim();
export const bairroPadrao = bairros.find((b) => b.nome === 'Capim Macio') as Bairro;
export function acharBairro(nome: string, cidade = ''): Bairro | null {
  const alvo = semAcento(nome);
  if (!alvo) return null;
  const iguais = bairros.filter((b) => semAcento(b.nome) === alvo);
  return iguais.find((b) => semAcento(b.cidade) === semAcento(cidade)) ?? iguais[0] ?? null;
}

/** Linha reta com folga de 30% para as ruas. Sempre mostrada como estimativa. */
/** Bairro a bairro. Dentro do mesmo bairro também há deslocamento, por isso o mínimo. */
export const distanciaKm = (a: Ponto, b: Ponto) => Math.max(1.2, Math.round((Math.hypot(a.x - b.x, a.y - b.y) / mundo.porKm) * 1.3 * 10) / 10);
export const cobre = (p: Pick<Parceiro, 'x' | 'y' | 'alcanceKm'>, onde: Ponto) => Math.hypot(p.x - onde.x, p.y - onde.y) / mundo.porKm <= p.alcanceKm;
export const textoKm = (km: number) => `${km < 1 ? 'menos de 1' : String(Math.round(km))} km`;

/** FICTÍCIO: custos usados só para mostrar a conta inteira. */
export const custos = { porKm: 85, insumoFixo: 900, insumoPorPeca: 500, visitaPerdida: 3000, minutoPorKm: 2.4 };

export function calcularCondicoes(bruto: number, comissaoPct: number, km: number, pecas: Pick<Peca, 'quantidade'>[], servicoMin: number): Condicoes {
  const comissao = Math.round((bruto * comissaoPct) / 100);
  const deslocamento = Math.round(km * 2 * custos.porKm);
  const insumos = custos.insumoFixo + custos.insumoPorPeca * pecas.reduce((n, p) => n + p.quantidade, 0);
  const liquido = bruto - comissao - deslocamento - insumos;
  const estradaMin = Math.round(km * 2 * custos.minutoPorKm);
  return {
    bruto, comissaoPct, comissao, repasse: bruto - comissao, km, deslocamento, insumos, liquido, servicoMin, estradaMin,
    porHora: Math.round(liquido / ((servicoMin + estradaMin) / 60)),
  };
}

/** Tempo de estrada reservado antes e depois de cada visita. */
const folga = 30;
export const comEstrada = (o: Ocupacao): Ocupacao => ({ ...o, inicio: o.inicio - folga, fim: o.fim + folga });

const encerrados = ['cancelado', 'nao_realizado', 'concluido'];
/** No aplicativo, convite não reserva horário: só o aceite reserva. O servidor do site liga esta regra, porque lá a resposta demora mais. */
export const regrasReserva = { conviteSegura: false };
export const reservasDe = (parceiroId: string, pedidos: Pedido[], atribuicoes: Record<string, Atribuicao>, menos?: string): Ocupacao[] =>
  pedidos.flatMap((p) => {
    const a = atribuicoes[p.id];
    if (!a || p.id === menos || encerrados.includes(p.situacao)) return [];
    const horarios = a.parceiroId === parceiroId ? [p.horario] : [];
    if (regrasReserva.conviteSegura) horarios.push(...a.convites.filter((c) => c.estado === 'aberto' && c.parceiroId === parceiroId).map((c) => c.horario));
    return horarios.map((h) => comEstrada(ocupacaoDe(h, p.duracaoMin)));
  });

const diaDaSemana = (data: string) => {
  const [a, m, d] = data.split('-').map(Number);
  return new Date(a, m - 1, d).getDay();
};
export function diasDoParceiro(p: Parceiro, reservas: Ocupacao[], duracaoMin: number, agora: Date, quantos = diasDaAgenda): Dia[] {
  const d = p.disponibilidade;
  return Array.from({ length: quantos }, (_, i) => {
    const data = somarDias(dataLocal(agora), i);
    const janelas = d.dias.includes(diaDaSemana(data))
      ? janelasDoDia(data, [...reservas, ...d.bloqueios], duracaoMin, agora).filter((j) => j.inicio >= d.inicio && j.fim <= d.fim)
      : [];
    return { data, janelas };
  });
}
export const livreEm = (dias: Dia[], h: Horario) => dias.some((d) => d.data === h.data && d.janelas.some((j) => j.inicio === h.inicio));

export const recebeConvites = (p: Parceiro) => p.situacao === 'aprovado' && !p.pausado;
export const fazTudo = (p: Pick<Parceiro, 'especialidades'>, pecas: Pick<Peca, 'tipo'>[]) => pecas.every((x) => p.especialidades.includes(x.tipo));
/** Por que esta pessoa não serve para o pedido como ele está agora. Bairro ainda em branco não reprova ninguém. */
export function naoServePor(p: Pick<Parceiro, 'especialidades' | 'x' | 'y' | 'alcanceKm'>, endereco: { bairro: string; cidade: string }, pecas: Pick<Peca, 'tipo'>[]): 'bairro' | 'pecas' | null {
  const onde = acharBairro(endereco.bairro, endereco.cidade);
  if (onde && !cobre(p, onde)) return 'bairro';
  return fazTudo(p, pecas) ? null : 'pecas';
}
export const notaDe = (p: Pick<Parceiro, 'resumo'>) => (p.resumo.total ? p.resumo.soma / p.resumo.total : null);
export const textoDaNota = (n: number | null) => (n === null ? 'Novo' : n.toFixed(1).replace('.', ','));

/** Cadastro feito por uma conta: quem decide são os donos, no painel do site. Os de exemplo são só deste aparelho. */
export const doServidor = (p: Pick<Parceiro, 'id'>) => p.id.startsWith('novo-');

/** O que falta para mandar o cadastro à gestão. */
export type EtapaDaFicha = 'perfil' | 'especialidades' | 'area' | 'agenda' | 'revisao';
export type EtapaCadastro = EtapaDaFicha | 'dados' | 'documento' | 'equipamentos' | 'trabalhos';
export function proximaDoCadastro(p: Pick<Parceiro, 'nome' | 'especialidades' | 'bairro' | 'disponibilidade'>): EtapaDaFicha {
  if (p.nome.trim().length < 3) return 'perfil';
  if (!p.especialidades.length) return 'especialidades';
  if (!p.bairro) return 'area';
  if (!p.disponibilidade.dias.length || p.disponibilidade.fim - p.disponibilidade.inicio < 60) return 'agenda';
  return 'revisao';
}
