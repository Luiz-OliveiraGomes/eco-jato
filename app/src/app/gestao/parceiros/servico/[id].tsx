import { router, useLocalSearchParams, type Href } from 'expo-router';
import { useState } from 'react';
import { Alert, View } from 'react-native';
import { nomeDoDia, textoDaJanela } from '@/dominio/agenda';
import { resumirPecas } from '@/dominio/catalogo';
import { mensagemDe } from '@/dominio/erro';
import { encerrado } from '@/dominio/situacao';
import { podeRemarcar } from '@/dominio/situacao';
import { useConsulta } from '@/estado/consulta';
import { nomeDaCobranca } from '@/financeiro/nomes';
import { condicoesAtuais, ganhosDe } from '@/parceiros/dominio/ganhos';
import { nomeDaOcorrencia, nomeDaVez, nomeDoGanho, textoComParceiro } from '@/parceiros/dominio/nomes';
import { acharBairro, bairroPadrao, distanciaKm, textoKm } from '@/parceiros/dominio/regras';
import type { DecisaoOcorrencia } from '@/parceiros/dominio/tipos';
import { ContaDoValor, EscolherCombo, cabeCombo } from '@/recursos/FecharValor';
import { parceiros } from '@/parceiros/estado/mundo';
import { curto } from '@/parceiros/ui/textos';
import { Monograma } from '@/parceiros/ui/Monograma';
import { Nota } from '@/parceiros/ui/Nota';
import { Aviso, Botao, Cartao, Divisor, Esqueleto, Icone, Linha, Pressionavel, Tela, Texto, espaco } from '@/ui';

const nomeDaDecisao: Record<DecisaoOcorrencia, string> = { retorno_pago: 'Retorno pago ao parceiro', ajuste_repasse: 'Repasse corrigido', sem_mudanca: 'Encerrado sem mudança' };

