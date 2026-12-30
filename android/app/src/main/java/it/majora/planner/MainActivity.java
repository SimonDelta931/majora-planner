package it.majora.planner;

import android.app.Activity;
import android.content.ContentValues;
import android.content.Intent;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.os.Environment;
import android.print.PrintAttributes;
import android.print.PrintManager;
import android.provider.MediaStore;
import android.util.Base64;
import android.webkit.JavascriptInterface;
import android.webkit.ValueCallback;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.FrameLayout;
import android.widget.Toast;
import java.io.ByteArrayInputStream;
import java.io.File;
import java.io.FileOutputStream;
import java.io.IOException;
import java.io.OutputStream;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.StandardCopyOption;
import java.util.Map;
import java.util.Set;

/** Il planner dentro una WebView: le pagine stanno nell'app, quindi funziona senza internet. */
public class MainActivity extends Activity {
    private static final String HOST = "app.majora.invalid";
    private static final Set<String> DB = Set.of("progetti", "preventivi", "catalogo", "impostazioni", "bozza", "collegamento", "coda", "casa");
    private static final Map<String, String> TYPES = Map.of(
            "html", "text/html", "js", "text/javascript", "css", "text/css", "webp", "image/webp", "png", "image/png",
            "jpg", "image/jpeg", "svg", "image/svg+xml", "woff2", "font/woff2", "json", "application/json");
    private WebView web;
    private ValueCallback<Uri[]> picking;
    private boolean printing;

    @Override
    protected void onCreate(Bundle state) {
        super.onCreate(state);
        web = new WebView(this);
        FrameLayout root = new FrameLayout(this);
        root.addView(web);
        // Android 15 disegna sotto le barre di sistema: lasciamo loro lo spazio
        root.setOnApplyWindowInsetsListener((v, i) -> {
            v.setPadding(i.getSystemWindowInsetLeft(), i.getSystemWindowInsetTop(), i.getSystemWindowInsetRight(), i.getSystemWindowInsetBottom());
            return i.consumeSystemWindowInsets();
        });
        setContentView(root);

        WebSettings s = web.getSettings();
        s.setJavaScriptEnabled(true);
        s.setDomStorageEnabled(true);
        s.setAllowFileAccess(false);
        s.setTextZoom(100);
        web.addJavascriptInterface(new Bridge(), "MjAndroid");
        web.setWebViewClient(new WebViewClient() {
            @Override
            public WebResourceResponse shouldInterceptRequest(WebView v, WebResourceRequest r) {
                Uri u = r.getUrl();
                return HOST.equals(u.getHost()) ? asset(u.getPath()) : null;
            }

            @Override
            public boolean shouldOverrideUrlLoading(WebView v, WebResourceRequest r) {
                if (HOST.equals(r.getUrl().getHost())) return false;
                external(r.getUrl()); // il ponte resta riservato alle pagine dell'app
                return true;
            }
        });
        web.setWebChromeClient(new WebChromeClient() {
            @Override
            public boolean onShowFileChooser(WebView v, ValueCallback<Uri[]> result, FileChooserParams p) {
                if (picking != null) picking.onReceiveValue(null);
                picking = result;
                Intent i = new Intent(Intent.ACTION_GET_CONTENT).addCategory(Intent.CATEGORY_OPENABLE).setType("*/*");
                startActivityForResult(i, 1);
                return true;
            }
        });
        web.loadUrl("https://" + HOST + "/index.html");
    }

    private WebResourceResponse asset(String path) {
        String name = path == null || path.equals("/") ? "index.html" : path.substring(1);
        String type = TYPES.getOrDefault(name.substring(name.lastIndexOf('.') + 1), "application/octet-stream");
        try {
            return new WebResourceResponse(type, "utf-8", getAssets().open("www/" + name));
        } catch (IOException e) {
            return new WebResourceResponse("text/plain", "utf-8", 404, "Not found", null, new ByteArrayInputStream(new byte[0]));
        }
    }

    private void external(Uri u) {
        String scheme = u.getScheme();
        if (!"https".equals(scheme) && !"http".equals(scheme) && !"tel".equals(scheme) && !"mailto".equals(scheme)) return;
        try { startActivity(new Intent(Intent.ACTION_VIEW, u)); } catch (Exception e) { toast("Nessuna app per aprire il collegamento"); }
    }

    private void toast(String text) {
        runOnUiThread(() -> Toast.makeText(this, text, Toast.LENGTH_LONG).show());
    }

    @Override
    protected void onActivityResult(int request, int result, Intent data) {
        if (request != 1 || picking == null) return;
        picking.onReceiveValue(WebChromeClient.FileChooserParams.parseResult(result, data));
        picking = null;
    }

