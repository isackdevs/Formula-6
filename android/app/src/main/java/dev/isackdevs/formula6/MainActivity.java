package dev.isackdevs.formula6;

import android.app.Activity;
import android.content.ActivityNotFoundException;
import android.content.Intent;
import android.os.Bundle;
import android.net.Uri;
import android.view.View;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceRequest;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.Toast;

/** Thin WebView shell for the live Formula 6 website; game updates deploy on the web. */
public class MainActivity extends Activity {
    private static final String SITE = "https://formula-6.pages.dev/";
    private static final String HOST = "formula-6.pages.dev";
    private static final String AUTH_HOST = "cbbcrajyxgnwtmsyoswy.supabase.co";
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
                if (!request.isForMainFrame()) return false;
                if ("https".equalsIgnoreCase(url.getScheme()) && HOST.equalsIgnoreCase(url.getHost())) return false;
                // Google refuses sign-in inside embedded WebViews. Open only the Supabase
                // authorization entry point in the user's real browser instead.
                if ("https".equalsIgnoreCase(url.getScheme()) && AUTH_HOST.equalsIgnoreCase(url.getHost())
                        && "/auth/v1/authorize".equals(url.getPath())) {
                    try { startActivity(new Intent(Intent.ACTION_VIEW, url)); }
                    catch (ActivityNotFoundException error) {
                        Toast.makeText(MainActivity.this, "Install a browser to sign in", Toast.LENGTH_LONG).show();
                    }
                }
                return true;
            }
        });
        setContentView(webView);
        // A fresh URL on each app launch prevents a cached HTML shell from concealing a deploy.
        // Hashed JS, media, and model URLs can still use the normal WebView cache.
        if (!loadAuthCallback(getIntent()))
            webView.loadUrl(SITE + "?launch=" + System.currentTimeMillis() + "&f6_android_app=1");
    }

    @Override protected void onNewIntent(Intent intent) {
        super.onNewIntent(intent);
        setIntent(intent);
        loadAuthCallback(intent);
    }

    private boolean loadAuthCallback(Intent intent) {
        Uri uri = intent == null ? null : intent.getData();
        if (uri == null || !"formula6".equals(uri.getScheme()) || !"auth".equals(uri.getHost())
                || !"/callback".equals(uri.getPath())) return false;
        // The app never exposes the sign-in tokens to a server of its own: it loads
        // the same website origin, where Supabase JS consumes the callback fragment.
        String fragment = uri.getEncodedFragment();
        if (fragment != null && fragment.startsWith("access_token=") && fragment.contains("refresh_token=")) {
            webView.loadUrl(SITE + "?f6_android_app=1#" + fragment);
        } else if (uri.getQueryParameter("code") != null) {
            webView.loadUrl(SITE + "?f6_android_app=1&code=" + Uri.encode(uri.getQueryParameter("code")));
        } else {
            Toast.makeText(this, "Google sign-in did not finish. Try again.", Toast.LENGTH_LONG).show();
            webView.loadUrl(SITE + "?f6_android_app=1");
        }
        return true;
    }

    @Override protected void onResume() {
        super.onResume();
        if (webView != null) webView.evaluateJavascript("window.dispatchEvent(new Event('f6-auth-return'))", null);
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
