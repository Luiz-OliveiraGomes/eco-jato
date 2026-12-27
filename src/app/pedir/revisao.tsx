import { router, useFocusEffect, type Href } from 'expo-router';
import { useCallback, useRef, useState } from 'react';
import { View } from 'react-native';
import { nomeDoDia, textoDaJanela } from '@/dominio/agenda';
import { formatarCelular, formatarCep } from '@/dominio/area';
import { descreverPeca } from '@/dominio/catalogo';
import { ErroApp, mensagemDe } from '@/dominio/erro';
import { textoDoValor } from '@/dominio/estimativa';
import { faltaFoto, perderHorario, proximaEtapa } from '@/dominio/rascunho';
import type { Rascunho } from '@/dominio/tipos';
import { useTabela } from '@/estado/demo';
import { useRascunho } from '@/estado/rascunho';
import { enviarPedido, horarioAindaLivre, useValorDoPedido } from '@/parceiros/estado/pedido';
import { LinhaDoEscolhido } from '@/parceiros/ui/NoCliente';
import { SeloDemo } from '@/recursos/SeloDemo';
import { passos } from '@/recursos/pedir';
import { Aviso, Bilhete, Botao, Cartao, Divisor, Icone, Linha, Quadro, Tela, Texto, espaco } from '@/ui';