    @Override
    public void onWindowFocusChanged(boolean focus) {
        super.onWindowFocusChanged(focus);
        if (focus && printing) { // chiusa la finestra di stampa
            printing = false;
            web.evaluateJavascript("window.dispatchEvent(new Event('afterprint'))", null);
        }
    }

    @Override
    public void onBackPressed() {
        web.evaluateJavascript("!!(window.mjBack && window.mjBack())", r -> { if (!"true".equals(r)) finish(); });
    }

    private final class Bridge {
        @JavascriptInterface
        public String read(String name) {
            if (!DB.contains(name)) return null;
            try {
                File f = new File(getFilesDir(), name + ".json");
                return f.exists() ? new String(Files.readAllBytes(f.toPath()), StandardCharsets.UTF_8) : null;
            } catch (IOException e) {
                return null;
            }
        }

        @JavascriptInterface
        public synchronized boolean write(String name, String json) {
            if (!DB.contains(name)) return false;
            try {
                File f = new File(getFilesDir(), name + ".json");
                File tmp = new File(getFilesDir(), name + ".tmp");
                Files.write(tmp.toPath(), json.getBytes(StandardCharsets.UTF_8));
                if (f.exists()) Files.copy(f.toPath(), new File(getFilesDir(), name + ".bak").toPath(), StandardCopyOption.REPLACE_EXISTING);
                Files.move(tmp.toPath(), f.toPath(), StandardCopyOption.REPLACE_EXISTING);
                return true;
            } catch (IOException e) {
                return false;
            }
        }

        @JavascriptInterface
        public void save(String name, String base64) {
            String safe = name.replaceAll("[^\\p{L}\\p{N} ._()-]", "_");
            byte[] data = Base64.decode(base64, Base64.DEFAULT);
            try {
                if (Build.VERSION.SDK_INT >= 29) {
                    ContentValues v = new ContentValues();
                    v.put(MediaStore.Downloads.DISPLAY_NAME, safe);
                    v.put(MediaStore.Downloads.RELATIVE_PATH, Environment.DIRECTORY_DOWNLOADS);
                    Uri u = getContentResolver().insert(MediaStore.Downloads.EXTERNAL_CONTENT_URI, v);
                    if (u == null) throw new IOException("file non creato");
                    try (OutputStream o = getContentResolver().openOutputStream(u)) { o.write(data); }
                    toast("Salvato in Download: " + safe);
                } else {
                    File f = new File(getExternalFilesDir(Environment.DIRECTORY_DOWNLOADS), safe);
                    try (OutputStream o = new FileOutputStream(f)) { o.write(data); }
                    toast("Salvato in " + f.getPath());
                }
            } catch (IOException e) {
                toast("Salvataggio non riuscito: " + e.getMessage());
            }
        }

        /** Apre il menu "Condividi" di Android con il file, per mandarlo a un progettista. */
        @JavascriptInterface
        public void share(String name, String base64, String type) {
            String safe = name.replaceAll("[^\\p{L}\\p{N} ._()-]", "_");
            if (Build.VERSION.SDK_INT < 29) { save(name, base64); return; }
            try {
                ContentValues v = new ContentValues();
                v.put(MediaStore.Downloads.DISPLAY_NAME, safe);
                v.put(MediaStore.Downloads.RELATIVE_PATH, Environment.DIRECTORY_DOWNLOADS);
                Uri u = getContentResolver().insert(MediaStore.Downloads.EXTERNAL_CONTENT_URI, v);
                if (u == null) throw new IOException("file non creato");
                try (OutputStream o = getContentResolver().openOutputStream(u)) { o.write(Base64.decode(base64, Base64.DEFAULT)); }
                Intent i = new Intent(Intent.ACTION_SEND).setType(type).putExtra(Intent.EXTRA_STREAM, u).addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION);
                i.setClipData(android.content.ClipData.newRawUri(safe, u));
                runOnUiThread(() -> startActivity(Intent.createChooser(i, "Invia il progetto")));
            } catch (IOException e) {
                toast("Invio non riuscito: " + e.getMessage());
            }
        }

        @JavascriptInterface
        public void open(String url) {
            runOnUiThread(() -> external(Uri.parse(url)));
        }

        @JavascriptInterface
        public void print() {
            runOnUiThread(() -> {
                PrintManager pm = (PrintManager) getSystemService(PRINT_SERVICE);
                printing = true;
                pm.print("Majora Planner", web.createPrintDocumentAdapter("Majora Planner"),
                        new PrintAttributes.Builder().setMediaSize(PrintAttributes.MediaSize.ISO_A4).build());
            });
        }
    }
}
