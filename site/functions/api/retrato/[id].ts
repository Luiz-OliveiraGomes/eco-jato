import { prontas, type Ambiente } from '../../../servidor/chamada.ts';
import { codigo } from '../../../servidor/ler.ts';
import { criarPedidos, type BancoDePedidos } from '../../../servidor/pedidos.ts';

/** O retrato de um parceiro. Trocar a foto troca o id, por isso esta aqui nunca muda. */
export async function onRequestGet({ env, params }: { env: Ambiente; params: { id: string } }) {
  const id = codigo(params.id);
  if (!env.BANCO || !id) return new Response(null, { status: 404 });
  await prontas(env.BANCO);
  const corpo = await criarPedidos({ banco: env.BANCO as BancoDePedidos, agora: Date.now, novoId: () => crypto.randomUUID() }).retrato(id);
  if (!corpo) return new Response(null, { status: 404 });
  return new Response(Uint8Array.from(atob(corpo), (c) => c.charCodeAt(0)), { headers: { 'Content-Type': 'image/jpeg', 'X-Content-Type-Options': 'nosniff', 'Cache-Control': 'public, max-age=31536000, immutable' } });
}
