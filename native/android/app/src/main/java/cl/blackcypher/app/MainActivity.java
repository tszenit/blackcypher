package cl.blackcypher.app;

import android.content.Context;
import android.print.PrintAttributes;
import android.print.PrintManager;
import android.webkit.JavascriptInterface;
import android.webkit.WebView;
import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {
    // La vista web de Android no trae window.print(): src/print.ts llama a este puente.
    // Se agrega antes de cargar la página para que ya exista cuando la app arranque.
    @Override
    protected void load() {
        WebView view = findViewById(com.getcapacitor.android.R.id.webview);
        view.addJavascriptInterface(new Printer(view), "BlackCypherPrint");
        super.load();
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
