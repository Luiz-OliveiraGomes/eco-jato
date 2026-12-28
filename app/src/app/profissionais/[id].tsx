import { useLocalSearchParams } from 'expo-router';
import { ScrollView, View, useWindowDimensions } from 'react-native';
import { catalogo } from '@/dominio/catalogo';
import { mensagemDe } from '@/dominio/erro';
import { useConsulta } from '@/estado/consulta';
import { useVinculos } from '@/estado/sessao';
import { bairroPadrao, precoInicial } from '@/parceiros/dominio/regras';
import { parceiros } from '@/parceiros/estado/mundo';
import { AntesDepois } from '@/parceiros/ui/AntesDepois';
import { curto, proximaTexto } from '@/parceiros/ui/LinhaProfissional';
import { Mapa } from '@/parceiros/ui/Mapa';
import { Monograma } from '@/parceiros/ui/Monograma';
import { Estrelas, Nota } from '@/parceiros/ui/Nota';
import { Restrito } from '@/recursos/Restrito';
import { Aviso, Divisor, Esqueleto, Quadro, Tela, Texto, espaco, margem, raio } from '@/ui';

/** Como o cliente vê esta pessoa no site. Só ela e a gestão abrem. */
export default function Vitrine() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { gestao, parceiroId } = useVinculos();
  return <Restrito pode={gestao || parceiroId === id}><Perfil id={id} /></Restrito>;
}
function Perfil({ id }: { id: string }) {
  const { width } = useWindowDimensions();
  const { dados: p, erro, recarregar } = useConsulta(() => parceiros.procura.profissional(id, { bairro: bairroPadrao.nome, cidade: bairroPadrao.cidade, pecas: [] }), id);
  if (!p) return <Tela voltar>{erro ? <Aviso tom="erro" texto={mensagemDe(erro)} acao={{ titulo: 'Tentar de novo', onPress: recarregar }} /> : <><Esqueleto altura={120} /><Esqueleto altura={180} /></>}</Tela>;

  return (
    <Tela
      voltar
      palco={
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: espaco.g, paddingBottom: espaco.p }}>
          <Monograma nome={p.nome} cor={p.cor} lado={84} />
          <View style={{ flex: 1, gap: espaco.mini }}>
            <Texto tipo="titulo" cor="sobrePalco">{p.nome}</Texto>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: espaco.m }}>
              <Nota resumo={p.resumo} cor="sobrePalco" completa />
              <Texto tipo="apoio" cor="palcoSuave">{p.servicos ? `${p.servicos} serviços` : 'Primeiros serviços'}</Texto>
            </View>
          </View>
        </View>
      }>
      <Texto>{p.sobre}</Texto>
      <Texto tipo="forte" cor="acao">{`Livre ${proximaTexto(p).toLowerCase()}`}</Texto>

      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginHorizontal: -margem, flexGrow: 0 }} contentContainerStyle={{ paddingHorizontal: margem, gap: espaco.g }}>
        {p.especialidades.map((tipo) => (
          <View key={tipo} accessible accessibilityLabel={`${catalogo[tipo].nome}, desde ${curto(precoInicial(tipo, p.fator))}`} style={{ alignItems: 'center', width: 92 }}>
            <Quadro peca={{ tipo, opcoes: Object.fromEntries(catalogo[tipo].grupos.map((g) => [g.chave, g.opcoes[0].valor])) }} lado={76} />
            <Texto tipo="apoioForte" style={{ textAlign: 'center', paddingTop: 6 }}>{catalogo[tipo].nome}</Texto>
            <Texto tipo="apoio" cor="suave">{curto(precoInicial(tipo, p.fator))}</Texto>
          </View>
        ))}
      </ScrollView>

      {p.portfolio.length > 0 && (
        <View style={{ gap: espaco.m }}>
          <Texto tipo="secao">Antes e depois</Texto>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginHorizontal: -margem, flexGrow: 0 }} contentContainerStyle={{ paddingHorizontal: margem, gap: espaco.m }}>
            {p.portfolio.map((t) => <AntesDepois key={t.id} tipo={t.tipo} titulo={t.titulo} largura={Math.min(width - margem * 3, 300)} />)}
          </ScrollView>
        </View>
      )}

      <View style={{ gap: espaco.m }}>
        <Texto tipo="secao">Onde atende</Texto>
        <View style={{ height: 190, borderRadius: raio.cartao, overflow: 'hidden' }}>
          <Mapa parado foco={{ chave: p.id, x: p.x, y: p.y, km: p.alcanceKm }} areas={[{ id: p.id, x: p.x, y: p.y, km: p.alcanceKm, cor: p.cor }]} marcadores={[]} />
        </View>
        <Texto tipo="apoio" cor="suave">{`Região de ${p.bairro}, área aproximada.`}</Texto>
      </View>

      <View style={{ gap: espaco.p }}>
        <Texto tipo="secao">Avaliações</Texto>
        {!p.avaliacoes.length && <Texto cor="suave">Ainda sem avaliações. A Eco Jato conferiu o cadastro.</Texto>}
        {p.avaliacoes.slice(0, 5).map((a, i) => (
          <View key={a.id}>
            {i > 0 && <Divisor />}
            <View style={{ paddingVertical: espaco.m, gap: 2 }}>
              <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
                <Estrelas nota={a.nota} />
                <Texto tipo="apoio" cor="suave">{a.autor}</Texto>
              </View>
              {!!(a.texto || a.marcas.length) && <Texto>{a.texto || a.marcas.join(', ')}</Texto>}
            </View>
          </View>
        ))}
      </View>
    </Tela>
  );
}
