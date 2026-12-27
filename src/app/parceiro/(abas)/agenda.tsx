import { router, type Href } from 'expo-router';
import { useState } from 'react';
import { ScrollView, View } from 'react-native';
import { dataLocal, diaCurto, horaCurta, nomeDoDia, somarDias } from '@/dominio/agenda';
import { resumirPecas } from '@/dominio/catalogo';
import { mensagemDe } from '@/dominio/erro';
import type { Servico } from '@/parceiros/dados/servidor-parceiros';
import { textoComParceiro } from '@/parceiros/dominio/nomes';
import { parceiros } from '@/parceiros/estado/mundo';
import { useMeuTrabalho } from '@/parceiros/estado/parceiro';
import { Segmentos } from '@/parceiros/ui/Segmentos';
import { SeloDemo } from '@/recursos/SeloDemo';
import { Aviso, Botao, Divisor, Esqueleto, Icone, Preenche, Pressionavel, Tela, Texto, espaco, margem, raio, useCores } from '@/ui';

const HORA = 52;

/** O dia em escala: visita cheia, estrada em volta e o que está fechado. */
function LinhaDoDia({ servicos, inicio, fim, fechado }: { servicos: Servico[]; inicio: number; fim: number; fechado: boolean }) {
  const cores = useCores();
  // Mostra só o pedaço do dia que importa, com uma hora de folga.
  const PRIMEIRA = Math.floor(Math.min(inicio, ...servicos.map((s) => s.pedido.horario.inicio)) / 60) - 1;
  const ULTIMA = Math.ceil(Math.max(fim, ...servicos.map((s) => s.pedido.horario.fim + s.pedido.duracaoMin)) / 60) + 1;
  const topo = (min: number) => ((min - PRIMEIRA * 60) / 60) * HORA;
  const faixa = (de: number, ate: number) => ({ position: 'absolute', left: 48, right: 0, top: topo(de), height: topo(ate) - topo(de) }) as const;
  return (
    <View style={{ height: topo(ULTIMA * 60) + 12 }}>
      {Array.from({ length: ULTIMA - PRIMEIRA + 1 }, (_, i) => (
        <View key={i} style={{ position: 'absolute', left: 0, right: 0, top: i * HORA - 10, flexDirection: 'row', alignItems: 'center', gap: espaco.p }}>
          <Texto tipo="apoio" cor="suave" maxFontSizeMultiplier={1.2} style={{ width: 40 }}>{horaCurta((PRIMEIRA + i) * 60)}</Texto>
          <View style={{ flex: 1, height: 1, backgroundColor: cores.linha }} />
        </View>
      ))}
      {fechado ? (
        <View style={[faixa(PRIMEIRA * 60, ULTIMA * 60), { backgroundColor: cores.linha, opacity: 0.5, borderRadius: raio.campo }]} />
      ) : (
        <>
          <View style={[faixa(PRIMEIRA * 60, inicio), { backgroundColor: cores.linha, opacity: 0.5, borderRadius: raio.campo }]} />
          <View style={[faixa(fim, ULTIMA * 60), { backgroundColor: cores.linha, opacity: 0.5, borderRadius: raio.campo }]} />
        </>
      )}
      {servicos.map(({ pedido: p, atribuicao }) => {
        const de = p.horario.inicio;
        const ate = p.horario.fim + p.duracaoMin;
        const certo = atribuicao.vez !== 'gestao_confirmar' && atribuicao.vez !== 'cliente_aprovar';
        return (
          <View key={p.id}>
            <View style={[faixa(de - 30, ate + 30), { borderRadius: raio.campo, borderWidth: 1.5, borderStyle: 'dashed', borderColor: cores.costura, opacity: 0.6 }]} />
            <Pressionavel
              testID={`bloco-${p.numero}`} onPress={() => router.push(`/parceiro/visita/${p.id}` as Href)}
              accessibilityLabel={`${horaCurta(de)}. ${resumirPecas(p.pecas)}, ${p.endereco.bairro}. ${certo ? textoComParceiro[p.situacao].titulo : 'Aguardando confirmação'}`}
              style={[faixa(de, ate), { backgroundColor: certo ? cores.acao : cores.superficie, borderWidth: 1.5, borderColor: cores.acao, borderRadius: raio.campo, padding: espaco.m, overflow: 'hidden' }]}>
              <Texto tipo="forte" cor={certo ? 'sobreAcao' : 'acao'} numberOfLines={1}>{resumirPecas(p.pecas)}</Texto>
              <Texto tipo="apoio" cor={certo ? 'sobreAcao' : 'acao'} numberOfLines={2}>{`${p.endereco.bairro}. ${certo ? textoComParceiro[p.situacao].titulo : 'Aguardando confirmação'}`}</Texto>
            </Pressionavel>
          </View>
        );
      })}
    </View>
  );
}

