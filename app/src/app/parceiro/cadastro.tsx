import { Redirect, router, useLocalSearchParams, type Href } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';
import { horaCurta } from '@/dominio/agenda';
import { formatarCelular, soNumeros } from '@/dominio/area';
import { catalogo, exemploDe, tiposDePeca } from '@/dominio/catalogo';
import { mensagemDe } from '@/dominio/erro';
import { abrirCadastro } from '@/estado/conta';
import { useConsulta } from '@/estado/consulta';
import { bairros } from '@/parceiros/dados/bairros';
import { cpfValido, equipamentos, experiencias, faltamProvas, formatarCpf, nomeDaExperiencia, nomeDoEquipamento, provas, type TipoDeProva } from '@/parceiros/dominio/candidatura';
import { diasDaSemana } from '@/parceiros/dominio/nomes';
import { acharBairro, bairroPadrao, doServidor, type EtapaCadastro } from '@/parceiros/dominio/regras';
import type { Parceiro } from '@/parceiros/dominio/tipos';
import { mandarCadastro, useCandidatura } from '@/parceiros/estado/candidatura';
import { parceiros } from '@/parceiros/estado/mundo';
import { desde } from '@/parceiros/ui/textos';
import { Mapa } from '@/parceiros/ui/Mapa';
import { Monograma } from '@/parceiros/ui/Monograma';
import { Provas } from '@/parceiros/ui/Provas';
import { Aviso, Botao, BotaoIcone, Campo, Cartao, Divisor, Escolha, Esqueleto, Icone, Linha, Pressionavel, Quadro, Tela, Texto, espaco, raio, useCores } from '@/ui';

const ordem: EtapaCadastro[] = ['perfil', 'dados', 'documento', 'especialidades', 'equipamentos', 'trabalhos', 'area', 'agenda', 'revisao'];
const titulos: Record<EtapaCadastro, string> = {
  perfil: 'Como o cliente vai ver você?', dados: 'Seus dados', documento: 'Seu documento', especialidades: 'O que você limpa?', equipamentos: 'Com o que você trabalha?', trabalhos: 'Mostre seu trabalho', area: 'Onde você atende?', agenda: 'Quando você atende?', revisao: 'Tudo certo?',
};
const horas = [480, 600, 780];

/** O que falta em cada etapa. */
function faltasDe(d: Parceiro, c: Pick<ReturnType<typeof useCandidatura.getState>, 'provas' | 'nomeCompleto' | 'cpf' | 'celular' | 'equipamentos' | 'experiencia'>): Record<EtapaCadastro, string | false | undefined> {
  const faltaFoto = (...tipos: TipoDeProva[]) => {
    const t = tipos.find((x) => faltamProvas(c.provas, x));
    return t && `Falta foto: ${provas[t].nome.toLowerCase()}`;
  };
  return {
    perfil: d.nome.trim().length < 3 && 'Escreva um nome',
    dados: !/\S \S/.test(c.nomeCompleto.trim()) ? 'Escreva o nome completo' : !cpfValido(c.cpf) ? 'Confira o CPF' : c.celular.length < 10 && 'Confira o celular',
    documento: faltaFoto('documento_frente', 'documento_verso', 'selfie'),
    especialidades: !d.especialidades.length && 'Marque uma peça',
    equipamentos: c.equipamentos.length ? faltaFoto('equipamento') : 'Marque o que você tem',
    trabalhos: c.experiencia ? faltaFoto('trabalho') : 'Marque a experiência',
    area: !d.bairro && 'Toque no seu bairro',
    agenda: !d.disponibilidade.dias.length && 'Marque um dia',
    revisao: false,
  };
}

