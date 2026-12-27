// A second site for the iframe test: http://127.0.0.1:4388/ frames the cube from localhost,
// sandboxed as the portfolio's Lab does. Started by playwright.config.js.
import http from 'node:http';

const CUBE = process.env.CUBE_URL || 'http://localhost:4387/';
const page = `<!doctype html><meta charset="utf-8"><title>Lab</title>
<iframe id="f" src="${CUBE}#embed=1&theme=dark" style="width:1100px;height:850px;border:0"
  sandbox="allow-scripts allow-same-origin allow-popups allow-forms" allow="fullscreen; camera"></iframe>`;

http.createServer((req, res) => {
  res.writeHead(200, { 'content-type': 'text/html; charset=utf-8' });
  res.end(page);
}).listen(4388, '127.0.0.1');
