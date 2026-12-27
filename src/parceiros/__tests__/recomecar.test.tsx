import { act, fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import { Alert } from 'react-native';
import Demonstracao from '@/app/demonstracao';
import { ligarParceiros, parceiros } from '../estado/mundo';
import { emCapimMacio } from './mundo';

// Só a regra da tela interessa aqui; as peças animadas precisam da parte nativa.
jest.mock('@/ui', () => {
  const { createElement: el, Fragment } = jest.requireActual('react');
  const { Text } = jest.requireActual('react-native');
  const caixa = (p: { children?: unknown }) => el(Fragment, null, p.children);
  const texto = (p: { children?: unknown; titulo?: string; texto?: string; onPress?: () => void }) => el(Text, { onPress: p.onPress }, p.titulo ?? p.texto ?? p.children);
  const nada = () => null;
  return { Tela: caixa, Cartao: caixa, Texto: texto, Botao: texto, Aviso: texto, Linha: texto, Costura: nada, Divisor: nada, Escolha: nada, espaco: {}, useCores: () => ({}) };
});
jest.mock('expo-router', () => ({
  router: { push: jest.fn(), dismissTo: jest.fn(), back: jest.fn(), canGoBack: () => true },
  usePathname: () => '/demonstracao',
  useFocusEffect: (efeito: () => void) => jest.requireActual('react').useEffect(efeito, [efeito]),
}));

beforeAll(() => {
  jest.useFakeTimers({
    now: new Date(2026, 11, 28, 9, 0),
    doNotFake: ['setTimeout', 'clearTimeout', 'setInterval', 'clearInterval', 'setImmediate', 'clearImmediate', 'nextTick', 'queueMicrotask', 'performance', 'requestAnimationFrame', 'cancelAnimationFrame'],
  });
});
afterAll(() => jest.useRealTimers());

test('recomeçar do zero devolve o cartão ao primeiro passo sem sair da tela', async () => {
  await ligarParceiros(true);
  await parceiros.procura.enviar(emCapimMacio(), { modo: 'escolhido', parceiroId: 'lia' });
  await render(<Demonstracao />);
  await waitFor(() => expect(screen.getByText(/responde o convite/)).toBeTruthy(), { timeout: 4000 });

  const alerta = jest.spyOn(Alert, 'alert').mockImplementation(() => undefined);
  await fireEvent.press(screen.getByText('Recomeçar do zero'));
  const apagar = alerta.mock.calls[0][2]!.find((b) => b.text === 'Apagar')!;
  await act(async () => apagar.onPress!());

  await waitFor(() => expect(screen.getByText('Tudo voltou ao começo.')).toBeTruthy(), { timeout: 4000 });
  await waitFor(() => expect(screen.getByText('Peça uma limpeza e escolha no mapa')).toBeTruthy(), { timeout: 4000 });
  expect(screen.queryByText(/responde o convite/)).toBeNull();
}, 20000);
