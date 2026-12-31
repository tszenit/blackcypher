package cl.blackcypher.app;

import android.content.ContentValues;
import android.content.Context;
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
import android.webkit.WebBackForwardList;
import android.webkit.WebView;
import androidx.activity.OnBackPressedCallback;
import com.getcapacitor.BridgeActivity;
import java.io.File;
import java.io.FileOutputStream;
import java.io.IOException;
import java.io.OutputStream;

public class MainActivity extends BridgeActivity {
    // Sin esto el botón Atrás cierra la app. Dentro de un caso la página agrega un paso
    // con su misma dirección: volver a él muestra «¿Quieres cerrar el caso?».
    @Override
    protected void onCreate(Bundle state) {
        super.onCreate(state);
        if (state == null) enter(getIntent());
        getOnBackPressedDispatcher().addCallback(this, new OnBackPressedCallback(true) {
            @Override
            public void handleOnBackPressed() {
                WebView view = getBridge().getWebView();
                WebBackForwardList steps = view.copyBackForwardList();
                int at = steps.getCurrentIndex();
                android.util.Log.i("cl.blackcypher.app", "ATRAS at=" + at + " de " + steps.getSize() + " foco=" + hasWindowFocus());
                if (at > 0 && steps.getItemAtIndex(at - 1).getUrl().equals(view.getUrl())) {
                    // goBack() se salta los pasos agregados sin tocar la pantalla: el segundo
                    // Atrás seguido no haría nada. Pedido desde la página sí cuenta.
                    view.evaluateJavascript("history.back()", (r) -> android.util.Log.i("cl.blackcypher.app", "ATRAS js=" + r));
                    return;
                }
                setEnabled(false);
                getOnBackPressedDispatcher().onBackPressed();
                setEnabled(true);
            }
        });
    }

    @Override
    protected void onNewIntent(Intent intent) {
        super.onNewIntent(intent);
        enter(intent);
    }

    // Google termina en el navegador y vuelve aquí con un pase de un solo uso.
    private void enter(Intent intent) {
        Uri link = intent.getData();
        String server = getBridge().getServerUrl();
        if (link == null || server == null || !getPackageName().equals(link.getScheme())) return;
        String pass = link.getQueryParameter("clave");
        if (pass != null && pass.matches("[0-9a-f]+")) getBridge().getWebView().loadUrl(server + "/#google=" + pass);
    }

    // La vista web de Android no trae window.print(): src/print.ts llama a este puente.
    // Se agrega antes de cargar la página para que ya exista cuando la app arranque.
    @Override
    protected void load() {
        WebView view = findViewById(com.getcapacitor.android.R.id.webview);
        view.addJavascriptInterface(new Printer(view), "BlackCypherPrint");
        view.addJavascriptInterface(new Saver(), "BlackCypherFile");
        view.addJavascriptInterface(new Browser(), "BlackCypherBrowser");
        super.load();
    }

    private class Browser {
        @JavascriptInterface
        public void open(String url) {
            if (url.startsWith("https://")) startActivity(new Intent(Intent.ACTION_VIEW, Uri.parse(url)));
        }
    }

    // Tampoco descarga archivos creados por la página: src/print.ts los entrega por partes.
    private class Saver {
        private OutputStream out;

        @JavascriptInterface
        public boolean open(String name) {
            close();
            try {
                String safe = name.replaceAll("[^A-Za-z0-9._-]", "_");
                if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
                    ContentValues file = new ContentValues();
                    file.put(MediaStore.Downloads.DISPLAY_NAME, safe);
                    file.put(MediaStore.Downloads.MIME_TYPE, "application/octet-stream");
                    Uri place = getContentResolver().insert(MediaStore.Downloads.EXTERNAL_CONTENT_URI, file);
                    out = getContentResolver().openOutputStream(place);
                } else {
                    // Android 9 o anterior: carpeta propia de la app, sin pedir permisos.
                    out = new FileOutputStream(new File(getExternalFilesDir(Environment.DIRECTORY_DOWNLOADS), safe));
                }
                return out != null;
            } catch (Exception error) {
                return false;
            }
        }

        @JavascriptInterface
        public boolean write(String base64) {
            try {
                out.write(Base64.decode(base64, Base64.DEFAULT));
                return true;
            } catch (Exception error) {
                return false;
            }
        }

        @JavascriptInterface
        public void close() {
            try {
                if (out != null) out.close();
            } catch (IOException ignored) {
            }
            out = null;
        }
    }

    private class Printer {
        private final WebView view;

        Printer(WebView view) {
            this.view = view;
        }

        @JavascriptInterface
        public void print() {
            runOnUiThread(() -> {
                PrintManager manager = (PrintManager) getSystemService(Context.PRINT_SERVICE);
                manager.print("Black Cypher", view.createPrintDocumentAdapter("Black Cypher"),
                    new PrintAttributes.Builder().setMediaSize(PrintAttributes.MediaSize.ISO_A4).build());
            });
        }
    }
}
