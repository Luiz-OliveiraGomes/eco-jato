import { useState } from 'react';
import { ScrollView, View } from 'react-native';
import { diaCurto, horaCurta, nomeDoDia, type Dia } from '@/dominio/agenda';
import { mensagemDe } from '@/dominio/erro';
import type { Horario } from '@/dominio/tipos';
import { useConsulta } from '@/estado/consulta';
import { servidor } from '@/estado/servidor';
import { Aviso, Esqueleto, Preenche, Pressionavel, Texto, Vazio, espaco, margem, raio, useCores } from '@/ui';

type Props = {
  duracaoMin: number; remarcando?: string; escolhido: Horario | null; aoEscolher: (h: Horario) => void;
  /** Outra agenda, com a chave que a identifica. Sem isto, vale a da equipe. */
  agenda?: { chave: string; buscar: () => Promise<Dia[]> };
};
export function EscolherHorario({ duracaoMin, escolhido, aoEscolher, remarcando, agenda }: Props) {
  const cores = useCores();
  const { dados: dias, erro, recarregar } = useConsulta(() => (agenda ? agenda.buscar() : servidor.cliente.dias(duracaoMin, remarcando)), `${duracaoMin}${agenda?.chave ?? ''}`);
  const [tocado, setTocado] = useState<string | null>(escolhido?.data ?? null);
  if (erro) return <Aviso tom="erro" icone="wifi-off" texto={mensagemDe(erro)} acao={{ titulo: 'Tentar de novo', onPress: recarregar }} />;
  if (!dias) return <View style={{ gap: espaco.g }}><Esqueleto altura={84} /><Esqueleto altura={56} /><Esqueleto altura={56} /></View>;
  const aberto = dias.find((d) => d.data === tocado) ?? dias.find((d) => d.janelas.length);
  if (!aberto) return <Vazio titulo="Agenda cheia" apoio="Nenhum horário livre nas próximas duas semanas." />;

  return (
    <View style={{ gap: espaco.g }}>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginHorizontal: -margem }} contentContainerStyle={{ paddingHorizontal: margem, gap: espaco.p }}>
        {dias.map((d) => {
          const { semana, dia } = diaCurto(d.data);
          const cheio = !d.janelas.length;
          const marcado = d.data === aberto.data;
          return (
            <Pressionavel
              key={d.data} vibrar disabled={cheio} onPress={() => setTocado(d.data)} accessibilityRole="radio"
              accessibilityState={{ checked: marcado, disabled: cheio }}
              accessibilityLabel={`${nomeDoDia(d.data, new Date())}${cheio ? ', sem horário' : `, ${d.janelas.length} horários`}`}
              style={{ minWidth: 64, minHeight: 88, paddingHorizontal: espaco.p, borderRadius: raio.cartao, borderWidth: 1.5, alignItems: 'center', justifyContent: 'center', borderColor: marcado ? 'transparent' : cheio ? cores.linha : cores.borda, backgroundColor: cheio ? 'transparent' : cores.superficie }}>
              <Preenche marcado={marcado} raio={raio.cartao} />
              <Texto tipo="apoio" cor={marcado ? 'sobreAcao' : 'suave'}>{semana}</Texto>
              <Texto tipo="secao" cor={marcado ? 'sobreAcao' : cheio ? 'suave' : 'texto'} style={cheio && { textDecorationLine: 'line-through' }}>{dia}</Texto>
            </Pressionavel>
          );
        })}
      </ScrollView>
      <Texto tipo="secao">{nomeDoDia(aberto.data, new Date())}</Texto>
      <View accessibilityRole="radiogroup" accessibilityLabel="Horário de chegada" style={{ flexDirection: 'row', flexWrap: 'wrap', gap: espaco.m }}>
        {aberto.janelas.map((j) => {
          const marcado = escolhido?.data === j.data && escolhido.inicio === j.inicio;
          return (
            <Pressionavel
              key={j.inicio} testID={`janela-${j.inicio}`} vibrar onPress={() => aoEscolher(j)} accessibilityRole="radio" accessibilityState={{ checked: marcado }}
              accessibilityLabel={`Chegada entre ${horaCurta(j.inicio)} e ${horaCurta(j.fim)}`}
              style={{ flexGrow: 1, flexBasis: '45%', minHeight: 96, borderRadius: raio.cartao, borderWidth: 1.5, padding: espaco.g, justifyContent: 'center', borderColor: marcado ? 'transparent' : cores.borda, backgroundColor: cores.superficie }}>
              <Preenche marcado={marcado} raio={raio.cartao} />
              <Texto tipo="apoio" cor={marcado ? 'sobreAcao' : 'suave'}>{j.inicio < 720 ? 'Manhã' : 'Tarde'}</Texto>
              <Texto tipo="titulo" accessibilityRole="text" cor={marcado ? 'sobreAcao' : 'texto'}>{horaCurta(j.inicio)}</Texto>
              <Texto tipo="apoio" cor={marcado ? 'sobreAcao' : 'suave'}>{`até ${horaCurta(j.fim)}`}</Texto>
            </Pressionavel>
          );
        })}
      </View>
    </View>
  );
}
