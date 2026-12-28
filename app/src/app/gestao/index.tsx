import { router } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';
import { nomeDoDia, textoDaJanela } from '@/dominio/agenda';
import { resumirPecas } from '@/dominio/catalogo';
import { mensagemDe } from '@/dominio/erro';
import { encerrado, textoDaSituacao } from '@/dominio/situacao';
import type { Pedido } from '@/dominio/tipos';
import { useConsulta } from '@/estado/consulta';
import { servidor } from '@/estado/servidor';
import { semParceiros } from '@/parceiros/estado/gestao';
import { EntradaDaGestao } from '@/parceiros/ui/EntradaDaGestao';
import { BotaoConta, useAreas } from '@/recursos/Areas';
import { Aviso, Cartao, Divisor, Escolha, Esqueleto, Icone, Pressionavel, Tela, Texto, Vazio, espaco } from '@/ui';

/** O que está esperando uma decisão da gestão, do mais urgente ao menos. */
function pendencia(p: Pedido): string | null {
  if (p.divergencia?.estado === 'aguardando_gestao') return 'Peça diferente, equipe esperando';
  if (p.ajudas.some((a) => !a.respondida)) return 'Pedido de ajuda';
  if (p.situacao === 'enviado') return 'Pedido novo';
  if (p.situacao === 'em_analise') return 'Falta o valor';
  return null;
}
const urgencia = (p: Pedido) => (p.divergencia?.estado === 'aguardando_gestao' ? 0 : p.ajudas.some((a) => !a.respondida) ? 1 : 2);

export default function Gestao() {
  const areas = useAreas();
  const [filtro, setFiltro] = useState<'resolver' | 'abertos' | 'todos'>('resolver');
  const { dados, erro, carregando, recarregar } = useConsulta(async () => semParceiros(await servidor.gestao.pedidos()));
  const resolver = dados?.filter(pendencia).sort((a, b) => urgencia(a) - urgencia(b)) ?? [];
  const lista = filtro === 'resolver' ? resolver : filtro === 'abertos' ? dados?.filter((p) => !encerrado(p.situacao)) : dados;
  return (
    <Tela voltar={areas.length > 1} direita={<BotaoConta />} titulo="Gestão" atualizar={{ ocupado: carregando && !!dados, onRefresh: recarregar }}>
      <EntradaDaGestao />
      <Escolha
        itens={[{ valor: 'resolver', nome: dados ? `Resolver ${resolver.length}` : 'Resolver' }, { valor: 'abertos', nome: 'Abertos' }, { valor: 'todos', nome: 'Todos' }]}
        marcados={[filtro]} aoMudar={setFiltro}
      />
      {!!erro && <Aviso tom="erro" icone="wifi-off" texto={mensagemDe(erro)} acao={{ titulo: 'Tentar de novo', onPress: recarregar }} />}
      {!dados && !erro && <><Esqueleto altura={88} /><Esqueleto altura={88} /></>}
      {dados && lista?.length === 0 && <Vazio titulo="Tudo em dia" apoio="Nada esperando por você." />}
      {!!lista?.length && (
        <Cartao>
          {lista.map((p, i) => (
            <View key={p.id}>
              {i > 0 && <Divisor />}
              <Pressionavel testID={`gestao-${p.numero}`} onPress={() => router.push(`/gestao/${p.id}`)} style={{ flexDirection: 'row', alignItems: 'center', gap: espaco.m, paddingVertical: espaco.m }}>
                <View style={{ flex: 1 }}>
                  <Texto tipo="forte" cor={pendencia(p) ? 'atencao' : 'acao'}>{pendencia(p) ?? textoDaSituacao[p.situacao].titulo}</Texto>
                  <Texto>{resumirPecas(p.pecas)}</Texto>
                  <Texto tipo="apoio" cor="suave">{`${nomeDoDia(p.horario.data, new Date())}, ${textoDaJanela(p.horario)}. ${p.numero}`}</Texto>
                </View>
                <Icone nome="chevron-right" cor="suave" />
              </Pressionavel>
            </View>
          ))}
        </Cartao>
      )}
    </Tela>
  );
}
