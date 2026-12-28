import { router } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { View } from 'react-native';
import { celularEscondido, celularValido, lerCelular } from '@/dados/entrada';
import { formatarCelular } from '@/dominio/area';
import { ErroApp, mensagemDe } from '@/dominio/erro';
import { confirmarCodigo, corrigirCelular, criarConta, pedirCodigo, useEntrada } from '@/estado/conta';
import { useRascunho } from '@/estado/rascunho';
import { Folha } from '@/parceiros/ui/Folha';
import { Aviso, Botao, Campo, Texto, espaco } from '@/ui';

/** Segundos até a hora marcada. O leitor de tela não ouve a contagem. */
function useFalta(ate?: string) {
  const [agora, setAgora] = useState(() => Date.now());
  useEffect(() => {
    if (!ate) return;
    const t = setInterval(() => setAgora(Date.now()), 1000);
    return () => clearInterval(t);
  }, [ate]);
  return ate ? Math.max(0, Math.ceil((Date.parse(ate) - agora) / 1000)) : 0;
}

/**
 * Entrar ou criar conta, sempre pelo celular. Fechar no meio não perde o que foi escrito
 * e entrar nunca envia pedido: `aoEntrar` só devolve a pessoa para onde ela estava.
 */
export function FolhaDeEntrada({ aberta, porque, aoFechar, aoEntrar }: { aberta: boolean; porque?: string; aoFechar: () => void; aoEntrar?: () => void }) {
  const { celular: escrito, pedido, confirmada } = useEntrada();
  const contato = useRascunho((s) => s.rascunho.contato);
  const celular = escrito || contato.celular;
  const [codigo, setCodigo] = useState('');
  const [nome, setNome] = useState(contato.nome);
  const [ocupado, setOcupado] = useState<'seguir' | 'reenviar' | null>(null);
  const [erro, setErro] = useState<unknown>(null);
  const trava = useRef(false);
  const falta = useFalta(pedido?.reenviarEm);
  const etapa = confirmada ? 'nome' : pedido ? 'codigo' : 'celular';

  const fazer = async (qual: 'seguir' | 'reenviar', acao: () => Promise<unknown>) => {
    if (trava.current) return;
    trava.current = true;
    setOcupado(qual);
    setErro(null);
    try {
      if ((await acao()) === true) {
        setCodigo('');
        aoFechar();
        aoEntrar?.();
      }
    } catch (e) {
      setErro(e);
      if (e instanceof ErroApp && e.codigo !== 'ENTRADA_INDISPONIVEL') setCodigo('');
    } finally {
      trava.current = false;
      setOcupado(null);
    }
  };
  const mandar = (qual: 'seguir' | 'reenviar') => {
    useEntrada.setState({ celular });
    setCodigo('');
    void fazer(qual, pedirCodigo);
  };
  const digitar = (t: string) => {
    const c = t.replace(/\D/g, '').slice(0, 6);
    setCodigo(c);
    setErro(null);
    // Colar ou preencher sozinho já confirma, sem mais um toque.
    if (c.length === 6 && codigo.length < 6) void fazer('seguir', () => confirmarCodigo(c));
  };
  const texto = erro ? mensagemDe(erro) : undefined;
  const titulo = { celular: 'Qual é seu celular?', codigo: 'Digite o código', nome: 'Como podemos te chamar?' }[etapa];

  return (
    <Folha
      aberta={aberta} titulo={titulo} aoFechar={aoFechar}
      rodape={
        etapa === 'celular' ? (
          <Botao testID="receber-codigo" titulo="Receber código" ocupado={ocupado === 'seguir'} desligado={!celularValido(celular)} porque="Confira o DDD e os 9 números" onPress={() => mandar('seguir')} />
        ) : etapa === 'codigo' ? (
          <Botao testID="confirmar-codigo" titulo="Confirmar" ocupado={ocupado === 'seguir'} desligado={codigo.length < 6} porque="O código tem 6 números" onPress={() => void fazer('seguir', () => confirmarCodigo(codigo))} />
        ) : (
          <Botao testID="criar-conta" titulo="Criar conta" ocupado={ocupado === 'seguir'} desligado={nome.trim().length < 2} porque="Escreva seu nome" onPress={() => void fazer('seguir', () => criarConta(nome))} />
        )
      }>
      {etapa === 'celular' && (
        <>
          <Texto cor="suave">{porque ?? 'Mandamos um código por mensagem para confirmar que é você. Sem senha.'}</Texto>
          <Campo
            testID="celular-entrada" rotulo="Celular com DDD" placeholder="(84) 9 0000-0000" grande autoFocus keyboardType="phone-pad" autoComplete="tel" textContentType="telephoneNumber" returnKeyType="done"
            value={formatarCelular(celular)} onChangeText={(t) => { useEntrada.setState({ celular: lerCelular(t) }); setErro(null); }}
          />
          {!!texto && <Aviso tom="erro" texto={texto} />}
          <Botao tipo="texto" titulo="Como usamos seus dados" onPress={() => { aoFechar(); router.push('/privacidade'); }} />
        </>
      )}
      {etapa === 'codigo' && pedido && (
        <>
          <Texto cor="suave">{`Enviado para ${celularEscondido(pedido.celular)}.`}</Texto>
          <Campo
            testID="codigo" rotulo="Código de 6 números" grande autoFocus keyboardType="number-pad" autoComplete="sms-otp" textContentType="oneTimeCode" returnKeyType="done"
            value={codigo} onChangeText={digitar} erro={texto}
          />
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', gap: espaco.p }}>
            <Botao testID="corrigir-celular" tipo="texto" icone="pencil-outline" titulo="Corrigir celular" onPress={() => { corrigirCelular(); setCodigo(''); setErro(null); }} />
            {falta > 0
              ? <View style={{ minHeight: 48, justifyContent: 'center' }}><Texto tipo="apoio" cor="suave" accessibilityLabel="Você poderá pedir outro código em instantes">{`Reenviar em ${falta} s`}</Texto></View>
              : <Botao testID="reenviar" tipo="texto" titulo="Reenviar código" ocupado={ocupado === 'reenviar'} onPress={() => mandar('reenviar')} />}
          </View>
        </>
      )}
      {etapa === 'nome' && (
        <>
          <Campo testID="nome-conta" rotulo="Seu nome" autoFocus autoComplete="name" textContentType="name" autoCapitalize="words" maxLength={60} value={nome} onChangeText={(t) => { setNome(t); setErro(null); }} />
          {!!texto && <Aviso tom="erro" texto={texto} />}
        </>
      )}
    </Folha>
  );
}
