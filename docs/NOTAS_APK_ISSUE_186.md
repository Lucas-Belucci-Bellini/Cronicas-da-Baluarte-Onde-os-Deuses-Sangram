# Preparação do APK — issue #186

Estado: investigação inicial. A versão Android será integrada depois da revisão do site e dos arcos até o 25. Este documento não atesta build, instalação nem publicação.

Atualização do autor: a publicação do APK foi autorizada **depois** da reescrita de todos os capítulos do arco 26 e da conferência do resultado. A reescrita começou localmente pelos capítulos 6–7, mas os 90 capítulos ainda não estão concluídos. Não disparar o workflow nem marcar a issue como entregue antes disso. O pedido atual de lançamento definitivo substitui a exigência anterior de aprovação adicional para transformar o rascunho em release final; continuam necessárias a compilação, assinatura, validações e versão compatível.

## Arquitetura conferida

- Projeto Android nativo em Java/Gradle (`android/`), aplicativo `com.baluarte.biblioteca`.
- `MainActivity` abre o site publicado em uma WebView. Conteúdo novo da `main`, incluindo o Atlas, chega ao app pela publicação do site; os capítulos não são copiados para o APK.
- O site registra um service worker e oferece cache de textos. O APK contém uma página local para erro de conexão. A leitura offline e o carregamento do Atlas offline ainda precisam de teste real.
- A última release visível é `app-v1` / `1.1` (8 de dezembro de 2026). O Gradle usa `VERSAO_CODIGO` para `versionCode` e `versionName`; sem a variável, volta ao valor 1. Definir o próximo código acima do APK publicado antes de gerar artefatos.
- O workflow atual publica automaticamente uma release definitiva em push à `main` quando `android/**` muda. A issue pede rascunho e aprovação antes da publicação final; o fluxo precisa ser adaptado antes da integração de mudanças Android.

## Validações pendentes

1. Fechar o planejamento dos arcos 24–25, conferir os diagramas gerados e verificar navegação, busca, leitura e Atlas no site final.
2. Preparar a atualização Android em branch própria, preservando ID do app, assinatura e identidade visual. Conferir a compatibilidade do APK com a versão `app-v1`.
3. Executar typecheck, testes e build do site sem regravar arcos originais; depois compilar APK Android assinado se a assinatura estiver disponível. O projeto não usa AAB hoje.
4. Validar em emulador/dispositivo, incluindo atualização sobre a versão anterior e modo offline. No ambiente local atual, SDK Android e `adb` não foram encontrados; usar CI para compilar e registrar qualquer validação física ausente.
5. Gerar SHA-256, notas, PR e release em rascunho. Não publicar release definitiva antes da aprovação prevista na issue.

Segredos e arquivos de assinatura não devem entrar em logs, relatórios nem commits novos. Além da correção visual autorizada no arco 19, esta branch agora contém a reescrita inicial dos capítulos 6–7 do arco 26, também autorizada pelo autor. O restante da reescrita e a publicação estão pendentes.
