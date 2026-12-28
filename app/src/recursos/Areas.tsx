import { router, type Href } from 'expo-router';
import { useSessao, useVinculos } from '@/estado/sessao';
import { BotaoIcone, type NomeIcone } from '@/ui';

type Area = { rota: Href; titulo: string; icone: NomeIcone; testID: string };

/** O que esta conta pode abrir. A maioria tem uma área só e cai direto nela. */
export function useAreas(): Area[] {
  const { gestao, equipe, parceiroId } = useVinculos();
  return [
    ...(gestao ? [{ rota: '/gestao', titulo: 'Gestão', icone: 'view-dashboard-outline', testID: 'abrir-gestao' } as const] : []),
    ...(equipe ? [{ rota: '/equipe', titulo: 'Agenda da equipe', icone: 'van-utility', testID: 'abrir-equipe' } as const] : []),
    ...(parceiroId ? [{ rota: '/parceiro' as Href, titulo: 'Área do parceiro', icone: 'account-hard-hat-outline', testID: 'abrir-parceiro' } as const] : []),
  ];
}

export function BotaoConta() {
  const nome = useSessao((s) => s.conta?.nome);
  return <BotaoIcone testID="abrir-conta" icone="account-circle-outline" cor="sobrePalco" nome={nome ? `Conta de ${nome}` : 'Conta'} onPress={() => router.push('/conta')} />;
}
