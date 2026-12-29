type Native = Window & {
  BlackCypherFile?: {
    open(name: string): boolean;
    write(base64: string): boolean;
    close(): void;
  };
  BlackCypherPrint?: { print(): void };
  BlackCypherBrowser?: { open(url: string): void };
  webkit?: {
    messageHandlers?: { blackcypherPrint?: { postMessage(v: string): void } };
  };
};
// Android y iPhone no imprimen desde una app web: se lo piden al sistema, que también guarda en PDF.
export function printPage() {
  const app = window as Native;
  const ios = app.webkit?.messageHandlers?.blackcypherPrint;
  if (app.BlackCypherPrint) app.BlackCypherPrint.print();
  else if (ios) ios.postMessage("");
  else window.print();
}
// Google no deja entrar dentro de una app: el ingreso se hace en el navegador del equipo.
// En iPhone no se ofrece, porque Apple exige sumar «Iniciar sesión con Apple».
export const canBrowse = !(window as Native).webkit?.messageHandlers
  ?.blackcypherPrint;
export function openBrowser(url: string) {
  const app = (window as Native).BlackCypherBrowser;
  if (app) app.open(url);
  else window.open(url);
}
// Android no descarga archivos creados por la página: se le entregan por partes.
export async function saveFile(name: string, blob: Blob) {
  const file = (window as Native).BlackCypherFile;
  if (!file) {
    const link = document.createElement("a");
    link.href = URL.createObjectURL(blob);
    link.download = name;
    link.click();
    setTimeout(() => URL.revokeObjectURL(link.href), 60000);
    return;
  }
  const failed = "No pudimos guardar el archivo. Revisa el espacio del equipo.";
  if (!file.open(name)) throw Error(failed);
  try {
    // Múltiplo de 3 para que cada parte en base64 se pueda unir a la siguiente.
    for (let i = 0; i < blob.size; i += 786432)
      if (!file.write((await dataUrl(blob.slice(i, i + 786432))).split(",")[1]))
        throw Error(failed);
  } finally {
    file.close();
  }
}
export function dataUrl(blob: Blob) {
  return new Promise<string>((ok, fail) => {
    const reader = new FileReader();
    reader.onload = () => ok(String(reader.result));
    reader.onerror = () => fail(reader.error);
    reader.readAsDataURL(blob);
  });
}
