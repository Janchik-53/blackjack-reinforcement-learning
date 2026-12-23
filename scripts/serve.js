'use strict';

const http = require('node:http');
const {readFile} = require('node:fs/promises');
const path = require('node:path');

const files = new Map([
  ['/', 'index.html'], ['/index.html', 'index.html'], ['/style.css', 'style.css'],
  ...['game', 'agent', 'solver', 'ui'].map(name => ['/src/' + name + '.js', 'src/' + name + '.js'])
]);
const types = {'.html': 'text/html', '.css': 'text/css', '.js': 'text/javascript'};

const server = http.createServer(async (req, res) => {
  const file = files.get(req.url.split('?')[0]);
  if (!file) return res.writeHead(404).end();
  try {
    const data = await readFile(path.join(__dirname, '..', file));
    res.writeHead(200, {'Content-Type': types[path.extname(file)] + '; charset=utf-8'});
    res.end(data);
  } catch {
    res.writeHead(500).end('Could not load asset');
  }
});

server.listen(4173, '127.0.0.1', () => console.log('Open http://127.0.0.1:4173'));
