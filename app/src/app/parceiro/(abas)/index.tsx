import { router, type Href } from 'expo-router';
import { useState } from 'react';
import { Switch, View } from 'react-native';
import { dataLocal, horaCurta, nomeDoDia } from '@/dominio/agenda';
import { resumirPecas } from '@/dominio/catalogo';
import { mensagemDe } from '@/dominio/erro';
import { encerrado } from '@/dominio/situacao';
import { semValor, somar } from '@/parceiros/dominio/ganhos';
import { nomeDaSituacao, textoComParceiro } from '@/parceiros/dominio/nomes';
import { doServidor, textoKm } from '@/parceiros/dominio/regras';
import type { SituacaoCadastro } from '@/parceiros/dominio/tipos';
import { useMeuTrabalho } from '@/parceiros/estado/parceiro';
import { trabalho } from '@/parceiros/estado/trabalho';
import { curto } from '@/parceiros/ui/textos';
import { Monograma } from '@/parceiros/ui/Monograma';
import { ConviteParaAvisos } from '@/recursos/AvisosNoCelular';
import { BotaoConta } from '@/recursos/Areas';
import { Aviso, Botao, Divisor, Entra, Esqueleto, Icone, Pressionavel, Quadro, Tela, Texto, Vazio, espaco, raio, sombra, useCores } from '@/ui';

const recado: Record<Exclude<SituacaoCadastro, 'aprovado'>, string> = {
  rascunho: 'Complete para mandar à Eco Jato.', em_analise: 'A Eco Jato está conferindo. Convites chegam depois da aprovação.',
  ajustes: 'Corrija e mande de novo.', recusado: 'Este cadastro não foi aprovado.', suspenso: 'Convites parados até a revisão terminar.',
};

