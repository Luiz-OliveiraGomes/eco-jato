import { ErroApp, type CodigoErro } from '@/dominio/erro';
import type { ProvedorDeEntrada } from './entrada';
import type { Rede } from './redes';

const conhecidos: CodigoErro[] = ['CODIGO_ERRADO', 'CODIGO_VENCIDO', 'MUITAS_TENTATIVAS', 'ENVIO_FALHOU', 'CELULAR_INVALIDO', 'REDE_RECUSOU'];

/** Entrada pelo servidor da Eco Jato. `base` vazia: o mesmo endereço do site. A sessão fica em cookie que a página não lê. */
export function criarEntradaDoServidor(base: string, buscar: typeof fetch = fetch): ProvedorDeEntrada {
  const pedir = async <T,>(acao: string, corpo: object): Promise<T> => {
    let r: Response;
    // Conexão presa: melhor avisar do que esperar para sempre.
    const corte = new AbortController(), relogio = setTimeout(() => corte.abort(), 20_000);
    try {
      r = await buscar(`${base}/api/entrada/${acao}`, { method: 'POST', credentials: 'include', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(corpo), signal: corte.signal });
    } catch { throw new ErroApp('SEM_CONEXAO'); } finally { clearTimeout(relogio); }
    // Sem o servidor ligado, quem responde é uma página comum.
    const v = await r.json().catch(() => ({ erro: 'ENTRADA_INDISPONIVEL' }));
    if (!r.ok || v.erro) throw new ErroApp(conhecidos.find((c) => c === v.erro) ?? 'ENTRADA_INDISPONIVEL');
    return v as T;
  };
  return {
    pedirCodigo: (celular) => pedir('codigo', { celular }),
    confirmar: (id, codigo) => pedir('confirmar', { id, codigo }),
    criarConta: (_, nome) => pedir('conta', { nome }),
    pedirExclusao: async () => { await pedir('exclusao', {}); },
    sair: async () => { await pedir('sair', {}); },
    redes: {
      ligadas: () => pedir<{ redes: Rede[] }>('formas', {}).then((r) => r.redes, () => []),
      endereco: (rede, para, desafio) => `${base}/api/entrada/ir-${rede}?${new URLSearchParams({ para, ...(desafio && { desafio }) })}`,
      eu: () => pedir('eu', {}),
      trocar: (bilhete, verificador) => pedir('bilhete', { bilhete, verificador }),
    },
  };
}
