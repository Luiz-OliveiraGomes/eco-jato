import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Crypto from 'expo-crypto';
import { File } from 'expo-file-system';
import { juntarBancos, tudoEntrou } from '@/dados/migracao';
import { bancoVazio, type Banco, type EstadoRede } from '@/dados/servidor-demo';
import { financeiroVazio } from '@/financeiro/tipos';
import type * as Semente from '@/parceiros/dados/semente';
import { criarMundoParceiros } from '@/parceiros/dados/servidor-parceiros';
import type { Mundo } from '@/parceiros/dominio/tipos';
import { aoLer, clienteAtual, useSessao } from './sessao';

export const novoId = () => Crypto.randomUUID();

/** Pessoas, preços e contas de exemplo existem só em desenvolvimento: o pacote final não os leva. */
const semente: typeof Semente | null = __DEV__ ? require('@/parceiros/dados/semente') : null;
/** Sem servidor, uma versão distribuída não pode dizer que o pedido chegou à empresa. */
export const enviaPedido = __DEV__;
/** Mudada só por fora do app, para experimentar quedas. */
export const conexao: { estado: EstadoRede } = { estado: 'normal' };

const CHAVE = 'ecojato.parceiros.v1';
const antes = { banco: 'ecojato.demo.v1', opcao: 'ecojato.parceiros.opcao.v1', pronto: 'ecojato.atualizacao.v1' };
type Achado = { trocas: Record<string, string>; escolha: unknown; eraParceiro: string | null };
/** Quem guarda algo ligado a um pedido se acerta aqui quando o banco antigo entra no atual. */
export const aoAtualizar = new Set<(a: Achado) => Promise<void>>();

async function atualizar(b: Mundo): Promise<Mundo> {
  await aoLer(useSessao);
  if (await AsyncStorage.getItem(antes.pronto)) return b;
  try {
    const antigo: Banco | null = JSON.parse((await AsyncStorage.getItem(antes.banco)) ?? 'null');
    const opcao = JSON.parse((await AsyncStorage.getItem(antes.opcao)) ?? 'null')?.state;
    const { banco, trocas } = juntarBancos(b, antigo);
    // Com a área ligada, a fila da equipe já falava com o banco atual.
    for (const f of aoAtualizar) await f({ trocas: opcao?.ligado ? {} : trocas, escolha: opcao?.escolha ?? null, eraParceiro: opcao?.eu ?? null });
    if (antigo && !tudoEntrou(banco, antigo)) return b;
    await AsyncStorage.setItem(CHAVE, JSON.stringify(banco));
    await AsyncStorage.setItem(antes.pronto, '1');
    return banco;
  } catch {
    // O banco antigo continua onde estava: a próxima abertura tenta de novo.
    return b;
  }
}

/** Único ponto de troca: o servidor real entra aqui, com o mesmo contrato. */
export const servidor = criarMundoParceiros({
  ler: () => AsyncStorage.getItem(CHAVE),
  guardar: (v) => AsyncStorage.setItem(CHAVE, v),
  agora: () => new Date(),
  novoId,
  rede: () => conexao.estado,
  espera: 450,
  cliente: clienteAtual,
  preparar: atualizar,
  inicial: () =>
    semente?.sementeParceiros(new Date()) ??
    { ...bancoVazio(), financeiro: financeiroVazio(), rede: { parceiros: [], atribuicoes: {}, ocorrencias: [], ajustes: [], comissaoPct: 0 } },
  financeiro: () => semente?.financeiroDeExemplo() ?? financeiroVazio(),
});

export function apagarArquivos(uris: string[]) {
  for (const uri of uris) {
    try {
      const f = new File(uri);
      if (f.exists) f.delete();
    } catch {
      // O sistema já pode ter limpado a cópia temporária.
    }
  }
}
