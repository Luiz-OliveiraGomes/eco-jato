# Eco Jato

| Pasta | O que é | Abrir |
|---|---|---|
| `site` | Site do cliente (Next.js) | `npm install`, `npm run dev`, http://localhost:3100 |
| `app` | Aplicativo da equipe, dos parceiros e da gestão (Expo) | `npm install`, `npx expo start` |
| `animacoes` | Peças em 3D e vídeos usados nos dois | `npm install`, `npm run abrir` |

As regras do serviço ficam em `app/src/{dominio,dados,financeiro,parceiros}` e valem para os dois. O site importa de lá: mudou a regra, confira os dois.

**Ainda não há servidor.** Site e aplicativo guardam dados no próprio aparelho e não se falam. Fora do modo de desenvolvimento, o site não deixa entrar nem enviar pedido.

Em desenvolvimento, o código de entrada aparece em `/dev/codigo` (site) e no terminal (app).

Mapa: dados © colaboradores do OpenStreetMap, licença ODbL. O crédito precisa continuar na tela.
