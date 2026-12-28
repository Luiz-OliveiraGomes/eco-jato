import type { Metadata } from 'next';
import { diasDeFoto } from '@/dominio/fotos';
import { Pagina } from '~/componentes/Pagina';

export const metadata: Metadata = { title: 'Privacidade' };
const itens = [
  ['O pedido fica neste navegador', 'Ele ainda não é enviado pela internet.'],
  [`Fotos somem em ${diasDeFoto} dias`, 'Contados da data da visita. Antes de guardar, a gente tira da foto o local e os dados da câmera.'],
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
