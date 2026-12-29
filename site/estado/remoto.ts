import { ErroApp, type CodigoErro } from '@/dominio/erro';
import { useSessao } from './sessao';

/** Publicado, o servidor é o mesmo endereço do site. No computador, `npm run dev` liga os dois, cada um em uma porta. */
export const enderecoDoServidor = process.env.NODE_ENV === 'development' ? `http://${typeof location === 'undefined' ? 'localhost' : location.hostname}:8788` : '';

export async function chamar<T>(area: 'pedidos' | 'gestao', acao: string, corpo: object = {}): Promise<T> {
  let r: Response;
  try {
    r = await fetch(`${enderecoDoServidor}/api/${area}/${acao}`, { method: 'POST', credentials: 'include', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(corpo) });
  } catch {
    // O envio pode ter chegado antes de a conexão cair.
    throw new ErroApp(acao === 'enviar' && navigator.onLine ? 'SEM_RESPOSTA' : 'SEM_CONEXAO');
  }
  // Sem o servidor ligado, quem responde é uma página comum.
  const v = await r.json().catch(() => ({ erro: 'SEM_SERVIDOR' }));
  if (r.ok && !v?.erro) return v as T;
  if (v?.erro === 'SEM_SESSAO') useSessao.setState({ conta: null });
  const e = new ErroApp(v?.erro as CodigoErro);
  throw e.message ? e : new ErroApp('SEM_CONEXAO');
}
