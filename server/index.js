const http = require('http');
const fs = require('fs');
const path = require('path');

const PORT = process.env.PORT || 3000;
const DATA_PATH = path.join(__dirname, '..', 'data', 'branches.json');
const HTML_PATH = path.join(__dirname, '..', 'public', 'index.html');

function sendJson(res, statusCode, payload) {
  res.writeHead(statusCode, {
    'Content-Type': 'application/json; charset=utf-8',
    'X-Content-Type-Options': 'nosniff'
  });
  res.end(JSON.stringify(payload, null, 2));
}

const server = http.createServer((req, res) => {
  const reqUrl = new URL(req.url, `http://127.0.0.1:${PORT}`);

  if (reqUrl.pathname === '/' || reqUrl.pathname === '/index.html') {
    fs.readFile(HTML_PATH, 'utf8', (err, content) => {
      if (err) {
        res.writeHead(500, { 'Content-Type': 'text/plain; charset=utf-8' });
        res.end('Internal Server Error');
        return;
      }
      res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
      res.end(content);
    });
    return;
  }

  if (reqUrl.pathname === '/api/v1/branches') {
    const city = (reqUrl.searchParams.get('city') || '').trim();
    const code = (reqUrl.searchParams.get('code') || '').trim();
    const q = (reqUrl.searchParams.get('q') || '').trim();
    const forceFail = reqUrl.searchParams.get('fail') === '1';
    const delayMs = Math.min(Math.max(Number(reqUrl.searchParams.get('delay') || 0), 0), 5000);

    setTimeout(() => {
      if (forceFail) {
        sendJson(res, 500, {
          status: 'error',
          code: 'BRANCH_SERVICE_UNAVAILABLE',
          message: '清單暫時無法取得，請稍後再試。'
        });
        return;
      }

      if (code && !/^[A-Za-z0-9-]{1,12}$/.test(code)) {
        sendJson(res, 400, {
          status: 'error',
          code: 'INVALID_BRANCH_CODE_FORMAT',
          message: '分行代碼格式不符，請檢查輸入內容。'
        });
        return;
      }

      fs.readFile(DATA_PATH, 'utf8', (err, raw) => {
        if (err) {
          sendJson(res, 500, {
            status: 'error',
            code: 'DATA_READ_ERROR',
            message: '清單暫時無法取得，請稍後再試。'
          });
          return;
        }

        const parsed = JSON.parse(raw);
        let rows = (parsed.data || []).filter((item) => item.is_active === true);

        if (city) {
          rows = rows.filter((item) => item.city === city);
        }
        if (code) {
          rows = rows.filter((item) => item.branch_code.toLowerCase() === code.toLowerCase());
        }
        if (q) {
          const ql = q.toLowerCase();
          rows = rows.filter(
            (item) =>
              item.branch_code.toLowerCase().includes(ql) ||
              item.branch_name.toLowerCase().includes(ql) ||
              item.city.toLowerCase().includes(ql) ||
              item.district.toLowerCase().includes(ql)
          );
        }

        sendJson(res, 200, {
          status: 'success',
          data: rows,
          total: rows.length
        });
      });
    }, delayMs);
    return;
  }

  res.writeHead(404, { 'Content-Type': 'application/json; charset=utf-8' });
  res.end(JSON.stringify({ status: 'error', code: 'NOT_FOUND', message: '找不到請求資源' }));
});

server.listen(PORT, '127.0.0.1', () => {
  console.log(`Branch Selector test server running at http://127.0.0.1:${PORT}`);
});
