import { janelasDoDia } from '@/dominio/agenda';
import { consultarCep, soNumeros } from '@/dominio/area';
import { catalogo, lerMedida, sinais as todosOsSinais, tiposDePeca } from '@/dominio/catalogo';
import type { AcaoEquipe } from '@/dominio/equipe';
import { ErroApp } from '@/dominio/erro';
import type { Horario, Peca, Rascunho, Situacao, TipoPeca } from '@/dominio/tipos';
import { tiposDePix, type DadosDoPix } from '@/financeiro/pix';
import { bairros } from '@/parceiros/dados/bairros';
import type { Escolha, Parceiro } from '@/parceiros/dominio/tipos';

/** O que chega pela internet pode vir de qualquer programa: aqui só passa o que o site saberia montar. */
type Solto = Record<string, unknown>;
export const objeto = (v: unknown): Solto => (v && typeof v === 'object' && !Array.isArray(v) ? (v as Solto) : {});
export const lista = (v: unknown, max: number): unknown[] => (Array.isArray(v) ? v.slice(0, max) : []);
export const texto = (v: unknown, max: number) => (typeof v === 'string' ? v.replace(/[\u0000-\u0009\u000b-\u001f\u007f]/g, ' ').trim().slice(0, max) : '');
export const codigo = (v: unknown) => (typeof v === 'string' && /^[\w-]{1,64}$/.test(v) ? v : '');
const incompleto = () => new ErroApp('PEDIDO_INCOMPLETO');

export function lerOpcoes(tipo: TipoPeca, v: unknown): Record<string, string> {
  const dadas = objeto(v), opcoes: Record<string, string> = {};
  for (const g of catalogo[tipo].grupos) {
    const r = dadas[g.chave];
    if (typeof r === 'string' && (g.metros ? r.length <= 6 && lerMedida(r) : g.opcoes.some((o) => o.valor === r))) opcoes[g.chave] = r;
  }
  return opcoes;
}
function lerPeca(v: unknown): Peca {
  const p = objeto(v), id = codigo(p.id), tipo = p.tipo as TipoPeca;
  if (!id || typeof p.tipo !== 'string' || !Object.hasOwn(catalogo, p.tipo)) throw incompleto();
  const opcoes = lerOpcoes(tipo, p.opcoes);
  const quantidade = Number(p.quantidade);
  if (!Number.isInteger(quantidade) || quantidade < 1 || quantidade > 20) throw incompleto();
  return {
    id, tipo, opcoes, quantidade,
    sinais: todosOsSinais.map((s) => s.valor).filter((s) => lista(p.sinais, 10).includes(s)),
    fotos: lista(p.fotos, 3).map((f) => { const fid = codigo(objeto(f).id); if (!fid) throw incompleto(); return { id: fid, uri: `foto:${fid}`, em: texto(objeto(f).em, 30) }; }),
    semFoto: p.semFoto === 'descrever' || p.semFoto === 'pessoa' ? p.semFoto : null,
    descricao: texto(p.descricao, 300), movelId: codigo(p.movelId) || null,
  };
}
export function lerPecas(v: unknown): Peca[] {
  const pecas = lista(v, 20).map(lerPeca);
  if (!pecas.length || new Set(pecas.map((p) => p.id)).size < pecas.length) throw incompleto();
  return pecas;
}
/** A janela vem da agenda da empresa; do pedido só se aproveita o dia e a hora de início. */
export function lerHorario(v: unknown): Horario {
  const h = objeto(v), data = typeof h.data === 'string' && /^20\d\d-\d\d-\d\d$/.test(h.data) ? h.data : '';
  const janela = data && janelasDoDia(data, [], 0, new Date(0)).find((j) => j.inicio === h.inicio);
  if (!janela) throw new ErroApp('HORARIO_OCUPADO');
  return janela;
}
/** O que a equipe pode registrar. As etapas que são da gestão ou do cliente não passam. */
export const etapasDaVisita: Situacao[] = ['a_caminho', 'no_local', 'em_andamento', 'concluido', 'nao_realizado'];
export function lerAcao(v: unknown, agora: Date): AcaoEquipe {
  const a = objeto(v), id = codigo(a.id), pedidoId = codigo(a.pedidoId), pecaId = codigo(a.pecaId);
  if (!id || !pedidoId) throw incompleto();
  // Registro guardado sem internet chega com a hora em que aconteceu. Adiantada, vale a daqui.
  const quando = new Date(typeof a.em === 'string' ? a.em : NaN), limite = agora.getTime();
  const base = { id, pedidoId, em: new Date(quando.getTime() <= limite ? quando.getTime() : limite).toISOString() };
  switch (a.tipo) {
    case 'situacao': {
      const para = etapasDaVisita.find((s) => s === a.para);
      if (!para) throw new ErroApp('MUDANCA_NAO_PERMITIDA');
      return { ...base, tipo: 'situacao', para };
    }
    case 'peca': return { ...base, tipo: 'peca', pecaId, feita: a.feita === true };
    case 'observacao': return { ...base, tipo: 'observacao', texto: texto(a.texto, 500) };
    case 'divergencia': return { ...base, tipo: 'divergencia', pecaId, opcoes: objeto(a.opcoes) as Record<string, string> };
    case 'foto': {
      const f = codigo(objeto(a.foto).id);
      if (!f) throw incompleto();
      return { ...base, tipo: 'foto', pecaId, momento: a.momento === 'antes' ? 'antes' : 'depois', foto: { id: f, uri: `foto:${f}`, em: base.em } };
    }
    default: throw incompleto();
  }
}
export function lerRascunho(v: unknown): Rascunho {
  const r = objeto(v), e = objeto(r.endereco), c = objeto(r.contato), chave = codigo(r.chave);
  const cep = soNumeros(texto(e.cep, 12), 8), area = consultarCep(cep);
  const endereco = {
    cep, rua: texto(e.rua, 120), numero: texto(e.numero, 20), complemento: texto(e.complemento, 80), bairro: texto(e.bairro, 80),
    cidade: area.estado === 'atende' ? area.cidade : texto(e.cidade, 60),
  };
  if (chave.length < 16 || !endereco.bairro) throw incompleto();
  return { chave, pecas: lerPecas(r.pecas), endereco, contato: { nome: texto(c.nome, 60), celular: soNumeros(texto(c.celular, 20), 11) }, horario: lerHorario(r.horario), envio: 'nenhum' };
}
export function lerEscolha(v: unknown): Escolha {
  const parceiroId = codigo(objeto(v).parceiroId);
  return parceiroId ? { modo: 'escolhido', parceiroId } : { modo: 'eco' };
}
export const lerOnde = (v: Solto) => ({ bairro: texto(v.bairro, 80), cidade: texto(v.cidade, 60), pecas: lerPecas(v.pecas) });