export default function Hoje() {
  const cores = useCores();
  const { dados, erro, carregando, recarregar, id } = useMeuTrabalho();
  const [pausando, setPausando] = useState(false);
  if (!dados) return <Tela aba>{erro ? <Aviso tom="erro" icone="wifi-off" texto={mensagemDe(erro)} acao={{ titulo: 'Tentar de novo', onPress: recarregar }} /> : <><Esqueleto altura={150} /><Esqueleto altura={96} /></>}</Tela>;
  const { eu, convites, servicos, ganhos } = dados;
  const abertos = servicos.filter((s) => !encerrado(s.pedido.situacao));
  const hoje = abertos.filter((s) => s.pedido.horario.data === dataLocal(new Date()));
  const proximas = hoje.length ? hoje : abertos.slice(0, 2);
  const previsto = somar(ganhos.filter((g) => g.estado === 'previsto'));
  const pausar = async (v: boolean) => {
    setPausando(true);
    await trabalho.pausar(id, v).catch(() => undefined);
    setPausando(false);
    recarregar();
  };
  return (
    <Tela
      aba topo={<View style={{ flexDirection: 'row', alignItems: 'center', gap: espaco.p }}><Monograma nome={eu.nome} cor={eu.cor} lado={38} /><Texto tipo="forte" cor="sobrePalco" numberOfLines={1}>{eu.nome || 'Cadastro novo'}</Texto></View>}
      direita={<BotaoConta />} atualizar={{ ocupado: carregando, onRefresh: recarregar }}
      palco={eu.situacao === 'aprovado' && (
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: espaco.m, paddingTop: espaco.p }}>
          <View style={{ flex: 1 }}>
            <Texto tipo="titulo" cor="sobrePalco">{eu.pausado ? 'Em pausa' : 'Recebendo convites'}</Texto>
            <Texto cor="palcoSuave">{eu.pausado ? 'Visitas marcadas continuam valendo.' : `Até ${eu.alcanceKm} km de ${eu.bairro}`}</Texto>
          </View>
          <Switch testID="pausar" accessibilityLabel="Receber convites" disabled={pausando} value={!eu.pausado} onValueChange={(v) => void pausar(!v)} trackColor={{ true: cores.destaque, false: cores.borda }} thumbColor="#FFFFFF" style={{ transform: [{ scale: 1.2 }] }} />
        </View>
      )}>
      {!!erro && <Aviso tom="erro" icone="wifi-off" texto={mensagemDe(erro)} acao={{ titulo: 'Tentar de novo', onPress: recarregar }} />}
      {eu.situacao !== 'aprovado' && (
        <Vazio titulo={nomeDaSituacao[eu.situacao]} apoio={eu.motivo ? `${eu.motivo.replace(/[.!?]?$/, '.')} ${recado[eu.situacao]}` : recado[eu.situacao]} acao={eu.situacao === 'rascunho' || eu.situacao === 'ajustes' ? { titulo: 'Abrir cadastro', onPress: () => router.push('/parceiro/cadastro' as Href) } : undefined}>
          <Icone nome={eu.situacao === 'em_analise' ? 'timer-sand' : 'clipboard-account-outline'} cor="acao" tamanho={52} />
        </Vazio>
      )}

      {eu.situacao === 'aprovado' && <ConviteParaAvisos />}
      {convites.map(({ convite, pedido, conflito }, i) => (
        <Entra key={convite.id} ordem={i}>
          <Pressionavel
            testID={`convite-${pedido.numero}`} onPress={() => router.push(`/parceiro/convite/${pedido.id}` as Href)}
            accessibilityLabel={`${convite.tipo === 'remarcacao' ? 'Novo horário' : 'Convite'}. ${semValor(convite.condicoes) ? 'Valor a definir' : `Você fica com ${curto(convite.condicoes.liquido)}`}. ${resumirPecas(pedido.pecas)} em ${pedido.endereco.bairro}`}
            style={{ borderRadius: raio.cartao, backgroundColor: cores.superficie, boxShadow: sombra, padding: espaco.g, gap: espaco.m, borderLeftWidth: 6, borderLeftColor: conflito ? cores.atencao : cores.acao }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: espaco.m }}>
              <Quadro peca={pedido.pecas[0]} lado={62} />
              <View style={{ flex: 1 }}>
                <Texto tipo="apoioForte" cor={conflito ? 'atencao' : 'acao'}>{conflito ? 'Bate com outra visita' : convite.tipo === 'remarcacao' ? 'Cliente pediu outro horário' : 'Convite'}</Texto>
                <Texto tipo="titulo">{semValor(convite.condicoes) ? 'Valor a definir' : curto(convite.condicoes.liquido)}</Texto>
                <Texto tipo="apoio" cor="suave">{semValor(convite.condicoes) ? 'a Eco Jato passa o preço depois' : 'livre para você'}</Texto>
              </View>
              <Icone nome="arrow-right" cor="acao" />
            </View>
            <Texto>{`${resumirPecas(pedido.pecas)}, ${pedido.endereco.bairro}, ${textoKm(convite.condicoes.km)}`}</Texto>
            <Texto tipo="forte">{`${nomeDoDia(convite.horario.data, new Date())}, ${horaCurta(convite.horario.inicio)}`}</Texto>
          </Pressionavel>
        </Entra>
      ))}
      {eu.situacao === 'aprovado' && !convites.length && <Texto cor="suave">{eu.pausado ? 'Ligue para voltar a receber convites.' : 'Nenhum convite agora.'}</Texto>}

      {proximas.length > 0 && (
        <View>
          <Texto tipo="secao">{hoje.length ? 'Hoje' : 'Próximas visitas'}</Texto>
          {proximas.map((s, i) => (
            <View key={s.pedido.id}>
              {i > 0 && <Divisor />}
              <Pressionavel testID={`servico-${s.pedido.numero}`} onPress={() => router.push(`/parceiro/visita/${s.pedido.id}` as Href)} style={{ flexDirection: 'row', alignItems: 'center', gap: espaco.g, paddingVertical: espaco.m }}>
                <Texto tipo="secao" cor="acao" style={{ minWidth: 48 }}>{horaCurta(s.pedido.horario.inicio)}</Texto>
                <View style={{ flex: 1 }}>
                  <Texto tipo="forte">{`${resumirPecas(s.pedido.pecas)}, ${s.pedido.endereco.bairro}`}</Texto>
                  <Texto tipo="apoio" cor="suave">{`${hoje.length ? '' : `${nomeDoDia(s.pedido.horario.data, new Date())}. `}${s.atribuicao.vez === 'confirmado' ? textoComParceiro[s.pedido.situacao].titulo : 'Aguardando confirmação'}`}</Texto>
                </View>
                <Icone nome="chevron-right" cor="suave" />
              </Pressionavel>
            </View>
          ))}
        </View>
      )}
      {previsto.liquido > 0 && (
        <Pressionavel onPress={() => router.navigate('/parceiro/ganhos' as Href)} style={{ flexDirection: 'row', alignItems: 'center', gap: espaco.m, minHeight: 56, borderRadius: raio.cartao, backgroundColor: cores.escolha, paddingHorizontal: espaco.g }}>
          <Icone nome="wallet-outline" cor="acao" />
          <Texto style={{ flex: 1 }}>Previsto nas visitas marcadas</Texto>
          <Texto tipo="secao" cor="acao">{curto(previsto.liquido)}</Texto>
        </Pressionavel>
      )}
      {eu.situacao === 'aprovado' && !doServidor(eu) && !proximas.length && !convites.length && <Botao tipo="contorno" titulo="Ver como o cliente me vê" onPress={() => router.push(`/profissionais/${eu.id}` as Href)} />}
    </Tela>
  );
}
