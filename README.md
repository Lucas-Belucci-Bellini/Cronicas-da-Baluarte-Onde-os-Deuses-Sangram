# Crônicas da Baluarte: Onde os Deuses Sangram

**Uma fanfic crossover sobre mundos que colidem, alianças improváveis e uma força que nunca chega discretamente.**

Quando uma ameaça surge no mundo de *Pacific Rim*, o Doom Slayer e a Baluarte entram em cena. O que começa com Jaegers e Kaiju cresce para uma história em que tecnologia, magia, deuses, demônios e exércitos de realidades diferentes precisam dividir o mesmo espaço. Há batalhas enormes, mas também gente tentando viver depois delas — e uma equipe que consegue transformar até uma festa em um “Evento Histórico”.

[**Ler na Biblioteca Baluarte**](https://cronicas-da-baluarte-onde-os-deuses.vercel.app/) · [**Começar pelo arco 1**](historias/cronicas-da-baluarte/01-a-chegada-do-caos.md) · [**Baixar o APK Android**](https://github.com/Lucas-Belucci-Bellini/Cronicas-da-Baluarte-Onde-os-Deuses-Sangram/releases/latest/download/biblioteca-baluarte.apk)

> **Conteúdo:** linguagem forte, humor adulto, guerra e violência gráfica. A intensidade varia entre os arcos. Esta história não é voltada ao público infantil.

## A história em poucas linhas

A **Baluarte** é o elemento original que liga este crossover: equipes, bases, portais e a nave **Infinity Dreadnought** permitem que pessoas e conflitos de universos diferentes se encontrem. O Slayer está no centro de muitas dessas decisões, mas a história também acompanha os aliados, os soldados e os moradores afetados por cada operação.

O tom muda junto com os personagens. Uma missão pode exigir planejamento militar e terminar em uma conversa na cozinha; uma celebração pode reunir Deadpool, carros, churrasqueiras e visitantes de outros mundos. A Baluarte tem força para mudar o rumo de uma guerra, mas seus integrantes também discutem, fazem piadas e precisam lidar com as consequências do que fazem.

Entre os universos que aparecem na narrativa estão *Pacific Rim*, *DOOM*, *Transformers*, *Halo*, *The Beginning After the End*, *God of War*, *Devil May Cry*, *Solo Leveling*, *Warhammer 40,000* e *High School DxD*. Esta é uma continuidade própria de fanfic: a presença de uma franquia não significa que todos os seus personagens apareçam em todos os arcos.

## Por onde começar

| Quero… | Abra… |
| --- | --- |
| Ler desde o começo | [Arco 1 — A Chegada do Caos](historias/cronicas-da-baluarte/01-a-chegada-do-caos.md) |
| Escolher um arco ou continuar de onde parei | [Biblioteca Baluarte](https://cronicas-da-baluarte-onde-os-deuses.vercel.app/) |
| Consultar as equipes e a nave | [Equipes da Baluarte](historias/equipes-da-baluarte/) |
| Ver relações entre personagens, lugares e organizações | [Diagramas da fanfic](https://cronicas-da-baluarte-onde-os-deuses.vercel.app/#/atlas) — contém spoilers e pontos em revisão |
| Explorar veículos, equipamentos e setores da Infinity | [Arsenal](https://cronicas-da-baluarte-onde-os-deuses.vercel.app/#/arsenal) |

**Ordem recomendada:** leia os arcos de 1 a 26. Cada arquivo em [`historias/cronicas-da-baluarte/`](historias/cronicas-da-baluarte/) corresponde a um arco. O [arco 26 — O Outro Lado](historias/cronicas-da-baluarte/26-o-outro-lado.md) começa depois dos acontecimentos dos anteriores; entrar direto nele revela alianças e eventos importantes.

## Leia do seu jeito

- **No navegador:** a [Biblioteca Baluarte](https://cronicas-da-baluarte-onde-os-deuses.vercel.app/) oferece busca, sumário por arco, ajustes de fonte e tema, marcação de capítulos lidos e opção de baixar histórias para leitura offline.
- **No celular:** a página [App](https://cronicas-da-baluarte-onde-os-deuses.vercel.app/#/app) explica como instalar o site como PWA. Também há um [APK para Android](https://github.com/Lucas-Belucci-Bellini/Cronicas-da-Baluarte-Onde-os-Deuses-Sangram/releases/latest/download/biblioteca-baluarte.apk). Os textos do APK recebem atualizações da biblioteca; uma nova instalação só é necessária quando o próprio aplicativo muda.
- **Em Markdown:** os arcos estão em [`historias/cronicas-da-baluarte/`](historias/cronicas-da-baluarte/). O arquivo reunido fica em [`originais/`](originais/).

## O que há neste repositório

| Pasta | Conteúdo |
| --- | --- |
| [`historias/cronicas-da-baluarte/`](historias/cronicas-da-baluarte/) | Os 26 arcos da história principal, em arquivos separados. |
| [`historias/equipes-da-baluarte/`](historias/equipes-da-baluarte/) | Nave, equipes e material de consulta do elenco. |
| [`historias/roteiro/`](historias/roteiro/) e [`docs/`](docs/) | Ideias, planejamento, revisão e notas de continuidade. Podem conter spoilers e propostas ainda não incorporadas à narrativa. |
| [`originais/`](originais/) | Textos reunidos usados para conferir a integridade das partes. |
| [`site/`](site/) e [`android/`](android/) | Código da biblioteca de leitura e do aplicativo Android. |
| [`ferramentas/`](ferramentas/) | Separação, verificação, estatísticas e preparação dos conteúdos. |

O repositório também guarda [uma fanfic de GTA com continuidade própria](historias/gta-a-caveira-em-los-santos/). Ela aparece na biblioteca, mas não faz parte do crossover da Baluarte.

### Para desenvolver o site

Com **Node.js 22+** instalado:

```bash
cd site
npm ci
npm run dev
```

`npm run preparar` atualiza o catálogo e os dados a partir dos textos. `npm test` executa as verificações do site; `npm run build` gera a versão de publicação. Para a verificação completa das partes e dos originais, use [`build.sh`](build.sh), que também requer Rust e as ferramentas de C++/Assembly. O plano de cortes está em [`historias/plano.json`](historias/plano.json).

## Estado da obra

A fanfic segue em desenvolvimento e revisão. Há **26 arcos** no repositório; o arco 26 contém **90 capítulos**. Cenas, continuidade e material de apoio podem receber ajustes. As notas de planejamento registram possibilidades e dúvidas, enquanto os capítulos contam o que efetivamente acontece na história.

## Direitos

*Crônicas da Baluarte* é uma obra de fã, sem vínculo oficial com as franquias usadas no crossover. Personagens e universos de terceiros pertencem aos respectivos titulares. A Baluarte e os elementos originais deste projeto são criação do autor da fanfic.
