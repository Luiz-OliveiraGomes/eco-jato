import { acertarCadastro } from '@/parceiros/estado/candidatura';
import { entrar } from '../conta';
import { candidatura, servidor } from '../servidor';
import { useSessao } from '../sessao';

jest.mock('@react-native-async-storage/async-storage', () => ({ getItem: async () => null, setItem: async () => undefined, removeItem: async () => undefined }));
jest.mock('@/dev/entrada', () => ({ entradaLocal: {} }));
jest.mock('@/parceiros/estado/candidatura', () => ({ acertarCadastro: jest.fn(async () => null) }));
jest.mock('@/parceiros/estado/mundo', () => ({ useVisitas: { getState: () => ({ assumir: jest.fn(), fila: [] }) } }));
jest.mock('@/parceiros/estado/vistos', () => ({ esquecerAvisos: jest.fn() }));
jest.mock('../equipe', () => ({ useEquipe: { getState: () => ({ assumir: jest.fn(), fila: [] }) } }));
jest.mock('../servidor', () => ({
  candidatura: { minha: jest.fn() },
  servidor: { conta: { juntarVisitante: jest.fn() }, parceiro: { daConta: jest.fn(async () => null), novo: jest.fn(async () => ({ id: 'novo-1' })), eu: jest.fn() } },
}));
const minha = candidatura.minha as jest.Mock, daConta = servidor.parceiro.daConta as jest.Mock;
const conta = { id: 'c1', nome: 'Lia', celular: '84900000030', vinculos: { gestao: false, equipe: false, parceiroId: null } } as unknown as Parameters<typeof entrar>[0];
const parceiro = () => useSessao.getState().conta?.vinculos.parceiroId;
beforeEach(() => { jest.clearAllMocks(); useSessao.setState({ conta: null }); });

test('quem se cadastrou por outro aparelho entra neste já como parceiro', async () => {
  minha.mockResolvedValue({ situacao: 'aprovado' });
  await entrar(conta);
  expect(parceiro()).toBe('novo-1');
  expect(acertarCadastro).toHaveBeenCalledWith('novo-1');
});
test('sem cadastro ou sem resposta, a entrada segue e ninguém vira parceiro', async () => {
  minha.mockResolvedValueOnce(null).mockRejectedValueOnce(new Error('sem conexão'));
  for (let i = 0; i < 2; i++) { expect(await entrar(conta)).toBe(true); expect(parceiro()).toBeNull(); }
  expect(servidor.parceiro.novo).not.toHaveBeenCalled();
});
test('já ligado neste aparelho: não pergunta de novo', async () => {
  daConta.mockResolvedValueOnce({ id: 'novo-7' });
  await entrar(conta);
  expect(parceiro()).toBe('novo-7');
  expect(minha).not.toHaveBeenCalled();
});
