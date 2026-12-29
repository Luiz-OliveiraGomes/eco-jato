import { cpfValido, faltamProvas, formatarCpf, type Candidatura } from '../dominio/candidatura';
import { criarMundoParceiros } from '../dados/servidor-parceiros';
import { sementeParceiros } from '../dados/semente';

const agora = new Date(2026, 11, 28, 9);
function mundo() {
  let texto: string | null = null, n = 0;
  return criarMundoParceiros({
    ler: async () => texto, guardar: async (v: string) => { texto = v; }, agora: () => agora, novoId: () => `id-${++n}`, rede: () => 'normal', espera: 0, cliente: () => 'conta-1',
    inicial: () => sementeParceiros(agora),
  } as never).parceiro;
}
const c = (situacao: Candidatura['situacao'], motivo: string | null = null): Candidatura => ({
  id: 'c1', situacao, motivo, versao: 1, enviadaEm: agora.toISOString(), provas: [], decisao: null,
  dados: { nome: 'Ana Souza', sobre: '', celular: '84900000020', bairro: 'Tirol', cidade: 'Natal', alcanceKm: 9, especialidades: ['sofa'], dias: [1, 2], inicio: 480, fim: 1080, nomeCompleto: 'Ana Maria de Souza', cpf: '52998224725', experiencia: 'ate3', referencias: '', equipamentos: ['extratora'] },
});

test('a resposta dos donos substitui a cópia do aparelho', async () => {
  const s = mundo(), q = await s.novo('conta-1');
  expect((await s.acertarCadastro(q.id, c('em_analise'))).situacao).toBe('em_analise');
  const ajuste = await s.acertarCadastro(q.id, c('ajustes', 'Foto escura'));
  expect(ajuste).toMatchObject({ situacao: 'ajustes', motivo: 'Foto escura', nome: 'Ana Souza', bairro: 'Tirol', alcanceKm: 9 });
  await s.salvar(q.id, { alcanceKm: 12 });
  expect((await s.acertarCadastro(q.id, c('ajustes', 'Foto escura'))).alcanceKm).toBe(12);
});
test('cadastro que nunca chegou ao servidor volta a ser rascunho', async () => {
  const s = mundo(), q = await s.novo('conta-1');
  await s.acertarCadastro(q.id, c('em_analise'));
  expect((await s.acertarCadastro(q.id, null)).situacao).toBe('rascunho');
});
test('CPF e fotos que faltam', () => {
  expect(formatarCpf('52998224725')).toBe('529.982.247-25');
  expect(cpfValido('12345678900')).toBe(false);
  expect(faltamProvas([{ tipo: 'trabalho' }], 'trabalho')).toBe(1);
  expect(faltamProvas([], 'rosto')).toBe(0);
});
