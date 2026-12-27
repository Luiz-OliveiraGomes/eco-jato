import { router, useLocalSearchParams, type Href } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';
import { horaCurta } from '@/dominio/agenda';
import { catalogo, tiposDePeca } from '@/dominio/catalogo';
import { mensagemDe } from '@/dominio/erro';
import { useConsulta } from '@/estado/consulta';
import { bairros } from '@/parceiros/dados/bairros';
import { diasDaSemana } from '@/parceiros/dominio/nomes';
import { acharBairro, bairroPadrao, precoInicial, type EtapaCadastro } from '@/parceiros/dominio/regras';
import type { Parceiro } from '@/parceiros/dominio/tipos';
import { parceiros, useParceiros, verComo } from '@/parceiros/estado/mundo';
import { soComParceiros } from '@/parceiros/estado/so-com-parceiros';
import { curto } from '@/parceiros/ui/LinhaProfissional';
import { Mapa } from '@/parceiros/ui/Mapa';
import { Monograma } from '@/parceiros/ui/Monograma';
import { SeloDemo } from '@/recursos/SeloDemo';
import { Aviso, Botao, BotaoIcone, Campo, Cartao, Divisor, Escolha, Esqueleto, Linha, Pressionavel, Quadro, Tela, Texto, espaco, raio, useCores } from '@/ui';

const ordem: EtapaCadastro[] = ['perfil', 'especialidades', 'area', 'agenda', 'revisao'];
const titulos: Record<EtapaCadastro, string> = { perfil: 'Quem é você?', especialidades: 'O que você limpa?', area: 'Onde você atende?', agenda: 'Quando você atende?', revisao: 'Tudo certo?' };
const horas = [480, 600, 780];

