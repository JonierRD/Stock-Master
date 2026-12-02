import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import * as nodemailer from 'nodemailer';
import type { Transporter } from 'nodemailer';

export interface LowStockAlertEmailPayload {
  productoId: number;
  nombre: string;
  stock: number;
  umbral: number;
  destinatarios: string[];
}

export interface SendMailResult {
  sent: boolean;
  reason?: string;
  messageId?: string;
}

/**
 * Encapsulates Nodemailer transport configuration and low-stock alert emails.
 */
@Injectable()
export class MailService {
  private readonly logger = new Logger(MailService.name);
  private readonly transporter: Transporter | null;
  private readonly from: string;
  private readonly maxRetries: number;

  constructor(private readonly configService: ConfigService) {
    this.from =
      this.configService.get<string>('MAIL_FROM')?.trim() ||
      'StockMaster <no-reply@stockmaster.local>';
    this.maxRetries = this.parsePositiveInt(
      this.configService.get<string>('MAIL_MAX_RETRIES'),
      3,
      'MAIL_MAX_RETRIES',
    );
    this.transporter = this.buildTransporter();
  }

  /**
   * Returns true when an SMTP transport is configured and ready to send.
   */
  isConfigured(): boolean {
    return this.transporter !== null;
  }

  /**
   * Sends a low-stock alert email to the given recipients with retry support.
   */
  async sendLowStockAlert(
    payload: LowStockAlertEmailPayload,
  ): Promise<SendMailResult> {
    const destinatarios = this.normalizeRecipients(payload.destinatarios);
    if (destinatarios.length === 0) {
      this.logger.warn(
        `Alerta de stock bajo omitida para producto #${payload.productoId}: sin destinatarios.`,
      );
      return { sent: false, reason: 'no_recipients' };
    }

    if (!this.transporter) {
      this.logger.warn(
        `Alerta de stock bajo omitida para producto #${payload.productoId} (${payload.nombre}): MAIL_HOST no configurado.`,
      );
      return { sent: false, reason: 'smtp_not_configured' };
    }

    const { subject, text, html } = this.buildLowStockMessage(payload);

    for (let intento = 1; intento <= this.maxRetries; intento += 1) {
      try {
        const info = await this.transporter.sendMail({
          from: this.from,
          to: destinatarios.join(', '),
          subject,
          text,
          html,
        });
        this.logger.log(
          `Correo de stock bajo enviado para producto #${payload.productoId} (${payload.nombre}) a ${destinatarios.length} destinatario(s).`,
        );
        return { sent: true, messageId: info.messageId };
      } catch (error) {
        const detalle = error instanceof Error ? error.message : String(error);
        if (intento < this.maxRetries) {
          this.logger.warn(
            `Error al enviar correo (intento ${intento}/${this.maxRetries}): ${detalle}`,
          );
          await this.sleep(300 * intento);
        } else {
          this.logger.error(
            `No se pudo enviar la alerta de stock bajo para producto #${payload.productoId} tras ${this.maxRetries} intento(s): ${detalle}`,
          );
          return { sent: false, reason: detalle };
        }
      }
    }

    return { sent: false, reason: 'unknown_error' };
  }

  private buildTransporter(): Transporter | null {
    const host = this.configService.get<string>('MAIL_HOST')?.trim();
    if (!host) {
      this.logger.warn(
        'Transporte SMTP no configurado (MAIL_HOST ausente). Las alertas de stock bajo por correo se omitiran.',
      );
      return null;
    }

    const port = this.parsePositiveInt(
      this.configService.get<string>('MAIL_PORT'),
      587,
      'MAIL_PORT',
    );
    const secure =
      this.configService.get<string>('MAIL_SECURE')?.trim().toLowerCase() ===
      'true';
    const user = this.configService.get<string>('MAIL_USER')?.trim();
    const pass =
      this.configService.get<string>('MAIL_PASSWORD')?.trim() ||
      this.configService.get<string>('MAIL_PASS')?.trim();

    return nodemailer.createTransport({
      host,
      port,
      secure,
      auth: user && pass ? { user, pass } : undefined,
    });
  }

