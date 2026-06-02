var fs = require('fs')
var path = require('path')
var http = require('http')

var CONFIG_DIR = path.join(
  process.env.HOME || process.env.USERPROFILE,
  '.config',
  'zz-env-switcher',
)
var CONFIG_FILE = path.join(CONFIG_DIR, 'config.json')

function readConfig() {
  try {
    return JSON.parse(fs.readFileSync(CONFIG_FILE, 'utf8'))
  } catch (e) {
    return null
  }
}

function ensureConfigDir() {
  if (!fs.existsSync(CONFIG_DIR)) {
    fs.mkdirSync(CONFIG_DIR, { recursive: true })
  }
}

exports.uiServer = function (server, options) {
  server.on('request', function (req, res) {
    var url = req.url || ''

    // GET /cgi-bin/config — read config
    if (req.method === 'GET' && url.indexOf('/cgi-bin/config') === 0) {
      var config = readConfig()
      if (!config) {
        res.writeHead(404, { 'Content-Type': 'application/json' })
        res.end(JSON.stringify({ error: 'Config not found', path: CONFIG_FILE }))
        return
      }
      res.writeHead(200, { 'Content-Type': 'application/json' })
      res.end(JSON.stringify(config))
      return
    }

    // POST /cgi-bin/config — write config
    if (req.method === 'POST' && url.indexOf('/cgi-bin/config') === 0) {
      var body = ''
      req.on('data', function (chunk) { body += chunk })
      req.on('end', function () {
        try {
          var config = JSON.parse(body)
          ensureConfigDir()
          fs.writeFileSync(CONFIG_FILE, JSON.stringify(config, null, 2), 'utf8')
          res.writeHead(200, { 'Content-Type': 'application/json' })
          res.end(JSON.stringify({ ok: true }))
        } catch (e) {
          res.writeHead(400, { 'Content-Type': 'application/json' })
          res.end(JSON.stringify({ error: e.message }))
        }
      })
      return
    }

    // Everything else — serve static files from public/
    var staticDir = path.join(options.value, 'public')
    var filePath = path.join(staticDir, url === '/' ? '/index.html' : url.split('?')[0])
    var ext = path.extname(filePath)
    var mimeTypes = {
      '.html': 'text/html',
      '.js': 'application/javascript',
      '.css': 'text/css',
      '.json': 'application/json',
      '.svg': 'image/svg+xml',
      '.png': 'image/png',
    }

    fs.readFile(filePath, function (err, data) {
      if (err) {
        // SPA fallback — serve index.html for client-side routes
        fs.readFile(path.join(staticDir, 'index.html'), function (err2, indexData) {
          if (err2) {
            res.writeHead(404)
            res.end('Not Found')
            return
          }
          res.writeHead(200, { 'Content-Type': 'text/html' })
          res.end(indexData)
        })
        return
      }
      res.writeHead(200, { 'Content-Type': mimeTypes[ext] || 'application/octet-stream' })
      res.end(data)
    })
  })
}
