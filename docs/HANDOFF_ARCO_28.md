# Handoff editorial — Arco 28

## Passagem de execução para Claude · após a primeira entrega

**Orientação vigente de Lucas.** Toda a redação restante e a conferência de cada lote foram encaminhadas diretamente ao Claude na conversa de replanejamento. Seguir até o encerramento na [PR Draft #307](https://github.com/Lucas-Belucci-Bellini/Cronicas-da-Baluarte-Onde-os-Deuses-Sangram/pull/307), branch `claude/project-thread-yka8gb`, sem esperar liberação intermediária do Codex. Esta orientação substitui as pausas nos prompts e no histórico abaixo. Lucas avalia e autoriza eventual merge. Nenhuma autorização para alterar #300 ou começar o 29.

- **Codex, #306** · `534a101` primeira busca, `02d71fc` registro de 424 enunciados conferido e `fe98b12` matriz integral, cronologia, primeira devolução e prompts. [Plano de revisão](PLANO_ARCO_28.md). Os arquivos da #306 são de roteiro e documentação.
- **Claude, #307** · [primeiro retorno](https://github.com/Lucas-Belucci-Bellini/Cronicas-da-Baluarte-Onde-os-Deuses-Sangram/issues/256#issuecomment-7895141897), `3041f8c`. Comparação com `f8acaef` confirmou 31, 32 e 35–39 modificados, 107 capítulos preservados. Relato do Claude registra 69 falhas preexistentes no verificador geral, nenhuma da Baluarte. A sequência seguinte ainda usa a premissa anterior nesse commit.
- **Correções e prompts enviados** · aplicar primeiro a [devolução da #307](arco-28/CRONOLOGIA.md), usar a solução de Shinohara proposta pelo Claude, executar [segundo lote](arco-28/ESTREIA.md), [terceiro](arco-28/REACAO.md) e [quarto](arco-28/FINAL.md). Registrar cada intervalo, SHA, correções e testes na #256. Conferir a integridade dos capítulos preservados, títulos, encerramentos, aviso, original, manifesto, partes e índices aplicáveis. Entregar Markdown consolidado e mapa final na #307.
- **Retomada** · ler a última atualização da #256 e o último SHA da #307 antes de trabalhar. Comparar a nova versão com a matriz e verificar os retornos sem sobrescrever a branch do Claude. Avaliar primeiro a surpresa, o acesso de cada personagem às informações e o calendário. Em seguida conferir o acordo e as quatro condições. Registrar divergências por capítulo e enviar correções específicas. Novos coadjuvantes, horários e expansões seguem sujeitos a Lucas. Nenhuma aprovação individual da nova versão foi presumida.
- **Outras branches** · #299 integrada com 88 capítulos, #303 Draft e #304 fechada sem merge são referências da versão anterior. A #305 integrada substitui essa numeração. A proposta de conciliação na #257 permanece separada. Não transportar automaticamente capítulos da #300 para esta rodada.

## Coordenação após a etapa 49

Branch `codex/arco-28-auditoria-e-coordenacao`, derivada de `docs/auditoria-arco-28` em `d12f23e`. [Reserva de trabalho na #256](https://github.com/Lucas-Belucci-Bellini/Cronicas-da-Baluarte-Onde-os-Deuses-Sangram/issues/256#issuecomment-7894929114). Codex cuida da análise e da conferência. Claude redige em branch separada. A base narrativa é a #305. A nova rodada ainda depende de avaliação de Lucas.

**Etapa documental 2.** A busca inicial em `534a101` encontrou 331 enunciados. Lucas havia mantido as tabelas originais na conversa *Reescrita do Arco 28*. Concluído o [registro individual dos 424](arco-28/REGISTRO_AUD.md), inclusive os 93 que ainda faltavam depois da busca no GitHub. O inventário no fim deste arquivo descreve a situação anterior. A matriz [1–30](arco-28/BASE.md) inclui as notas recuperadas.

**Primeira solicitação enviada diretamente ao Claude** na conversa de replanejamento. [Reserva por Claude](https://github.com/Lucas-Belucci-Bellini/Cronicas-da-Baluarte-Onde-os-Deuses-Sangram/issues/256#issuecomment-7895041607) em `claude/project-thread-yka8gb` sobre `f8acaef`, origens 31–39, exceto 33 e 34. Conferir a devolução antes de liberar o lote seguinte.

## Documento de partida preservado

## Estado de retomada (20/12/2026)
Leitura de 114/114 capítulos concluída. Auditoria em docs/AUDITORIA_ARCO_28.md nesta branch. Commit de conclusão 46f60322f37f318f5f71b2e81f587eedb60cf4c2. Referência narrativa: PR #305, merge f8acaef65594f4696080d407512476dbe3ca4aab; conferir main antes de editar. Nenhuma reescrita ou merge realizado por esta auditoria.

## Fontes e precedência
1. Issue #256 e todos os comentários, priorizando decisões mais recentes do autor.
2. Issues #254, #257, #301, #302; PRs #299 e #305; docs/PLANO_ARCO_28.md.
3. Auditoria capítulo a capítulo e texto historias/cronicas-da-baluarte/28-a-ruptura.md.
Não apagar comentários históricos. Decisões antigas sobre liberação autorizada do Coringa e teto de capítulos foram superadas.

## Requisitos narrativos
- Coringa foge sem autorização; descoberta durante sua aparição pública no mesmo dia da crise da Cochlea. Anteiku, café de Batman, surpresa de Slayer e confirmação de JARVIS são âncoras. Conferir localização de Ayato. Tratar violência pelo impacto narrativo e consequências, sem detalhamento operacional.
- Sete antagonistas independentes: Coringa, Charada, Duas-Caras, Pinguim, Espantalho, Bane e Crocodilo. Diferenciar vozes, objetivos e consequências; CCG competente, progressivamente sobrecarregada por criminosos humanos, sem abandonar investigação ghoul.
- Batman independente, Arima parceiro por respeito mútuo, Bat-sinal como esperança. Preservar vulnerabilidade, recuperação, Hide e a sequência das sete noites. Identidade de Bruce e instalações da Baluarte permanecem secretas.
- Preservar Anteiku, Yoshimura, Hide, Eto, Ryoko, Quinx, Amon/Annette, autonomia de Kaneki, memórias intactas, futuro confronto Arima/Kaneki e Dragão. Sem beijo Touka/Kaneki antes do arco 29. Haise é identidade profissional voluntária.
- Acordo final: Arima oferece confidencialidade da identidade em troca de colaboração no treinamento dos Quinx; justificar autoridade e proteção condicionada à não agressão, sem chantagem. Preservar chave do Anteiku e crachá, quatro condições e vínculos familiares.
- Baluarte mantém identidade, hierarquia, humor, ciência com incerteza e consentimento, camuflagem apenas visual. Não transformar protagonistas locais em espectadores.

## Ordem proposta de trabalho
| Referência original | Tratamento |
|---|---|
| 1–30 | Preservar quase integralmente; conferir prenúncios e continuidade |
| 31–39 | Reconstruir premissa da fuga e descoberta |
| 40–55 | Reestruturar cronologia e consequências |
| 56–70 | Preservar cenas fortes, ajustar transições |
| 71–90 | Diferenciar antagonistas e desenvolver relações |
| 91–107 | Harmonizar consequências, resolução e custódia |
| 108–114 | Preservar encerramento, corrigir acordo |

A classificação acima é proposta editorial, não aprovação individual definitiva. Sem teto de capítulos ou preenchimento artificial.

## Coordenação Codex / Claude / ChatGPT
- Antes de editar, conferir branches e PRs abertas, registrar responsável e intervalo de capítulos na #256. Cada agente em branch própria; evitar edições simultâneas do mesmo trecho. ChatGPT/Codex pode consolidar auditoria e revisar; Claude pode executar reescrita conforme divisão confirmada pelo autor.
- Criar matriz de 114 capítulos com ação, dependências, IDs AUD e correspondência para nova numeração. Registrar capítulos novos e justificativas. Commit progressivo e PR draft; não fazer merge sem autorização. Não iniciar arco 29.
- Ao encerrar sessão, registrar branch, SHA, último capítulo concluído, próximo passo, testes de continuidade e bloqueios. Não pressupor comunicação direta entre agentes: GitHub é o ponto compartilhado.
- Atualizar manifesto, guia de leitura, avisos, README, plano e original consolidado quando a narrativa estiver estabilizada; conferir consistência antes de solicitar revisão.

## Integridade documental
IDs distintos mencionados no arquivo de auditoria: 328; IDs não encontrados: AUD-002, AUD-003, AUD-004, AUD-005, AUD-006, AUD-007, AUD-008, AUD-009, AUD-010, AUD-011, AUD-012, AUD-013, AUD-014, AUD-015, AUD-016, AUD-017, AUD-018, AUD-019, AUD-020, AUD-021, AUD-022, AUD-023, AUD-024, AUD-025, AUD-026, AUD-027, AUD-028, AUD-029, AUD-030, AUD-031, AUD-032, AUD-033, AUD-034, AUD-035, AUD-036, AUD-037, AUD-038, AUD-039, AUD-040, AUD-041, AUD-042, AUD-043, AUD-044, AUD-045, AUD-046, AUD-047, AUD-048, AUD-049, AUD-050, AUD-051, AUD-052, AUD-053, AUD-054, AUD-118, AUD-119, AUD-120, AUD-121, AUD-122, AUD-123, AUD-124, AUD-125, AUD-126, AUD-127, AUD-128, AUD-129, AUD-130, AUD-131, AUD-132, AUD-133, AUD-134, AUD-135, AUD-136, AUD-137, AUD-138, AUD-139, AUD-140, AUD-141, AUD-142, AUD-179, AUD-180, AUD-181, AUD-182, AUD-183, AUD-184, AUD-185, AUD-186, AUD-306, AUD-307, AUD-308, AUD-309, AUD-310, AUD-311, AUD-312, AUD-313, AUD-314, AUD-315. Menções não equivalem a registros completos; recuperar lacunas dos comentários e histórico, sem inventar avaliações. Leitura concluída não significa revisão documental concluída.
