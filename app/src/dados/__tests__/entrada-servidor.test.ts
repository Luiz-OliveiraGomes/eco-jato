import { criarEntradaDoServidor } from '../entrada-servidor';

const responde = (corpo: string, status = 200) => criarEntradaDoServidor('', (async () => ({ ok: status < 400, status, json: async () => JSON.parse(corpo) })) as unknown as typeof fetch);

test('passa adiante o motivo que o servidor deu', async () => {
  await expect(responde('{"erro":"CODIGO_ERRADO"}', 400).confirmar('p', '1')).rejects.toMatchObject({ codigo: 'CODIGO_ERRADO' });
  await expect(responde('{"erro":"ENVIO_FALHOU"}', 400).pedirCodigo('84')).rejects.toMatchObject({ codigo: 'ENVIO_FALHOU' });
});
test('página comum no lugar do servidor não vira conta', async () => {
  await expect(responde('<html>').confirmar('p', '1')).rejects.toMatchObject({ codigo: 'ENTRADA_INDISPONIVEL' });
});
test('servidor que não responde não prende a tela', async () => {
  jest.useFakeTimers();
  const e = criarEntradaDoServidor('', ((_: string, o: RequestInit) => new Promise((_ok, erro) => o.signal?.addEventListener('abort', () => erro(new Error('cortado'))))) as unknown as typeof fetch);
  const espera = expect(e.pedirCodigo('84')).rejects.toMatchObject({ codigo: 'SEM_CONEXAO' });
  await jest.advanceTimersByTimeAsync(20_000);
  await espera;
  jest.useRealTimers();
});
test('sem internet', async () => {
  const e = criarEntradaDoServidor('', (async () => { throw new TypeError('rede'); }) as unknown as typeof fetch);
  await expect(e.pedirCodigo('84')).rejects.toMatchObject({ codigo: 'SEM_CONEXAO' });
});
