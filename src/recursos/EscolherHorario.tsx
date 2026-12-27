import { useState } from 'react';
import { ScrollView, View } from 'react-native';
import { diaCurto, horaCurta, nomeDoDia } from '@/dominio/agenda';
import { mensagemDe } from '@/dominio/erro';
import type { Horario } from '@/dominio/tipos';
import { useConsulta } from '@/estado/consulta';
import { servidor } from '@/estado/demo';
import { Aviso, Esqueleto, Pressionavel, Texto, Vazio, espaco, margem, raio, useCores } from '@/ui';

export function EscolherHorario({ duracaoMin, escolhido, aoEscolher, remarcando }: { duracaoMin: number; remarcando?: string; escolhido: Horario | null; aoEscolher: (h: Horario) => void }) {
  const cores = useCores();
  const { dados: dias, erro, recarregar } = useConsulta(() => servidor.cliente.dias(duracaoMin, remarcando), String(duracaoMin));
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
              style={{ minWidth: 60, minHeight: 80, paddingHorizontal: espaco.p, borderRadius: raio.campo, borderWidth: 1.5, alignItems: 'center', justifyContent: 'center', borderColor: marcado ? cores.acao : cheio ? cores.linha : cores.borda, backgroundColor: marcado ? cores.acao : cheio ? 'transparent' : cores.superficie }}>
              <Texto tipo="apoio" cor={marcado ? 'sobreAcao' : 'suave'}>{semana}</Texto>
              <Texto tipo="secao" cor={marcado ? 'sobreAcao' : cheio ? 'suave' : 'texto'} style={cheio && { textDecorationLine: 'line-through' }}>{dia}</Texto>
            </Pressionavel>
          );
        })}
      </ScrollView>
      <Texto tipo="secao">{nomeDoDia(aberto.data, new Date())}</Texto>
      <View accessibilityRole="radiogroup" accessibilityLabel="Horário de chegada" style={{ gap: espaco.p }}>
        {aberto.janelas.map((j) => {
          const marcado = escolhido?.data === j.data && escolhido.inicio === j.inicio;
          return (
            <Pressionavel
              key={j.inicio} testID={`janela-${j.inicio}`} vibrar onPress={() => aoEscolher(j)} accessibilityRole="radio" accessibilityState={{ checked: marcado }}
              accessibilityLabel={`Chegada entre ${horaCurta(j.inicio)} e ${horaCurta(j.fim)}`}
              style={{ minHeight: 56, borderRadius: raio.campo, borderWidth: 1.5, paddingHorizontal: espaco.g, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', borderColor: marcado ? cores.acao : cores.borda, backgroundColor: marcado ? cores.escolha : cores.superficie }}>
              <Texto tipo={marcado ? 'forte' : 'corpo'}>{`${horaCurta(j.inicio)} às ${horaCurta(j.fim)}`}</Texto>
              <Texto tipo="apoio" cor="suave">{j.inicio < 720 ? 'Manhã' : 'Tarde'}</Texto>
            </Pressionavel>
          );
        })}
      </View>
    </View>
  );
}
