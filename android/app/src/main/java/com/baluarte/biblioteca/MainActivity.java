package com.baluarte.biblioteca;

import android.app.Activity;
import android.app.AlertDialog;
import android.content.ActivityNotFoundException;
import android.content.Intent;
import android.net.Uri;
import android.os.Bundle;
import android.webkit.WebResourceError;
import android.webkit.WebResourceRequest;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;

import org.json.JSONObject;

import java.io.ByteArrayOutputStream;
import java.io.InputStream;
import java.net.HttpURLConnection;
import java.net.URL;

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

    private static final String HOST = Uri.parse(BuildConfig.SITE).getHost();
    private static final String APK = "https://github.com/" + BuildConfig.REPO + "/releases/latest/download/biblioteca-baluarte.apk";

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

        web.setWebViewClient(new WebViewClient() {
            @Override
            public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest req) {
                Uri u = req.getUrl();
                if ("file".equals(u.getScheme()) || HOST.equals(u.getHost())) return false;
                abrirFora(u);  // GitHub, Wikipédia, créditos das imagens: no navegador
                return true;
            }

            @Override
            public void onReceivedError(WebView view, WebResourceRequest req, WebResourceError erro) {
                if (req.isForMainFrame()) view.loadUrl("file:///android_asset/offline.html");
            }
        });
        web.setDownloadListener((url, ua, disp, tipo, tamanho) -> abrirFora(Uri.parse(url)));

        if (salvo != null) web.restoreState(salvo);
        else web.loadUrl(enderecoInicial(getIntent()));

        verificarVersaoNova();
    }

    /** Link do site aberto de fora (WhatsApp, navegador): vai direto para a página. */
    private String enderecoInicial(Intent i) {
        Uri u = i != null ? i.getData() : null;
        return u != null && HOST.equals(u.getHost()) ? u.toString() : BuildConfig.SITE;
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
