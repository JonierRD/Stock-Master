import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { OnEvent } from '@nestjs/event-emitter';
import { Role } from '../common/enums/role.enum';
import { UsersService } from '../users/users.service';
import { STOCK_EVENTS, StockChangedEvent } from '../websocket/events';
import { MailService } from './mail.service';

/**
 * Listens for stock changes and dispatches low-stock email alerts via MailService.
 */
@Injectable()
export class LowStockMailListener {
  private readonly logger = new Logger(LowStockMailListener.name);
  private readonly umbral: number;
  private readonly extraRecipients: string[];

  constructor(
    private readonly mailService: MailService,
    private readonly usersService: UsersService,
    private readonly configService: ConfigService,
  ) {
    const threshold = this.configService.get<string>('STOCK_MIN_THRESHOLD');
    this.umbral =
      threshold === undefined || threshold.trim() === ''
        ? 10
        : Number(threshold);
    if (!Number.isFinite(this.umbral) || this.umbral < 0) {
      throw new Error('STOCK_MIN_THRESHOLD debe ser un número no negativo');
    }

    const extra = this.configService.get<string>('MAIL_ALERT_TO') ?? '';
    this.extraRecipients = extra
      .split(',')
      .map((item) => item.trim())
      .filter((item) => item.length > 0);
  }

  /**
   * Sends a low-stock alert email when product stock reaches or drops below threshold.
   */
  @OnEvent(STOCK_EVENTS.CHANGED, { async: true })
  async alCambiarStock(evento: StockChangedEvent): Promise<void> {
    if (evento.stock > this.umbral) {
      return;
    }

    try {
      const destinatarios = await this.obtenerDestinatarios();
      await this.mailService.sendLowStockAlert({
        productoId: evento.productoId,
        nombre: evento.nombre,
        stock: evento.stock,
        umbral: this.umbral,
        destinatarios,
      });
    } catch (error) {
      const detalle =
        error instanceof Error ? (error.stack ?? error.message) : String(error);
      this.logger.error(
        `Error procesando alerta por correo para producto #${evento.productoId}`,
        detalle,
      );
    }
  }

  private async obtenerDestinatarios(): Promise<string[]> {
    const usuarios = await this.usersService.findByRoles([
      Role.ADMIN,
      Role.BODEGUERO,
    ]);
    const correosUsuarios = usuarios
      .map((usuario) => usuario.email)
      .filter((email): email is string => Boolean(email && email.trim()));

    return [...correosUsuarios, ...this.extraRecipients];
  }
}