function Formulario({ inicial, parte }: { inicial: Parceiro; parte?: EtapaCadastro }) {
  const cores = useCores();
  const [d, setD] = useState(inicial);
  const [etapa, setEtapa] = useState<EtapaCadastro>(() => {
    if (parte) return parte;
    const faltas = faltasDe(inicial, useCandidatura.getState());
    return ordem.find((e) => faltas[e]) ?? 'revisao';
  });
  const [falha, setFalha] = useState<unknown>(null);
  /** Aberta pela revisão, a etapa volta para ela. */
  const [volta, setVolta] = useState(false);
  const corrigir = (e: EtapaCadastro) => { setVolta(true); setEtapa(e); };
  const irPara = (e: EtapaCadastro) => { setVolta(false); setFalha(null); setEtapa(e); };
  const [estado, setEstado] = useState<'nada' | 'ocupado' | 'feito'>('nada');
    const soUma = inicial.situacao !== 'rascunho' && inicial.situacao !== 'ajustes';
  const i = ordem.indexOf(etapa);
  const mudar = (x: Partial<Parceiro>) => setD((a) => ({ ...a, ...x }));
  const agenda = d.disponibilidade;
  const c = useCandidatura();
  const [aceite, setAceite] = useState(false);
  const [mandando, setMandando] = useState('');
  const faltas = faltasDe(d, c);
  // Quem volta para um ajuste pode ter tirado uma foto e pulado a etapa dela.
  const pendente = ordem.find((e) => faltas[e]);
  const falta = etapa !== 'revisao' ? faltas[etapa] : pendente ? `Falta completar: ${titulos[pendente]}` : !aceite && 'Marque a autorização';

  const seguir = async () => {
    setEstado('ocupado');
    setFalha(null);
    try {
      const { nome, sobre, bairro, alcanceKm, especialidades, disponibilidade } = d;
      const cidade = bairros.find((b) => b.x === d.x && b.y === d.y)?.cidade;
      const salvo = await parceiros.parceiro.salvar(d.id, { nome: nome.trim(), sobre: sobre.trim(), bairro, cidade, alcanceKm, especialidades, equipamentos: c.equipamentos, disponibilidade });
      if (etapa === 'revisao') {
        await mandarCadastro(salvo, cidade ?? '', (n, total) => setMandando(`Enviando foto ${n} de ${total}`));
        setMandando('');
        setEstado('feito');
        setTimeout(() => { router.dismissTo('/parceiro' as Href); }, 500);
        return;
      }
      if (soUma) return router.back();
      irPara(volta ? 'revisao' : ordem[i + 1]);
    } catch (e) {
      setFalha(e);
    }
    setMandando('');
    setEstado('nada');
  };
  const tocarNoMapa = (x: number, y: number) => {
    const perto = bairros.reduce((a, b) => (Math.hypot(b.x - x, b.y - y) < Math.hypot(a.x - x, a.y - y) ? b : a));
    mudar({ bairro: perto.nome, x: perto.x, y: perto.y });
  };
  const alternar = <T,>(lista: T[], v: T) => (lista.includes(v) ? lista.filter((x) => x !== v) : [...lista, v]);

  return (
    <Tela
      voltar={volta ? () => irPara('revisao') : soUma || i === 0 ? true : () => irPara(ordem[i - 1])} passo={soUma ? undefined : { atual: i + 1, total: ordem.length }} titulo={titulos[etapa]}
      rodape={
        <>
          {!!falha && <Aviso tom="erro" texto={mensagemDe(falha)} />}
          {!!mandando && <Texto tipo="apoio" cor="suave" accessibilityLiveRegion="polite" style={{ textAlign: 'center' }}>{mandando}</Texto>}
          <Botao testID="continuar-cadastro" titulo={soUma ? 'Salvar' : etapa === 'revisao' ? 'Mandar para análise' : 'Continuar'} ocupado={estado === 'ocupado'} feito={estado === 'feito'} desligado={!!falta} porque={falta || ''} onPress={() => void seguir()} />
        </>
      }>
      {inicial.motivo && (etapa === 'revisao' || etapa === 'perfil') && <Aviso tom="atencao" texto={`A Eco Jato pediu: ${inicial.motivo}`} />}
      {etapa === 'perfil' && (
        <>
          <View style={{ alignItems: 'center' }}><Monograma nome={d.nome} cor={d.cor} lado={96} /></View>
          <Campo rotulo="Nome na vitrine" placeholder="Como o cliente vai ver" value={d.nome} onChangeText={(nome) => mudar({ nome })} maxLength={30} />
          <Campo rotulo="Em uma frase" placeholder="Sofás claros e tecidos delicados" value={d.sobre} onChangeText={(sobre) => mudar({ sobre })} maxLength={70} />
          <Provas tipo="rosto" dica="Opcional. Só o rosto, sem óculos escuros." />
        </>
      )}
      {etapa === 'dados' && (
        <>
          <Campo testID="nome-completo" rotulo="Nome completo" placeholder="Igual ao documento" autoComplete="name" value={c.nomeCompleto} onChangeText={(nomeCompleto) => useCandidatura.setState({ nomeCompleto })} maxLength={100} />
          <Campo testID="cpf" rotulo="CPF" placeholder="000.000.000-00" keyboardType="number-pad" value={formatarCpf(c.cpf)} onChangeText={(v) => useCandidatura.setState({ cpf: soNumeros(v, 11) })} erro={c.cpf.length === 11 && !cpfValido(c.cpf) ? 'Confira os números' : undefined} maxLength={14} />
          <Campo testID="celular-contato" rotulo="Celular com WhatsApp" placeholder="(84) 90000-0000" keyboardType="phone-pad" value={formatarCelular(c.celular)} onChangeText={(v) => useCandidatura.setState({ celular: soNumeros(v, 11) })} />
          <Texto tipo="apoio" cor="suave">O cliente não vê estes dados.</Texto>
        </>
      )}
      {etapa === 'documento' && (
        <>
          <Aviso icone="shield-lock-outline" texto="RG ou CNH. Só os donos da Eco Jato veem, e estas três fotos são apagadas depois da resposta." />
          <Provas tipo="documento_frente" dica="O lado com a sua foto, sem reflexo." />
          <Provas tipo="documento_verso" dica="O outro lado, com os números legíveis." />
          <Provas tipo="selfie" soCamera dica="Segure o documento ao lado do rosto. A foto é tirada na hora." />
        </>
      )}
      {etapa === 'equipamentos' && (
        <>
          <Escolha varios titulo="O que você tem" itens={equipamentos} marcados={c.equipamentos} aoMudar={(v) => useCandidatura.setState({ equipamentos: alternar(c.equipamentos, v) })} />
          <Provas tipo="equipamento" dica="Os principais, juntos ou separados." />
        </>
      )}
      {etapa === 'trabalhos' && (
        <>
          <Escolha titulo="Experiência" itens={experiencias} marcados={c.experiencia ? [c.experiencia] : []} aoMudar={(experiencia) => useCandidatura.setState({ experiencia })} />
          <Provas tipo="trabalho" dica="Limpezas que você fez. Antes e depois ajuda." />
          <Campo testID="referencias" rotulo="Referências (opcional)" placeholder="Instagram ou alguém que conhece o seu trabalho" multiline value={c.referencias} onChangeText={(referencias) => useCandidatura.setState({ referencias })} maxLength={400} />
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
                  <Quadro peca={exemploDe(tipo)} lado={64} />
                  <Texto tipo="apoioForte" style={{ textAlign: 'center' }}>{catalogo[tipo].nome}</Texto>
                </Pressionavel>
              );
            })}
          </View>
          {d.especialidades.length > 0 && <Texto cor="suave">{`${catalogo[d.especialidades[0]].nome}: ${desde(d.especialidades[0]).toLowerCase()} para o cliente`}</Texto>}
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
            <Linha icone="account-outline" titulo={d.nome} apoio={d.sobre || 'Sem apresentação'} onPress={() => corrigir('perfil')} />
            <Divisor />
            <Linha icone="card-account-details-outline" titulo={c.nomeCompleto} apoio={`CPF ${formatarCpf(c.cpf)}, ${formatarCelular(c.celular)}`} onPress={() => corrigir('dados')} />
            <Divisor />
            <Linha icone="face-recognition" titulo="Documento e selfie" apoio={faltas.documento || '3 fotos'} onPress={() => corrigir('documento')} />
            <Divisor />
            <Linha icone="toolbox-outline" titulo={c.equipamentos.map(nomeDoEquipamento).join(', ') || 'Equipamentos'} onPress={() => corrigir('equipamentos')} />
            <Divisor />
            <Linha icone="image-multiple-outline" titulo={`${c.provas.filter((p) => p.tipo === 'trabalho').length} fotos de trabalho`} apoio={nomeDaExperiencia(c.experiencia) || undefined} onPress={() => corrigir('trabalhos')} />
            <Divisor />
            <Linha icone="sofa-outline" titulo={d.especialidades.map((t) => catalogo[t].nome).join(', ')} onPress={() => corrigir('especialidades')} />
            <Divisor />
            <Linha icone="map-marker-radius-outline" titulo={d.bairro} apoio={`Até ${d.alcanceKm} km`} onPress={() => corrigir('area')} />
            <Divisor />
            <Linha icone="clock-outline" titulo={`${horaCurta(agenda.inicio)} às ${horaCurta(agenda.fim)}`} apoio={agenda.dias.map((x) => diasDaSemana[x]).join(', ')} onPress={() => corrigir('agenda')} />
          </Cartao>
          <Pressionavel testID="autorizar" onPress={() => setAceite(!aceite)} accessibilityRole="checkbox" accessibilityState={{ checked: aceite }} style={{ flexDirection: 'row', alignItems: 'center', gap: espaco.m, minHeight: 56 }}>
            <Icone nome={aceite ? 'checkbox-marked' : 'checkbox-blank-outline'} cor="acao" tamanho={28} />
            <Texto style={{ flex: 1 }}>Autorizo a Eco Jato a usar meu CPF, documento e selfie só para conferir quem eu sou.</Texto>
          </Pressionavel>
          <Texto cor="suave">Os donos da Eco Jato conferem e a resposta aparece aqui. Convites chegam só depois da aprovação.</Texto>
        </>
      )}
    </Tela>
  );
}

export default function Cadastro() {
  const { parte } = useLocalSearchParams<{ parte?: EtapaCadastro }>();
  const { dados, erro, recarregar } = useConsulta(abrirCadastro);
  if (!dados) return <Tela voltar>{erro ? <Aviso tom="erro" texto={mensagemDe(erro)} acao={{ titulo: 'Tentar de novo', onPress: recarregar }} /> : <Esqueleto altura={240} />}</Tela>;
  // Já mandado, não há o que preencher: a resposta aparece na área do parceiro.
  if (doServidor(dados) && dados.situacao !== 'rascunho' && dados.situacao !== 'ajustes') return <Redirect href={'/parceiro' as Href} />;
  const local = acharBairro(dados.bairro) ?? bairroPadrao;
  return <Formulario key={dados.id} inicial={dados.bairro ? dados : { ...dados, x: local.x, y: local.y }} parte={parte} />;
}
