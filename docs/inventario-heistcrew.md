# Inventário do repositório `heistcrew`

Levantado em 2026-11-30 a partir de um clone de `Lucas-Belucci-Bellini/heistcrew` com **todas as 42
branches** (ponta de cada uma) e da API do GitHub. Nada foi alterado no heistcrew.

## O que é

**141 Task Force OPS · portal**: site da comunidade Milsim de GTA Online. O nome técnico
`freemodelab` continua em pacotes, crates e variáveis `FREEMODELAB_*`.

| Camada | Tecnologia | Onde |
|---|---|---|
| API | Rust, Axum 0.8, SQLx 0.8 (Postgres), utoipa (OpenAPI) | `apps/api` (16 arquivos) |
| Parser de stats | crate Rust sem banco | `crates/freemodelab-parser` (16) |
| Banco | PostgreSQL 16, migrações 0001–0006 (falta a 0004 no `main`) | `db/migrations` |
| Web | React 19, Vite, TypeScript strict, TanStack Router/Query, Tailwind 4 | `apps/web` (81) |
| Dados | JSON da GTA Wiki com licença: atividades, lugares, propriedades, veículos, armas | `data/gtawiki` |
| Deploy | Vercel (`apps/web/vercel.json`, função Rust em `apps/web/api/index.rs`) | |
| CI | GitHub Actions | `.github/workflows/ci.yml` |