export const lerPix = (v: Solto): DadosDoPix => ({ tipo: tiposDePix.find((t) => t.valor === v.tipo)?.valor ?? 'aleatoria', chave: texto(v.chave, 80), titular: texto(v.titular, 80), instituicao: texto(v.instituicao, 40) });

export type FichaDoParceiro = Pick<Parceiro, 'nome' | 'sobre' | 'bairro' | 'x' | 'y' | 'alcanceKm' | 'especialidades' | 'disponibilidade'>;
/** O cadastro que a empresa preenche. O ponto no mapa sai do bairro, nunca de um endereço. */
export function lerFicha(v: unknown): { ficha: FichaDoParceiro; celular: string } {
  const d = objeto(v), nome = texto(d.nome, 60), celular = soNumeros(texto(d.celular, 20), 11);
  const local = bairros.find((b) => b.nome === d.bairro && b.cidade === d.cidade);
  const especialidades = tiposDePeca.filter((t) => lista(d.especialidades, 20).includes(t));
  const dias = [1, 2, 3, 4, 5, 6].filter((n) => lista(d.dias, 7).includes(n));
  const inteiro = (x: unknown, de: number, ate: number) => { if (!Number.isInteger(x) || (x as number) < de || (x as number) > ate) throw new ErroApp('CADASTRO_INCOMPLETO'); return x as number; };
  const inicio = inteiro(d.inicio, 0, 1380), fim = inteiro(d.fim, inicio + 60, 1440), alcanceKm = inteiro(d.alcanceKm, 1, 60);
  if (nome.length < 3 || celular.length < 10 || !local || !especialidades.length || !dias.length) throw new ErroApp('CADASTRO_INCOMPLETO');
  const folgas = [...new Set(lista(d.folgas, 120).filter((x): x is string => typeof x === 'string' && /^20\d\d-\d\d-\d\d$/.test(x)))].sort();
  return { celular, ficha: { nome, sobre: texto(d.sobre, 160), bairro: local.nome, x: local.x, y: local.y, alcanceKm, especialidades, disponibilidade: { dias, inicio, fim, bloqueios: folgas.map((data) => ({ data, inicio: 0, fim: 1440 })) } } };
}
