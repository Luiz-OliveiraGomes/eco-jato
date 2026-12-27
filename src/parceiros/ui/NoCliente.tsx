import { router, type Href } from 'expo-router';
import { useEffect, useState } from 'react';
import { View } from 'react-native';
import { horaDe, nomeDoDia, textoDaJanela } from '@/dominio/agenda';
import { mensagemDe } from '@/dominio/erro';
import type { Pedido } from '@/dominio/tipos';
import { useConsulta } from '@/estado/consulta';
import { Aviso, Botao, Cartao, Divisor, Entra, Esqueleto, Icone, Linha, Pressionavel, Texto, espaco, raio, sombra, useCores } from '@/ui';
import type { Acompanhamento } from '../dados/servidor-parceiros';
import { parceiros, useParceiros } from '../estado/mundo';
import { MiniMapa } from './MiniMapa';
import { Monograma } from './Monograma';
import { Estrelas, Nota } from './Nota';
import { useOnde } from '../estado/pedido';

/** Entrada do mapa na tela inicial. */
export function PertoDeVoce() {
  const cores = useCores();
  const ligado = useParceiros((s) => s.ligado);
  const { escolha, escolher } = useParceiros();
  const { onde } = useOnde();
  if (!ligado) return null;
  const pessoa = escolha?.modo === 'escolhido' ? escolha : null;
  return (
    <Entra ordem={3}>
      <Pressionavel
        testID="perto-de-voce" onPress={() => router.push('/profissionais' as Href)} accessibilityLabel="Profissionais perto de você. Abrir mapa"
        style={{ borderRadius: raio.cartao, overflow: 'hidden', backgroundColor: cores.superficie, boxShadow: sombra }}>
        <MiniMapa onde={onde} altura={132} />
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: espaco.m, padding: espaco.g }}>
          <View style={{ flex: 1 }}><Texto tipo="secao">Perto de você</Texto><Texto tipo="apoio" cor="suave">Escolha quem vai limpar</Texto></View>
          <Icone nome="arrow-right" cor="acao" />
        </View>
      </Pressionavel>
      {pessoa && (
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: espaco.m, paddingTop: espaco.m }}>
          <Monograma nome={pessoa.nome} cor={pessoa.cor} lado={40} />
          <Texto style={{ flex: 1 }}>{`${pessoa.nome} no próximo pedido`}</Texto>
          <Botao tipo="texto" titulo="Tirar" onPress={() => escolher(null)} />
        </View>
      )}
    </Entra>
  );
}
export function LinhaQueroSerParceiro() {
  if (!useParceiros((s) => s.ligado)) return null;
  return <Cartao><Linha testID="quero-prestar" icone="hand-coin-outline" titulo="Quero prestar serviços" apoio="Cadastro de exemplo" onPress={() => router.push('/parceiro/cadastro' as Href)} /></Cartao>;
}
/** Quem foi escolhido, na revisão do pedido. */
export function LinhaDoEscolhido({ aoTocar }: { aoTocar: () => void }) {
  const { ligado, escolha } = useParceiros();
  if (!ligado) return null;
  const pessoa = escolha?.modo === 'escolhido' ? escolha : null;
  return (
    <>
      <Linha testID="alterar-quem" icone="account-hard-hat-outline" titulo={pessoa?.nome ?? 'A Eco Jato escolhe'} apoio={pessoa ? 'Recebe um convite e confirma' : 'Você aprova o nome antes'} onPress={aoTocar} direita={<Icone nome="pencil-outline" cor="acao" />} />
      <Divisor />
    </>
  );
}

function Prazo({ venceEm }: { venceEm: string }) {
  const [agora, setAgora] = useState(() => Date.now());
  useEffect(() => { const t = setInterval(() => setAgora(Date.now()), 20_000); return () => clearInterval(t); }, []);
  const min = Math.max(0, Math.ceil((new Date(venceEm).getTime() - agora) / 60_000));
  return <Texto tipo="apoio" cor="suave">{min > 90 ? `Responde até as ${horaDe(venceEm)}` : min ? `Responde em até ${min} min` : 'Prazo encerrado'}</Texto>;
}

const titulos = (a: Acompanhamento): string => {
  const nome = a.profissional?.nome.split(' ')[0] ?? 'Profissional';
  switch (a.vez) {
    case 'parceiro': return `${nome} recebeu seu convite`;
    case 'cliente_escolher': return 'Escolha outra pessoa';
    case 'cliente_aprovar': return `${nome} pode atender`;
    case 'gestao_confirmar': return `${nome} aceitou`;
    case 'gestao_distribuir': return 'Procurando alguém para você';
    default: return a.profissional?.nome ?? '';
  }
};
const apoios: Partial<Record<Acompanhamento['vez'], string>> = {
  cliente_escolher: 'Esta visita ficou sem profissional. Seu pedido está guardado.', cliente_aprovar: 'Aprove para a Eco Jato confirmar.',
  gestao_confirmar: 'Falta a Eco Jato confirmar a visita.', gestao_distribuir: 'A Eco Jato está cuidando disso.',
};

