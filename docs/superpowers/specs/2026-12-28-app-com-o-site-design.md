# App da equipe ligado ao servidor do site

Aprovado por Luiz em 28/12/2026.

## Para quê

O cliente pede no site, o pedido aparece no app para a empresa, e o que a equipe registra no app aparece para o cliente no site.

## O que entra

1. **Gestão no app:** ver os pedidos reais, confirmar, mandar o valor, responder ajuda, decidir sobre peça diferente e cancelar.
2. **Equipe no app:** ver as visitas do dia, avançar as etapas, marcar peças, mandar fotos e observação. Sem internet, guarda e envia depois. Não recebe celular do cliente, preço nem pedidos de ajuda.
3. **Cliente no site:** acompanha as etapas e vê as fotos na página do pedido, que já existe.
4. **Acesso:** entra com o celular. O servidor decide a área de cada um, a cada chamada.
5. **Horários e cidades:** o app usa os mesmos do site.

Uma equipe só: todos da equipe veem todas as visitas do dia, e a agenda segue com uma visita por horário.

## O que não entra

- Parceiros e financeiro no servidor. Continuam com dados de exemplo no aparelho.
- Publicar. Tudo é testado neste computador.
- Aviso no celular quando chega pedido novo.

## Não pode acontecer

- Perder registro da equipe porque a conexão caiu ou o acesso venceu.
- A equipe receber celular ou preço, mesmo escondido na resposta do servidor.
- Alguém de fora ler ou mudar pedido por conhecer o endereço do servidor.

## Caminhos considerados

- **App usa o mesmo servidor do site (escolhido).** As regras já são compartilhadas em `app/src/dominio`; as telas não mudam de contrato.
- **Outro servidor só para o app.** Duas cópias dos pedidos para manter iguais. Descartado.
- **App abre a página de gestão do site.** Rápido, mas sem câmera nem trabalho sem internet, de que a equipe precisa. Descartado.

## Decisões de construção

- Quem é da gestão e da equipe vem das variáveis `GESTAO` e `EQUIPE` do servidor (celulares separados por vírgula) ou das colunas de mesmo nome em `contas`.
- A equipe consulta de ontem até sete dias à frente. Registro atrasado de visita em aberto é aceito.
- A foto sobe antes do registro que fala dela, com o mesmo id, e fica ligada à conta do cliente.
- Acesso vencido leva à entrada, e a fila espera a mesma pessoa voltar.
