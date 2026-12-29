import { Recusa, type EnvioDeCodigo } from './entrada.ts';

/** O código sai do segredo e do número do pedido, então nada precisa ser guardado. Prazo e tentativas ficam na entrada. */
function codigosDaqui(segredo: string) {
  const letras = new TextEncoder();
  const codigoDe = async (celular: string, id: string) => {
    const k = await crypto.subtle.importKey('raw', letras.encode(segredo), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
    const resumo = await crypto.subtle.sign('HMAC', k, letras.encode(`codigo:${id}:${celular}`));
    return String(new DataView(resumo).getUint32(0) % 1_000_000).padStart(6, '0');
  };
  const conferir: EnvioDeCodigo['conferir'] = async (celular, codigo, id) => (codigo === (await codigoDe(celular, id)) ? 'certo' : 'errado');
  return { codigoDe, conferir };
}

/**
 * WhatsApp oficial da Meta. A mensagem é um modelo de autenticação aprovado por eles, com botão de copiar.
 * A Meta aceita o envio antes de entregar: número sem WhatsApp não dá erro aqui, o código só não chega.
 */
export function codigoPeloWhatsapp({ passe, numero, modelo, segredo }: { passe: string; numero: string; modelo: string; segredo: string }, buscar: typeof fetch = fetch): EnvioDeCodigo {
  const { codigoDe, conferir } = codigosDaqui(segredo);
  return {
    conferir,
    async enviar(celular, id) {
      const parameters = [{ type: 'text', text: await codigoDe(celular, id) }];
      const r = await buscar(`https://graph.facebook.com/v27.0/${encodeURIComponent(numero)}/messages`, {
        method: 'POST', headers: { Authorization: `Bearer ${passe}`, 'Content-Type': 'application/json' }, signal: AbortSignal.timeout(12_000),
        body: JSON.stringify({
          messaging_product: 'whatsapp', recipient_type: 'individual', to: `55${celular}`, type: 'template',
          template: { name: modelo, language: { code: 'pt_BR' }, components: [{ type: 'body', parameters }, { type: 'button', sub_type: 'url', index: '0', parameters }] },
        }),
      });
      if (r.ok) return;
      // 190: chave vencida. 132001: modelo não existe ou não foi aprovado. 131042: falta forma de pagamento. O celular fica fora do registro.
      const code = ((await r.json().catch(() => ({}))) as { error?: { code?: number } }).error?.code;
      console.error('whatsapp', r.status, code ?? '');
      // 131056: mensagens demais para a mesma pessoa.
      throw new Recusa(code === 131056 ? 'MUITAS_TENTATIVAS' : 'ENVIO_FALHOU');
    },
  };
}

/** textbee: um celular Android da Eco Jato, com chip, manda as mensagens. Ele só entrega; o código nasce e é conferido aqui. */
export function smsPeloTextbee({ chave, aparelho, segredo }: { chave: string; aparelho?: string; segredo: string }, buscar: typeof fetch = fetch): EnvioDeCodigo {
  const { codigoDe, conferir } = codigosDaqui(segredo);
  return {
    conferir,
    async enviar(celular, id) {
      // Até 70 letras: com acento, passar disso vira duas mensagens.
      const message = `Eco Jato: seu código é ${await codigoDe(celular, id)}. Vale 10 min. Não passe a ninguém.`;
      const r = await buscar('https://api.textbee.dev/api/v1/gateway/send-sms', {
        method: 'POST', headers: { 'x-api-key': chave, 'Content-Type': 'application/json' },
        body: JSON.stringify({ recipients: [`+55${celular}`], message, ...(aparelho && { deviceId: aparelho }) }), signal: AbortSignal.timeout(12_000),
      });
      if (r.ok) return;
      // 400: celular desligado ou e-mail não confirmado. 401: chave. 429: acabou o limite do plano. Números ficam fora do registro.
      console.error('sms textbee', r.status, (await r.text().catch(() => '')).replace(/\d{4,}/g, '#').slice(0, 200));
      throw new Recusa('ENVIO_FALHOU');
    },
  };
}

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
