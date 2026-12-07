# Fotos dos personagens (Equipes da Baluarte)

O site mostra um cartão para cada personagem das Equipes. Sem foto, o cartão usa as
iniciais numa cor própria. Para pôr a foto:

1. **Arquivo:** salve a imagem nesta pasta com o *slug* do nome — minúsculas, sem acento,
   espaços viram `-`. Exemplos: `doom-slayer.jpg`, `master-chief.png`, `saber.webp`,
   `yoji-itami.jpg`, `leonhard-leo-saijou.jpg`. Formatos: webp, jpg, png, avif, gif.
   Quadrada (ex.: 400×400) fica melhor.
2. **Ou link:** em `fotos.json`, acrescente `"slug": "https://..."`.

O slug de cada personagem aparece no site: passe o mouse (ou toque) no cartão. A lista de
personagens fica em `site/src/personagens.ts`. Depois do commit, a Vercel publica e o app do
celular pega as fotos sozinho.
