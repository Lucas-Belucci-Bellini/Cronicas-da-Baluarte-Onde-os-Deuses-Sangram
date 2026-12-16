package com.baluarte.biblioteca;

import android.app.Activity;
import android.app.AlertDialog;
import android.content.ActivityNotFoundException;
import android.content.Intent;
import android.net.Uri;
import android.os.Bundle;
import android.os.Build;
import android.webkit.WebResourceError;
import android.webkit.WebResourceResponse;
import android.webkit.WebResourceRequest;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.webkit.ServiceWorkerClient;
import android.webkit.ServiceWorkerController;

import org.json.JSONObject;

import java.io.ByteArrayOutputStream;
import java.io.InputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.io.ByteArrayInputStream;
import java.nio.charset.StandardCharsets;
import java.util.HashMap;
import java.util.Map;

/**
 * Biblioteca Baluarte para Android.
 *
 * O app abre o site publicado (BuildConfig.SITE), então todo capítulo novo que entra na
 * main aparece aqui assim que a Vercel publica, sem precisar instalar nada. O service worker
 * do site guarda o que já foi lido para ler sem internet.
 *
 * Quando o próprio app muda (pasta android/), o GitHub Actions monta um APK novo e o app
 * avisa na abertura, com o link para baixar.
 */
public class MainActivity extends Activity {

    private static final String LOCAL = "https://biblioteca.baluarte.local/";
    private static final String HOST = Uri.parse(LOCAL).getHost();
    private static final String APK = "https://github.com/" + BuildConfig.REPO + "/releases/latest/download/biblioteca-baluarte.apk";

    // Leitor opcional do Arco 26, nunca a tela inicial.
    // Não depende da janela de publicação da Vercel.
    private static final String LEITOR = "https://baluarte.local/arco26";
    private static final String RAW = "https://raw.githubusercontent.com/" + BuildConfig.REPO + "/main/historias/cronicas-da-baluarte/26-o-outro-lado.md";
    private static final String GITHUB_MAIN = "https://raw.githubusercontent.com/" + BuildConfig.REPO + "/main";
    private static final String GITHUB_DADOS = "https://raw.githubusercontent.com/" + BuildConfig.REPO + "/app-data/site/public";
    private WebView web;

    @Override
    protected void onCreate(Bundle salvo) {
        super.onCreate(salvo);
        web = new WebView(this);
        web.setBackgroundColor(0xff0f1115);
        setContentView(web);

        WebSettings s = web.getSettings();
        s.setJavaScriptEnabled(true);
        s.setDomStorageEnabled(true);
        s.setDatabaseEnabled(true);
        s.setLoadWithOverviewMode(true);
        s.setUseWideViewPort(true);
        s.setUserAgentString(s.getUserAgentString() + " BibliotecaBaluarteApp/" + BuildConfig.VERSION_NAME);

        // Os Service Workers do site tambem recebem os dados atuais, nao apenas a cache da Vercel.
        if (Build.VERSION.SDK_INT >= 24) {
            ServiceWorkerController.getInstance().setServiceWorkerClient(new ServiceWorkerClient() {
                @Override
                public WebResourceResponse shouldInterceptRequest(WebResourceRequest request) {
                    return respostaLocal(request.getUrl());
                }
            });
        }

        web.setWebViewClient(new WebViewClient() {
            @Override
            public WebResourceResponse shouldInterceptRequest(WebView view, WebResourceRequest req) {
                Uri uri = req.getUrl();
                WebResourceResponse atualizado = respostaLocal(uri);
                if (atualizado != null) return atualizado;
                if ("baluarte.local".equals(uri.getHost()) && "/arco26".equals(uri.getPath())) {
                    return paginaLeitor();
                }
                return super.shouldInterceptRequest(view, req);
            }
            @Override
            public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest req) {
                Uri u = req.getUrl();
                if ("file".equals(u.getScheme()) || HOST.equals(u.getHost()) || "baluarte.local".equals(u.getHost())) return false;
                abrirFora(u);  // GitHub, Wikipédia, créditos das imagens: no navegador
                return true;
            }

            @Override
            public void onReceivedError(WebView view, WebResourceRequest req, WebResourceError erro) {
                if (req.isForMainFrame()) view.loadUrl("file:///android_asset/offline.html");
            }
        });
        web.setDownloadListener((url, ua, disp, tipo, tamanho) -> abrirFora(Uri.parse(url)));

        // Sempre inicia pela biblioteca; nao restaura a pagina simplificada da v2.
        web.loadUrl(enderecoInicial(getIntent()));

