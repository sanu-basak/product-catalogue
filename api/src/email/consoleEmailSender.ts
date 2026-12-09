import type { Logger } from '../logger.js';
import type { EmailMessage, EmailSender } from './emailSender.js';

/** Development adapter: writes the email to the log instead of sending it. */
export class ConsoleEmailSender implements EmailSender {
  constructor(private readonly logger: Logger) {}

  async send(message: EmailMessage): Promise<void> {
    this.logger.info(
      { to: message.to, replyTo: message.replyTo, subject: message.subject, text: message.text },
      'Email (console transport - not actually sent)',
    );
  }
}
