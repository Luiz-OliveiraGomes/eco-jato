import { useState, type ReactNode } from 'react';
import { View } from 'react-native';
import { textoDaJanela } from '@/dominio/agenda';
import { catalogo, descreverPeca, faltaEscolher, gruposDe, limparMedida, nomeDoSinal, nomeDoTecido } from '@/dominio/catalogo';
import { projetar } from '@/dominio/equipe';
import type { Peca, Pedido, Situacao } from '@/dominio/tipos';
import { abrirConclusao } from '@/estado/conclusoes';
import { useConsulta } from '@/estado/consulta';
import type { LojaDeVisitas } from '@/estado/equipe';
import type { Papel } from '@/financeiro/conclusao';
import { Folha } from '@/parceiros/ui/Folha';
import { BarraEquipe } from './BarraEquipe';
import { Miniaturas } from './Miniaturas';
import { buscarFoto } from './fotos';
import { textoComParceiro as textos } from '@/parceiros/dominio/nomes';
import { Aviso, Botao, Campo, Cartao, DesenhoPeca, Divisor, Escolha, Linha, Tela, Texto, Vazio, espaco } from '@/ui';

const proximo: Partial<Record<Situacao, { para: Situacao; titulo: string; icone: 'truck-outline' | 'map-marker-check-outline' | 'play' | 'check' }>> = {
  confirmado: { para: 'a_caminho', titulo: 'Estou a caminho', icone: 'truck-outline' },
  a_caminho: { para: 'no_local', titulo: 'Cheguei', icone: 'map-marker-check-outline' },
  no_local: { para: 'em_andamento', titulo: 'Começar limpeza', icone: 'play' },
  em_andamento: { para: 'concluido', titulo: 'Concluir serviço', icone: 'check' },
};

const motivos = ['Ninguém no local', 'Endereço não encontrado', 'Cliente desistiu', 'Imprevisto meu'];

