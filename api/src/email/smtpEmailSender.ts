import nodemailer, { type Transporter } from 'nodemailer';
import { UpstreamError } from '../domain/errors.js';
import type { EmailMessage, EmailSender } from './emailSender.js';

export interface SmtpOptions {
  host: string;
  port: number;
  secure: boolean;
  user?: string;
  pass?: string;
  from: string;
}

/**
 * SMTP adapter. Locally it points at Mailpit (a fake inbox in Docker); in
 * production the same adapter works with Amazon SES SMTP, SendGrid, Postmark
 * etc. by changing environment variables only.
 */
export class SmtpEmailSender implements EmailSender {
  private readonly transporter: Transporter;

  constructor(private readonly options: SmtpOptions) {
    this.transporter = nodemailer.createTransport({
      host: options.host,
      port: options.port,
      secure: options.secure,
      auth: options.user ? { user: options.user, pass: options.pass } : undefined,
      connectionTimeout: 10_000,
    });
  }

  async send(message: EmailMessage): Promise<void> {
    try {
      await this.transporter.sendMail({ from: this.options.from, ...message });
    } catch (error) {
      throw new UpstreamError('Email provider failed to send the message', { cause: error });
    }
  }
}