  private buildLowStockMessage(payload: LowStockAlertEmailPayload): {
    subject: string;
    text: string;
    html: string;
  } {
    const fecha = new Date().toLocaleString('es-CO', {
      hour12: false,
    });
    const subject = `[StockMaster] Alerta de stock bajo: ${payload.nombre} (${payload.stock} unidades)`;

    const text = [
      'Alerta de Stock Bajo - StockMaster',
      '',
      `Producto ID: ${payload.productoId}`,
      `Producto: ${payload.nombre}`,
      `Stock actual: ${payload.stock}`,
      `Umbral minimo: ${payload.umbral}`,
      `Fecha: ${fecha}`,
      '',
      'Por favor revisar el inventario y gestionar la reposicion correspondiente.',
    ].join('\n');

    const nombreSeguro = this.escapeHtml(payload.nombre);
    const fechaSegura = this.escapeHtml(fecha);

    const html = `
      <div style="font-family: Arial, sans-serif; color: #1f2937; max-width: 560px; margin: 0 auto; border: 1px solid #e5e7eb; border-radius: 8px; overflow: hidden;">
        <div style="background-color: #b91c1c; color: #ffffff; padding: 16px 20px;">
          <h2 style="margin: 0; font-size: 18px;">Alerta de Stock Bajo - StockMaster</h2>
        </div>
        <div style="padding: 20px;">
          <p style="margin-top: 0;">Se ha detectado un producto con inventario igual o inferior al umbral configurado:</p>
          <table style="width: 100%; border-collapse: collapse; margin: 16px 0;">
            <tr>
              <td style="padding: 8px; border-bottom: 1px solid #e5e7eb; font-weight: bold;">ID Producto</td>
              <td style="padding: 8px; border-bottom: 1px solid #e5e7eb;">${payload.productoId}</td>
            </tr>
            <tr>
              <td style="padding: 8px; border-bottom: 1px solid #e5e7eb; font-weight: bold;">Nombre</td>
              <td style="padding: 8px; border-bottom: 1px solid #e5e7eb;">${nombreSeguro}</td>
            </tr>
            <tr>
              <td style="padding: 8px; border-bottom: 1px solid #e5e7eb; font-weight: bold;">Stock actual</td>
              <td style="padding: 8px; border-bottom: 1px solid #e5e7eb; color: #b91c1c; font-weight: bold;">${payload.stock}</td>
            </tr>
            <tr>
              <td style="padding: 8px; border-bottom: 1px solid #e5e7eb; font-weight: bold;">Umbral minimo</td>
              <td style="padding: 8px; border-bottom: 1px solid #e5e7eb;">${payload.umbral}</td>
            </tr>
            <tr>
              <td style="padding: 8px; font-weight: bold;">Fecha</td>
              <td style="padding: 8px;">${fechaSegura}</td>
            </tr>
          </table>
          <p style="margin-bottom: 0; color: #4b5563; font-size: 14px;">Por favor revisar el inventario y gestionar la reposicion correspondiente.</p>
        </div>
      </div>
    `.trim();

    return { subject, text, html };
  }

  private normalizeRecipients(recipients: string[]): string[] {
    const seen = new Set<string>();
    const result: string[] = [];

    for (const raw of recipients) {
      const email = raw.trim();
      const key = email.toLowerCase();
      if (email.length > 0 && !seen.has(key)) {
        seen.add(key);
        result.push(email);
      }
    }

    return result;
  }

  private parsePositiveInt(
    raw: string | undefined,
    fallback: number,
    name: string,
  ): number {
    if (raw === undefined || raw.trim() === '') {
      return fallback;
    }
    const parsed = Number(raw);
    if (!Number.isInteger(parsed) || parsed <= 0) {
      throw new Error(`${name} debe ser un entero positivo`);
    }
    return parsed;
  }

  private escapeHtml(value: string): string {
    return value
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  private sleep(ms: number): Promise<void> {
    return new Promise((resolve) => setTimeout(resolve, ms));
  }
}
