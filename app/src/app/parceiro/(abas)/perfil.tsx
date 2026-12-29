import { router, type Href } from 'expo-router';
import { View } from 'react-native';
import { horaCurta } from '@/dominio/agenda';
import { catalogo } from '@/dominio/catalogo';
import { mensagemDe } from '@/dominio/erro';
import { diasDaSemana, nomeDaSituacao } from '@/parceiros/dominio/nomes';
import { doServidor } from '@/parceiros/dominio/regras';
import { useMeuTrabalho } from '@/parceiros/estado/parceiro';
import { Monograma } from '@/parceiros/ui/Monograma';
import { Estrelas, Nota } from '@/parceiros/ui/Nota';
import { ChaveDeAvisos } from '@/recursos/AvisosNoCelular';
import { BotaoConta } from '@/recursos/Areas';
import { Aviso, Cartao, Divisor, Esqueleto, Linha, Tela, Texto, espaco } from '@/ui';

export default function PerfilDoParceiro() {
  const { dados, erro, recarregar } = useMeuTrabalho();
  if (!dados) return <Tela aba titulo="Perfil">{erro ? <Aviso tom="erro" texto={mensagemDe(erro)} acao={{ titulo: 'Tentar de novo', onPress: recarregar }} /> : <Esqueleto altura={220} />}</Tela>;
  const { eu } = dados;
  const { visitas, pontuais, convites, aceitos } = eu.indicadores;
  const d = eu.disponibilidade;
  // Depois de mandado, o cadastro que vale é o do servidor, e só os donos mudam.
  const muda = !doServidor(eu) || eu.situacao === 'rascunho' || eu.situacao === 'ajustes';
  const abrir = (parte: string) => () => router.push({ pathname: '/parceiro/cadastro', params: { parte } } as unknown as Href);
  const numero = (valor: string, nome: string) => <View accessible accessibilityLabel={`${nome}: ${valor}`} style={{ flex: 1 }}><Texto tipo="secao">{valor}</Texto><Texto tipo="apoio" cor="suave">{nome}</Texto></View>;
  return (
    <Tela
      aba
      direita={<BotaoConta />}
      palco={
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: espaco.g }}>
          <Monograma nome={eu.nome} cor={eu.cor} lado={76} />
          <View style={{ flex: 1, gap: espaco.mini }}>
            <Texto tipo="titulo" cor="sobrePalco">{eu.nome || 'Cadastro novo'}</Texto>
            <View style={{ flexDirection: 'row', gap: espaco.m, flexWrap: 'wrap' }}><Nota resumo={eu.resumo} cor="sobrePalco" completa /><Texto tipo="apoio" cor="palcoSuave">{nomeDaSituacao[eu.situacao]}</Texto></View>
          </View>
        </View>
      }>
      {visitas > 0 && (
        <View style={{ flexDirection: 'row', gap: espaco.m }}>
          {numero(String(eu.servicos), 'serviços')}
          {numero(`${Math.round((pontuais / visitas) * 100)}%`, 'no horário')}
          {numero(convites ? `${Math.round((aceitos / convites) * 100)}%` : '–', 'aceites')}
        </View>
      )}
      <Cartao>
        <Linha testID="editar-horarios" icone="clock-outline" titulo={`${horaCurta(d.inicio)} às ${horaCurta(d.fim)}`} apoio={d.dias.map((x) => diasDaSemana[x]).join(', ')} onPress={muda ? abrir('agenda') : undefined} />
        <Divisor />
        <Linha testID="editar-area" icone="map-marker-radius-outline" titulo={eu.bairro || 'Escolha a área'} apoio={`Até ${eu.alcanceKm} km`} onPress={muda ? abrir('area') : undefined} />
        <Divisor />
        <Linha icone="sofa-outline" titulo={eu.especialidades.map((t) => catalogo[t].nome).join(', ') || 'Especialidades'} apoio={eu.situacao === 'aprovado' ? 'Mudar pede nova análise' : undefined} onPress={eu.situacao === 'rascunho' || eu.situacao === 'ajustes' ? abrir('especialidades') : undefined} />
      </Cartao>
      {eu.situacao === 'aprovado' && <ChaveDeAvisos />}
      {!muda && <Texto tipo="apoio" cor="suave">Para mudar horários ou área, fale com a Eco Jato.</Texto>}
      {eu.situacao === 'aprovado' && !doServidor(eu) && <Cartao><Linha testID="como-cliente-ve" icone="eye-outline" titulo="Como o cliente me vê" apoio="Perfil, portfólio e preços" onPress={() => router.push(`/profissionais/${eu.id}` as Href)} /></Cartao>}
      <View>
        <Texto tipo="secao">Avaliações recebidas</Texto>
        {!eu.avaliacoes.length && <Texto cor="suave">Aparecem depois da primeira visita.</Texto>}
        {eu.avaliacoes.slice(0, 6).map((a, i) => (
          <View key={a.id}>
            {i > 0 && <Divisor />}
            <View style={{ paddingVertical: espaco.m, gap: 2 }}><Estrelas nota={a.nota} />{!!(a.texto || a.marcas.length) && <Texto>{a.texto || a.marcas.join(', ')}</Texto>}</View>
          </View>
        ))}
      </View>
    </Tela>
  );
}