function Formulario({ inicial, parte }: { inicial: Parceiro; parte?: EtapaCadastro }) {
  const cores = useCores();
  const [d, setD] = useState(inicial);
  const [etapa, setEtapa] = useState<EtapaCadastro>(parte ?? 'perfil');
  const [estado, setEstado] = useState<'nada' | 'ocupado' | 'feito'>('nada');
  const [falha, setFalha] = useState<unknown>(null);
  const soUma = inicial.situacao !== 'rascunho' && inicial.situacao !== 'ajustes';
  const i = ordem.indexOf(etapa);
  const mudar = (x: Partial<Parceiro>) => setD((a) => ({ ...a, ...x }));
  const agenda = d.disponibilidade;
  const porque: Record<EtapaCadastro, string> = { perfil: 'Escreva um nome', especialidades: 'Marque uma peça', area: 'Toque no seu bairro', agenda: 'Marque um dia', revisao: '' };
  const faltaPeca = { perfil: d.nome.trim().length < 3, especialidades: !d.especialidades.length, area: !d.bairro, agenda: !agenda.dias.length, revisao: false }[etapa];

  const seguir = async () => {
    setEstado('ocupado');
    setFalha(null);
    try {
      const { nome, sobre, bairro, alcanceKm, especialidades, equipamentos, fator, disponibilidade } = d;
      const cidade = bairros.find((b) => b.x === d.x && b.y === d.y)?.cidade;
      await parceiros.parceiro.salvar(d.id, { nome: nome.trim(), sobre: sobre.trim(), bairro, cidade, alcanceKm, especialidades, equipamentos, fator, disponibilidade });
      if (etapa === 'revisao') {
        await parceiros.parceiro.enviarCadastro(d.id);
        setEstado('feito');
        await verComo(d.id);
        setTimeout(() => { router.dismissTo('/'); router.push('/parceiro' as Href); }, 500);
        return;
      }
      if (soUma) return router.back();
      setEtapa(ordem[i + 1]);
    } catch (e) {
      setFalha(e);
    }
    setEstado('nada');
  };
  const tocarNoMapa = (x: number, y: number) => {
    const perto = bairros.reduce((a, b) => (Math.hypot(b.x - x, b.y - y) < Math.hypot(a.x - x, a.y - y) ? b : a));
    mudar({ bairro: perto.nome, x: perto.x, y: perto.y });
  };
  const alternar = <T,>(lista: T[], v: T) => (lista.includes(v) ? lista.filter((x) => x !== v) : [...lista, v]);

  return (
    <Tela
      voltar={soUma || i === 0 ? true : () => setEtapa(ordem[i - 1])} direita={<SeloDemo curto />} passo={soUma ? undefined : { atual: i + 1, total: ordem.length }} titulo={titulos[etapa]}
      rodape={
        <>
          {!!falha && <Aviso tom="erro" texto={mensagemDe(falha)} />}
          <Botao testID="continuar-cadastro" titulo={soUma ? 'Salvar' : etapa === 'revisao' ? 'Mandar para análise' : 'Continuar'} ocupado={estado === 'ocupado'} feito={estado === 'feito'} desligado={faltaPeca} porque={porque[etapa]} onPress={() => void seguir()} />
        </>
      }>
      {inicial.motivo && etapa === 'perfil' && <Aviso tom="atencao" texto={`A gestão pediu: ${inicial.motivo}`} />}
      {etapa === 'perfil' && (
        <>
          <View style={{ alignItems: 'center' }}><Monograma nome={d.nome} cor={d.cor} lado={96} /></View>
          <Campo rotulo="Nome na vitrine" placeholder="Pessoa de Exemplo" value={d.nome} onChangeText={(nome) => mudar({ nome })} maxLength={30} />
          <Campo rotulo="Em uma frase" placeholder="Sofás claros e tecidos delicados" value={d.sobre} onChangeText={(sobre) => mudar({ sobre })} maxLength={70} />
          <Texto tipo="apoio" cor="atencao">Use um nome inventado. Documentos não são pedidos neste teste.</Texto>
        </>
      )}
      {etapa === 'especialidades' && (
        <>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: espaco.m }}>
            {tiposDePeca.map((tipo) => {
              const marcado = d.especialidades.includes(tipo);
              return (
                <Pressionavel
                  key={tipo} testID={`faz-${tipo}`} vibrar onPress={() => mudar({ especialidades: alternar(d.especialidades, tipo) })} accessibilityRole="checkbox" accessibilityState={{ checked: marcado }} accessibilityLabel={catalogo[tipo].nome}
                  style={{ flexBasis: '30%', flexGrow: 1, alignItems: 'center', gap: 6, paddingVertical: espaco.m, borderRadius: raio.cartao, borderWidth: 2.5, borderColor: marcado ? cores.acao : 'transparent', backgroundColor: cores.superficie }}>
                  <Quadro peca={{ tipo, opcoes: Object.fromEntries(catalogo[tipo].grupos.map((g) => [g.chave, g.opcoes[0].valor])) }} lado={64} />
                  <Texto tipo="apoioForte" style={{ textAlign: 'center' }}>{catalogo[tipo].nome}</Texto>
                </Pressionavel>
              );
            })}
          </View>
          <Escolha titulo="Seu preço" itens={[{ valor: '0.9', nome: 'Menor' }, { valor: '1', nome: 'Da tabela' }, { valor: '1.1', nome: 'Maior' }]} marcados={[String(d.fator)]} aoMudar={(v) => mudar({ fator: Number(v) })} />
          {d.especialidades.length > 0 && <Texto cor="suave">{`${catalogo[d.especialidades[0]].nome} a partir de ${curto(precoInicial(d.especialidades[0], d.fator))}. Tabela inventada.`}</Texto>}
        </>
      )}
      {etapa === 'area' && (
        <>
          <View style={{ height: 380, marginHorizontal: -4, borderRadius: raio.cartao, overflow: 'hidden' }}>
            <Mapa
              foco={{ chave: 'cadastro', x: d.x, y: d.y, km: 5.5 }} aoTocar={tocarNoMapa}
              areas={d.bairro ? [{ id: d.bairro, x: d.x, y: d.y, km: d.alcanceKm, cor: d.cor }] : []}
              pontos={d.bairro ? [{ id: 'centro', x: d.x, y: d.y, icone: 'account-hard-hat', nome: `Centro da área: ${d.bairro}` }] : []}
            />
          </View>
          <View style={{ flexDirection: 'row', alignItems: 'center' }}>
            <View style={{ flex: 1 }}><Texto tipo="secao">{d.bairro || 'Toque no mapa'}</Texto><Texto tipo="apoio" cor="suave">{d.bairro ? `Até ${d.alcanceKm} km daqui` : 'Escolha o centro da sua área'}</Texto></View>
            <BotaoIcone testID="menos-km" icone="minus-circle-outline" nome="Menos distância" cor="acao" desligado={d.alcanceKm <= 2} onPress={() => mudar({ alcanceKm: d.alcanceKm - 1 })} />
            <Texto tipo="secao" style={{ minWidth: 58, textAlign: 'center' }}>{`${d.alcanceKm} km`}</Texto>
            <BotaoIcone testID="mais-km" icone="plus-circle-outline" nome="Mais distância" cor="acao" desligado={d.alcanceKm >= 15} onPress={() => mudar({ alcanceKm: d.alcanceKm + 1 })} />
          </View>
          <Texto tipo="apoio" cor="suave">O cliente vê a região, nunca o seu endereço.</Texto>
        </>
      )}
      {etapa === 'agenda' && (
        <>
          <Escolha varios titulo="Dias" itens={diasDaSemana.map((nome, n) => ({ valor: String(n), nome })).slice(1)} marcados={agenda.dias.map(String)} aoMudar={(v) => mudar({ disponibilidade: { ...agenda, dias: alternar(agenda.dias, Number(v)).sort() } })} />
          <Escolha titulo="Começa" itens={horas.map((h) => ({ valor: String(h), nome: horaCurta(h) }))} marcados={[String(agenda.inicio)]} aoMudar={(v) => mudar({ disponibilidade: { ...agenda, inicio: Number(v), fim: Math.max(agenda.fim, Number(v) + 60) } })} />
          <Escolha titulo="Última chegada até" itens={[660, 840, 960, 1080].filter((h) => h > agenda.inicio).map((h) => ({ valor: String(h), nome: horaCurta(h) }))} marcados={[String(agenda.fim)]} aoMudar={(v) => mudar({ disponibilidade: { ...agenda, fim: Number(v) } })} />
          <Texto tipo="apoio" cor="suave">Na Agenda você fecha um dia avulso.</Texto>
        </>
      )}
      {etapa === 'revisao' && (
        <>
          <Cartao>
            <Linha icone="account-outline" titulo={d.nome} apoio={d.sobre || 'Sem apresentação'} onPress={() => setEtapa('perfil')} />
            <Divisor />
            <Linha icone="sofa-outline" titulo={d.especialidades.map((t) => catalogo[t].nome).join(', ')} apoio={d.fator === 1 ? 'Preço da tabela' : d.fator < 1 ? 'Preço menor' : 'Preço maior'} onPress={() => setEtapa('especialidades')} />
            <Divisor />
            <Linha icone="map-marker-radius-outline" titulo={d.bairro} apoio={`Até ${d.alcanceKm} km`} onPress={() => setEtapa('area')} />
            <Divisor />
            <Linha icone="clock-outline" titulo={`${horaCurta(agenda.inicio)} às ${horaCurta(agenda.fim)}`} apoio={agenda.dias.map((x) => diasDaSemana[x]).join(', ')} onPress={() => setEtapa('agenda')} />
          </Cartao>
          <Texto cor="suave">A Eco Jato confere e responde. Convites chegam só depois da aprovação.</Texto>
        </>
      )}
    </Tela>
  );
}

function Cadastro() {
  const { parte } = useLocalSearchParams<{ parte?: EtapaCadastro }>();
  const eu = useParceiros((s) => s.eu);
  // Quem já está no papel de um cadastro aberto continua nele; vindo da Conta, começa um novo.
  const [consulta] = useState(() => async () => {
    const atual = await parceiros.parceiro.eu(eu).catch(() => null);
    if (parte && atual) return atual;
    return atual && (atual.situacao === 'rascunho' || atual.situacao === 'ajustes') ? atual : parceiros.parceiro.novo();
  });
  const { dados, erro, recarregar } = useConsulta(consulta);
  if (!dados) return <Tela voltar>{erro ? <Aviso tom="erro" texto={mensagemDe(erro)} acao={{ titulo: 'Tentar de novo', onPress: recarregar }} /> : <Esqueleto altura={240} />}</Tela>;
  const local = acharBairro(dados.bairro) ?? bairroPadrao;
  return <Formulario key={dados.id} inicial={dados.bairro ? dados : { ...dados, x: local.x, y: local.y }} parte={parte} />;
}
export default soComParceiros(Cadastro);
