require('ts-node').register({ transpileOnly: true });

const assert = require('assert');
const { MailService } = require('../src/mail/mail.service');
const { MovementType } = require('../src/common/enums/movement-type.enum');
const { MovementsService } = require('../src/movements/movements.service');

function createConfig(values) {
  return {
    get: (key) => values[key],
  };
}

const receipt = {
  movimientoId: 42,
  tipo: 'salida',
  productoId: 7,
  productoNombre: 'Cable <HDMI> & Adaptador',
  cantidad: 2,
  stockActual: 8,
  usuarioNombre: 'Norman Bravo',
  destinatario: 'norman@stockmaster.local',
  fecha: '2026-12-02T15:30:00.000Z',
};

async function runTests() {
  const unconfiguredMail = new MailService(createConfig({}));
  const skipped = await unconfiguredMail.sendMovementReceipt(receipt);
  assert.deepStrictEqual(skipped, {
    sent: false,
    reason: 'smtp_not_configured',
  });

  const configuredMail = new MailService(
    createConfig({
      MAIL_HOST: 'smtp.ejemplo.com',
      MAIL_PORT: '587',
      MAIL_SECURE: 'false',
      MAIL_FROM: 'StockMaster <receipts@stockmaster.local>',
      MAIL_MAX_RETRIES: '2',
    }),
  );

  let sentMessage = null;
  configuredMail.transporter = {
    sendMail: async (message) => {
      sentMessage = message;
      return { messageId: 'receipt-42' };
    },
  };

  const sent = await configuredMail.sendMovementReceipt(receipt);
  assert.strictEqual(sent.sent, true);
  assert.strictEqual(sent.messageId, 'receipt-42');
  assert.strictEqual(sentMessage.to, receipt.destinatario);
  assert.ok(sentMessage.subject.includes('Comprobante de salida'));
  assert.ok(sentMessage.subject.includes('Cable <HDMI> & Adaptador'));
  assert.ok(sentMessage.text.includes('Movimiento: #42'));
  assert.ok(sentMessage.text.includes('Stock resultante: 8'));
  assert.ok(sentMessage.text.includes('Registrado por: Norman Bravo'));
  assert.ok(
    sentMessage.html.includes('Cable &lt;HDMI&gt; &amp; Adaptador'),
  );
  assert.ok(!sentMessage.html.includes('<HDMI>'));

  let attempts = 0;
  configuredMail.transporter = {
    sendMail: async () => {
      attempts += 1;
      if (attempts === 1) {
        throw new Error('Fallo temporal SMTP');
      }
      return { messageId: 'receipt-retry-ok' };
    },
  };
  const retried = await configuredMail.sendMovementReceipt(receipt);
  assert.strictEqual(retried.sent, true);
  assert.strictEqual(attempts, 2);

  const missingRecipient = await configuredMail.sendMovementReceipt({
    ...receipt,
    destinatario: ' ',
  });
  assert.deepStrictEqual(missingRecipient, {
    sent: false,
    reason: 'no_recipients',
  });

  const producto = {
    id: 11,
    nombre: 'Monitor',
    stock: 5,
  };
  const movimientoFecha = new Date('2026-12-02T15:30:00.000Z');
  const manager = {
    findOne: async () => producto,
    save: async (entity) => entity,
    create: (_entity, values) => ({
      ...values,
      id: 55,
      fecha: movimientoFecha,
    }),
  };
  const comprobantes = [];
  const movementsService = new MovementsService(
    {},
    {
      transaction: async (callback) => callback(manager),
    },
    {
      emitMovementCreated: () => {},
      emitInventoryUpdated: () => {},
    },
    { emit: () => {} },
    {
      sendMovementReceipt: async (payload) => {
        comprobantes.push(payload);
        return { sent: true };
      },
    },
  );
  const usuario = {
    id: 3,
    nombre: 'Norman Bravo',
    email: 'norman@stockmaster.local',
  };

  const movimiento = await movementsService.create(
    { productoId: producto.id, cantidad: 3 },
    usuario,
    MovementType.ENTRADA,
  );
  assert.strictEqual(producto.stock, 8);
  assert.strictEqual(movimiento.id, 55);
  assert.strictEqual(comprobantes.length, 1);
  assert.deepStrictEqual(comprobantes[0], {
    movimientoId: 55,
    tipo: MovementType.ENTRADA,
    productoId: 11,
    productoNombre: 'Monitor',
    cantidad: 3,
    stockActual: 8,
    usuarioNombre: 'Norman Bravo',
    destinatario: 'norman@stockmaster.local',
    fecha: movimientoFecha,
  });

  console.log('Todas las pruebas de comprobantes por correo (RF-03) pasaron.');
}

runTests().catch((error) => {
  console.error('Error en pruebas RF-03:', error);
  process.exit(1);
});
