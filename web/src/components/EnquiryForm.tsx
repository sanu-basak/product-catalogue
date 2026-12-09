import { useState, type FormEvent } from 'react';
import { api, ApiError } from '../api/client';
import type { EnquiryRequest } from '../api/types';

type Fields = Omit<EnquiryRequest, 'productId'>;
type FieldErrors = Partial<Record<keyof Fields, string>>;

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/** Quick client-side checks for fast feedback; the API remains the authority. */
function validate(fields: Fields): FieldErrors {
  const errors: FieldErrors = {};
  if (!fields.name.trim()) errors.name = 'Please enter your name';
  if (!EMAIL_PATTERN.test(fields.email.trim())) errors.email = 'Please enter a valid email address';
  if (fields.phone && !/^[+()\d\s-]*$/.test(fields.phone)) errors.phone = 'Please enter a valid phone number';
  return errors;
}

export function EnquiryForm({ productId, productTitle }: { productId: string; productTitle: string }) {
  const [fields, setFields] = useState<Fields>({ name: '', email: '', phone: '', message: '' });
  const [errors, setErrors] = useState<FieldErrors>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState(false);

  if (submitted) {
    return (
      <div className="enquiry enquiry--done" role="status">
        <h2>Thank you!</h2>
        <p>
          We&rsquo;ve received your enquiry about <strong>{productTitle}</strong>. Our sales team will be in
          touch at {fields.email.trim()} soon.
        </p>
      </div>
    );
  }

  const update = (name: keyof Fields) => (e: { target: { value: string } }) => {
    setFields((f) => ({ ...f, [name]: e.target.value }));
    setErrors((errs) => ({ ...errs, [name]: undefined }));
  };

  async function onSubmit(event: FormEvent) {
    event.preventDefault();
    const clientErrors = validate(fields);
    setErrors(clientErrors);
    setFormError(null);
    if (Object.keys(clientErrors).length > 0) return;

    setSubmitting(true);
    try {
      await api.submitEnquiry({ productId, ...fields });
      setSubmitted(true);
    } catch (error) {
      if (error instanceof ApiError && error.code === 'VALIDATION_ERROR') {
        setErrors(error.fields as FieldErrors);
      }
      setFormError(error instanceof ApiError ? error.message : 'Something went wrong. Please try again.');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <form className="enquiry" onSubmit={onSubmit} noValidate aria-labelledby="enquiry-heading">
      <h2 id="enquiry-heading">Enquire about this product</h2>
      <Field label="Name" name="name" required value={fields.name} error={errors.name} onChange={update('name')} autoComplete="name" />
      <Field label="Email" name="email" type="email" required value={fields.email} error={errors.email} onChange={update('email')} autoComplete="email" />
      <Field label="Phone (optional)" name="phone" type="tel" value={fields.phone ?? ''} error={errors.phone} onChange={update('phone')} autoComplete="tel" />
      <div className="field">
        <label htmlFor="enquiry-message">Message (optional)</label>
        <textarea id="enquiry-message" rows={4} maxLength={2000} value={fields.message} onChange={update('message')} />
      </div>
      {formError && (
        <p className="status status--error" role="alert">
          {formError}
        </p>
      )}
      <button type="submit" className="button" disabled={submitting}>
        {submitting ? 'Sending…' : 'Send enquiry'}
      </button>
    </form>
  );
}

interface FieldProps {
  label: string;
  name: keyof Fields;
  value: string;
  error?: string;
  type?: string;
  required?: boolean;
  autoComplete?: string;
  onChange: (e: { target: { value: string } }) => void;
}

function Field({ label, name, value, error, type = 'text', required, autoComplete, onChange }: FieldProps) {
  const id = `enquiry-${name}`;
  return (
    <div className="field">
      <label htmlFor={id}>{label}</label>
      <input
        id={id}
        name={name}
        type={type}
        value={value}
        required={required}
        autoComplete={autoComplete}
        aria-invalid={Boolean(error)}
        aria-describedby={error ? `${id}-error` : undefined}
        onChange={onChange}
      />
      {error && (
        <span id={`${id}-error`} className="field__error">
          {error}
        </span>
      )}
    </div>
  );
}
