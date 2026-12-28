type Native = Window & {
  BlackCypherPrint?: { print(): void };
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
