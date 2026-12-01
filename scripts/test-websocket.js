/**
 * Manual test client for StockMaster stock events.
 *
 * Usage:
 *   npm run test:ws -- <TOKEN_JWT> [ID_PRODUCTO]
 */
const { io } = require('socket.io-client');

const token = process.argv[2];
const productoId = Number(process.argv[3] || 1);
const url = process.env.WS_URL || 'http://localhost:3000';

if (!token) {
  console.error('Falta el token JWT del login.');
  console.error('Uso: npm run test:ws -- <TOKEN_JWT> [ID_PRODUCTO]');
  process.exit(1);
}

const socket = io(url, {
  auth: { token },
  transports: ['websocket', 'polling'],
});

socket.on('connect', () => {
  console.log('Conectado. Consultando stock del producto', productoId);
  socket.emit('stock:consultar', { productoId });
});

socket.on('stock:respuesta', (data) => {
  console.log('stock:respuesta ->', data);
});

socket.on('stock:bajo', (data) => {
  console.log('stock:bajo ->', data);
});

socket.on('error', (data) => {
  console.log('error ->', data);
});

socket.on('connect_error', (error) => {
  console.error('No se pudo conectar:', error.message);
});
