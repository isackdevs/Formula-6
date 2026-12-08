package dev.isackdevs.formula6;

import android.app.Activity;
import android.os.Bundle;
import android.net.Uri;
import android.view.View;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;

import java.io.FilterInputStream;
import java.io.IOException;
import java.io.InputStream;
import java.util.HashMap;
import java.util.Map;

/** Offline WebView shell: the actual game stays the React/Vite web application. */
public class MainActivity extends Activity {
    private static final String HOST = "appassets.androidplatform.net";
    private WebView webView;

    @Override public void onCreate(Bundle state) {
        super.onCreate(state);
        getWindow().getDecorView().setSystemUiVisibility(
            View.SYSTEM_UI_FLAG_FULLSCREEN | View.SYSTEM_UI_FLAG_HIDE_NAVIGATION | View.SYSTEM_UI_FLAG_IMMERSIVE_STICKY);
        webView = new WebView(this);
        webView.setBackgroundColor(0xff000000);
        webView.setOverScrollMode(View.OVER_SCROLL_NEVER);
        webView.setHapticFeedbackEnabled(false);
        // Prevent long-press text selection, blue handles, context menus and haptic feedback.
        webView.setOnLongClickListener(view -> true);
        webView.setLongClickable(false);
        WebSettings settings = webView.getSettings();
        settings.setJavaScriptEnabled(true);
        settings.setDomStorageEnabled(true);
        settings.setAllowFileAccess(false);
        settings.setAllowContentAccess(false);
        settings.setMediaPlaybackRequiresUserGesture(false);
        settings.setTextZoom(100);
        webView.setWebChromeClient(new WebChromeClient());
        webView.setWebViewClient(new WebViewClient() {
            @Override public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest request) {
                Uri url = request.getUrl();
                return !"https".equals(url.getScheme()) || !HOST.equals(url.getHost());
            }
            @Override public WebResourceResponse shouldInterceptRequest(WebView view, WebResourceRequest request) {
                Uri url = request.getUrl();
                if (!"https".equals(url.getScheme()) || !HOST.equals(url.getHost())) return rejected();
                return serveAsset(url, request);
            }
        });
        setContentView(webView);
        webView.loadUrl("https://" + HOST + "/index.html");
    }

    private WebResourceResponse rejected() {
        return new WebResourceResponse("text/plain", "UTF-8", 403, "Forbidden",
            new HashMap<>(), new java.io.ByteArrayInputStream(new byte[0]));
    }

    private WebResourceResponse serveAsset(Uri url, WebResourceRequest request) {
        String path = Uri.decode(url.getEncodedPath());
        if (path == null || path.isEmpty() || path.equals("/")) path = "/index.html";
        // No parent traversal, hidden paths or arbitrary host access.
        if (path.contains("..") || path.contains("\\") || !path.startsWith("/")) return rejected();
        path = path.substring(1);
        try {
            InputStream stream = getAssets().open(path, android.content.res.AssetManager.ACCESS_STREAMING);
            long size = stream.available();
            long first = 0, last = size - 1;
            String range = null;
            for (Map.Entry<String,String> header : request.getRequestHeaders().entrySet()) {
                if (header.getKey().equalsIgnoreCase("Range")) range = header.getValue();
            }
            boolean partial = false;
            if (range != null && range.matches("bytes=\\d+-\\d*")) {
                String[] parts = range.substring(6).split("-", -1);
                first = Long.parseLong(parts[0]);
                if (!parts[1].isEmpty()) last = Math.min(last, Long.parseLong(parts[1]));
                if (first >= size || last < first) { stream.close(); return rangeError(size); }
                partial = true;
            }
            long remainingSkip = first;
            while (remainingSkip > 0) {
                long skipped = stream.skip(remainingSkip);
                if (skipped <= 0) { stream.close(); return rangeError(size); }
                remainingSkip -= skipped;
            }
            long length = last - first + 1;
            InputStream limited = new FilterInputStream(stream) {
                long left = length;
                @Override public int read() throws IOException {
                    if (left <= 0) return -1;
                    int result = super.read();
                    if (result >= 0) left--;
                    return result;
                }
                @Override public int read(byte[] bytes, int offset, int count) throws IOException {
                    if (left <= 0) return -1;
                    int read = in.read(bytes, offset, (int)Math.min(count, left));
                    if (read > 0) left -= read;
                    return read;
                }
            };
            Map<String,String> headers = new HashMap<>();
            headers.put("Accept-Ranges", "bytes");
            headers.put("Content-Length", Long.toString(length));
            headers.put("Cache-Control", path.equals("version.json") || path.equals("index.html") ? "no-store" : "public, max-age=3600");
            if (partial) headers.put("Content-Range", "bytes " + first + "-" + last + "/" + size);
            String contentType = mime(path);
            String encoding = contentType.startsWith("text/") || contentType.contains("javascript") || contentType.contains("json") ? "UTF-8" : null;
            return new WebResourceResponse(contentType, encoding, partial ? 206 : 200,
                partial ? "Partial Content" : "OK", headers, limited);
        } catch (IOException | NumberFormatException error) {
            return new WebResourceResponse("text/plain", "UTF-8", 404, "Not Found",
                new HashMap<>(), new java.io.ByteArrayInputStream(new byte[0]));
        }
    }

    private WebResourceResponse rangeError(long size) {
        Map<String,String> headers = new HashMap<>();
        headers.put("Content-Range", "bytes */" + size);
        return new WebResourceResponse("text/plain", "UTF-8", 416, "Range Not Satisfiable",
            headers, new java.io.ByteArrayInputStream(new byte[0]));
    }

    private String mime(String path) {
        if (path.endsWith(".html")) return "text/html";
        if (path.endsWith(".js")) return "application/javascript";
        if (path.endsWith(".css")) return "text/css";
        if (path.endsWith(".json")) return "application/json";
        if (path.endsWith(".mp4")) return "video/mp4";
        if (path.endsWith(".mp3")) return "audio/mpeg";
        if (path.endsWith(".glb")) return "model/gltf-binary";
        if (path.endsWith(".png")) return "image/png";
        if (path.endsWith(".jpg") || path.endsWith(".jpeg")) return "image/jpeg";
        return "application/octet-stream";
    }

    @Override public void onBackPressed() {
        // Android back opens/closes the race pause menu, or closes a main-menu panel.
        webView.evaluateJavascript("(function(){var f=document.getElementById('raceframe');" +
            "if(f&&f.classList.contains('visible')){var b=f.contentWindow.document.getElementById('pauseButton');if(b)b.click();}" +
            "else window.dispatchEvent(new KeyboardEvent('keydown',{key:'Escape',bubbles:true}));})()", null);
    }

    @Override protected void onDestroy() {
        if (webView != null) { webView.loadUrl("about:blank"); webView.destroy(); webView = null; }
        super.onDestroy();
    }
}
