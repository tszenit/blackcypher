export default {
  server: {fs:{deny:[".env",".env.*","*.{crt,pem}","**/.git/**","**/private/**","**/*.sqlite*","**/*.p12","**/*.jks"]}},
  build: {
    rollupOptions: {
      onwarn(warn, defaultHandler) {
        if (warn.code !== "MODULE_LEVEL_DIRECTIVE") defaultHandler(warn);
      },
    },
  },
};
