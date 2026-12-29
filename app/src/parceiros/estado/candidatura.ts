import AsyncStorage from '@react-native-async-storage/async-storage';
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';
import { ErroApp } from '@/dominio/erro';
import type { Foto } from '@/dominio/tipos';
import { apagarArquivos, candidatura, doAparelho, lerArquivo } from '@/estado/servidor';
import { aoLer, clienteAtual, useSessao } from '@/estado/sessao';
import { provas as regras, type Candidatura, type TipoDeProva } from '@/parceiros/dominio/candidatura';
import { doServidor } from '@/parceiros/dominio/regras';
import type { Parceiro } from '@/parceiros/dominio/tipos';

/** `uri` nula: a foto já está com a Eco Jato e não volta para o aparelho. */
export type Prova = { id: string; tipo: TipoDeProva; uri: string | null };
type Rascunho = { conta: string; versao: number; nomeCompleto: string; cpf: string; celular: string; experiencia: string; referencias: string; equipamentos: string[]; provas: Prova[] };
const vazio: Rascunho = { conta: '', versao: 0, nomeCompleto: '', cpf: '', celular: '', experiencia: '', referencias: '', equipamentos: [], provas: [] };

/** O que o cadastro pede além da ficha. Fica no aparelho só até ser mandado. */
export const useCandidatura = create<Rascunho>()(persist(() => vazio, { name: 'ecojato.candidatura.v1', storage: createJSONStorage(() => AsyncStorage) }));
const arquivos = (l: Prova[]) => l.flatMap((p) => p.uri ?? []);

export function guardarProvas(tipo: TipoDeProva, fotos: Foto[]) {
  const { provas } = useCandidatura.getState(), { max } = regras[tipo];
  const novas = fotos.map(({ id, uri }) => ({ id, tipo, uri }));
  const deste = [...provas.filter((p) => p.tipo === tipo), ...novas].slice(-max);
  apagarArquivos(arquivos([...provas, ...novas].filter((p) => p.tipo === tipo && !deste.includes(p))));
  useCandidatura.setState({ provas: [...provas.filter((p) => p.tipo !== tipo), ...deste] });
}
export function tirarProva(id: string) {
  const { provas } = useCandidatura.getState();
  apagarArquivos(arquivos(provas.filter((p) => p.id === id)));
  useCandidatura.setState({ provas: provas.filter((p) => p.id !== id) });
}
/** O rascunho é de uma conta. Outra pessoa no mesmo aparelho começa do zero. */
async function assumir() {
  await aoLer(useCandidatura);
  const r = useCandidatura.getState(), conta = clienteAtual();
  if (r.conta === conta) return;
  apagarArquivos(arquivos(r.provas));
  useCandidatura.setState({ ...vazio, conta, celular: useSessao.getState().conta?.celular ?? '' }, true);
}

async function acertar(id: string, c: Candidatura | null): Promise<Parceiro> {
  if (c?.situacao === 'ajustes' && useCandidatura.getState().versao !== c.versao) {
    const { nomeCompleto, cpf, celular, experiencia, referencias, equipamentos } = c.dados;
    useCandidatura.setState({ versao: c.versao, nomeCompleto, cpf, celular, experiencia, referencias, equipamentos, provas: c.provas.map((p) => ({ ...p, uri: null })) });
  }
  return doAparelho.parceiro.acertarCadastro(id, c);
}
/** Busca a resposta dos donos. Os parceiros de exemplo não existem no servidor. */
export async function acertarCadastro(id: string): Promise<Parceiro | null> {
  if (!doServidor({ id })) return null;
  await assumir();
  const c = await candidatura.minha();
  // Já está com a Eco Jato: CPF e fotos não ficam no aparelho.
  if (c && c.situacao !== 'ajustes') {
    apagarArquivos(arquivos(useCandidatura.getState().provas));
    useCandidatura.setState({ ...vazio, conta: clienteAtual() }, true);
  }
  return acertar(id, c);
}

const mandadas = new Set<string>();
/** Fotos primeiro, ficha depois. Repetir continua de onde parou e não duplica nada. A área do parceiro, que abre em seguida, limpa o rascunho. */
export async function mandarCadastro(q: Parceiro, cidade: string, andamento: (feitas: number, total: number) => void) {
  const { conta: _conta, versao: _versao, provas, ...pessoa } = useCandidatura.getState();
  const novas = provas.filter((p) => p.uri);
  let c: Candidatura | null;
  try {
    for (const [i, p] of novas.entries()) {
      andamento(i + 1, novas.length);
      if (mandadas.has(p.id)) continue;
      const corpo = await lerArquivo(p.uri!).catch(() => '');
      if (!corpo) { tirarProva(p.id); throw new ErroApp('FOTO_PERDIDA'); }
      await candidatura.prova(p.id, p.tipo, corpo);
      mandadas.add(p.id);
    }
    const { nome, sobre, bairro, alcanceKm, especialidades, disponibilidade: { dias, inicio, fim } } = q;
    c = await candidatura.enviar({ ...pessoa, nome, sobre, bairro, cidade, alcanceKm, especialidades, dias, inicio, fim }, provas.map((p) => p.id));
  } catch (e) {
    mandadas.clear();
    // A resposta de um envio anterior pode ter se perdido: se já está em análise, chegou.
    c = e instanceof ErroApp && e.codigo === 'MUDANCA_NAO_PERMITIDA' ? await candidatura.minha() : null;
    if (c?.situacao !== 'em_analise') throw e;
  }
  await doAparelho.parceiro.acertarCadastro(q.id, c);
}
