import { CLIENTE_DEMO } from '@/dados/servidor-demo';
import { proximoPasso } from '../dominio/roteiro';
import { emCapimMacio, fazer, preparar } from './mundo';

test('o roteiro passa a vez entre os perfis até o dinheiro aparecer', async () => {
  const { m } = preparar();
  const passo = async () => {
    const { rede, pedidos } = await m.gestaoParceiros.painel();
    const { n, quem } = proximoPasso(rede, pedidos, CLIENTE_DEMO);
    return `${n} ${quem}`;
  };
  const vistos = [await passo()];
  const p = await m.procura.enviar(emCapimMacio(), { modo: 'escolhido', parceiroId: 'lia' });
  vistos.push(await passo());
  await m.parceiro.aceitar('lia', p.id, (await m.procura.acompanhar(p.id))!.convite!.id);
  vistos.push(await passo());
  await m.gestaoParceiros.confirmar(p.id);
  vistos.push(await passo());
  await fazer(m, 'lia', p.id);
  vistos.push(await passo());
  await m.procura.avaliar(p.id, { nota: 5, marcas: [], texto: '' });
  vistos.push(await passo());
  await m.gestaoParceiros.pagar(p.id);
  vistos.push(await passo());
  expect(vistos).toEqual(['1 Cliente', '2 Parceiro', '3 Gestão', '4 Parceiro', '5 Cliente', '6 Gestão', '7 Parceiro']);
});
