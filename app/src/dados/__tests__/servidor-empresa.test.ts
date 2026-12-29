import type { AcaoEquipe } from '@/dominio/equipe';
import { ErroApp } from '@/dominio/erro';
import { criarServidorDaEmpresa } from '../servidor-empresa';

type Chamada = { url: string; corpo: Record<string, unknown> };
function montar(responder: (url: string) => { status?: number; corpo?: unknown; texto?: string } | Error, mais: object = {}) {
  const chamadas: Chamada[] = [];
  const semSessao = jest.fn(), apagar = jest.fn();
  const buscar = (async (url: string, o: RequestInit) => {
    chamadas.push({ url, corpo: JSON.parse(String(o.body)) });
    const r = responder(url);
    if (r instanceof Error) throw r;
    return { ok: (r.status ?? 200) < 400, status: r.status ?? 200, json: async () => (r.texto !== undefined ? JSON.parse(r.texto) : r.corpo) };
  }) as unknown as typeof fetch;
  const s = criarServidorDaEmpresa({ base: 'http://eco', buscar, lerArquivo: async (uri) => `corpo de ${uri}`, apagar, semSessao, areas: () => ['equipe'], ...mais });
  return { s, chamadas, semSessao, apagar };
}
const em = '2026-12-28T12:00:00.000Z';
const foto = (uri: string): AcaoEquipe => ({ id: 'a1', pedidoId: 'ped-1', em, tipo: 'foto', pecaId: 'p1', momento: 'antes', foto: { id: 'f1', uri, em } });

test('a foto sobe antes do registro que fala dela, e a cópia do aparelho sai', async () => {
  const { s, chamadas, apagar } = montar(() => ({ corpo: {} }));
  await s.equipe.registrar(foto('file:///x.jpg'));
  expect(chamadas).toEqual([
    { url: 'http://eco/api/equipe/foto', corpo: { pedido: 'ped-1', id: 'f1', corpo: 'corpo de file:///x.jpg' } },
    { url: 'http://eco/api/equipe/registrar', corpo: { acao: foto('file:///x.jpg') } },
  ]);
  expect(apagar).toHaveBeenCalledWith(['file:///x.jpg']);
});
test('se o registro não chega, a foto continua no aparelho para a próxima tentativa', async () => {
  const { s, apagar } = montar((url) => (url.endsWith('registrar') ? new TypeError('rede') : { corpo: {} }));
  await expect(s.equipe.registrar(foto('file:///x.jpg'))).rejects.toMatchObject({ codigo: 'SEM_CONEXAO' });
  expect(apagar).not.toHaveBeenCalled();
});
test('arquivo que sumiu recusa só esta foto, sem travar a fila', async () => {
  const { s, chamadas } = montar(() => ({ corpo: {} }), { lerArquivo: async () => { throw new Error('sumiu'); } });
  await expect(s.equipe.registrar(foto('file:///x.jpg'))).rejects.toMatchObject({ codigo: 'PEDIDO_INCOMPLETO' });
  expect(chamadas).toEqual([]);
});
test('acesso vencido avisa quem cuida da conta', async () => {
  const { s, semSessao } = montar(() => ({ status: 401, corpo: { erro: 'SEM_SESSAO' } }));
  await expect(s.equipe.agenda('2026-12-28')).rejects.toMatchObject({ codigo: 'SEM_SESSAO' });
  expect(semSessao).toHaveBeenCalledTimes(1);
});
test('queda, página comum e erro desconhecido nunca viram recusa', async () => {
  await expect(montar(() => new TypeError('rede')).s.gestao.lista()).rejects.toMatchObject({ codigo: 'SEM_CONEXAO' });
  await expect(montar(() => ({ texto: '<html>' })).s.gestao.lista()).rejects.toMatchObject({ codigo: 'SEM_SERVIDOR' });
  await expect(montar(() => ({ status: 500, corpo: { erro: 'OUTRO' } })).s.gestao.lista()).rejects.toMatchObject({ codigo: 'SEM_CONEXAO' });
});
test('a regra do servidor chega com o mesmo nome', async () => {
  await expect(montar(() => ({ status: 400, corpo: { erro: 'MUDANCA_NAO_PERMITIDA' } })).s.gestao.confirmar('x')).rejects.toEqual(new ErroApp('MUDANCA_NAO_PERMITIDA'));
});
test('sem endereço, a versão não tenta falar com ninguém', async () => {
  const { s, chamadas } = montar(() => ({ corpo: {} }), { base: null });
  await expect(s.gestao.lista()).rejects.toMatchObject({ codigo: 'SEM_SERVIDOR' });
  expect(chamadas).toEqual([]);
});
test('a foto abre pela área de quem está vendo', async () => {
  const equipe = montar(() => ({ corpo: { corpo: 'AAA' } }));
  expect(await equipe.s.foto('f1')).toBe('data:image/jpeg;base64,AAA');
  expect(equipe.chamadas[0].url).toBe('http://eco/api/equipe/ver-foto');
  const gestao = montar(() => ({ corpo: { corpo: 'AAA' } }), { areas: () => ['pedidos'] });
  await gestao.s.foto('f1');
  expect(gestao.chamadas[0].url).toBe('http://eco/api/pedidos/ver-foto');
});
test('quem é da equipe e também parceiro vê a foto pela área que deixar', async () => {
  const { s, chamadas } = montar((url) => (url.includes('/equipe/') ? { status: 404, corpo: { erro: 'NAO_ENCONTRADO' } } : { corpo: { corpo: 'BBB' } }), { areas: () => ['equipe', 'parceiro'] });
  expect(await s.foto('f1')).toBe('data:image/jpeg;base64,BBB');
  expect(chamadas.map((c) => c.url)).toEqual(['http://eco/api/equipe/ver-foto', 'http://eco/api/parceiro/ver-foto']);
  await expect(montar(() => ({ corpo: {} }), { areas: () => [] }).s.foto('f1')).rejects.toMatchObject({ codigo: 'NAO_ENCONTRADO' });
});
test('o parceiro registra a visita pela área dele, com a foto antes', async () => {
  const { s, chamadas } = montar(() => ({ corpo: {} }));
  await s.rede.registrar(foto('file:///x.jpg'));
  expect(chamadas.map((c) => c.url)).toEqual(['http://eco/api/parceiro/foto', 'http://eco/api/parceiro/registrar']);
});
