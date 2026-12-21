const { createProxyMiddleware } = require('http-proxy-middleware');

// Development only: `npm start` forwards same-origin /api/* requests to the
// backend, so the browser never makes a cross-origin call. Point PROXY_TARGET
// at another backend if yours is not on the default local uvicorn address.
const DEFAULT_TARGET = 'http://localhost:8000';

module.exports = function setupProxy(app) {
  const target = process.env.PROXY_TARGET || DEFAULT_TARGET;
  app.use(
    '/api',
    createProxyMiddleware({
      target,
      changeOrigin: true,
      pathRewrite: { '^/api': '' },
      secure: true,
    })
  );
};
