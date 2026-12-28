import { router, type Href } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';
import { dataLocal, nomeDoDia, somarDias } from '@/dominio/agenda';
import { mensagemDe } from '@/dominio/erro';
import { useValor } from '@/estado/dinheiro';
import { nomeDoResgate } from '@/financeiro/nomes';
import { useMeuTrabalho } from '@/parceiros/estado/parceiro';
import { Segmentos } from '@/parceiros/ui/Segmentos';
import { OlhoDosValores } from '@/recursos/OlhoDosValores';
import { Aviso, Divisor, Escolha, Esqueleto, Icone, Pressionavel, Tela, Texto, Vazio, espaco } from '@/ui';

const nomes = { saldo: 'Saldo anterior', repasse: 'Repasse', ajuste: 'Ajuste', resgate: 'Resgate', volta: 'Resgate devolvido' };

/** Tudo que entrou e saiu do saldo, do mais novo ao mais antigo. */
export default function Extrato() {
  const valor = useValor();
  const { dados, erro, carregando, recarregar } = useMeuTrabalho();
  const [dias, setDias] = useState<'30' | '90' | 'tudo'>('30');
  const [tipo, setTipo] = useState<'tudo' | 'entrou' | 'saiu'>('tudo');
  const desde = dias === 'tudo' ? '' : somarDias(dataLocal(new Date()), -Number(dias));
  const lista = dados?.carteira.livro.filter((l) => dataLocal(new Date(l.em)) >= desde && (tipo === 'tudo' || (tipo === 'entrou') === l.centavos > 0));
  return (
    <Tela voltar titulo="Extrato" direita={<OlhoDosValores cor="palcoSuave" />} atualizar={{ ocupado: carregando && !!dados, onRefresh: recarregar }}>
      {!!erro && <Aviso tom="erro" icone="wifi-off" texto={mensagemDe(erro)} acao={{ titulo: 'Tentar de novo', onPress: recarregar }} />}
      <Escolha itens={[{ valor: '30', nome: '30 dias' }, { valor: '90', nome: '90 dias' }, { valor: 'tudo', nome: 'Tudo' }]} marcados={[dias]} aoMudar={setDias} />
      <Segmentos itens={[{ valor: 'tudo', nome: 'Tudo' }, { valor: 'entrou', nome: 'Entradas' }, { valor: 'saiu', nome: 'Saídas' }]} valor={tipo} aoMudar={setTipo} />
      {!dados && !erro && <><Esqueleto altura={72} /><Esqueleto altura={72} /></>}
      {lista?.length === 0 && <Vazio titulo="Nada neste período" />}
      <View>
        {lista?.map((l, i) => {
          const r = l.tipo === 'resgate' || l.tipo === 'volta' ? dados!.carteira.resgates.find((x) => l.origem.endsWith(x.id)) : undefined;
          const rota = r ? `/parceiro/resgate/${r.id}` : `/parceiro/ganho/${l.origem.replace(/^(repasse|ajuste):/, '')}`;
          return (
            <View key={l.origem}>
              {i > 0 && <Divisor />}
              <Pressionavel testID={`lancamento-${i}`} disabled={l.tipo === 'saldo'} onPress={() => router.push(rota as Href)} style={{ flexDirection: 'row', alignItems: 'center', gap: espaco.m, paddingVertical: espaco.m }}>
                <View style={{ flex: 1 }}>
                  <Texto tipo="forte">{nomes[l.tipo]}</Texto>
                  <Texto tipo="apoio" cor="suave">{`${l.texto}. ${nomeDoDia(dataLocal(new Date(l.em)), new Date())}`}</Texto>
                  {r && l.tipo === 'resgate' && <Texto tipo="apoioForte" cor={r.estado === 'enviado' ? 'certo' : 'atencao'}>{`${nomeDoResgate[r.estado].titulo}, ${r.destino.instituicao} ${r.destino.chave}`}</Texto>}
                </View>
                <Texto tipo="secao" cor={l.centavos > 0 ? 'certo' : 'texto'}>{`${l.centavos > 0 ? '+ ' : ''}${valor(l.centavos)}`}</Texto>
                {l.tipo !== 'saldo' && <Icone nome="chevron-right" cor="suave" />}
              </Pressionavel>
            </View>
          );
        })}
      </View>
    </Tela>
  );
}
