import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Crypto from 'expo-crypto';
import { File } from 'expo-file-system';
import { Platform } from 'react-native';
import { juntarBancos, tudoEntrou } from '@/dados/migracao';
import { bancoVazio, type Banco, type EstadoRede } from '@/dados/servidor-demo';
import { criarServidorDaEmpresa } from '@/dados/servidor-empresa';
import { configurarEmpresa, empresaDoSite } from '@/dominio/empresa';
import { financeiroVazio } from '@/financeiro/tipos';
import type * as Semente from '@/parceiros/dados/semente';
import { criarMundoParceiros } from '@/parceiros/dados/servidor-parceiros';
import type { Mundo } from '@/parceiros/dominio/tipos';
import { aoLer, clienteAtual, useSessao, vinculosAtuais } from './sessao';

// Expediente e cidades de verdade, os mesmos do site.
configurarEmpresa(empresaDoSite);

export const novoId = () => Crypto.randomUUID();

/** Pessoas, preços e contas de exemplo existem só em desenvolvimento: o pacote final não os leva. */
const semente: typeof Semente | null = __DEV__ ? require('@/parceiros/dados/semente') : null;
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

/** Os pedidos de verdade, no servidor do site. A versão distribuída leva o endereço dele em EXPO_PUBLIC_SERVIDOR. */
const empresa = criarServidorDaEmpresa({
  base: __DEV__ ? require('@/dev/endereco').servidorLocal : (process.env.EXPO_PUBLIC_SERVIDOR ?? null),
  lerArquivo,
  apagar: apagarArquivos,
  // A fila da equipe fica guardada em nome da pessoa e volta quando ela entrar de novo.
  semSessao: () => useSessao.setState({ conta: null }),
  areas: () => { const v = vinculosAtuais(); return v.gestao ? ['pedidos'] : [...(v.equipe ? (['equipe'] as const) : []), ...(v.parceiroId ? (['parceiro'] as const) : [])]; },
});
export const abrirFoto = empresa.foto;
export const candidatura = empresa.candidatura;
export const redeDaEmpresa = empresa.rede;

/** Os parceiros de exemplo e o financeiro são deste aparelho. Quem foi aprovado pelos donos usa `redeDaEmpresa`. */
export const doAparelho = criarMundoParceiros({
  ler: () => AsyncStorage.getItem(CHAVE),
  guardar: (v) => AsyncStorage.setItem(CHAVE, v),
  agora: () => new Date(),
  novoId,
  rede: () => conexao.estado,
  // Sem demora fingida: em segundo plano o Android pausa os cronômetros e ela nunca acabaria.
  espera: 0,
  cliente: clienteAtual,
  preparar: atualizar,
  inicial: () =>
    semente?.sementeParceiros(new Date()) ??
    { ...bancoVazio(), financeiro: financeiroVazio(), rede: { parceiros: [], atribuicoes: {}, ocorrencias: [], ajustes: [], comissaoPct: 0 } },
  financeiro: () => semente?.financeiroDeExemplo() ?? financeiroVazio(),
});

/** Gestão e equipe usam os pedidos de verdade. */
export const servidor = { ...doAparelho, gestao: empresa.gestao, equipe: empresa.equipe };

export async function lerArquivo(uri: string): Promise<string> {
  if (Platform.OS !== 'web') return new File(uri).base64();
  const b = await (await fetch(uri)).blob();
  return new Promise((ok, erro) => {
    const l = new FileReader();
    l.onload = () => ok(String(l.result).split(',')[1]);
    l.onerror = () => erro(l.error);
    l.readAsDataURL(b);
  });
}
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
