import { useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';
import { descreverPeca } from '@/dominio/catalogo';
import { faltaFoto, guardarPeca } from '@/dominio/rascunho';
import type { Peca } from '@/dominio/tipos';
import { apagarArquivos } from '@/estado/demo';
import { useRascunho } from '@/estado/rascunho';
import { Miniaturas } from '@/recursos/Miniaturas';
import { buscarFoto } from '@/recursos/fotos';
import { SeloDemo } from '@/recursos/SeloDemo';
import { avancar, passos } from '@/recursos/pedir';
import { Aviso, Botao, Campo, Cartao, DesenhoPeca, Escolha, Tela, Texto, espaco } from '@/ui';

const LIMITE = 3;

function FotosDaPeca({ peca, mudar, cobrar }: { peca: Peca; mudar: (p: Peca) => void; cobrar: boolean }) {
  const [negada, setNegada] = useState(false);
  const precisa = peca.sinais.length > 0;
  const buscar = async (origem: 'camera' | 'galeria') => {
    const r = await buscarFoto(origem, LIMITE - peca.fotos.length);
    if ('fotos' in r) {
      setNegada(false);
      mudar({ ...peca, fotos: [...peca.fotos, ...r.fotos], semFoto: null });
    } else if (r.motivo !== 'cancelou') setNegada(true);
  };
  return (
    <Cartao>
      <View style={{ gap: espaco.m, paddingVertical: espaco.p }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: espaco.m }}>
          <DesenhoPeca peca={peca} largura={64} />
          <View style={{ flex: 1 }}>
            <Texto tipo="forte">{descreverPeca(peca)}</Texto>
            {precisa && <Texto tipo="apoio" cor="atencao">Mostre de perto o ponto marcado</Texto>}
          </View>
        </View>
        {peca.fotos.length > 0 && (
          <Miniaturas
            fotos={peca.fotos} nome={descreverPeca(peca)}
            aoTirar={(f) => { apagarArquivos([f.uri]); mudar({ ...peca, fotos: peca.fotos.filter((x) => x.id !== f.id) }); }}
          />
        )}
        {negada && <Aviso tom="atencao" icone="camera-off-outline" texto="Sem acesso à câmera. Tudo bem, dá para seguir sem foto." />}
        {peca.fotos.length < LIMITE && (
          <View style={{ flexDirection: 'row', gap: espaco.p }}>
            <View style={{ flex: 1 }}><Botao tipo="contorno" icone="camera-outline" titulo="Câmera" onPress={() => void buscar('camera')} /></View>
            <View style={{ flex: 1 }}><Botao tipo="contorno" icone="image-outline" titulo="Galeria" onPress={() => void buscar('galeria')} /></View>
          </View>
        )}
        {precisa && peca.fotos.length === 0 && (
          <>
            <Escolha
              titulo="Prefere sem foto?"
              itens={[{ valor: 'pessoa', nome: 'Avaliar na visita' }, { valor: 'descrever', nome: 'Descrever' }]}
              marcados={peca.semFoto ? [peca.semFoto] : []}
              aoMudar={(semFoto) => mudar({ ...peca, semFoto })}
              erro={cobrar && !peca.semFoto ? 'Foto ou uma destas' : undefined}
            />
            {peca.semFoto === 'descrever' && (
              <Campo
                rotulo="Como está?" placeholder="Café derramado no braço direito" multiline maxLength={280} value={peca.descricao}
                onChangeText={(descricao) => mudar({ ...peca, descricao })} erro={cobrar && !peca.descricao.trim() ? 'Escreva em poucas palavras' : undefined}
              />
            )}
          </>
        )}
      </View>
    </Cartao>
  );
}

export default function Fotos() {
  const daRevisao = useLocalSearchParams<{ de?: string }>().de === 'revisao';
  const [cobrar, setCobrar] = useState(false);
  const { rascunho, alterar } = useRascunho();
  const nenhuma = rascunho.pecas.every((p) => !p.fotos.length && !p.sinais.length);
  return (
    <Tela
      voltar
      direita={<SeloDemo curto />}
      passo={{ atual: passos.fotos, total: passos.total }}
      titulo="Quer mostrar?"
      rodape={
        <Botao
          testID="continuar-fotos"
          titulo={daRevisao ? 'Voltar à revisão' : nenhuma ? 'Seguir sem foto' : 'Continuar'}
          onPress={() => {
            setCobrar(true);
            if (!useRascunho.getState().rascunho.pecas.some(faltaFoto)) avancar(daRevisao, 'horario');
          }}
        />
      }>
      <Texto cor="suave">Foto é opcional. Só a Eco Jato vê.</Texto>
      {rascunho.pecas.map((p) => <FotosDaPeca key={p.id} peca={p} cobrar={cobrar} mudar={(n) => alterar((r) => guardarPeca(r, n))} />)}
    </Tela>
  );
}
