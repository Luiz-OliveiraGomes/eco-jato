import { router, useFocusEffect, type Href } from 'expo-router';
import { useCallback, useRef, useState } from 'react';
import { View } from 'react-native';
import { ErroApp, mensagemDe } from '@/dominio/erro';
import { formatarReais, lerReais } from '@/dominio/estimativa';
import { guardarEmCurso, useDinheiro } from '@/estado/dinheiro';
import { novoId } from '@/estado/servidor';
import { textoDoImpedimento } from '@/financeiro/nomes';
import { contaDoResgate, impedimentoDoResgate, maximoDoResgate } from '@/financeiro/resgate';
import { parceiros } from '@/parceiros/estado/mundo';
import { useMeuTrabalho } from '@/parceiros/estado/parceiro';
import { LinhaDeValor } from '@/recursos/LinhaDeValor';
import { Aviso, Botao, Campo, Cartao, Divisor, Esqueleto, Tela, Texto, Vazio, espaco } from '@/ui';

/** Valor, revisão e acompanhamento. Cada pedido leva uma chave própria: repetir nunca resgata duas vezes. */
export default function Resgate() {
  const { dados, erro, antigo, carregando, recarregar, id: eu } = useMeuTrabalho();
  const emCurso = useDinheiro((s) => s.emCurso[eu]);
  const [texto, setTexto] = useState('');
  const [revisando, setRevisando] = useState<{ chave: string; centavos: number } | null>(null);
  const [ocupado, setOcupado] = useState(false);
  const [falha, setFalha] = useState<unknown>(null);
  const trava = useRef(false);
  const abrir = useCallback((resgateId: string) => {
    guardarEmCurso(eu, null);
    router.replace(`/parceiro/resgate/${resgateId}` as Href);
  }, [eu]);

  /** Pergunta pelo mesmo pedido, sem criar outro. Se nunca chegou, libera para tentar de novo. */
  const conferir = useCallback(async () => {
    const atual = useDinheiro.getState().emCurso[eu];
    if (!atual || trava.current) return;
    trava.current = true;
    setOcupado(true);
    try {
      abrir((await parceiros.parceiro.resgate(eu, atual.chave)).id);
    } catch (e) {
      if (e instanceof ErroApp && e.codigo === 'NAO_ENCONTRADO') {
        guardarEmCurso(eu, null);
        setFalha(null);
      } else setFalha(e);
    } finally {
      trava.current = false;
      setOcupado(false);
    }
  }, [eu, abrir]);
  // O app pode ter fechado no meio de um pedido.
  useFocusEffect(useCallback(() => void conferir(), [conferir]));

  const pedir = async () => {
    if (!revisando || trava.current) return;
    trava.current = true;
    setOcupado(true);
    setFalha(null);
    guardarEmCurso(eu, revisando);
    try {
      abrir((await parceiros.parceiro.resgatar(eu, revisando.chave, revisando.centavos)).id);
    } catch (e) {
      // Só apaga a chave quando o servidor respondeu que não fez.
      if (e instanceof ErroApp && e.codigo !== 'SEM_RESPOSTA') guardarEmCurso(eu, null);
      setFalha(e);
      recarregar();
    } finally {
      trava.current = false;
      setOcupado(false);
    }
  };

  if (emCurso && !ocupado)
    return (
      <Tela voltar titulo="Sem resposta ainda" rodape={<Botao testID="conferir-resgate" titulo="Conferir de novo" onPress={() => void conferir()} />}>
        <Vazio titulo={formatarReais(emCurso.centavos)} apoio="A conexão caiu durante o pedido. Vamos conferir este mesmo resgate, sem pedir outro." />
      </Tela>
    );
  if (!dados) return <Tela voltar titulo="Resgatar">{erro ? <Aviso tom="erro" texto={mensagemDe(erro)} acao={{ titulo: 'Tentar de novo', onPress: recarregar }} /> : <Esqueleto altura={220} />}</Tela>;
  const { saldos, conta, regras } = dados.carteira;
  if (antigo || !conta?.verificada || !regras)
    return (
      <Tela voltar titulo="Resgatar">
        <Vazio titulo={antigo ? 'Sem conexão' : 'Falta a conta para receber'} apoio={antigo ? 'Precisamos conferir o saldo antes.' : 'A Eco Jato confirma o titular e a chave antes do primeiro resgate.'} acao={antigo ? { titulo: 'Tentar de novo', onPress: recarregar } : undefined} />
      </Tela>
    );

  const saldo = saldos.disponivel;
  const centavos = lerReais(texto) ?? 0;
  const motivo = impedimentoDoResgate(centavos, saldo, regras);
  const limites = { minimo: formatarReais(regras.minimo), maximo: formatarReais(regras.maximo ?? 0) };
  if (revisando) {
    const c = contaDoResgate(revisando.centavos, regras);
    return (
      <Tela
        voltar={() => !ocupado && setRevisando(null)} passo={{ atual: 2, total: 3 }} titulo="Confira antes de pedir"
        rodape={<>{!!falha && <Aviso tom="erro" texto={mensagemDe(falha)} />}<Botao testID="confirmar-resgate" titulo={`Resgatar ${formatarReais(revisando.centavos)}`} ocupado={ocupado} onPress={() => void pedir()} /></>}>
        <Cartao>
          <LinhaDeValor nome="Titular" valor={conta.titular} />
          <Divisor />
          <LinhaDeValor nome="Banco" valor={conta.instituicao} />
          <Divisor />
          <LinhaDeValor nome="Chave Pix" valor={conta.chave} />
        </Cartao>
        <Cartao>
          <LinhaDeValor nome="Valor" valor={formatarReais(revisando.centavos)} />
          <Divisor />
          <LinhaDeValor nome="Tarifa" valor={regras.tarifa ? formatarReais(regras.tarifa) : 'Sem tarifa'} apoio={regras.tarifa ? (regras.tarifaPorFora ? 'Sai do saldo, além do valor' : 'Descontada do valor') : undefined} />
          <Divisor />
          <LinhaDeValor forte nome="Você recebe" valor={formatarReais(c.recebe)} cor="acao" />
          <Divisor />
          <LinhaDeValor nome="Saldo depois" valor={formatarReais(saldo - c.total)} />
        </Cartao>
        <Texto tipo="apoio" cor="suave">Trocar a chave pede uma nova conferência da Eco Jato.</Texto>
      </Tela>
    );
  }
  return (
    <Tela
      voltar passo={{ atual: 1, total: 3 }} titulo="Quanto quer resgatar?" apoio={`Disponível: ${formatarReais(saldo)}`}
      rodape={<Botao testID="revisar-resgate" titulo="Continuar" desligado={!!motivo || carregando} porque={motivo ? textoDoImpedimento(motivo, limites) : 'Atualizando o saldo'} onPress={() => { setFalha(null); setRevisando({ chave: novoId(), centavos }); }} />}>
      <Campo testID="valor-resgate" rotulo="Valor em reais" grande autoFocus keyboardType="decimal-pad" placeholder="0,00" value={texto} onChangeText={setTexto} erro={texto && motivo && motivo !== 'vazio' ? textoDoImpedimento(motivo, limites) : undefined} />
      <View style={{ alignItems: 'flex-start', marginTop: -espaco.m }}>
        <Botao testID="tudo" tipo="texto" titulo="Usar todo o saldo" desligado={saldo <= 0} onPress={() => setTexto((maximoDoResgate(saldo, regras) / 100).toFixed(2).replace('.', ','))} />
      </View>
      <Cartao><LinhaDeValor nome={conta.instituicao} valor={conta.chave} apoio={conta.titular} /></Cartao>
    </Tela>
  );
}
