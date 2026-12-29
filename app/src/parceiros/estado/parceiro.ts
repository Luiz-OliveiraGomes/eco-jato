import { useIsFocused } from 'expo-router';
import { useEffect } from 'react';
import { AppState } from 'react-native';
import { projetar } from '@/dominio/equipe';
import { useConsulta } from '@/estado/consulta';
import { useGuardado, type MeuTrabalho } from './guardado';
import { useParceiroAtual } from '@/estado/sessao';
import { acertarCadastro } from './candidatura';
import { useVisitas } from './mundo';
import { trabalho } from './trabalho';
import { marcarVistos } from './vistos';

/** Convites, agenda e ganhos de quem está em uso. Sem conexão, mostra o que já estava no aparelho. */
export function useMeuTrabalho() {
  const eu = useParceiroAtual();
  const { dados: guardado, em } = useGuardado();
  const fila = useVisitas((s) => s.fila);
  const consulta = useConsulta(async () => {
    // Sem conexão, vale a última resposta que chegou.
    await acertarCadastro(eu).catch(() => null);
    const dados = await trabalho.inicio(eu);
    useGuardado.setState({ dados, em: new Date().toISOString() });
    // O que já apareceu na tela não vira aviso depois.
    marcarVistos(dados);
    const v = useVisitas.getState();
    // Com registro na fila, a cópia do aparelho está mais nova que o servidor.
    if (!v.fila.length) v.guardarCopia('todas', dados.servicos.filter((s) => s.atribuicao.vez === 'confirmado' || s.atribuicao.vez === 'encerrado').map((s) => s.pedido));
    return dados;
  }, eu);
  // Com a tela aberta, o convite novo aparece sozinho.
  const { recarregar } = consulta, naFrente = useIsFocused();
  useEffect(() => {
    if (!naFrente) return;
    const r = setInterval(() => AppState.currentState === 'active' && recarregar(), 30_000);
    return () => clearInterval(r);
  }, [recarregar, naFrente]);
  // Ao trocar de pessoa, nada da anterior continua na tela.
  const fonte = [consulta.dados, consulta.erro ? guardado : null].find((d) => d?.eu.id === eu) ?? null;
  const dados: MeuTrabalho | null = fonte && fila.length ? { ...fonte, servicos: fonte.servicos.map((s) => ({ ...s, pedido: projetar([s.pedido], fila)[0] })) } : fonte;
  /** `antigo`: sem resposta agora, isto é o que estava guardado. Saldo antigo não serve para sacar. */
  return { ...consulta, dados, id: eu, em, antigo: !!consulta.erro };
}
