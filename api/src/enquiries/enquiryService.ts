import { randomUUID } from 'node:crypto';
import type { Product } from '../domain/product.js';
import type { EmailMessage, EmailSender } from '../email/emailSender.js';
import type { CatalogueService } from '../catalogue/catalogueService.js';
import type { Logger } from '../logger.js';
import type { EnquiryInput } from './enquiry.js';

export interface EnquiryReceipt {
  reference: string;
}

/**
 * Submitting an enquiry = look up the product (so the email names what the
 * customer actually saw, and unknown ids are rejected) and email the sales
 * inbox. Nothing is stored: the inbox is the system of record for the MVP.
 */
export class EnquiryService {
  constructor(
    private readonly catalogue: CatalogueService,
    private readonly email: EmailSender,
    private readonly salesInbox: string,
    private readonly logger: Logger,
  ) {}

  async submit(input: EnquiryInput): Promise<EnquiryReceipt> {
    const product = await this.catalogue.getProduct(input.productId);
    const reference = randomUUID();
    await this.email.send(buildSalesEmail(this.salesInbox, reference, input, product));
    this.logger.info({ reference, productId: product.id }, 'Enquiry sent to sales inbox');
    return { reference };
  }
}

export function buildSalesEmail(
  to: string,
  reference: string,
  input: EnquiryInput,
  product: Product,
): EmailMessage {
  const oneLine = (value: string) => value.replace(/\s+/g, ' ').trim();
  const price = `${product.price.currency} ${product.price.amount.toFixed(2)}`;

  const rows: Array<[string, string]> = [
    ['Product', `${product.title} (id ${product.id})`],
    ['Price', price],
    ['Name', input.name],
    ['Email', input.email],
    ['Phone', input.phone ?? '-'],
    ['Message', input.message ?? '-'],
    ['Reference', reference],
  ];

  const text = [
    'New product enquiry',
    '',
    ...rows.map(([label, value]) => `${label}: ${value}`),
  ].join('\n');

  const html = `<h2>New product enquiry</h2>
<table cellpadding="6" style="border-collapse:collapse">
${rows
  .map(
    ([label, value]) =>
      `<tr><th align="left" valign="top">${escapeHtml(label)}</th><td style="white-space:pre-wrap">${escapeHtml(value)}</td></tr>`,
  )
  .join('\n')}
</table>`;

  return {
    to,
    replyTo: input.email,
    subject: oneLine(`Enquiry: ${product.title} - from ${input.name}`).slice(0, 200),
    text,
    html,
  };
}

export function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}