export default function Revisao() {
  const { rascunho: atual, alterar, concluir } = useRascunho();
  // Depois do envio o rascunho é limpo; a tela segue mostrando o que foi enviado até sair.
  const [enviado, setEnviado] = useState<Rascunho | null>(null);
  const rascunho = enviado ?? atual;
  const tabela = useTabela();
  const [enviando, setEnviando] = useState(false);
  const [erro, setErro] = useState<unknown>(null);
  const [perdeu, setPerdeu] = useState(false);
  const ocupado = useRef(false);
  const falta = proximaEtapa(rascunho);
  const valor = useValorDoPedido(rascunho);
  const semFoto = rascunho.pecas.some(faltaFoto);

  const soltarHorario = useCallback(() => {
    setPerdeu(true);
    alterar(perderHorario);
  }, [alterar]);

  // Ao abrir ou voltar, confere se a data continua livre para o tamanho atual do pedido.
  useFocusEffect(
    useCallback(() => {
      const r = useRascunho.getState().rascunho;
      if (!r.horario) return;
      setPerdeu(false);
      // Um envio sem resposta pode ter guardado este mesmo horário para nós.
      if (r.envio === 'incerto') return;
      let vivo = true;
      horarioAindaLivre(r).then(
        (livre) => vivo && !livre && soltarHorario(),
        () => undefined,
      );
      return () => {
        vivo = false;
      };
    }, [soltarHorario]),
  );

  const alterarParte = (pathname: '/pedir/pecas' | '/pedir/local' | '/pedir/fotos' | '/pedir/horario' | '/pedir/contato' | '/pedir/quem') =>
    router.push({ pathname, params: { de: 'revisao' } } as Href);

  const enviar = async () => {
    if (ocupado.current) return;
    ocupado.current = true;
    setEnviando(true);
    setErro(null);
    try {
      const pedido = await enviarPedido(rascunho, tabela);
      setEnviado(rascunho);
      // O visto aparece no botão antes de a tela trocar.
      await new Promise((r) => setTimeout(r, 450));
      router.dismissTo('/');
      router.push({ pathname: '/pedir/enviado', params: { id: pedido.id, numero: pedido.numero } });
      concluir();
    } catch (e) {
      if (e instanceof ErroApp && e.codigo === 'HORARIO_OCUPADO') soltarHorario();
      else {
        if (e instanceof ErroApp && e.codigo === 'SEM_RESPOSTA') alterar((r) => ({ ...r, envio: 'incerto' }));
        setErro(e);
      }
    } finally {
      ocupado.current = false;
      setEnviando(false);
    }
  };
  const jaChegou = erro instanceof ErroApp && erro.codigo === 'PEDIDO_JA_ENVIADO';

  return (
    <Tela
      voltar
      direita={<SeloDemo curto />}
      passo={{ atual: passos.revisao, total: passos.total }}
      titulo="Tudo certo?"
      rodape={
        <>
          {!!erro && !jaChegou && <Aviso tom="erro" icone="wifi-off" texto={mensagemDe(erro)} />}
          <Botao testID="enviar" titulo={erro ? 'Tentar de novo' : 'Enviar pedido'} ocupado={enviando} feito={!!enviado} desligado={falta !== 'revisao'} porque="Falta completar uma parte" onPress={() => void enviar()} />
          <Texto tipo="apoio" cor="suave" style={{ textAlign: 'center' }}>Enviar ainda não confirma a visita.</Texto>
        </>
      }>
      {jaChegou && (
        <Aviso tom="atencao" texto={mensagemDe(erro)} acao={{ titulo: 'Ver pedidos', onPress: () => { concluir(); router.dismissTo('/pedidos'); } }} />
      )}
      <Bilhete
        canhoto={
          <View>
            <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: espaco.p }}>
              <Texto tipo="secao" style={{ flexShrink: 1 }}>{textoDoValor(valor)}</Texto>
              <Botao testID="alterar-pecas" tipo="texto" icone="pencil-outline" titulo="Alterar" onPress={() => alterarParte('/pedir/pecas')} />
            </View>
            {valor.tipo === 'definido' && <Texto tipo="apoio" cor="atencao">Valor inventado para teste.</Texto>}
          </View>
        }>
        {rascunho.pecas.map((p) => (
          <View key={p.id} style={{ flexDirection: 'row', alignItems: 'center', gap: espaco.m }}>
            <Quadro peca={p} lado={56} />
            <Texto tipo="forte" style={{ flex: 1 }}>{descreverPeca(p)}</Texto>
            <Texto tipo="forte" accessibilityLabel={`Quantidade ${p.quantidade}`}>{`${p.quantidade}×`}</Texto>
          </View>
        ))}
      </Bilhete>
      {perdeu && !rascunho.horario && (
        <Aviso tom="atencao" icone="calendar-alert" texto="Esse horário acabou de ser ocupado. O resto continua guardado." acao={{ titulo: 'Escolher outro', onPress: () => alterarParte('/pedir/horario') }} />
      )}
      {semFoto && <Aviso tom="atencao" texto="Uma peça marcada precisa de foto ou descrição." acao={{ titulo: 'Resolver', onPress: () => alterarParte('/pedir/fotos') }} />}
      <Cartao>
        <LinhaDoEscolhido aoTocar={() => alterarParte('/pedir/quem')} />
        <Linha
          testID="alterar-horario" icone="calendar-blank-outline"
          titulo={rascunho.horario ? nomeDoDia(rascunho.horario.data, new Date()) : 'Escolha o horário'}
          apoio={rascunho.horario ? `Chegada ${textoDaJanela(rascunho.horario)}` : undefined}
          onPress={() => alterarParte('/pedir/horario')} direita={<Icone nome="pencil-outline" cor="acao" />}
        />
        <Divisor />
        <Linha
          testID="alterar-contato" icone="map-marker-outline"
          titulo={[rascunho.endereco.rua, rascunho.endereco.numero].filter(Boolean).join(', ') || 'Complete o endereço'}
          apoio={[rascunho.endereco.bairro, rascunho.endereco.cidade, formatarCep(rascunho.endereco.cep)].filter(Boolean).join(', ')}
          onPress={() => alterarParte('/pedir/contato')} direita={<Icone nome="pencil-outline" cor="acao" />}
        />
        <Divisor />
        <Linha
          icone="account-outline" titulo={rascunho.contato.nome || 'Quem recebe?'} apoio={formatarCelular(rascunho.contato.celular)}
          onPress={() => alterarParte('/pedir/contato')} direita={<Icone nome="pencil-outline" cor="acao" />}
        />
      </Cartao>
    </Tela>
  );
}
