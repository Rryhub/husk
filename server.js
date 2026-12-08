const http = require('http');
const fs = require('fs');
const path = require('path');

const PORT = process.env.PORT || 3000;
const FILES = {
  '/': ['index.html', 'text/html; charset=utf-8'],
  '/index.html': ['index.html', 'text/html; charset=utf-8'],
  '/style.css': ['style.css', 'text/css; charset=utf-8'],
  '/app.js': ['app.js', 'application/javascript; charset=utf-8'],
};

function handler(req, res) {
  const url = (req.url || '/').split('?')[0];
  const headers = {
    'X-Content-Type-Options': 'nosniff',
    'Referrer-Policy': 'strict-origin-when-cross-origin',
    'X-Frame-Options': 'DENY',
  };
  if (url === '/health') {
    res.writeHead(200, { ...headers, 'Content-Type': 'application/json' });
    return res.end('{"status":"ok"}');
  }
  if (req.method !== 'GET' && req.method !== 'HEAD') {
    res.writeHead(405, headers);
    return res.end('Method not allowed');
  }
  // Unknown paths fall back to the app so refreshing any link still works
  const [file, type] = FILES[url] || FILES['/'];
  fs.readFile(path.join(__dirname, file), (err, data) => {
    if (err) {
      res.writeHead(500, headers);
      return res.end('Server error');
    }
    res.writeHead(200, { ...headers, 'Content-Type': type, 'Cache-Control': file === 'index.html' ? 'no-cache' : 'public, max-age=300' });
    res.end(req.method === 'HEAD' ? undefined : data);
  });
}

if (require.main === module) {
  http.createServer(handler).listen(PORT, '0.0.0.0', () => console.log('Husk running on port ' + PORT));
}

module.exports = handler;
