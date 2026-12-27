import { useLocalSearchParams } from 'expo-router';
import { View } from 'react-native';
import { nomeDoDia } from '@/dominio/agenda';
import { descreverPeca, nomeDoTecido } from '@/dominio/catalogo';
import { mensagemDe } from '@/dominio/erro';
import { textoDoValor } from '@/dominio/estimativa';
import type { FotoExecucao } from '@/dominio/tipos';
import { useConsulta } from '@/estado/consulta';
import { servidor } from '@/estado/demo';
import { Miniaturas } from '@/recursos/Miniaturas';
import { montarPeca } from '@/recursos/pedir';
import { Aviso, Botao, Cartao, DesenhoPeca, Divisor, Esqueleto, Etiqueta, Icone, Linha, Tela, Texto, espaco } from '@/ui';

export default function Relatorio() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { dados: p, erro, recarregar } = useConsulta(() => servidor.cliente.pedido(id), id);
  if (!p) return <Tela voltar titulo="Relatório">{erro ? <Aviso tom="erro" texto={mensagemDe(erro)} acao={{ titulo: 'Tentar de novo', onPress: recarregar }} /> : <Esqueleto altura={220} />}</Tela>;
  if (p.situacao !== 'concluido') return <Tela voltar titulo="Relatório"><Aviso texto="O relatório aparece quando a limpeza terminar." /></Tela>;

  const fotos = (pecaId: string, momento: FotoExecucao['momento']) =>
    p.execucao.fotos.filter((f) => f.pecaId === pecaId && f.momento === momento).map((f) => f.foto);
  return (
    <Tela
      voltar titulo="Relatório"
      rodape={<Botao tipo="contorno" titulo="Limpar de novo" onPress={() => montarPeca(p.pecas[0].tipo, { opcoes: p.pecas[0].opcoes, movelId: p.pecas[0].movelId })} />}>
      <Texto cor="suave">{`${nomeDoDia(p.horario.data, new Date())}. ${p.numero}`}</Texto>
      {p.pecas.map((x) => {
        const antes = fotos(x.id, 'antes');
        const depois = fotos(x.id, 'depois');
        return (
          <Etiqueta key={x.id} style={{ gap: espaco.m }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: espaco.m }}>
              <DesenhoPeca peca={{ ...x, sinais: [] }} largura={84} />
              <View style={{ flex: 1 }}>
                <Texto tipo="forte">{descreverPeca(x)}</Texto>
                {nomeDoTecido(x) && <Texto tipo="apoio" cor="suave">{nomeDoTecido(x)}</Texto>}
              </View>
              <Icone nome="check-decagram" cor="certo" />
            </View>
            {[{ nome: 'Antes', lista: antes }, { nome: 'Depois', lista: depois }].filter((g) => g.lista.length).map((g) => (
              <View key={g.nome} style={{ gap: espaco.mini }}>
                <Texto tipo="apoioForte">{g.nome}</Texto>
                <Miniaturas fotos={g.lista} nome={`${g.nome}, ${descreverPeca(x)}`} tamanho={96} />
              </View>
            ))}
            {!antes.length && !depois.length && <Texto tipo="apoio" cor="suave">Sem fotos guardadas.</Texto>}
          </Etiqueta>
        );
      })}
      <Cartao>
        {!!p.execucao.observacao && <><Linha icone="message-text-outline" titulo="Da equipe" apoio={p.execucao.observacao} /><Divisor /></>}
        <Linha icone="cash" titulo={textoDoValor(p.valor)} apoio={p.valor.tipo === 'definido' && p.valor.origem === 'exemplo' ? 'Valor inventado para teste' : 'Total combinado'} />
        <Divisor />
        <Linha icone="shield-outline" titulo="Garantia" apoio="Prazo ainda não definido pela empresa" />
      </Cartao>
      <Texto tipo="apoio" cor="suave">Só você vê este relatório.</Texto>
    </Tela>
  );
}
