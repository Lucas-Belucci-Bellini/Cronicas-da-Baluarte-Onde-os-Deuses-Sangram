# Aplicativos e plataformas

| Opção | Estado e atualização |
| --- | --- |
| [Biblioteca web](https://cronicas-da-baluarte-onde-os-deuses.vercel.app/) | Publicada. Abre no navegador e oferece leitura offline para conteúdo baixado. |
| [PWA](https://cronicas-da-baluarte-onde-os-deuses.vercel.app/#/app) | Instalável pelo navegador compatível; usa o mesmo site e service worker. |
| [APK Android](https://github.com/Lucas-Belucci-Bellini/Cronicas-da-Baluarte-Onde-os-Deuses-Sangram/releases/latest/download/biblioteca-baluarte.apk) | Publicado nas Releases. O aplicativo usa WebView para abrir a biblioteca e consulta os dados atualizados; versões novas do aplicativo exigem outro APK. |

O APK não é a mesma instalação que o PWA. A [versão publicada](https://github.com/Lucas-Belucci-Bellini/Cronicas-da-Baluarte-Onde-os-Deuses-Sangram/releases/latest) pode ser conferida antes do download. O aplicativo Android consulta o site e rotas de dados do repositório; capítulos disponíveis offline dependem do que foi aberto ou baixado no leitor. Uma atualização dos textos não significa, por si só, que o binário Android mudou. Outras plataformas não são anunciadas como disponíveis aqui.

O código da aplicação fica em [`android/`](../android/) e o do leitor em [`site/`](../site/). Para instruções de compilação e integridade, consulte [Desenvolvimento](DESENVOLVIMENTO.md).
