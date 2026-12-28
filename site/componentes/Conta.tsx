'use client';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import { formatarCelular } from '@/dominio/area';
import { pedirExclusao, sair } from '~/estado/conta';
import { usePronto } from '~/estado/pronto';
import { useSessao } from '~/estado/sessao';
import { Aviso, Espera, Falha, Folha } from './Campos';
import { Icone } from './Icone';
import { Pagina } from './Pagina';

export function Conta() {
  const router = useRouter();
  const pronto = usePronto();
  const conta = useSessao((s) => s.conta);
  const [folha, setFolha] = useState<null | 'sair' | 'excluir'>(null);
  const [pediu, setPediu] = useState(false);
  const [falha, setFalha] = useState<unknown>(null);
  useEffect(() => { if (pronto && !conta) router.replace('/entrar?volta=/conta'); }, [pronto, conta, router]);
  if (!conta) return <Pagina titulo="Sua conta"><Espera /></Pagina>;
  const link = (para: string, nome: string) => <Link href={para} className="cartao em-linha"><b>{nome}</b><span className="redondo gira"><Icone nome="seta" /></span></Link>;
  return (
    <Pagina titulo={conta.nome} apoio={conta.celular ? formatarCelular(conta.celular) : undefined} classe="estreita">
      {pediu && <Aviso tom="certo">Pedido de exclusão registrado.</Aviso>}
      <div className="conta-lista">{link('/pedidos', 'Pedidos')}{link('/casa', 'Minha casa')}{link('/privacidade', 'Privacidade')}</div>
      <div className="lado-a-lado"><button type="button" className="botao vazado" onClick={() => setFolha('sair')}>Sair</button><button type="button" className="texto-botao cancelar" onClick={() => setFolha('excluir')}>Pedir exclusão da conta</button></div>
      <Folha aberta={folha === 'sair'} titulo="Sair da conta?" fechar={() => setFolha(null)}>
        <p>O pedido que você ainda não enviou será apagado deste navegador.</p>
        <div className="lado-a-lado"><button type="button" className="botao" onClick={() => { router.push('/'); sair(); }}>Sair</button><button type="button" className="botao vazado" onClick={() => setFolha(null)}>Ficar</button></div>
      </Folha>
      <Folha aberta={folha === 'excluir'} titulo="Excluir a conta?" fechar={() => setFolha(null)}>
        <p>A Eco Jato confere se há visita ou pagamento em aberto antes de apagar.</p><Falha erro={falha} />
        <div className="lado-a-lado"><button type="button" className="botao vazado perigo" onClick={() => void pedirExclusao().then(() => { setPediu(true); setFolha(null); }, setFalha)}>Pedir exclusão</button><button type="button" className="botao" onClick={() => setFolha(null)}>Manter conta</button></div>
      </Folha>
    </Pagina>
  );
}
