import { router, useLocalSearchParams, type Href } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';
import { horaCurta } from '@/dominio/agenda';
import { catalogo } from '@/dominio/catalogo';
import { mensagemDe } from '@/dominio/erro';
import { useConsulta } from '@/estado/consulta';
import { diasDaSemana, nomeDaSituacao } from '@/parceiros/dominio/nomes';
import { porcento } from '@/parceiros/dominio/painel';
import { precoInicial, reservasDe } from '@/parceiros/dominio/regras';
import { parceiros } from '@/parceiros/estado/mundo';
import { soComParceiros } from '@/parceiros/estado/so-com-parceiros';
import { Folha } from '@/parceiros/ui/Folha';
import { curto } from '@/parceiros/ui/LinhaProfissional';
import { Mapa } from '@/parceiros/ui/Mapa';
import { Monograma } from '@/parceiros/ui/Monograma';
import { Nota } from '@/parceiros/ui/Nota';
import { SeloDemo } from '@/recursos/SeloDemo';
import { Aviso, Botao, Cartao, Divisor, Escolha, Esqueleto, Linha, Tela, Texto, espaco, raio } from '@/ui';

type Decisao = 'ajustes' | 'recusado' | 'suspenso';
const motivos: Record<Decisao, string[]> = {
  ajustes: ['Reduza a área atendida', 'Explique melhor o seu trabalho', 'Confira os horários'],
  recusado: ['Já temos gente nesta região', 'Ainda não atendemos esta área'],
  suspenso: ['Faltas sem aviso', 'Reclamações em análise', 'Pedido da própria pessoa'],
};
const titulos: Record<Decisao, string> = { ajustes: 'O que precisa mudar?', recusado: 'Por que não agora?', suspenso: 'Por que suspender?' };

