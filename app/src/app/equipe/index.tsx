import { router } from 'expo-router';
import { useCallback, useState } from 'react';
import { View } from 'react-native';
import { dataLocal, horaCurta, horaDe, nomeDoDia, somarDias } from '@/dominio/agenda';
import { resumirPecas } from '@/dominio/catalogo';
import { projetar } from '@/dominio/equipe';
import { mensagemDe } from '@/dominio/erro';
import { textoDaSituacao } from '@/dominio/situacao';
import { useConsulta } from '@/estado/consulta';
import { servidor } from '@/estado/servidor';
import { useEquipe } from '@/estado/equipe';
import { BarraEquipe } from '@/recursos/BarraEquipe';
import { BotaoConta, useAreas } from '@/recursos/Areas';
import { Aviso, Cartao, Divisor, Escolha, Esqueleto, Icone, Pressionavel, Tela, Texto, Vazio, espaco } from '@/ui';

export default function AgendaDaEquipe() {
  const areas = useAreas();
  const hoje = dataLocal(new Date());
  const dias = [0, 1, 2].map((n) => somarDias(hoje, n));
  const [dia, setDia] = useState(hoje);
  const { copia, fila, guardarCopia, sincronizar } = useEquipe();
  const buscar = useCallback(async () => {
    await sincronizar();
    const pedidos = await servidor.equipe.agenda(dia);
    guardarCopia(dia, pedidos);
    return pedidos;
  }, [dia, guardarCopia, sincronizar]);
  const { erro, carregando, recarregar } = useConsulta(buscar, dia);
  const doDia = copia?.data === dia ? copia : null;
  const lista = doDia && projetar(doDia.pedidos, fila);

  return (
    <Tela voltar={areas.length > 1} direita={<BotaoConta />} titulo="Agenda" atualizar={{ ocupado: carregando && !!lista, onRefresh: recarregar }}>
      <Escolha itens={dias.map((d) => ({ valor: d, nome: nomeDoDia(d, new Date()).split(',')[0] }))} marcados={[dia]} aoMudar={setDia} />
      {!!erro && (
        <Aviso
          tom="erro" icone="wifi-off"
          texto={doDia ? `Sem conexão. Esta é a agenda das ${horaDe(doDia.em)}.` : mensagemDe(erro)}
          acao={{ titulo: 'Tentar de novo', onPress: recarregar }}
        />
      )}
      <BarraEquipe />
      {!lista && !erro && <><Esqueleto altura={96} /><Esqueleto altura={96} /></>}
      {lista?.length === 0 && !erro && <Vazio titulo="Nenhuma visita neste dia" />}
      {!!lista?.length && (
        <Cartao>
          {lista.map((p, i) => (
            <View key={p.id}>
              {i > 0 && <Divisor />}
              <Pressionavel
                testID={`visita-${p.numero}`} onPress={() => router.push(`/equipe/${p.id}`)}
                accessibilityLabel={`${horaCurta(p.horario.inicio)}. ${resumirPecas(p.pecas)}. ${p.endereco.rua}, ${p.endereco.numero}. ${textoDaSituacao[p.situacao].titulo}`}
                style={{ flexDirection: 'row', alignItems: 'center', gap: espaco.g, paddingVertical: espaco.g }}>
                <Texto tipo="secao" cor="acao" style={{ minWidth: 48 }}>{horaCurta(p.horario.inicio)}</Texto>
                <View style={{ flex: 1 }}>
                  <Texto tipo="forte">{resumirPecas(p.pecas)}</Texto>
                  <Texto tipo="apoio" cor="suave">{`${p.endereco.rua}, ${p.endereco.numero}`}</Texto>
                  <Texto tipo="apoioForte" cor={p.situacao === 'concluido' ? 'certo' : 'acao'}>{textoDaSituacao[p.situacao].titulo}</Texto>
                </View>
                <Icone nome="chevron-right" cor="suave" />
              </Pressionavel>
            </View>
          ))}
        </Cartao>
      )}
      {doDia && !erro && <Texto tipo="apoio" cor="suave">{`Atualizada às ${horaDe(doDia.em)}`}</Texto>}
    </Tela>
  );
}
