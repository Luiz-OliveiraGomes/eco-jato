import { router } from 'expo-router';
import { useState } from 'react';
import { mensagemDe } from '@/dominio/erro';
import { lerChavePix, tiposDePix, type TipoDePix } from '@/financeiro/pix';
import { useMeuTrabalho } from '@/parceiros/estado/parceiro';
import { trabalho } from '@/parceiros/estado/trabalho';
import { Aviso, Botao, Campo, Escolha, Tela, Texto } from '@/ui';

const exemplo: Record<TipoDePix, string> = { cpf: '000.000.000-00', celular: '(84) 90000-0000', email: 'nome@email.com', aleatoria: 'Cole a chave aqui', cnpj: '00.000.000/0000-00' };
const teclado = { cpf: 'number-pad', celular: 'phone-pad', email: 'email-address', aleatoria: 'default', cnpj: 'number-pad' } as const;

/** A chave Pix do parceiro. Depois de guardada, só aparece o final dela. */
export default function Receber() {
  const { dados } = useMeuTrabalho();
  const [tipo, setTipo] = useState<TipoDePix>('cpf');
  const [chave, setChave] = useState('');
  const [titular, setTitular] = useState('');
  const [instituicao, setInstituicao] = useState('');
  const [tentou, setTentou] = useState(false);
  const [ocupado, setOcupado] = useState(false);
  const [falha, setFalha] = useState<unknown>(null);
  const atual = dados?.carteira.conta, certa = lerChavePix(tipo, chave);
  const erros = { chave: certa ? undefined : 'Esta chave não parece certa', titular: titular.trim().length >= 3 ? undefined : 'Como está no banco', instituicao: instituicao.trim().length >= 2 ? undefined : 'Diga qual é o banco' };
  const guardar = async () => {
    setTentou(true);
    if (!certa || erros.titular || erros.instituicao || ocupado) return;
    setOcupado(true);
    setFalha(null);
    try {
      await trabalho.guardarPix({ tipo, chave: certa, titular: titular.trim(), instituicao: instituicao.trim() });
      router.back();
    } catch (e) { setFalha(e); }
    setOcupado(false);
  };
  return (
    <Tela
      voltar titulo="Pix para receber" apoio={atual ? `Hoje: ${atual.instituicao}, ${atual.chave}` : 'É para esta chave que a Eco Jato paga você.'}
      rodape={<>{!!falha && <Aviso tom="erro" texto={mensagemDe(falha)} />}<Botao testID="guardar-pix" titulo="Guardar chave" ocupado={ocupado} onPress={() => void guardar()} /></>}>
      <Escolha titulo="Tipo da chave" itens={tiposDePix} marcados={[tipo]} aoMudar={(t) => { setTipo(t); setChave(''); }} />
      <Campo testID="chave-pix" rotulo="Chave" placeholder={exemplo[tipo]} keyboardType={teclado[tipo]} autoCapitalize="none" autoCorrect={false} value={chave} onChangeText={setChave} erro={tentou ? erros.chave : undefined} />
      <Campo testID="titular-pix" rotulo="Nome do titular" autoComplete="name" value={titular} onChangeText={setTitular} erro={tentou ? erros.titular : undefined} />
      <Campo testID="banco-pix" rotulo="Banco" placeholder="Nubank, Caixa, Banco do Brasil" value={instituicao} onChangeText={setInstituicao} erro={tentou ? erros.instituicao : undefined} />
      <Texto tipo="apoio" cor="suave">Confira com calma. Pix enviado para a chave errada não volta sozinho.</Texto>
    </Tela>
  );
}
