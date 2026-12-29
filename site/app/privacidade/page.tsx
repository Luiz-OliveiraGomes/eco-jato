import type { Metadata } from 'next';
import { diasDeFoto } from '@/dominio/fotos';
import { Pagina } from '~/componentes/Pagina';

export const metadata: Metadata = { title: 'Privacidade' };
const itens = [
  ['O que a gente guarda', 'Nome, celular, endereço, peças e fotos do pedido. Só você e a equipe da Eco Jato veem. Se um parceiro faz a visita, ele recebe seu primeiro nome, o endereço e as peças. Seu celular fica com a Eco Jato.'],
  ['Código de entrada', 'Vai pelo WhatsApp, da Meta, ou por SMS. O serviço que manda a mensagem recebe o número do seu celular e o código.'],
  ['Entrar com outra conta', 'Do Google, do Facebook ou da Apple a gente recebe só seu nome e um número interno que diz que é você. Nada de senha, e-mail ou contatos.'],
  ['Antes do envio', 'O pedido que você está montando fica só neste navegador.'],
  [`Fotos somem em ${diasDeFoto} dias`, 'Contados da data da visita. Antes de guardar, a gente tira da foto o local e os dados da câmera.'],
  ['Quem quer ser parceiro', 'Manda nome completo, CPF, documento, selfie e fotos do trabalho. Só os donos da Eco Jato veem, para conferir quem é a pessoa. As fotos do documento e a selfie são apagadas depois da resposta. Se o cadastro não for aprovado, todas as fotos e o CPF saem. De quem é aprovado, guardamos também a chave Pix, só para pagar.'],
  ['Sem localização', 'Só os números do CEP são consultados, no serviço ViaCEP, para achar rua e bairro.'],
];
export default function P() {
  return (
    <Pagina titulo="Privacidade" classe="estreita">
      <div className="aviso atencao"><p>Texto provisório. A empresa ainda precisa aprovar a política.</p></div>
      <dl className="lista-simples">{itens.map(([a, b]) => <div key={a}><dt>{a}</dt><dd>{b}</dd></div>)}</dl>
    </Pagina>
  );
}
