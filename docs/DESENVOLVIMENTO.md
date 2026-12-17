# Desenvolvimento e integridade

## Estrutura

- [`historias/`](../historias/): arcos e material de consulta separados em partes.
- [`originais/`](../originais/): textos reunidos para confronto com as partes.
- [`site/`](../site/): leitor em TypeScript, dados preparados, PWA e WebAssembly.
- [`android/`](../android/): aplicativo Android que abre a biblioteca em WebView.
- [`ferramentas/`](../ferramentas/): separador em Rust, estatísticas em C++ e Assembly e outros auxiliares.

## Desenvolvimento local do leitor

Requer Node.js 22+:

```bash
cd site
npm ci
npm run dev
```

`npm run preparar` gera o catálogo, separa conteúdo para o leitor e refaz os originais a partir das partes. `npm test` verifica a lógica do site. `npm run build` também executa a preparação e a checagem de tipos antes de gerar `site/dist`.

## Verificação completa

Na raiz, [`build.sh`](../build.sh) executa o separador em Rust, confere que cada conjunto de partes reproduz o original **byte a byte e por SHA-256**, exporta imagens embutidas, gera estatísticas por C++/Assembly e compila o site. Exige Rust, compilador C++, `make`, Node.js e as ferramentas necessárias ao Assembly. O [plano de cortes](../historias/plano.json) e o [manifesto](../historias/manifesto.json) registram a organização das partes; confira a existência do manifesto ao usar uma cópia do repositório.

Se o trabalho começar por um arquivo em `originais/`, `./build.sh --separar` recria as partes antes da verificação. Se começar por uma parte em `historias/`, rode `npm run preparar` em `site/` para atualizar o original reunido. Revise o diff antes de publicar, pois o processo escreve arquivos derivados.

A [página de integridade](https://cronicas-da-baluarte-onde-os-deuses.vercel.app/#/integridade) mostra o estado preparado para o leitor e os hashes. Ela complementa a verificação local; não substitui a revisão narrativa.
