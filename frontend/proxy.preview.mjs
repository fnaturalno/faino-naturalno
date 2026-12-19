const publicApi = {
  target: 'https://faino-naturalno-production.up.railway.app',
  changeOrigin: true,
  configure(proxy) {
    proxy.on('proxyReq', (request) => {
      request.removeHeader('cookie');
      request.removeHeader('authorization');
    });
  },
  bypass(req) {
    if (req.method !== 'GET') return false;
  },
};

export default {
  '^/api/(products|categories|news)(/|[?]|$)': publicApi,
  '/uploads/**': publicApi,
};