type Props = {
  id: string;
  papel: Papel;
  usarLoja: LojaDeVisitas;
  buscar: (dia: string) => Promise<Pedido[]>;
  /** Conteúdo próprio de quem está usando, abaixo do endereço. */
  extra?: ReactNode;
  fim?: ReactNode;
};
/** Execução de uma visita: igual para a equipe própria e para o parceiro. */
export function ExecutarVisita({ id, papel, usarLoja, buscar, extra, fim }: Props) {
  const { copia, fila, registrar, guardarCopia, sincronizar } = usarLoja();
  const [diferente, setDiferente] = useState<{ peca: Peca; opcoes: Record<string, string> } | null>(null);
  const [semFoto, setSemFoto] = useState(false);
  const [naoDeu, setNaoDeu] = useState(false);
  const [obs, setObs] = useState<string | null>(null);
  const dia = copia?.data ?? '';
  // Atualiza em segundo plano: é por aqui que chega a resposta da gestão ou do cliente.
  const { recarregar, carregando } = useConsulta(async () => {
    await sincronizar();
    if (dia) guardarCopia(dia, await buscar(dia));
  }, dia);
  const p = copia && projetar(copia.pedidos, fila).find((x) => x.id === id);
  if (!p) return <Tela voltar><Vazio titulo="Visita não encontrada" apoio="Volte e atualize a agenda." /></Tela>;

  const passo = proximo[p.situacao];
  const d = p.divergencia;
  const esperando = !!d && d.estado !== 'resolvida';
  const limpando = p.situacao === 'em_andamento';
  const faltam = p.pecas.filter((x) => !p.execucao.pecasFeitas.includes(x.id)).length;
  const travado = (p.situacao === 'no_local' && esperando) || (limpando && faltam > 0);
  const fotografar = async (pecaId: string, momento: 'antes' | 'depois') => {
    const r = await buscarFoto('camera', 1);
    if ('fotos' in r) r.fotos.forEach((foto) => registrar({ tipo: 'foto', pedidoId: id, pecaId, momento, foto }));
    setSemFoto('motivo' in r && r.motivo !== 'cancelou');
  };
  const mudar = (para: Situacao) => {
    if (para === 'concluido' || para === 'nao_realizado') abrirConclusao(papel, id, para);
    registrar({ tipo: 'situacao', pedidoId: id, para });
  };
  const encerrar = (motivo: string) => {
    setNaoDeu(false);
    registrar({ tipo: 'observacao', pedidoId: id, texto: [p.execucao.observacao, motivo].filter(Boolean).join('\n') });
    mudar('nao_realizado');
  };

  return (
    <Tela
      voltar
      titulo={textos[p.situacao].titulo}
      atualizar={{ ocupado: carregando, onRefresh: recarregar }}
      rodape={passo && !diferente && (
        <Botao
          testID="avancar-visita" grande icone={passo.icone} desligado={travado}
          titulo={limpando && faltam > 0 ? (faltam === 1 ? 'Falta 1 peça' : `Faltam ${faltam} peças`) : esperando && p.situacao === 'no_local' ? 'Aguardando revisão' : passo.titulo}
          onPress={() => mudar(passo.para)}
        />
      )}>
      <BarraEquipe usarLoja={usarLoja} />
      <Cartao>
        <Linha icone="map-marker-outline" titulo={`${p.endereco.rua}, ${p.endereco.numero}`} apoio={[p.endereco.complemento, p.endereco.bairro, p.endereco.cidade].filter(Boolean).join(', ')} />
        <Divisor />
        <Linha icone="account-outline" titulo={p.contato.nome} apoio={`Chegada ${textoDaJanela(p.horario)}. ${p.numero}`} />
      </Cartao>
      {extra}
      {d?.estado === 'aguardando_gestao' && <Aviso tom="atencao" texto="A gestão está vendo a peça diferente. Não combine valor." acao={{ titulo: 'Atualizar', onPress: recarregar }} />}
      {d?.estado === 'aguardando_cliente' && <Aviso tom="atencao" texto="O cliente está decidindo pelo app dele." acao={{ titulo: 'Atualizar', onPress: recarregar }} />}
      {d?.estado === 'resolvida' && p.situacao === 'no_local' && (
        <Aviso tom="certo" texto={d.resultado === 'aceita' ? 'Cliente aceitou a mudança. Pode começar.' : d.resultado === 'recusada' ? 'Cliente não aceitou. Faça o que foi combinado antes.' : 'Gestão manteve o combinado. Pode começar.'} />
      )}
      {semFoto && <Aviso tom="atencao" icone="camera-off-outline" texto="Não deu para abrir a câmera. O serviço pode continuar." />}

      {p.pecas.map((x) => {
        const feita = p.execucao.pecasFeitas.includes(x.id);
        const fotos = p.execucao.fotos.filter((f) => f.pecaId === x.id);
        const editando = diferente?.peca.id === x.id;
        return (
          <Cartao key={x.id}>
            <View style={{ gap: espaco.m, paddingVertical: espaco.p }}>
              <View style={{ flexDirection: 'row', gap: espaco.m, alignItems: 'center' }}>
                <DesenhoPeca peca={editando ? { ...x, opcoes: diferente.opcoes } : x} largura={84} />
                <View style={{ flex: 1 }}>
                  <Texto tipo="forte">{`${x.quantidade}× ${descreverPeca(x)}`}</Texto>
                  {nomeDoTecido(x) && <Texto tipo="apoio" cor="suave">{nomeDoTecido(x)}</Texto>}
                  {x.sinais.length > 0 && <Texto tipo="apoioForte" cor="atencao">{x.sinais.map((s) => nomeDoSinal[s]).join(', ')}</Texto>}
                  {!!x.descricao && x.tipo !== 'outro' && <Texto tipo="apoio">{x.descricao}</Texto>}
                </View>
              </View>
              {x.fotos.length > 0 && <Miniaturas fotos={x.fotos} nome={descreverPeca(x)} tamanho={72} />}
              {p.situacao === 'no_local' && !d && !diferente && catalogo[x.tipo].grupos.length > 0 && (
                <Botao testID={`diferente-${x.id}`} tipo="contorno" titulo="A peça é diferente" onPress={() => setDiferente({ peca: x, opcoes: x.opcoes })} />
              )}
              {editando && (
                <>
                  {gruposDe({ tipo: x.tipo, opcoes: diferente.opcoes }).map((g) => g.metros ? (
                    <Campo key={g.chave} rotulo={g.nome} placeholder="2,20" keyboardType="decimal-pad" value={diferente.opcoes[g.chave] ?? ''} onChangeText={(v) => setDiferente({ peca: x, opcoes: { ...diferente.opcoes, [g.chave]: limparMedida(v) } })} />
                  ) : (
                    <Escolha key={g.chave} titulo={g.nome} itens={g.opcoes} marcados={[diferente.opcoes[g.chave]]} aoMudar={(v) => setDiferente({ peca: x, opcoes: { ...diferente.opcoes, [g.chave]: v } })} />
                  ))}
                  <Botao
                    testID="mandar-revisao" titulo="Mandar para a gestão"
                    desligado={JSON.stringify(diferente.opcoes) === JSON.stringify(x.opcoes) || faltaEscolher({ ...x, opcoes: diferente.opcoes }).length > 0}
                    onPress={() => { registrar({ tipo: 'divergencia', pedidoId: id, pecaId: x.id, opcoes: diferente.opcoes }); setDiferente(null); }}
                  />
                  <Botao tipo="texto" titulo="Está igual ao pedido" onPress={() => setDiferente(null)} />
                </>
              )}
              {limpando && (
                <>
                  {fotos.length > 0 && <Miniaturas fotos={fotos.map((f) => f.foto)} nome={descreverPeca(x)} tamanho={72} />}
                  <View style={{ flexDirection: 'row', gap: espaco.p }}>
                    <View style={{ flex: 1 }}><Botao tipo="contorno" icone="camera-outline" titulo="Antes" onPress={() => void fotografar(x.id, 'antes')} /></View>
                    <View style={{ flex: 1 }}><Botao tipo="contorno" icone="camera-outline" titulo="Depois" onPress={() => void fotografar(x.id, 'depois')} /></View>
                  </View>
                  <Escolha varios itens={[{ valor: 'feita', nome: 'Peça pronta' }]} marcados={feita ? ['feita'] : []} aoMudar={() => registrar({ tipo: 'peca', pedidoId: id, pecaId: x.id, feita: !feita })} />
                </>
              )}
            </View>
          </Cartao>
        );
      })}
      {limpando && (
        <Campo
          rotulo="Recado no relatório" placeholder="Opcional" multiline maxLength={400} value={obs ?? p.execucao.observacao} onChangeText={setObs}
          onBlur={() => obs !== null && obs.trim() !== p.execucao.observacao && registrar({ tipo: 'observacao', pedidoId: id, texto: obs.trim() })}
        />
      )}
      {(p.situacao === 'a_caminho' || p.situacao === 'no_local') && <Botao tipo="perigo" titulo="Não deu para atender" onPress={() => setNaoDeu(true)} />}
      {fim}
      <Folha aberta={naoDeu} titulo="O que aconteceu?" aoFechar={() => setNaoDeu(false)}>
        <Texto cor="suave">A visita é encerrada e a gestão combina outra data com o cliente.</Texto>
        <View style={{ gap: espaco.p }}>{motivos.map((m) => <Botao key={m} testID={`motivo-${m}`} tipo="contorno" titulo={m} onPress={() => encerrar(m)} />)}</View>
        <Botao tipo="texto" titulo="Continuar a visita" onPress={() => setNaoDeu(false)} />
      </Folha>
    </Tela>
  );
}