export default function Servico() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { dados, erro, carregando, recarregar } = useConsulta(async () => {
    const { rede, pedidos, financeiro } = await parceiros.gestaoParceiros.painel();
    const p = pedidos.find((x) => x.id === id)!;
    const a = rede.atribuicoes[id];
    return { rede, p, a, cobranca: financeiro.cobrancas[id], candidatos: a.vez === 'gestao_distribuir' ? await parceiros.gestaoParceiros.candidatos(id) : [], ganhos: a.parceiroId ? ganhosDe(a.parceiroId, pedidos, rede, financeiro).filter((g) => g.pedidoId === id) : [] };
  }, id);
  const [ocupado, setOcupado] = useState<string | null>(null);
  const [combo, setCombo] = useState<string[]>([]);
  const [recado, setRecado] = useState<{ tom: 'certo' | 'erro'; texto: string } | null>(null);
  if (!dados) return <Tela voltar>{erro ? <Aviso tom="erro" texto={mensagemDe(erro)} acao={{ titulo: 'Tentar de novo', onPress: recarregar }} /> : <Esqueleto altura={260} />}</Tela>;
  const { rede, p, a, candidatos, ganhos, cobranca } = dados;
  const quem = (x: string | null) => rede.parceiros.find((q) => q.id === x);
  const dono = quem(a.parceiroId ?? a.convites.find((c) => c.estado === 'aberto')?.parceiroId ?? null);
  const c = condicoesAtuais(p, a);
  const onde = acharBairro(p.endereco.bairro, p.endereco.cidade) ?? bairroPadrao;
  const ocorrencias = rede.ocorrencias.filter((o) => o.pedidoId === id);
  const agir = async (chave: string, acao: () => Promise<unknown>, certo: string) => {
    if (ocupado) return;
    setOcupado(chave);
    try {
      await acao();
      setRecado({ tom: 'certo', texto: certo });
    } catch (e) {
      setRecado({ tom: 'erro', texto: mensagemDe(e) });
    }
    setOcupado(null);
    recarregar();
  };
  const cancelar = () =>
    Alert.alert('Cancelar este pedido?', 'O cliente e o parceiro são avisados. O horário fica livre.', [
      { text: 'Manter pedido', style: 'cancel' },
      { text: 'Cancelar pedido', style: 'destructive', onPress: () => void agir('cancelar', () => parceiros.gestao.cancelar(id), 'Pedido cancelado.') },
    ]);
  const titulo = p.situacao === 'cancelado' || a.vez === 'confirmado' || a.vez === 'encerrado' ? textoComParceiro[p.situacao].titulo : nomeDaVez[a.vez];
  const ida = p.situacao === 'nao_realizado' ? ganhos.find((g) => g.estado === 'a_receber') : undefined;
  return (
    <Tela
      voltar titulo={titulo} apoio={`${nomeDoDia(p.horario.data, new Date())}, ${textoDaJanela(p.horario)}. ${p.numero}`} atualizar={{ ocupado: carregando, onRefresh: recarregar }}
      rodape={
        a.vez === 'gestao_confirmar' ? <Botao testID="confirmar-visita" titulo="Confirmar visita" ocupado={ocupado === 'confirmar'} onPress={() => void agir('confirmar', () => parceiros.gestaoParceiros.confirmar(id), 'Confirmada. Cliente e parceiro já veem.')} />
          : p.divergencia?.estado === 'aguardando_gestao' ? <Botao titulo="Rever peça diferente" onPress={() => router.push(`/gestao/${id}`)} />
            : ida ? <Botao testID="liberar" titulo={`Liberar ida, ${curto(ida.repasse)}`} ocupado={ocupado === 'pagar'} onPress={() => void agir('pagar', () => parceiros.gestaoParceiros.liberarIda(id), 'Ida liberada. O valor já está no saldo do parceiro.')} />
              : undefined
      }>
      {recado && <Aviso tom={recado.tom} texto={recado.texto} />}
      <Cartao>
        {dono && (
          <Pressionavel onPress={() => router.push(`/gestao/parceiros/cadastro/${dono.id}` as Href)} style={{ flexDirection: 'row', alignItems: 'center', gap: espaco.m, paddingVertical: espaco.m }}>
            <Monograma nome={dono.nome} cor={dono.cor} lado={48} />
            <View style={{ flex: 1 }}><Texto tipo="forte">{dono.nome}</Texto><Nota resumo={dono.resumo} /></View>
            <Icone nome="chevron-right" cor="suave" />
          </Pressionavel>
        )}
        {dono && <Divisor />}
        <Linha icone="sofa-outline" titulo={resumirPecas(p.pecas)} apoio={p.endereco.bairro} />
        {c && <><Divisor /><Linha icone="cash" titulo={`${curto(c.bruto)} do cliente`} apoio={`${curto(c.repasse)} ao parceiro, ${curto(c.comissao)} à Eco Jato (${c.comissaoPct}%)`} /></>}
        {p.valor.tipo === 'definido' && <ContaDoValor valor={p.valor} />}
        {cobranca && <><Divisor /><Linha icone="credit-card-outline" titulo={nomeDaCobranca[cobranca.estado]} apoio={cobranca.estado === 'recebida' ? (cobranca.liberadaEm ? 'Pagamento liberado' : 'Falta o pagamento ser liberado') : undefined} /></>}
        {ganhos.filter((g) => g.estado !== 'previsto').map((g) => <View key={g.id}><Divisor /><Linha icone="bank-transfer" titulo={`${curto(g.repasse)}: ${nomeDoGanho[g.estado].toLowerCase()}`} apoio={g.motivo ?? 'Repasse do serviço'} /></View>)}
      </Cartao>
      {p.valor.tipo === 'definido' && !p.valor.desconto && !cobranca && podeRemarcar(p.situacao) && cabeCombo(p.pecas) && (
        <Cartao>
          <View style={{ gap: espaco.m, paddingVertical: espaco.m }}>
            <EscolherCombo pecas={p.pecas} marcadas={combo} aoMudar={setCombo} />
            {combo.length > 0 && <Botao testID="aplicar-combo" tipo="contorno" titulo="Aplicar o desconto" ocupado={ocupado === 'combo'} onPress={() => void agir('combo', () => parceiros.gestao.aplicarCombo(id, combo), 'Desconto aplicado. O repasse do parceiro não mudou.')} />}
          </View>
        </Cartao>
      )}

      {ocorrencias.map((o) => (
        <View key={o.id} style={{ gap: espaco.m }}>
          <View><Texto tipo="secao">{nomeDaOcorrencia[o.tipo]}</Texto><Texto>{o.texto}</Texto></View>
          {o.decisao ? <Texto tipo="apoioForte" cor="certo">{nomeDaDecisao[o.decisao]}</Texto> : (
            <>
              {o.tipo !== 'duvida' && <Botao testID={o.tipo === 'repasse' ? 'corrigir-repasse' : 'pagar-retorno'} titulo={o.tipo === 'repasse' ? 'Corrigir repasse' : 'Marcar retorno pago'} ocupado={ocupado === o.id} onPress={() => void agir(o.id, () => parceiros.gestaoParceiros.decidirOcorrencia(o.id, o.tipo === 'repasse' ? 'ajuste_repasse' : 'retorno_pago'), 'Decidido. O ajuste entrou nos ganhos do parceiro.')} />}
              <Botao testID="sem-mudanca" tipo="contorno" titulo={o.tipo === 'duvida' ? 'Dúvida respondida' : 'Encerrar sem mudança'} ocupado={ocupado === `${o.id}n`} onPress={() => void agir(`${o.id}n`, () => parceiros.gestaoParceiros.decidirOcorrencia(o.id, 'sem_mudanca'), 'Encerrado.')} />
            </>
          )}
        </View>
      ))}

      {a.vez === 'gestao_distribuir' && (
        <View>
          <Texto tipo="secao">Quem pode ir</Texto>
          {!candidatos.length && <Texto cor="suave">Ninguém livre nesta data. Combine outro dia com o cliente ou cancele.</Texto>}
          {candidatos.map((q, i) => (
            <View key={q.id}>
              {i > 0 && <Divisor />}
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: espaco.m, paddingVertical: espaco.m }}>
                <Monograma nome={q.nome} cor={q.cor} lado={44} />
                <View style={{ flex: 1 }}><Texto tipo="forte">{q.nome}</Texto><View style={{ flexDirection: 'row', gap: espaco.p }}><Nota resumo={q.resumo} /><Texto tipo="apoio" cor="suave">{textoKm(distanciaKm(q, onde))}</Texto></View></View>
                <Botao testID={`convidar-${q.id}`} tipo="texto" titulo="Convidar" ocupado={ocupado === q.id} onPress={() => void agir(q.id, () => parceiros.gestaoParceiros.distribuir(id, q.id), `Convite enviado a ${q.nome}.`)} />
              </View>
            </View>
          ))}
        </View>
      )}

      <View>
        <Texto tipo="secao">Caminho do pedido</Texto>
        {[...a.linha].reverse().map((x, i) => (
          <View key={`${x.em}${i}`} style={{ flexDirection: 'row', gap: espaco.m, paddingVertical: 6 }}>
            <Texto tipo="apoio" cor="suave" style={{ width: 46 }}>{new Date(x.em).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })}</Texto>
            <Texto style={{ flex: 1 }} cor={i ? 'suave' : 'texto'}>{x.texto}</Texto>
          </View>
        ))}
      </View>
      {!encerrado(p.situacao) && ['enviado', 'confirmado'].includes(p.situacao) && <Botao tipo="perigo" titulo="Cancelar pedido" ocupado={ocupado === 'cancelar'} onPress={cancelar} />}
    </Tela>
  );
}
