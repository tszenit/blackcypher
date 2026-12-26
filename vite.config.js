// El panel se compila aparte para que la app pública no lo contenga.
export default ({mode}) => ({
  server: {fs:{deny:[".env",".env.*","*.{crt,pem}","**/.git/**","**/private/**","**/*.sqlite*","**/*.p12","**/*.jks"]}},
  ...(mode === "panel" && { base: "/panel/", publicDir: false }),
  build: {
    outDir: mode === "panel" ? "dist/panel" : "dist",
    rollupOptions: {
      input: mode === "panel" ? "panel.html" : "index.html",
      onwarn(warn, defaultHandler) {
        if (warn.code !== "MODULE_LEVEL_DIRECTIVE") defaultHandler(warn);
      },
    },
  },
});
