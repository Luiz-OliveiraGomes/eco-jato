import { ErroApp } from '@/dominio/erro';
import { doAparelho, redeDaEmpresa } from '@/estado/servidor';
import { trabalho } from '../estado/trabalho';

jest.mock('@/estado/servidor', () => ({
  doAparelho: { parceiro: { eu: jest.fn(), inicio: jest.fn(), aceitar: jest.fn() } },
  redeDaEmpresa: { inicio: jest.fn(), aceitar: jest.fn() },
}));
const local = doAparelho.parceiro as unknown as Record<'eu' | 'inicio' | 'aceitar', jest.Mock>, rede = redeDaEmpresa as unknown as Record<'inicio' | 'aceitar', jest.Mock>;
beforeEach(() => jest.resetAllMocks());
const aqui = { eu: { id: 'novo-1', nome: 'Cópia', situacao: 'aprovado' }, convites: [], servicos: [] };

test('aprovado pelos donos: convites do servidor, com o número deste aparelho', async () => {
  local.eu.mockResolvedValue({ situacao: 'aprovado' });
  rede.inicio.mockResolvedValue({ eu: { id: 'srv-9', nome: 'Lia', situacao: 'aprovado' }, convites: [1], servicos: [] });
  expect(await trabalho.inicio('novo-1')).toMatchObject({ eu: { id: 'novo-1', nome: 'Lia' }, convites: [1] });
  await trabalho.aceitar('novo-1', 'ped', 'conv');
  expect(rede.aceitar).toHaveBeenCalledWith('ped', 'conv');
  expect(local.aceitar).not.toHaveBeenCalled();
});
test('parceiro de exemplo e cadastro ainda não aprovado ficam no aparelho', async () => {
  local.eu.mockResolvedValue({ situacao: 'em_analise' });
  await trabalho.inicio('novo-1');
  await trabalho.inicio('p-exemplo');
  await trabalho.aceitar('p-exemplo', 'ped', 'conv');
  expect(local.inicio).toHaveBeenCalledTimes(2);
  expect(local.aceitar).toHaveBeenCalledWith('p-exemplo', 'ped', 'conv');
  expect(rede.inicio).not.toHaveBeenCalled();
});
test('tirado da rede depois de aprovado: avisa em vez de dar erro; sem conexão continua sendo erro', async () => {
  local.eu.mockResolvedValue({ situacao: 'aprovado' });
  local.inicio.mockResolvedValue(aqui);
  rede.inicio.mockRejectedValueOnce(new ErroApp('NAO_ENCONTRADO'));
  expect((await trabalho.inicio('novo-1')).eu).toMatchObject({ situacao: 'suspenso', motivo: 'Fale com a Eco Jato' });
  rede.inicio.mockRejectedValueOnce(new ErroApp('SEM_CONEXAO'));
  await expect(trabalho.inicio('novo-1')).rejects.toMatchObject({ codigo: 'SEM_CONEXAO' });
});