export default function Agenda() {
  const cores = useCores();
  const { dados, erro, carregando, recarregar, id } = useMeuTrabalho();
  const hoje = dataLocal(new Date());
  const dias = Array.from({ length: 14 }, (_, i) => somarDias(hoje, i));
  const [dia, setDia] = useState(hoje);
  const [modo, setModo] = useState<'dia' | 'semana'>('dia');
  const [ocupado, setOcupado] = useState(false);
  const [falha, setFalha] = useState<unknown>(null);
  const eu = dados?.eu;
  const vivos = dados?.servicos.filter((s) => s.pedido.situacao !== 'nao_realizado') ?? [];
  const doDia = (d: string) => vivos.filter((s) => s.pedido.horario.data === d);
  const semana = (d: string) => { const [a, m, x] = d.split('-').map(Number); return new Date(a, m - 1, x).getDay(); };
  const fechadoEm = (d: string) => !!eu && (!eu.disponibilidade.dias.includes(semana(d)) || eu.disponibilidade.bloqueios.some((b) => b.data === d));
  const bloqueado = !!eu?.disponibilidade.bloqueios.some((b) => b.data === dia);
  const bloquear = async () => {
    if (!eu || ocupado) return;
    setOcupado(true);
    setFalha(null);
    const outros = eu.disponibilidade.bloqueios.filter((b) => b.data !== dia);
    await parceiros.parceiro.salvar(id, { disponibilidade: { ...eu.disponibilidade, bloqueios: bloqueado ? outros : [...outros, { data: dia, inicio: 0, fim: 1440 }] } }).catch(setFalha);
    setOcupado(false);
    recarregar();
  };
  return (
    <Tela aba titulo="Agenda" direita={<SeloDemo curto />} atualizar={{ ocupado: carregando && !!dados, onRefresh: recarregar }}>
      <Segmentos itens={[{ valor: 'dia', nome: 'Dia' }, { valor: 'semana', nome: 'Semana' }]} valor={modo} aoMudar={setModo} />
      {!!(falha ?? erro) && <Aviso tom="erro" icone="wifi-off" texto={mensagemDe(falha ?? erro)} acao={{ titulo: 'Tentar de novo', onPress: () => { setFalha(null); recarregar(); } }} />}
      {!dados && !erro && <Esqueleto altura={360} />}
      {eu && modo === 'dia' && (
        <>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginHorizontal: -margem, flexGrow: 0 }} contentContainerStyle={{ paddingHorizontal: margem, gap: espaco.p }}>
            {dias.map((d) => {
              const x = diaCurto(d);
              const marcado = d === dia;
              const n = doDia(d).length;
              return (
                <Pressionavel
                  key={d} vibrar onPress={() => setDia(d)} accessibilityRole="radio" accessibilityState={{ checked: marcado }} accessibilityLabel={`${nomeDoDia(d, new Date())}, ${fechadoEm(d) ? 'fechado' : `${n} ${n === 1 ? 'visita' : 'visitas'}`}`}
                  style={{ width: 56, minHeight: 78, borderRadius: raio.cartao, alignItems: 'center', justifyContent: 'center', backgroundColor: fechadoEm(d) ? 'transparent' : cores.superficie }}>
                  <Preenche marcado={marcado} raio={raio.cartao} />
                  <Texto tipo="apoio" cor={marcado ? 'sobreAcao' : 'suave'}>{x.semana}</Texto>
                  <Texto tipo="secao" cor={marcado ? 'sobreAcao' : fechadoEm(d) ? 'suave' : 'texto'}>{x.dia}</Texto>
                  <View style={{ width: 6, height: 6, borderRadius: 3, backgroundColor: n ? (marcado ? cores.sobreAcao : cores.acao) : 'transparent' }} />
                </Pressionavel>
              );
            })}
          </ScrollView>
          <View style={{ flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap' }}>
            <Texto tipo="secao" style={{ flex: 1, minWidth: 140 }}>{nomeDoDia(dia, new Date())}</Texto>
            {eu.disponibilidade.dias.includes(semana(dia)) && <Botao testID="fechar-dia" tipo="texto" icone={bloqueado ? 'lock-open-outline' : 'lock-outline'} titulo={bloqueado ? 'Abrir dia' : 'Fechar dia'} ocupado={ocupado} onPress={() => void bloquear()} />}
          </View>
          {fechadoEm(dia) && <Texto cor="suave">{doDia(dia).length ? 'Fechado para convites novos. As visitas marcadas continuam.' : 'Fechado. Nenhum convite para este dia.'}</Texto>}
          {(!fechadoEm(dia) || doDia(dia).length > 0) && <LinhaDoDia servicos={doDia(dia)} inicio={eu.disponibilidade.inicio} fim={eu.disponibilidade.fim} fechado={fechadoEm(dia)} />}
          {doDia(dia).length > 0 && <Texto tipo="apoio" cor="suave">Tracejado: tempo de estrada reservado.</Texto>}
        </>
      )}
      {eu && modo === 'semana' && dias.slice(0, 7).map((d, i) => (
        <View key={d}>
          {i > 0 && <Divisor />}
          <View style={{ flexDirection: 'row', gap: espaco.g, paddingTop: espaco.m }}>
            <Pressionavel onPress={() => { setDia(d); setModo('dia'); }} accessibilityLabel={`Abrir ${nomeDoDia(d, new Date())}`} style={{ width: 52, alignItems: 'center' }}>
              <Texto tipo="apoio" cor="suave">{diaCurto(d).semana}</Texto><Texto tipo="secao">{diaCurto(d).dia}</Texto>
            </Pressionavel>
            <View style={{ flex: 1, minHeight: 52, justifyContent: 'center' }}>
              {doDia(d).map((s) => (
                <Pressionavel key={s.pedido.id} onPress={() => router.push(`/parceiro/visita/${s.pedido.id}` as Href)} style={{ minHeight: 48, flexDirection: 'row', alignItems: 'center', gap: espaco.m }}>
                  <Texto tipo="forte" cor="acao">{horaCurta(s.pedido.horario.inicio)}</Texto>
                  <Texto style={{ flex: 1 }}>{`${resumirPecas(s.pedido.pecas)}, ${s.pedido.endereco.bairro}`}</Texto>
                  <Icone nome="chevron-right" cor="suave" />
                </Pressionavel>
              ))}
              {!doDia(d).length && <Texto cor="suave">{fechadoEm(d) ? 'Fechado' : 'Livre'}</Texto>}
            </View>
          </View>
        </View>
      ))}
    </Tela>
  );
}
