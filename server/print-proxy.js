/*
  Simple proxy para impresión ZPL a impresoras de red (RAW 9100) vía TCP.
  Endpoint: POST /print { ip: string, port?: number = 9100, data: string }
*/
const express = require('express');
const cors = require('cors');
const net = require('net');

const app = express();
const PORT = process.env.PRINT_PROXY_PORT ? Number(process.env.PRINT_PROXY_PORT) : 3100;
const HOST = process.env.PRINT_PROXY_HOST || 'localhost';

app.use(cors());
app.use(express.json({ limit: '1mb' }));

function isValidIp(ip) {
  console.log('[print-proxy] Validando IP', ip);
  // Acepta IPv4 básica; para IPv6 ampliar según necesidad
  return /^\d{1,3}(?:\.\d{1,3}){3}$/.test(ip);
}

app.get('/', (req, res) => res.type('text/plain').send('print-proxy OK'));
app.get('/health', (req, res) => res.json({ ok: true }));
app.options('/print', (req, res) => {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
  res.sendStatus(204);
});

app.post('/print', async (req, res) => {
  console.log('[print-proxy] Petición de impresión', req?.body);
  try {
    console.log('[print-proxy] Petición de impresión', req.body);
    // Validar entrada
    const { ip, port = 9100, data } = req.body || {};
    if (!ip || !isValidIp(ip)) return res.status(400).json({ ok: false, error: 'IP inválida' });
    const p = Number(port);
    if (!p || p < 1 || p > 65535) return res.status(400).json({ ok: false, error: 'Puerto inválido' });
    if (!data || typeof data !== 'string' || data.length === 0) return res.status(400).json({ ok: false, error: 'Datos ZPL vacíos' });
    console.log(`[print-proxy] Enviando a ${ip}:${p}...`);
    const timeoutMs = 10000;
    const socket = new net.Socket();
    let settled = false;

    const done = (statusCode, payload) => {
      if (settled) return; settled = true;
      try { socket.destroy(); } catch {}
      try {
        res.status(statusCode).json(payload);
      } catch (e) {
        try { res.end(); } catch {}
      }
    };

    const timer = setTimeout(() => done(504, { ok: false, error: 'Timeout de conexión/envío' }), timeoutMs);

    socket.connect({ host: ip, port: p }, () => {
      socket.write(data, 'utf8', () => {
        socket.end();
      });
    });

    socket.on('close', () => {
      clearTimeout(timer);
      done(200, { ok: true });
    });

    socket.on('error', (err) => {
      clearTimeout(timer);
      const msg = err?.code === 'ECONNREFUSED' ? 'Conexión rechazada' : (err?.message || 'Fallo de socket');
      done(502, { ok: false, error: msg });
    });
  } catch (e) {
    res.status(500).json({ ok: false, error: 'Error inesperado' });
  }
});

app.listen(PORT, HOST, () => console.log(`[print-proxy] Escuchando en http://${HOST === '0.0.0.0' ? '0.0.0.0' : HOST}:${PORT}`));
