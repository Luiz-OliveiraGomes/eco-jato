import { relatarDivergencia } from './divergencia';
import { ErroApp } from './erro';
import { mudarSituacao } from './situacao';
import type { Foto, Pedido, Situacao } from './tipos';

type Base = { id: string; pedidoId: string; em: string };
export type AcaoEquipe =
  | (Base & { tipo: 'situacao'; para: Situacao })
  | (Base & { tipo: 'peca'; pecaId: string; feita: boolean })
  | (Base & { tipo: 'foto'; pecaId: string; momento: 'antes' | 'depois'; foto: Foto })
  | (Base & { tipo: 'observacao'; texto: string })
  | (Base & { tipo: 'divergencia'; pecaId: string; opcoes: Record<string, string> });

function executar(p: Pedido, a: AcaoEquipe): Pedido {
  switch (a.tipo) {
    case 'situacao':
      return mudarSituacao(p, a.para, 'equipe', a.em);
    case 'divergencia':
      return relatarDivergencia(p, a);
    case 'observacao':
      return { ...p, execucao: { ...p.execucao, observacao: a.texto } };
    case 'foto':
      return {
        ...p,
        execucao: { ...p.execucao, fotos: [...p.execucao.fotos, { pecaId: a.pecaId, momento: a.momento, foto: a.foto }] },
      };
    case 'peca': {
      const outras = p.execucao.pecasFeitas.filter((x) => x !== a.pecaId);
      return { ...p, execucao: { ...p.execucao, pecasFeitas: a.feita ? [...outras, a.pecaId] : outras } };
    }
  }
}

/** Cada ação tem um id: reenviar a fila não repete nada. */
export function aplicarAcao(p: Pedido, a: AcaoEquipe): Pedido {
  if (p.acoesAplicadas.includes(a.id)) return p;
  return { ...executar(p, a), acoesAplicadas: [...p.acoesAplicadas, a.id] };
}

/** Agenda como a equipe a vê: última cópia do servidor mais o que ainda está na fila. */
export function projetar(agenda: Pedido[], fila: AcaoEquipe[]): Pedido[] {
  return agenda.map((pedido) =>
    fila
      .filter((a) => a.pedidoId === pedido.id)
      .reduce((p, a) => {
        try {
          return aplicarAcao(p, a);
        } catch {
          return p;
        }
      }, pedido),
  );
}

/** O registro nem foi avaliado: espera a conexão ou a pessoa entrar de novo. */
const semResposta = (e: unknown) => !(e instanceof ErroApp) || ['SEM_CONEXAO', 'SEM_RESPOSTA', 'SEM_SESSAO', 'SEM_SERVIDOR'].includes(e.codigo);

export async function esvaziarFila(fila: AcaoEquipe[], registrar: (a: AcaoEquipe) => Promise<unknown>) {
  const recusadas: AcaoEquipe[] = [];
  for (const [i, acao] of fila.entries()) {
    try {
      await registrar(acao);
    } catch (e) {
      if (semResposta(e)) return { restantes: fila.slice(i), recusadas };
      recusadas.push(acao);
    }
  }
  return { restantes: [] as AcaoEquipe[], recusadas };
}
