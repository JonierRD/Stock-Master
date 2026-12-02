require('ts-node').register({ transpileOnly: true });

const assert = require('assert');
const nodemailer = require('nodemailer');
const { Role } = require('../src/common/enums/role.enum');
const { LowStockMailListener } = require('../src/mail/low-stock-mail.listener');
const { MailService } = require('../src/mail/mail.service');

function createConfig(values) {
  return {
    get: (key) => values[key],
  };
}

async function runTests() {
  // 1. Graceful skip when MAIL_HOST is not configured
  const unconfiguredMail = new MailService(createConfig({}));
  assert.strictEqual(unconfiguredMail.isConfigured(), false);
  const skipped = await unconfiguredMail.sendLowStockAlert({
    productoId: 1,
    nombre: 'Teclado',
    stock: 4,
    umbral: 10,
    destinatarios: ['admin@stockmaster.local'],
  });
  assert.deepStrictEqual(skipped, {
    sent: false,
    reason: 'smtp_not_configured',
  });

  // 2. Real Nodemailer jsonTransport formatting, escaping, and recipient dedup
  const configuredMail = new MailService(
    createConfig({
      MAIL_HOST: 'smtp.ejemplo.com',
      MAIL_PORT: '587',
      MAIL_SECURE: 'false',
      MAIL_FROM: 'StockMaster <alerts@stockmaster.local>',
      MAIL_MAX_RETRIES: '2',
    }),
  );
  assert.strictEqual(configuredMail.isConfigured(), true);
  configuredMail.transporter = nodemailer.createTransport({
    jsonTransport: true,
  });

  const sentOk = await configuredMail.sendLowStockAlert({
    productoId: 7,
    nombre: 'Cable <HDMI> & Adaptador',
    stock: 2,
    umbral: 10,
    destinatarios: [
      'admin@stockmaster.local',
      'ADMIN@stockmaster.local',
      'bodega@stockmaster.local',
    ],
  });
  assert.strictEqual(sentOk.sent, true);

  let lastMessage = null;
  configuredMail.transporter = {
    sendMail: async (msg) => {
      lastMessage = msg;
      return { messageId: 'msg-123' };
    },
  };
  await configuredMail.sendLowStockAlert({
    productoId: 7,
    nombre: 'Cable <HDMI> & Adaptador',
    stock: 2,
    umbral: 10,
    destinatarios: [
      'admin@stockmaster.local',
      'ADMIN@stockmaster.local',
      'bodega@stockmaster.local',
    ],
  });
  assert.ok(lastMessage);
  assert.strictEqual(
    lastMessage.to,
    'admin@stockmaster.local, bodega@stockmaster.local',
  );
  assert.ok(
    String(lastMessage.subject).includes(
      'Alerta de stock bajo: Cable <HDMI> & Adaptador (2 unidades)',
    ),
  );
  assert.ok(
    String(lastMessage.html).includes('Cable &lt;HDMI&gt; &amp; Adaptador'),
  );

  // 3. Retry on transient error then succeed
  let attempts = 0;
  configuredMail.transporter = {
    sendMail: async () => {
      attempts += 1;
      if (attempts === 1) {
        throw new Error('Fallo temporal SMTP');
      }
      return { messageId: 'msg-retry-ok' };
    },
  };
  const retryResult = await configuredMail.sendLowStockAlert({
    productoId: 8,
    nombre: 'Mouse',
    stock: 1,
    umbral: 10,
    destinatarios: ['admin@stockmaster.local'],
  });
  assert.strictEqual(retryResult.sent, true);
  assert.strictEqual(attempts, 2);

  // 4. LowStockMailListener threshold and role recipient resolution
  const dispatched = [];
  const fakeMailService = {
    sendLowStockAlert: async (payload) => {
      dispatched.push(payload);
      return { sent: true };
    },
  };

  const fakeUsersService = {
    findByRoles: async (roles) => {
      assert.deepStrictEqual(roles, [Role.ADMIN, Role.BODEGUERO]);
      return [
        { email: 'admin@stockmaster.local', rol: Role.ADMIN },
        { email: 'bodeguero@stockmaster.local', rol: Role.BODEGUERO },
      ];
    },
  };

  const listener = new LowStockMailListener(
    fakeMailService,
    fakeUsersService,
    createConfig({
      STOCK_MIN_THRESHOLD: '10',
      MAIL_ALERT_TO: 'gerencia@stockmaster.local, admin@stockmaster.local',
    }),
  );

  await listener.alCambiarStock({
    productoId: 10,
    nombre: 'Monitor',
    stock: 11,
  });
  assert.strictEqual(dispatched.length, 0);

  await listener.alCambiarStock({
    productoId: 10,
    nombre: 'Monitor',
    stock: 10,
  });
  assert.strictEqual(dispatched.length, 1);
  assert.deepStrictEqual(dispatched[0], {
    productoId: 10,
    nombre: 'Monitor',
    stock: 10,
    umbral: 10,
    destinatarios: [
      'admin@stockmaster.local',
      'bodeguero@stockmaster.local',
      'gerencia@stockmaster.local',
      'admin@stockmaster.local',
    ],
  });

  // Listener stays resilient if UsersService fails
  const failingListener = new LowStockMailListener(
    fakeMailService,
    {
      findByRoles: async () => {
        throw new Error('DB desconectada');
      },
    },
    createConfig({ STOCK_MIN_THRESHOLD: '10' }),
  );
  await failingListener.alCambiarStock({
    productoId: 99,
    nombre: 'Teclado',
    stock: 0,
  });

  console.log(
    'Todas las pruebas de alerta de stock bajo (RF-04) pasaron correctamente.',
  );
}

runTests().catch((error) => {
  console.error('Error en pruebas RF-04:', error);
  process.exit(1);
});
