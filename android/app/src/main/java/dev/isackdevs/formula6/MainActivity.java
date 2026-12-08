package dev.isackdevs.formula6;

import android.app.Activity;
import android.os.Bundle;
import android.net.Uri;
import android.view.View;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceRequest;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;

/** Thin WebView shell for the live Formula 6 website; game updates deploy on the web. */
public class MainActivity extends Activity {
    private static final String SITE = "https://formula-6.pages.dev/";
    private static final String HOST = "formula-6.pages.dev";
    private WebView webView;

    @Override public void onCreate(Bundle state) {
        super.onCreate(state);
        getWindow().getDecorView().setSystemUiVisibility(
            View.SYSTEM_UI_FLAG_FULLSCREEN | View.SYSTEM_UI_FLAG_HIDE_NAVIGATION | View.SYSTEM_UI_FLAG_IMMERSIVE_STICKY);
        webView = new WebView(this);
        webView.setBackgroundColor(0xff000000);
        webView.setOverScrollMode(View.OVER_SCROLL_NEVER);
        webView.setHapticFeedbackEnabled(false);
        // No long-press menus, text-selection handles, or haptic feedback in the app.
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
                // Main-frame navigation stays on the game website. Assets are fetched normally
                // over HTTPS, so a website deploy updates the app without rebuilding the APK.
                return !"https".equalsIgnoreCase(url.getScheme()) || !HOST.equalsIgnoreCase(url.getHost());
            }
        });
        setContentView(webView);
        // A fresh URL on each app launch prevents a cached HTML shell from concealing a deploy.
        // Hashed JS, media, and model URLs can still use the normal WebView cache.
        webView.loadUrl(SITE + "?launch=" + System.currentTimeMillis());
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
