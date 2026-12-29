import type { BancoDePedidos } from './pedidos.ts';

export type TipoDeAviso = 'convite' | 'mudanca' | 'confirmada' | 'cancelada' | 'pago' | 'nao_saiu';
export type Aviso = { parceiro: string; tipo: TipoDeAviso };
/** Passa por Expo, Google e Apple: nada do cliente, do endereço nem do valor. */
const textos: Record<TipoDeAviso, { title: string; body: string; rota: string }> = {
  convite: { title: 'Novo convite', body: 'Abra para ver o horário e responder.', rota: '/parceiro' },
  mudanca: { title: 'Mudança de horário', body: 'O cliente pediu outro horário. Veja se dá.', rota: '/parceiro' },
  confirmada: { title: 'Visita confirmada', body: 'O endereço já está na sua agenda.', rota: '/parceiro/agenda' },
  cancelada: { title: 'Visita cancelada', body: 'O horário ficou livre de novo.', rota: '/parceiro/agenda' },
  pago: { title: 'Pix enviado', body: 'Seu resgate foi pago.', rota: '/parceiro/ganhos' },
  nao_saiu: { title: 'O Pix não saiu', body: 'O valor voltou para o seu saldo.', rota: '/parceiro/ganhos' },
};
export const enderecoValido = (v: unknown): v is string => typeof v === 'string' && /^Expo(nent)?PushToken\[[\w-]{10,80}\]$/.test(v);

/** O aviso na hora, para o aplicativo instalado. Sem aparelho registrado, não sai nada daqui. */
export function criarAvisos({ banco, agora, buscar = fetch }: { banco: BancoDePedidos; agora(): number; buscar?: typeof fetch }) {
  const comando = (sql: string, ...v: unknown[]) => banco.prepare(sql).bind(...v);
  return {
    /** O aparelho é de quem entrou nele por último. */
    guardar: (conta: string, parceiro: string, endereco: string) =>
      comando('INSERT INTO aparelhos (endereco, conta, parceiro, visto) VALUES (?, ?, ?, ?) ON CONFLICT (endereco) DO UPDATE SET conta = excluded.conta, parceiro = excluded.parceiro, visto = excluded.visto', endereco, conta, parceiro, agora()).run(),
    tirar: (conta: string, endereco: string) => comando('DELETE FROM aparelhos WHERE endereco = ? AND conta = ?', endereco, conta).run(),
    async mandar(avisos: Aviso[]) {
      const mensagens: { to: string; [k: string]: unknown }[] = [];
      for (const a of avisos) {
        const { results } = (await banco.batch([comando('SELECT endereco FROM aparelhos WHERE parceiro = ? LIMIT 10', a.parceiro)]))[0] as { results: { endereco: string }[] };
        const { rota, ...t } = textos[a.tipo];
        for (const x of results) mensagens.push({ to: x.endereco, ...t, sound: 'default', priority: 'high', channelId: 'convites', data: { rota } });
      }
      if (!mensagens.length) return;
      const r = await buscar('https://exp.host/--/api/v2/push/send', { method: 'POST', headers: { 'Content-Type': 'application/json', Accept: 'application/json' }, body: JSON.stringify(mensagens), signal: AbortSignal.timeout(8000) });
      const { data } = (await r.json()) as { data?: { status: string; details?: { error?: string } }[] };
      // Aplicativo apagado ou aviso desligado: não adianta tentar de novo.
      for (const [i, x] of (data ?? []).entries()) if (x.details?.error === 'DeviceNotRegistered') await comando('DELETE FROM aparelhos WHERE endereco = ?', mensagens[i].to).run();
    },
  };
}