function RevisarCadastro() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { dados, erro, recarregar } = useConsulta(async () => {
    const { rede, pedidos } = await parceiros.gestaoParceiros.painel();
    return { p: rede.parceiros.find((x) => x.id === id)!, marcadas: reservasDe(id, pedidos, rede.atribuicoes).length };
  }, id);
  const [folha, setFolha] = useState<Decisao | null>(null);
  const [motivo, setMotivo] = useState<string | null>(null);
  const [ocupado, setOcupado] = useState<string | null>(null);
  const [falha, setFalha] = useState<unknown>(null);
  if (!dados) return <Tela voltar>{erro ? <Aviso tom="erro" texto={mensagemDe(erro)} acao={{ titulo: 'Tentar de novo', onPress: recarregar }} /> : <Esqueleto altura={260} />}</Tela>;
  const { p, marcadas } = dados;
  const agir = async (chave: string, acao: () => Promise<unknown>) => {
    if (ocupado) return;
    setOcupado(chave);
    setFalha(null);
    await acao().catch(setFalha);
    setOcupado(null);
    setFolha(null);
    setMotivo(null);
    recarregar();
  };
  const { convites, aceitos, visitas, pontuais, retornos } = p.indicadores;
  const numero = (valor: string, nome: string) => <View accessible accessibilityLabel={`${nome}: ${valor}`} style={{ flexGrow: 1, flexBasis: '22%' }}><Texto tipo="secao">{valor}</Texto><Texto tipo="apoio" cor="suave">{nome}</Texto></View>;
  return (
    <>
      <Tela
        voltar direita={<SeloDemo curto />}
        palco={
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: espaco.g }}>
            <Monograma nome={p.nome} cor={p.cor} lado={72} />
            <View style={{ flex: 1 }}><Texto tipo="titulo" cor="sobrePalco">{p.nome}</Texto><Texto cor="palcoSuave">{p.pausado && p.situacao === 'aprovado' ? 'Pausado' : nomeDaSituacao[p.situacao]}</Texto></View>
          </View>
        }
        rodape={
          p.situacao === 'em_analise' ? (
            <>
              <Botao testID="aprovar" titulo="Aprovar" ocupado={ocupado === 'aprovado'} onPress={() => void agir('aprovado', () => parceiros.gestaoParceiros.decidirCadastro(id, 'aprovado'))} />
              <View style={{ flexDirection: 'row', gap: espaco.m }}>
                <View style={{ flex: 1 }}><Botao testID="pedir-ajuste" tipo="contorno" titulo="Pedir ajuste" onPress={() => setFolha('ajustes')} /></View>
                <View style={{ flex: 1 }}><Botao tipo="texto" titulo="Não aprovar" onPress={() => setFolha('recusado')} /></View>
              </View>
            </>
          ) : p.situacao === 'suspenso' ? (
            <Botao testID="reativar" titulo="Voltar a receber" ocupado={ocupado === 'aprovado'} onPress={() => void agir('aprovado', () => parceiros.gestaoParceiros.decidirCadastro(id, 'aprovado'))} />
          ) : undefined
        }>
        {!!falha && <Aviso tom="erro" texto={mensagemDe(falha)} />}
        {p.motivo && <Aviso tom="atencao" texto={p.motivo} />}
        {!!p.sobre && <Texto>{p.sobre}</Texto>}
        {visitas > 0 && (
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: espaco.m }}>
            {numero(porcento(aceitos, convites), 'aceites')}{numero(porcento(pontuais, visitas), 'no horário')}{numero(String(retornos), 'retornos')}{numero(String(p.servicos), 'serviços')}
          </View>
        )}
        {p.resumo.total > 0 && <Nota resumo={p.resumo} completa />}
        <View style={{ height: 230, borderRadius: raio.cartao, overflow: 'hidden' }}><Mapa parado foco={{ chave: p.id, x: p.x, y: p.y, km: p.alcanceKm * 1.4 }} areas={[{ id: p.id, x: p.x, y: p.y, km: p.alcanceKm, cor: p.cor }]} /></View>
        <Cartao>
          <Linha icone="map-marker-radius-outline" titulo={p.bairro} apoio={`Até ${p.alcanceKm} km`} />
          <Divisor />
          <Linha icone="sofa-outline" titulo={p.especialidades.map((t) => catalogo[t].nome).join(', ')} apoio={p.especialidades.length ? `Desde ${curto(Math.min(...p.especialidades.map((t) => precoInicial(t, p.fator))))}` : undefined} />
          <Divisor />
          <Linha icone="clock-outline" titulo={`${horaCurta(p.disponibilidade.inicio)} às ${horaCurta(p.disponibilidade.fim)}`} apoio={p.disponibilidade.dias.map((x) => diasDaSemana[x]).join(', ')} />
        </Cartao>
        {p.situacao === 'em_analise' && <Texto tipo="apoio" cor="atencao">Conferência de documentos e de identidade não faz parte deste teste.</Texto>}
        {p.situacao === 'aprovado' && (
          <>
            <Cartao>
              <Linha icone="calendar-check-outline" titulo={marcadas ? `${marcadas} ${marcadas === 1 ? 'visita marcada' : 'visitas marcadas'}` : 'Agenda livre'} />
              <Divisor />
              <Linha testID="ver-perfil" icone="eye-outline" titulo="Perfil para o cliente" onPress={() => router.push(`/profissionais/${p.id}` as Href)} />
            </Cartao>
            <Botao testID="pausar-pessoa" tipo="contorno" titulo={p.pausado ? 'Voltar a mandar convites' : 'Pausar convites'} ocupado={ocupado === 'pausa'} onPress={() => void agir('pausa', () => parceiros.parceiro.pausar(id, !p.pausado))} />
            <Botao testID="suspender" tipo="perigo" titulo="Suspender" onPress={() => setFolha('suspenso')} />
          </>
        )}
      </Tela>
      <Folha
        aberta={!!folha} titulo={folha ? titulos[folha] : ''} aoFechar={() => setFolha(null)}
        rodape={folha && <Botao testID="confirmar-decisao" titulo={{ ajustes: 'Pedir ajuste', recusado: 'Não aprovar', suspenso: 'Suspender' }[folha]} desligado={!motivo} porque="Escolha o motivo" ocupado={ocupado === folha} onPress={() => void agir(folha, () => parceiros.gestaoParceiros.decidirCadastro(id, folha, motivo))} />}>
        {folha && <Escolha itens={motivos[folha].map((m) => ({ valor: m, nome: m }))} marcados={motivo ? [motivo] : []} aoMudar={setMotivo} />}
        {folha === 'suspenso' && marcadas > 0 && <Aviso tom="atencao" texto={`${marcadas === 1 ? 'A visita marcada volta' : `As ${marcadas} visitas marcadas voltam`} para o cliente escolher outra pessoa.`} />}
      </Folha>
    </>
  );
}
export default soComParceiros(RevisarCadastro);
