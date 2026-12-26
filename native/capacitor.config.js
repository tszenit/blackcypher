// Con BC_URL la app abre el servidor: precios, promociones y casos cambian sin actualizarla.
// Sin BC_URL queda la edición local, sin cuentas compartidas ni tienda.
const url = process.env.BC_URL;
module.exports = {
  appId: "cl.blackcypher.app",
  appName: "Black Cypher",
  webDir: "www",
  backgroundColor: "#0a0a0b",
  appendUserAgent: "BlackCypherApp",
  plugins: { SystemBars: { style: "DARK" } },
  ...(url && {
    server: {
      url,
      errorPath: "error.html",
      allowNavigation: ["webpay3g.transbank.cl", "webpay3gint.transbank.cl"],
    },
  }),
};