/** Parte do parceiro dentro do pedido. Pedido sem parceiro, ou opção desligada, não mostra nada. */
export function ParceiroNoPedido({ pedido, aoMudar }: { pedido: Pedido; aoMudar: () => void }) {
  const ligado = useParceiros((s) => s.ligado);
  const { dados: a, carregando, recarregar } = useConsulta(async () => (ligado ? parceiros.procura.acompanhar(pedido.id) : null), `${ligado}${pedido.id}${pedido.situacao}${pedido.horario.data}${pedido.horario.inicio}`);
  const [ocupado, setOcupado] = useState<string | null>(null);
  const [falha, setFalha] = useState<unknown>(null);
  const [historia, setHistoria] = useState(false);
  if (ligado && carregando && !a) return <Esqueleto altura={140} />;
  if (!ligado || !a || pedido.situacao === 'cancelado') return null;
  const agir = async (nome: string, acao: () => Promise<unknown>) => {
    if (ocupado) return;
    setOcupado(nome);
    setFalha(null);
    await acao().catch(setFalha);
    setOcupado(null);
    recarregar();
    aoMudar();
  };
  const p = a.profissional;
  const escolherOutro = () => router.push({ pathname: '/profissionais', params: { pedido: pedido.id } } as unknown as Href);
  const mudanca = a.convite?.tipo === 'remarcacao' ? a.convite : null;
  return (
    <Cartao>
      <View style={{ gap: espaco.m, paddingVertical: espaco.m }}>
        <Pressionavel disabled={!p} onPress={() => p && router.push({ pathname: '/profissionais/[id]', params: { id: p.id } } as unknown as Href)} style={{ flexDirection: 'row', alignItems: 'center', gap: espaco.m }}>
          {p ? <Monograma nome={p.nome} cor={p.cor} lado={52} /> : <Icone nome="account-search-outline" cor="acao" tamanho={36} />}
          <View style={{ flex: 1 }}>
            <Texto tipo="forte" testID="vez-do-pedido">{titulos(a)}</Texto>
            {apoios[a.vez] && <Texto tipo="apoio" cor="suave">{apoios[a.vez]}</Texto>}
            {a.vez === 'parceiro' && a.convite && <Prazo venceEm={a.convite.venceEm} />}
            {p && (a.vez === 'confirmado' || a.vez === 'encerrado' || a.vez === 'cliente_aprovar') && <Nota resumo={p.resumo} completa />}
          </View>
          {p && <Icone nome="chevron-right" cor="suave" />}
        </Pressionavel>
        {mudanca && <Aviso tom="atencao" icone="calendar-clock" texto={`Novo horário pedido: ${nomeDoDia(mudanca.horario.data, new Date()).toLowerCase()}, ${textoDaJanela(mudanca.horario)}. Vale o atual até a resposta.`} />}
        {!!falha && <Aviso tom="erro" texto={mensagemDe(falha)} />}
        {a.vez === 'cliente_aprovar' && (
          <>
            <Botao testID="aprovar-nome" titulo="Pode ser" ocupado={ocupado === 'sim'} onPress={() => void agir('sim', () => parceiros.procura.aprovar(pedido.id, true))} />
            <Botao testID="outro-nome" tipo="contorno" titulo="Quero outra pessoa" ocupado={ocupado === 'nao'} onPress={() => void agir('nao', () => parceiros.procura.aprovar(pedido.id, false))} />
          </>
        )}
        {(a.vez === 'cliente_escolher' || a.vez === 'gestao_distribuir') && <Botao testID="escolher-outro" icone="map-search-outline" tipo={a.vez === 'cliente_escolher' ? 'principal' : 'contorno'} titulo="Escolher no mapa" onPress={escolherOutro} />}
        {a.vez === 'cliente_escolher' && <Botao testID="passar-para-eco" tipo="contorno" titulo={`Eco Jato escolhe`} ocupado={ocupado === 'eco'} onPress={() => void agir('eco', () => parceiros.procura.trocar(pedido.id, { modo: 'eco' }))} />}
        {pedido.situacao === 'concluido' && (a.avaliacao ? (
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: espaco.p }}><Texto cor="suave">Sua nota</Texto><Estrelas nota={a.avaliacao.nota} /></View>
        ) : (
          <Botao testID="avaliar" icone="star-outline" tipo="contorno" titulo="Avaliar o serviço" onPress={() => router.push(`/pedido/${pedido.id}/avaliar` as Href)} />
        ))}
        <Botao tipo="texto" titulo={historia ? 'Esconder andamento' : 'Ver andamento'} onPress={() => setHistoria(!historia)} />
        {historia && a.linha.map((x, i) => (
          <View key={i} style={{ flexDirection: 'row', gap: espaco.m }}>
            <Texto tipo="apoio" cor="suave" style={{ minWidth: 44 }}>{horaDe(x.em)}</Texto>
            <Texto tipo="apoio" style={{ flex: 1 }}>{x.texto}</Texto>
          </View>
        ))}
      </View>
    </Cartao>
  );
}