        verificarVersaoNova();
    }

    /** Abre a biblioteca completa por padrao; links externos do site mantem seu destino. */
    private String enderecoInicial(Intent i) {
        Uri u = i != null ? i.getData() : null;
        if (u != null && (HOST.equals(u.getHost()) || Uri.parse(BuildConfig.SITE).getHost().equals(u.getHost()))) return LOCAL + (u.getEncodedFragment() == null ? "" : "#" + u.getEncodedFragment());
        return LOCAL;
    }

    @Override
    protected void onNewIntent(Intent i) {
        super.onNewIntent(i);
        if (i.getData() != null) web.loadUrl(enderecoInicial(i));
    }

    @Override
    protected void onSaveInstanceState(Bundle estado) {
        super.onSaveInstanceState(estado);
        web.saveState(estado);
    }

    @Override
    @SuppressWarnings("deprecation")
    public void onBackPressed() {
        if (web.canGoBack()) web.goBack();
        else super.onBackPressed();
    }

    private void abrirFora(Uri u) {
        try {
            startActivity(new Intent(Intent.ACTION_VIEW, u));
        } catch (ActivityNotFoundException e) {
            // nenhum app para abrir: fica onde está
        }
    }

    /**
     * O site da Vercel fornece apenas a interface visual. As partes Markdown são
     * buscadas da main; os índices regenerados pelo GitHub Actions vêm de app-data.
     * Para arquivos indisponíveis, devolve null e preserva a versão do site.
     */
    private WebResourceResponse respostaLocal(Uri uri) {
        if (!"https".equals(uri.getScheme()) || !HOST.equals(uri.getHost())) return null;
        String path = uri.getPath();
        if (path == null || path.equals("/")) path = "/index.html";
        if (path.contains("..") || path.contains("\\")) return new WebResourceResponse("text/plain", "UTF-8", 403, "Forbidden", new HashMap<>(), new ByteArrayInputStream(new byte[0]));
        WebResourceResponse live = respostaGitHub(uri);
        if (live != null) return live;
        String mime = "application/octet-stream";
        if (path.endsWith(".html")) mime = "text/html";
        else if (path.endsWith(".js")) mime = "application/javascript";
        else if (path.endsWith(".css")) mime = "text/css";
        else if (path.endsWith(".json") || path.endsWith(".webmanifest")) mime = "application/json";
        else if (path.endsWith(".md")) mime = "text/markdown";
        else if (path.endsWith(".wasm")) mime = "application/wasm";
        else if (path.endsWith(".svg")) mime = "image/svg+xml";
        else if (path.endsWith(".png")) mime = "image/png";
        else if (path.endsWith(".webp")) mime = "image/webp";
        else if (path.endsWith(".jpg") || path.endsWith(".jpeg")) mime = "image/jpeg";
        else if (path.endsWith(".gif")) mime = "image/gif";
        try {
            return new WebResourceResponse(mime, "UTF-8", getAssets().open("biblioteca" + path));
        } catch (Exception e) {
            return new WebResourceResponse("text/plain", "UTF-8", 404, "Not Found", new HashMap<>(), new ByteArrayInputStream(new byte[0]));
        }
    }

    private WebResourceResponse respostaGitHub(Uri pedido) {
        if (!"https".equals(pedido.getScheme()) || !HOST.equals(pedido.getHost())) return null;
        String caminho = pedido.getEncodedPath();
        if (caminho == null) return null;
        String origem;
        String tipo;
        if (caminho.startsWith("/historias/") && caminho.endsWith(".md")
                && !caminho.contains("..") && !caminho.contains("%2e")) {
            origem = GITHUB_MAIN + caminho;
            tipo = "text/markdown";
        } else if (caminho.startsWith("/dados/") && caminho.endsWith(".json")
                && !caminho.contains("..") && !caminho.contains("%2e")) {
            String nome = caminho.substring("/dados/".length());
            if (!nome.equals("catalogo.json") && !nome.equals("atlas.json")
                    && !nome.equals("estatisticas.json") && !nome.equals("garagem.json")
                    && !nome.equals("arsenal.json") && !nome.equals("fotos-personagens.json")) return null;
            origem = GITHUB_DADOS + caminho;
            tipo = "application/json";
        } else {
            return null;
        }
        try {
            HttpURLConnection c = (HttpURLConnection) new URL(origem).openConnection();
            c.setConnectTimeout(9000);
            c.setReadTimeout(25000);
            c.setRequestProperty("Accept", tipo);
            c.setRequestProperty("Cache-Control", "no-cache");
            if (c.getResponseCode() != 200) {
                c.disconnect();
                return null;
            }
            WebResourceResponse resposta = new WebResourceResponse(tipo, "UTF-8", c.getInputStream());
            Map<String, String> cabecalhos = new HashMap<>();
            cabecalhos.put("Cache-Control", "no-store");
            cabecalhos.put("Access-Control-Allow-Origin", "*");
            resposta.setResponseHeaders(cabecalhos);
            return resposta;
        } catch (Exception e) {
            // Sem conexao com GitHub: permitir que o proprio site tente a copia guardada.
            return null;
        }
    }

    /**
     * Leitor dedicado ao arco em revisão: Markdown público baixado diretamente da main.
     * O conteúdo é renderizado como texto simples (sem executar HTML do repositório).
     */
    private WebResourceResponse paginaLeitor() {
        String html = "<!doctype html><html lang='pt-BR'><head><meta charset='utf-8'>" +
            "<meta name='viewport' content='width=device-width,initial-scale=1'>" +
            "<style>body{margin:0;padding:18px;background:#101319;color:#ede7df;font:16px/1.65 system-ui}" +
            "h1{font-size:1.6rem;color:#edca79}header{margin:0 0 18px}select,button{background:#242a36;color:#fff;border:1px solid #666;border-radius:8px;padding:10px;font:inherit}" +
            "pre{white-space:pre-wrap;overflow-wrap:anywhere;font:inherit}a{color:#edca79}#status{color:#bcb8b2}</style></head><body>" +
            "<header><h1>O Outro Lado — Arco 26</h1><p>Leitura direta da versao mais recente publicada no GitHub.</p>" +
            "<p><select id='cap'><option>Carregando capitulos...</option></select> <button id='recarregar'>Atualizar</button></p>" +
            "<p id='status'>Carregando...</p><a href='" + BuildConfig.SITE + "'>Abrir biblioteca completa</a></header>" +
            "<article id='texto'></article>" +
            "<script>const RAW='" + RAW + "';let capitulos=[];const sel=document.getElementById('cap');" +
            "const tx=document.getElementById('texto'),status=document.getElementById('status');" +
            "function render(i){let c=capitulos[i];if(!c)return;tx.textContent='';let pre=document.createElement('pre');" +
            "pre.textContent=c;tx.appendChild(pre);window.scrollTo(0,0);}" +
            "function carregar(){status.textContent='Buscando no GitHub...';fetch(RAW+'?v='+Date.now(),{cache:'no-store'})" +
            ".then(r=>{if(!r.ok)throw Error('HTTP '+r.status);return r.text()}).then(t=>{" +
            "let h=[...t.matchAll(/^## Capítulo (\\d+) — (.*)$/gm)];capitulos=h.map((m,i)=>t.slice(m.index,h[i+1]?.index||t.length));" +
            "sel.replaceChildren();h.forEach((m,i)=>{let o=document.createElement('option');o.value=i;o.textContent=m[1]+' — '+m[2];sel.appendChild(o)});" +
            "status.textContent=capitulos.length+' capitulos recebidos diretamente do GitHub.';render(0)})" +
            ".catch(e=>status.textContent='Falha ao carregar: '+e.message+'. Verifique a conexao.');}" +
            "sel.onchange=()=>render(Number(sel.value));document.getElementById('recarregar').onclick=carregar;carregar();</script></body></html>";
        return new WebResourceResponse("text/html", "UTF-8",
            new ByteArrayInputStream(html.getBytes(StandardCharsets.UTF_8)));
    }

    /** Pergunta ao GitHub qual é o APK mais novo (tag app-v<número>) e avisa se for mais novo que este. */
    private void verificarVersaoNova() {
        new Thread(() -> {
            try {
                HttpURLConnection c = (HttpURLConnection) new URL("https://api.github.com/repos/" + BuildConfig.REPO + "/releases/latest").openConnection();
                c.setConnectTimeout(8000);
                c.setReadTimeout(8000);
                c.setRequestProperty("Accept", "application/vnd.github+json");
                if (c.getResponseCode() != 200) return;
                InputStream in = c.getInputStream();
                ByteArrayOutputStream out = new ByteArrayOutputStream();
                byte[] buf = new byte[8192];
                for (int n; (n = in.read(buf)) > 0; ) out.write(buf, 0, n);
                String tag = new JSONObject(out.toString("UTF-8")).optString("tag_name", "");
                if (!tag.startsWith("app-v")) return;
                int nova = Integer.parseInt(tag.substring(5));
                if (nova > BuildConfig.VERSION_CODE) runOnUiThread(() -> avisar(nova));
            } catch (Exception e) {
                // sem internet ou GitHub fora do ar: tenta de novo na próxima abertura
            }
        }).start();
    }

    private void avisar(int nova) {
        if (isFinishing()) return;
        new AlertDialog.Builder(this)
                .setTitle("App novo disponível")
                .setMessage("Saiu a versão 1." + nova + " do app da Baluarte (você tem a " + BuildConfig.VERSION_NAME + "). "
                        + "Os capítulos já se atualizam sozinhos; isto é só para o app em si.")
                .setPositiveButton("Baixar", (d, w) -> abrirFora(Uri.parse(APK)))
                .setNegativeButton("Agora não", null)
                .show();
    }
}
