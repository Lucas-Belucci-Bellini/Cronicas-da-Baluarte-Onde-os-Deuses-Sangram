# Forja de Midgard

Menu para o Assassin's Creed Valhalla (PC, versão 1.8.0, um jogador) que roda em segundo plano, por cima do jogo. **Não precisa do Cheat Engine.**

![Tela do menu](programa/tela.png)

## Como usar

1. Faça um salvamento manual no jogo.
2. No Valhalla, em Opções, Tela, deixe o modo de janela em **Sem bordas**.
3. Abra `ForjaDeMidgard.exe`. O Windows pode avisar que o programa é desconhecido, porque ele não tem assinatura digital.
4. Carregue a campanha e clique em **Conectar**.
5. Aperte **Insert** para abrir e recolher o menu.

| Tecla | O que faz |
|---|---|
| Insert, ou Ctrl + Shift + M | Abre e recolhe o menu |
| Home | Mostra o minipainel |
| End | Pausa ou continua a fila |

Se aparecer "O Windows negou o acesso ao jogo", feche a Forja e abra como administrador.

## O que ela faz

- **Inventário e limpeza**: filtra por nome, tipo, origem, repetidos e itens do menu. "Marcar sobras" marca as cópias repetidas e deixa a de maior poder. Nada sai sem você revisar a lista, e dá para desfazer até viajar, recarregar ou fechar o jogo.
- **Duplicar**: cria mais uma cópia dos itens marcados. Vale para itens pagos que o próprio jogo colocou no seu inventário.
- **Adicionar itens**: itens do jogo base e do conteúdo gratuito.
- **Sumiram**: olha o inventário a cada 10 segundos e repõe sozinha os itens do jogo base e gratuitos que o menu adicionou e que sumiram. O item volta sem as melhorias.

Itens pagos que não estão no inventário aparecem só para consulta. Dinheiro, flechas, chaves, itens de missão e habilidades ficam protegidos da limpeza.

## Onde ficam os arquivos

Em `%LOCALAPPDATA%\ForjaDeMidgard`:

- `Copias`: cópia do save, feita antes da primeira mudança de cada sessão. Ficam as 10 mais recentes.
- `registro.csv`: o que o menu adicionou e limpou.
- `sumicos.csv`: tudo o que saiu do inventário entre duas leituras, com a hora.

## O que já foi testado

O programa foi testado no Wine contra um jogo de mentira (`programa/teste`) que imita as assinaturas e o inventário do Valhalla. **Ainda falta o teste no jogo de verdade.** Não se sabe ainda por que os itens somem nas viagens; o `sumicos.csv` existe para ajudar a descobrir.

## Para compilar

No Linux, com `g++-mingw-w64-x86-64` e o Dear ImGui: `EXTRA=-DNDEBUG IMGUI=/caminho/do/imgui ./programa/compilar.sh`

## Créditos

- **Raven Legacy 1.3.0** e a comunidade do **FearLess Cheat Engine**: leitura do inventário, envio de itens e catálogo.
- **Dear ImGui**, de Omar Cornut e colaboradores (licença MIT): interface.
