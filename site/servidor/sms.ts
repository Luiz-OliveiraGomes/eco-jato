import { Recusa, type EnvioDeCodigo } from './entrada.ts';

export type ChavesDoSms = { sid: string; token: string; servico: string };

/** Twilio Verify: eles sorteiam, mandam por SMS e conferem o código. Aqui o código nunca é guardado nem mostrado. */
export function smsPelaTwilio({ sid, token, servico }: ChavesDoSms, buscar: typeof fetch = fetch): EnvioDeCodigo {
  const pedir = (acao: string, corpo: Record<string, string>) =>
    buscar(`https://verify.twilio.com/v2/Services/${encodeURIComponent(servico)}/${acao}`, {
      method: 'POST', headers: { Authorization: `Basic ${btoa(`${sid}:${token}`)}` }, body: new URLSearchParams(corpo), signal: AbortSignal.timeout(12_000),
    });
  return {
    async enviar(celular) {
      const r = await pedir('Verifications', { To: `+55${celular}`, Channel: 'sms', Locale: 'pt-BR' });
      if (r.status === 429) throw new Recusa('MUITAS_TENTATIVAS');
      if (!r.ok) {
        // O número do erro ajuda a achar a causa na Twilio. O celular fica fora do registro.
        const { code } = (await r.json().catch(() => ({}))) as { code?: number };
        console.error('sms', r.status, code ?? '');
        throw new Recusa('ENVIO_FALHOU');
      }
    },
    async conferir(celular, codigo) {
      const r = await pedir('VerificationCheck', { To: `+55${celular}`, Code: codigo });
      if (r.status === 404) return 'vencido';
      if (r.status === 429) throw new Recusa('MUITAS_TENTATIVAS');
      if (!r.ok) throw new Recusa('ENVIO_FALHOU');
      return ((await r.json()) as { status?: string }).status === 'approved' ? 'certo' : 'errado';
    },
  };
}