Ao todo, o `main` tem 155 arquivos (cerca de 2 MB), com o último merge em 2026-11-29 (PR #54, calendário).

### Páginas e ferramentas do `main`
- Início, aba "A 141" (Sobre, Conduta, Estrutura, Divisões, Plataformas), Recrutamento.
- Calendário de operações `/operacoes` e comunicados `/comunicados`, publicados em `/admin`.
- Treinadores de hack: digital do Cassino, digital de Cayo Perico e Signal Box (`apps/web/src/hacks`).
- Mapa (`apps/web/src/map`), Biblioteca e Calculadora (`apps/web/src/library`).
- Herdados do protótipo: `/importar` (stats coladas) e `/veiculos` (catálogo).
- Conta e login (`apps/api/src/auth.rs`), papéis `admin`/`comando` (`roles.rs`).

### Documentação do `main`
`docs/DECISIONS.md`, `COMMITS.md`, `GTA-STATS-MEGA.md`, `MAPA.md`, `PARSER-NOTES.md`,
`deploy/ACOES-DO-AGENTE.md`, `deploy/ACOES-MANUAIS.md`, `design/VISUAL.md` (com referências
`golpe.html` e `inicio.html`), `pesquisa/HACKS.md`, `M2-FONTES.md`, `M2-GOLPES.md`, `M2-SEGURANCA.md`,
`samples/README.md`, `sessoes/PROMPT-LOCAL.md`, `PROMPT-REMOTO.md`.

## Branches com trabalho que ainda NÃO está no `main` (18 PRs abertos)

| PR | Branch | O que traz |
|---|---|---|
| #84 | `claude/restaurar-migracao-0004` | **Urgente:** recoloca a migração 0004 que o banco de produção já aplicou ("Banco de dados indisponível") |
| #82 | `claude/biblioteca-de-erros` | Biblioteca de erros dos treinadores de hack (issue #45) |
| #81 | `claude/contato-privacidade` | Contato de privacidade = ticket no Discord oficial (em espera) |
| #80 | `claude/hacks-texto` | Página de Hacks sem caminho de arquivo interno |
| #79 | `claude/descricao-por-pagina` | Meta descrição por página |
| #78 | `claude/foco-na-rota` | Foco do teclado vai ao conteúdo ao trocar de página |
| #77 | `claude/logo-141` | Emblema da 141 no cabeçalho e na prévia de links |
| #76 | `claude/pagina-de-erro` | Página de erro para falhas de renderização |
| #75 | `claude/404-titulos-robots` | Página 404, título por página e `robots.txt` |
| #74 | `claude/fix-login-failures-61` | Apagar conta também limpa `login_failures` (issue #61) |
| #73 | `claude/og-meta` | Meta tags Open Graph/Twitter |
| #72 | `claude/mapas-externos-68` | Links para mapas externos na página do Mapa |
| #71 | `claude/conteudo-institucional-25` | Missão, regulamento e estrutura oficiais do Discord |
| #65 | `claude/garagem-141` | **Garagem da 141**: 250 prints próprias de veículos (lote 8, antes/depois de tunar), +2.965 linhas |
| #61 | `claude/privacidade-28` | Privacidade, retenção e apagar a própria conta (entrega 3 do #28) |
| #22 | `fix/hacks-regras` | Digitais com as regras reais do jogo + base vetorial própria do mapa |
| #21 | `feat/mapa-interativo` | Mapa interativo com grupos, progresso, rota e Cayo Perico (+2.650 linhas) |
| #20 | `feat/progress-sync` | Sincronizar progresso salvo com a conta logada (+1.513 linhas, migração nova) |

Observações:
- #74, #61 e #81 mexem nos mesmos arquivos (`auth.rs`, `lib.rs`, testes, `openapi.json`): vão conflitar entre si.
- #75, #76, #78 e #79 também se sobrepõem (`main.tsx`, `router.tsx`, `lib/`).
- #21 contém #20 (o mapa interativo já traz o sync de progresso).

## Branch sem PR

| Branch | Conteúdo |
|---|---|
| `imagens-gta-online` | **266 imagens** numa pasta `imagens/` (+ arquivo `enviar`), commit "267 imagens na pasta" de 2026-11-30. Não tem o código do site, é só o acervo (liga com a issue #64). |

## Branches já mergeadas (podem ser apagadas)

`claude/calendario-27`, `claude/cool-bohr-f4qd30`, `claude/papeis-admin-28`, `docs/hacks-todos`,
`docs/m2-fontes`, `docs/m2-seguranca`, `docs/vercel-api-notes`, `docs/visual-gta`, `feat/auth`*,
`feat/catalog-cache`, `feat/hack-trainers`, `feat/interactive-map`, `feat/m1-bootstrap`,
`feat/ui-identity`, `feat/vercel-api`, `ops/biblioteca-calculadora`, `ops/library-data`, `ops/mapa-v2`,
`ops/merge-feat-auth`, `ops/vercel-headers`, `ops/visual-menu-pausa`.

\* `feat/auth` entrou pelo `ops/merge-feat-auth`.

## Issues abertas (resumo)

- **História de GTA (novas):** #86 a #90 (protagonista, chefe de polícia, elenco, cronologia de Los Santos a Leonida).
- **Mapa:** #55 a #60 e #68 (governança, licença Take-Two, coordenadas, MapPoint, benchmark, cadastro, base).
- **Biblioteca/garagem:** #62, #63, #64.
- **Funções futuras (sessão local):** #43 a #49 (treino em equipe, planejador de golpes, biblioteca de erros, estatísticas, modo instrutor, certificações, monitor de fidelidade).
- **Comunidade/contas:** #50 (auditoria do Discord), #67 (agente de recrutamento), #69 (Reddit), #70 (Instagram), #83 (e-mail oficial).
- **Processo:** #51 (pacote de prompts), #66 (plano de execução), #85 (passagem de contexto de 2026-11-29).

## Sugestão de ordem

1. Mergear o #84 (restaura a migração 0004 e põe a produção de volta no ar).
2. Revisar os PRs pequenos e independentes: #80, #73, #77, #72, #71.
3. Escolher a ordem entre #74/#61/#81 e entre #75/#76/#78/#79, rebaseando um sobre o outro.
4. Decidir se o #21 substitui o #20.
5. Decidir o destino de `imagens-gta-online` (abrir PR ou guardar como acervo).
