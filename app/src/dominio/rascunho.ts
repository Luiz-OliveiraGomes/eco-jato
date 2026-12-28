import { consultarCep, soNumeros } from './area';
import { faltaEscolher, naoAtendemos } from './catalogo';
import type { Contato, Endereco, Peca, Rascunho } from './tipos';

export type Etapa = 'pecas' | 'local' | 'fotos' | 'horario' | 'contato' | 'revisao';
export const etapas: Etapa[] = ['pecas', 'local', 'fotos', 'horario', 'contato', 'revisao'];

export const enderecoVazio: Endereco = { cep: '', rua: '', numero: '', complemento: '', bairro: '', cidade: '' };
export const rascunhoVazio = (chave: string): Rascunho => ({
  chave, pecas: [], endereco: enderecoVazio, contato: { nome: '', celular: '' }, horario: null, envio: 'nenhum',
});

export const faltaFoto = (p: Peca) =>
  p.sinais.length > 0 && p.fotos.length === 0 && !(p.semFoto === 'pessoa' || (p.semFoto === 'descrever' && p.descricao.trim()));

export function validarContato(c: Contato, e: Endereco) {
  const erros: Partial<Record<'nome' | 'celular' | 'rua' | 'numero', string>> = {};
  if (c.nome.trim().length < 2) erros.nome = 'Escreva seu nome';
  if (soNumeros(c.celular).length < 10) erros.celular = 'Confira o DDD e o número';
  if (!e.rua.trim()) erros.rua = 'Escreva a rua';
  if (!e.numero.trim()) erros.numero = 'Falta o número';
  return erros;
}

export function proximaEtapa(r: Rascunho): Etapa {
  if (!r.pecas.length || r.pecas.some((p) => naoAtendemos(p) || faltaEscolher(p).length)) return 'pecas';
  const area = consultarCep(r.endereco.cep).estado;
  if (area === 'incompleto' || area === 'fora') return 'local';
  if (r.pecas.some(faltaFoto)) return 'fotos';
  if (!r.horario) return 'horario';
  if (Object.keys(validarContato(r.contato, r.endereco)).length) return 'contato';
  return 'revisao';
}

export const guardarPeca = (r: Rascunho, peca: Peca): Rascunho => ({
  ...r,
  pecas: r.pecas.some((p) => p.id === peca.id) ? r.pecas.map((p) => (p.id === peca.id ? peca : p)) : [...r.pecas, peca],
});
export const removerPeca = (r: Rascunho, id: string): Rascunho => ({ ...r, pecas: r.pecas.filter((p) => p.id !== id) });
export const mudarQuantidade = (r: Rascunho, id: string, quantidade: number): Rascunho => ({
  ...r,
  pecas: r.pecas.map((p) => (p.id === id ? { ...p, quantidade: Math.min(20, Math.max(1, quantidade)) } : p)),
});
export const perderHorario = (r: Rascunho): Rascunho => ({ ...r, horario: null });

type Conteudo = Pick<Rascunho, 'pecas' | 'endereco' | 'contato' | 'horario'>;
const assinatura = (c: Conteudo) =>
  JSON.stringify([
    c.pecas.map((p) => [
      p.id, p.tipo, Object.entries(p.opcoes).sort(), p.quantidade, p.sinais, p.semFoto, p.descricao, p.fotos.map((f) => f.id),
    ]),
    Object.entries(c.endereco).sort(),
    [c.contato.nome, c.contato.celular],
    c.horario && [c.horario.data, c.horario.inicio],
  ]);
export const duplicadaDe = (a: Conteudo, b: Conteudo) => assinatura(a) === assinatura(b);
