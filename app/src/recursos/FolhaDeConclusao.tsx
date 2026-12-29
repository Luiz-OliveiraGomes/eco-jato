import * as Haptics from 'expo-haptics';
import { router, type Href } from 'expo-router';
import { useEffect, useState } from 'react';
import { View } from 'react-native';
import Animated, { FadeInDown, useReducedMotion, ZoomIn } from 'react-native-reanimated';
import { resumirPecas } from '@/dominio/catalogo';
import type { Pedido } from '@/dominio/tipos';
import { adiarConclusao, esquecerConclusao, useConclusoes, verConclusao, type Conclusao } from '@/estado/conclusoes';
import { useDinheiro, useValor } from '@/estado/dinheiro';
import type { LojaDeVisitas } from '@/estado/equipe';
import { servidor } from '@/estado/servidor';
import { aoLer, parceiroAtual, useSessao, vinculosAtuais } from '@/estado/sessao';
import { folhaDaConclusao, type FolhaDaConclusao, type Papel } from '@/financeiro/conclusao';
import { trabalho } from '@/parceiros/estado/trabalho';
import { Folha } from '@/parceiros/ui/Folha';
import { Botao, Icone, Texto, espaco, useCores } from '@/ui';
import { OlhoDosValores } from './OlhoDosValores';

type Pronta = { de: Conclusao; pedido: string | null; folha: FolhaDaConclusao };
const linhaDo = (p: Pick<Pedido, 'numero' | 'pecas'>) => `Pedido ${p.numero}. ${resumirPecas(p.pecas)}`;

/** Nulo: o servidor não confirma esta conclusão. */
async function montar(c: Conclusao, loja: LojaDeVisitas): Promise<Pronta | null> {
  const { pedidoId, papel, situacao } = c;
  const comum = { papel, situacao, semRede: false };
  if (papel === 'parceiro') {
    const { pedido, ganho } = await trabalho.conclusao(parceiroAtual(), pedidoId);
    return pedido.situacao === situacao ? { de: c, pedido: linhaDo(pedido), folha: folhaDaConclusao({ ...comum, ganho }) } : null;
  }
  const daGestao = vinculosAtuais().gestao ? (await servidor.gestao.pedidos()).find((p) => p.id === pedidoId) : undefined;
  const p = daGestao ?? loja.getState().copia?.pedidos.find((x) => x.id === pedidoId);
  if (!p || p.situacao !== situacao) return null;
  const venda = daGestao && (daGestao.valor.tipo === 'definido' ? daGestao.valor.centavos : null);
  return { de: c, pedido: linhaDo(p), folha: folhaDaConclusao({ ...comum, ganho: null, venda }) };
}

/** Aparece uma vez por serviço encerrado e só depois de o registro chegar. Sem conexão, diz isso e volta depois. */
export function FolhaDeConclusao({ papel, usarLoja }: { papel: Papel; usarLoja: LojaDeVisitas }) {
  const cores = useCores();
  const reduzido = useReducedMotion();
  const valor = useValor();
  const ocultar = useDinheiro((s) => s.ocultar);
  const conta = useSessao((s) => s.conta?.id);
  const abertas = useConclusoes((s) => s.abertas);
  const { fila, enviando } = usarLoja();
  const [lida, setLida] = useState(false);
  const [pronta, setPronta] = useState<Pronta | null>(null);
  useEffect(() => void Promise.all([aoLer(usarLoja), aoLer(useConclusoes)]).then(() => setLida(true)), [usarLoja]);

  const presa = (c: Conclusao) => fila.some((a) => a.pedidoId === c.pedidoId);
  const atual = lida && !enviando ? abertas.find((c) => c.conta === conta && c.papel === papel && !(c.adiada && presa(c))) : undefined;
  const semRede = !!atual && presa(atual);
  useEffect(() => {
    if (!atual) return;
    let vivo = true;
    const espera: Promise<Pronta | null> = semRede
      ? Promise.resolve({ de: atual, pedido: null, folha: folhaDaConclusao({ papel, situacao: atual.situacao, semRede, ganho: null }) })
      : montar(atual, usarLoja);
    espera.then(
      (r) => {
        if (!vivo) return;
        if (!r) return esquecerConclusao(atual);
        setPronta(r);
        if (r.folha.titulo === 'Serviço concluído') void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => undefined);
      },
      // Sem resposta agora: continua guardada e volta na próxima vez que a área abrir.
      () => undefined,
    );
    return () => {
      vivo = false;
    };
  }, [atual, semRede, papel, usarLoja]);

  const aberta = !!pronta && pronta.de === atual;
  const f = pronta?.folha;
  const fechar = (rota?: string) => {
    if (!pronta) return;
    (semRede ? adiarConclusao : verConclusao)(pronta.de);
    if (rota) router.dismissTo(rota as Href);
  };
  const entrada = reduzido || !f?.comemora ? undefined : FadeInDown.delay(140).duration(260);
  const quantia = f?.centavos == null ? null : `${f.comemora && !ocultar ? '+ ' : ''}${valor(f.centavos)}`;
  return (
    <Folha
      aberta={aberta} titulo="" aoFechar={() => fechar()}
      rodape={f && (
        <>
          <Botao testID="conclusao-acao" titulo={f.acao.titulo} onPress={() => fechar(f.acao.rota)} />
          <Botao testID="conclusao-ok" tipo="texto" titulo="OK" onPress={() => fechar(papel === 'equipe' ? '/equipe' : '/parceiro/agenda')} />
        </>
      )}>
      {f && (
        <View style={{ alignItems: 'center', gap: espaco.m }}>
          <Animated.View entering={reduzido ? undefined : ZoomIn.duration(220).withInitialValues({ transform: [{ scale: 0.6 }] })} style={{ width: 72, height: 72, borderRadius: 36, alignItems: 'center', justifyContent: 'center', backgroundColor: semRede ? cores.fundoAtencao : cores.fundoCerto }}>
            <Icone nome={semRede ? 'cloud-upload-outline' : 'check-bold'} cor={semRede ? 'atencao' : 'certo'} tamanho={38} />
          </Animated.View>
          <View testID="conclusao-resumo" accessible accessibilityLiveRegion="polite" accessibilityLabel={[f.titulo, f.rotulo, quantia && (ocultar ? 'valor oculto' : quantia), f.apoio].filter(Boolean).join('. ')} style={{ alignItems: 'center', gap: espaco.mini }}>
            <Texto tipo="secao" style={{ textAlign: 'center' }}>{f.titulo}</Texto>
            {quantia && <Animated.View entering={entrada}><Texto tipo="titulo" cor="acao" style={{ fontSize: 40, lineHeight: 48, textAlign: 'center' }}>{quantia}</Texto></Animated.View>}
            {f.rotulo && <Texto tipo="forte" style={{ textAlign: 'center' }}>{f.rotulo}</Texto>}
            {f.apoio && <Texto cor="suave" style={{ textAlign: 'center' }}>{f.apoio}</Texto>}
          </View>
          {quantia && <OlhoDosValores />}
          {pronta?.pedido && <Texto tipo="apoio" cor="suave" style={{ textAlign: 'center' }}>{pronta.pedido}</Texto>}
        </View>
      )}
    </Folha>
  );
}
