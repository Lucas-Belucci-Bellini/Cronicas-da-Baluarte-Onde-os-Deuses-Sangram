<div align="center">

![Capa original das Crônicas da Baluarte: dois portais se encontram diante de uma fortaleza](docs/imagens/capa-baluarte.svg)

# Crônicas da Baluarte

### Onde os Deuses Sangram

**Fantasia épica · Ficção científica · Ação · Multiverso**

*Quando mundos incompatíveis se encontram, nenhuma realidade permanece igual.*

[Começar pelo arco 1](historias/cronicas-da-baluarte/01-a-chegada-do-caos.md) · [Ler na Biblioteca](https://cronicas-da-baluarte-onde-os-deuses.vercel.app/) · [Escolher um arco](historias/cronicas-da-baluarte/)

</div>

---

## A história

Uma ameaça surge no mundo de *Pacific Rim*. O Doom Slayer chega a Hong Kong com o DEUS IRAE e aliados de outras realidades. A partir desse encontro, a **Baluarte** cresce como uma organização interdimensional: constrói bases, reúne equipes e tenta proteger pessoas quando magia, tecnologia e forças sobrenaturais atravessam as mesmas portas.

As Crônicas acompanham as batalhas e o que acontece depois delas. Há cidades para reconstruir, alianças para negociar e gente que precisa voltar para casa. Também há a personalidade da Baluarte: soldados que não abandonam seus uniformes, Deadpool discutindo com a oficina e um Evento Histórico que transforma um bairro inteiro numa festa de carros e portais.

> **Aviso de conteúdo:** a obra inclui guerra, violência ficcional, linguagem forte e temas maduros. A intensidade varia entre os arcos. Consulte os [avisos editoriais](docs/AVISOS-DE-CONTEUDO.md) antes da leitura.

## Escolha seu caminho

| Quero… | Abra… |
| --- | --- |
| Ler desde o início | [Arco 1 — A Chegada do Caos](historias/cronicas-da-baluarte/01-a-chegada-do-caos.md) |
| Continuar pelo navegador | [Biblioteca Baluarte](https://cronicas-da-baluarte-onde-os-deuses.vercel.app/) |
| Entender a ordem dos arcos | [Guia de leitura](docs/GUIA-DE-LEITURA.md) |
| Conhecer equipes e a Infinity | [Equipes da Baluarte](historias/equipes-da-baluarte/) |
| Explorar lugares e relações, com spoilers | [Atlas e diagramas](https://cronicas-da-baluarte-onde-os-deuses.vercel.app/#/atlas) |
| Ver veículos e equipamentos | [Arsenal](https://cronicas-da-baluarte-onde-os-deuses.vercel.app/#/arsenal) |
| Conferir os textos publicados | [Integridade da biblioteca](https://cronicas-da-baluarte-onde-os-deuses.vercel.app/#/integridade) |

A leitura principal segue os arquivos numerados em [`historias/cronicas-da-baluarte/`](historias/cronicas-da-baluarte/). O [arco 26 — O Outro Lado](historias/cronicas-da-baluarte/26-o-outro-lado.md) revela acontecimentos anteriores; comece por ele apenas se aceitar spoilers. O [arco 27 — Entre Humanos e Monstros](historias/cronicas-da-baluarte/27-entre-humanos-e-monstros.md) abre a saga de Tokyo Ghoul, e o [arco 28 — A Ruptura](historias/cronicas-da-baluarte/28-a-ruptura.md) a continua, concluído com 117 capítulos (versão reescrita, com o Coringa e os vilões de Gotham). O [arco 29 — Identidades Divididas](historias/cronicas-da-baluarte/29-identidades-divididas.md) acompanha a primeira turma de Haise Sasaki na CCG e a investigação de Rose ao longo de 50 capítulos. O [arco 30 — Um Novo Mundo](historias/cronicas-da-baluarte/30-um-novo-mundo.md) começa a adaptação da segunda parte de Tokyo Ghoul:re, com a invasão da Cochlea, a batalha de Rushima e a formação da equipe UNIFORM; os capítulos 1 a 30 estão publicados, de um plano de cerca de 100. A obra está em desenvolvimento e revisão. A biblioteca calcula capítulos, palavras e integridade a partir dos arquivos publicados, evitando uma contagem fixa aqui.

## O que há na biblioteca

| Coleção | Conteúdo |
| --- | --- |
| [Crônicas da Baluarte](historias/cronicas-da-baluarte/) | História principal, separada por arcos. |
| [Equipes da Baluarte](historias/equipes-da-baluarte/) | Nave, organização, elenco e material de consulta. |
| [Roteiro](historias/roteiro/) | Planejamento e ideias que podem não ter entrado na narrativa. |
| [GTA — A Caveira em Los Santos](historias/gta-a-caveira-em-los-santos/) | Fanfic de continuidade independente, disponível na mesma biblioteca. |

O crossover integra elementos de *Pacific Rim*, *DOOM*, *Transformers*, *Halo*, *The Beginning After the End*, *God of War*, *Devil May Cry*, *Solo Leveling*, *Warhammer 40,000*, *High School DxD* e outras obras conforme os capítulos. A Baluarte é o núcleo autoral que liga esses encontros. [Veja o catálogo editorial de universos e referências](docs/UNIVERSOS.md); uma inspiração visual não equivale à participação de uma franquia na história.

## Ler no celular

- **Site e PWA:** a [Biblioteca](https://cronicas-da-baluarte-onde-os-deuses.vercel.app/) oferece busca, sumário, ajustes de leitura e download de histórias para uso offline. A [página App](https://cronicas-da-baluarte-onde-os-deuses.vercel.app/#/app) explica a instalação do site.
- **Android:** há um [APK publicado nas Releases](https://github.com/Lucas-Belucci-Bellini/Cronicas-da-Baluarte-Onde-os-Deuses-Sangram/releases/latest/download/biblioteca-baluarte.apk). O aplicativo abre a biblioteca e consulta conteúdo atualizado; mudanças no aplicativo exigem um novo APK. [Entenda as diferenças e a atualização](docs/APLICATIVOS.md).
- **Markdown:** os arcos estão em [`historias/`](historias/), e os textos reunidos ficam em [`originais/`](originais/).

## Para quem desenvolve ou revisa

O site fica em [`site/`](site/), o aplicativo Android em [`android/`](android/) e as ferramentas de separação e estatísticas em [`ferramentas/`](ferramentas/). Com **Node.js 22+** instalado:

```bash
cd site
npm ci
npm run dev
```

`npm run preparar` reconstrói catálogo, partes e dados do leitor. `npm test` executa as verificações do site; `npm run build` gera a versão de publicação. Para conferir partes e originais byte a byte e por SHA-256, exportar imagens, gerar estatísticas e compilar o site, use [`build.sh`](build.sh), que também requer Rust e as ferramentas de C++/Assembly. O plano de cortes está em [`historias/plano.json`](historias/plano.json).

[Guia de desenvolvimento e integridade](docs/DESENVOLVIMENTO.md) · [Aplicativos e plataformas](docs/APLICATIVOS.md) · [Créditos](docs/CREDITOS.md)

## Direitos e autoria

*Crônicas da Baluarte* é uma obra de fã não oficial. As franquias e personagens de terceiros pertencem a seus respectivos titulares. A Baluarte e seus elementos originais são criação do autor da fanfic. Esta capa foi criada para o repositório com formas vetoriais originais; [créditos e uso de imagens](docs/CREDITOS.md).
