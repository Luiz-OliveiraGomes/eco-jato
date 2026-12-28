import { sementeParceiros } from '../dados/semente';
import { criarMundoParceiros } from '../dados/servidor-parceiros';
import type { EstadoRede } from '@/dados/servidor-demo';
import { rascunhoPronto, sofa } from '@/dominio/__tests__/exemplos';
import type { Rascunho } from '@/dominio/tipos';

/** Segunda, 28/12/2026, 9h. Terça 29 às 8h está livre para a Lia. */
export function preparar() {
  const memoria = new Map<string, string>();
  const rede: { estado: EstadoRede } = { estado: 'normal' };
  const relogio = { agora: new Date(2026, 11, 28, 9, 0) };
  const quem = { id: 'cliente-demo' };
  let n = 0;
  const abrir = () => criarMundoParceiros({
    guardar: async (v) => void memoria.set('b', v), ler: async () => memoria.get('b') ?? null,
    agora: () => relogio.agora, novoId: () => `id-${++n}`, rede: () => rede.estado, espera: 0,
    inicial: () => sementeParceiros(relogio.agora), cliente: () => quem.id,
  });
  return { m: abrir(), abrir, rede, relogio, quem, memoria };
}
export const emCapimMacio = (mais: Partial<Rascunho> = {}): Rascunho =>
  rascunhoPronto({ pecas: [sofa()], endereco: { ...rascunhoPronto().endereco, bairro: 'Capim Macio' }, ...mais });
export type Mundo = ReturnType<typeof preparar>['m'];

export async function pedidoConfirmado(m: Mundo, r = emCapimMacio(), quem = 'lia') {
  const p = await m.procura.enviar(r, { modo: 'escolhido', parceiroId: quem });
  const c = (await m.parceiro.convites(quem)).find((x) => x.pedido.id === p.id)!;
  await m.parceiro.aceitar(quem, p.id, c.convite.id);
  await m.gestaoParceiros.confirmar(p.id);
  return p.id;
}
let acao = 0;
export async function fazer(m: Mundo, quem: string, id: string, ate: 'no_local' | 'concluido' = 'concluido') {
  const base = () => ({ id: `acao-${++acao}`, pedidoId: id, em: '2026-12-29T11:00:00.000Z' });
  await m.parceiro.registrar(quem, { ...base(), tipo: 'situacao', para: 'a_caminho' });
  await m.parceiro.registrar(quem, { ...base(), tipo: 'situacao', para: 'no_local' });
  if (ate === 'no_local') return;
  await m.parceiro.registrar(quem, { ...base(), tipo: 'situacao', para: 'em_andamento' });
  for (const { id: pecaId } of (await m.cliente.pedido(id)).pecas) await m.parceiro.registrar(quem, { ...base(), tipo: 'peca', pecaId, feita: true });
  await m.parceiro.registrar(quem, { ...base(), tipo: 'situacao', para: 'concluido' });
}
