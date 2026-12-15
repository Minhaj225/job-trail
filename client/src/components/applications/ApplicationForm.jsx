import { useState } from 'react';
import { Link } from 'react-router';
import { JOB_TYPES, STATUSES } from '../../utils/constants.js';
import getErrorMessage from '../../utils/getErrorMessage.js';
import Button from '../ui/Button.jsx';
import Input from '../ui/Input.jsx';
import Select from '../ui/Select.jsx';
import Textarea from '../ui/Textarea.jsx';

const NOTES_MAX = 1000;

/** Today as YYYY-MM-DD in the user's timezone (used as the max for the date input). */
function today() {
  return new Date().toLocaleDateString('en-CA');
}

function isHttpUrl(value) {
  try {
    return ['http:', 'https:'].includes(new URL(value).protocol);
  } catch {
    return false;
  }
}

/** Client-side checks that mirror the server's rules. */
function validate(values) {
  const errors = {};
  if (!values.company.trim()) errors.company = 'Company is required';
  if (!values.role.trim()) errors.role = 'Role is required';
  if (values.jobLink.trim() && !isHttpUrl(values.jobLink.trim())) {
    errors.jobLink = 'Job link must be a valid http(s) URL';
  }
  if (values.appliedDate > today()) errors.appliedDate = 'Applied date cannot be in the future';
  if (values.notes.length > NOTES_MAX)
    errors.notes = `Notes must be at most ${NOTES_MAX} characters`;
  return errors;
}

/** Builds the request body; empty optional fields are left out so the server applies defaults. */
function toPayload(values, isEdit) {
  const payload = {
    company: values.company.trim(),
    role: values.role.trim(),
    jobType: values.jobType,
    location: values.location.trim(),
    jobLink: values.jobLink.trim(),
    notes: values.notes,
  };
  if (values.appliedDate) payload.appliedDate = values.appliedDate;
  if (!isEdit) payload.status = values.status; // status is changed on its own endpoint afterwards
  return payload;
}

/**
 * Create / edit form. `onSubmit(payload)` does the saving (and the toast + navigation); this
 * component validates, blocks double submits and shows server errors next to their fields.
 */
export default function ApplicationForm({ initial, onSubmit, submitLabel, cancelTo }) {
  const isEdit = Boolean(initial);
  const [values, setValues] = useState({
    company: initial?.company ?? '',
    role: initial?.role ?? '',
    status: 'Applied',
    jobType: initial?.jobType ?? JOB_TYPES[0],
    location: initial?.location ?? '',
    jobLink: initial?.jobLink ?? '',
    appliedDate: initial?.appliedDate?.slice(0, 10) ?? '',
    notes: initial?.notes ?? '',
  });
  const [errors, setErrors] = useState({});
  const [formError, setFormError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  /** Props shared by every field: name, value, change handler, error. */
  const field = (name) => ({
    name,
    value: values[name],
    error: errors[name],
    onChange: (e) => setValues((v) => ({ ...v, [name]: e.target.value })),
  });

  const handleSubmit = async (e) => {
    e.preventDefault();
    const found = validate(values);
    setErrors(found);
    setFormError('');
    if (Object.keys(found).length) return;

    setSubmitting(true);
    try {
      await onSubmit(toPayload(values, isEdit));
    } catch (err) {
      const apiError = err.response?.data?.error;
      const fieldErrors = Object.fromEntries(
        (apiError?.details ?? []).filter((d) => d.field).map((d) => [d.field, d.message]),
      );
      setErrors(fieldErrors);
      if (!Object.keys(fieldErrors).length) setFormError(getErrorMessage(err));
      setSubmitting(false);
    }
  };

  return (
    <form
      onSubmit={handleSubmit}
      noValidate
      className="space-y-4 rounded-xl border border-slate-200 bg-white p-6 shadow-sm"
    >
      {formError && (
        <p role="alert" className="rounded-lg bg-rose-50 px-3 py-2 text-sm text-rose-700">
          {formError}
        </p>
      )}
      <div className="grid gap-4 md:grid-cols-2">
        <Input label="Company *" maxLength={100} {...field('company')} />
        <Input label="Role *" maxLength={100} {...field('role')} />
        {!isEdit && (
          <Select label="Status" {...field('status')}>
            {STATUSES.map((s) => (
              <option key={s}>{s}</option>
            ))}
          </Select>
        )}
        <Select label="Job type" {...field('jobType')}>
          {JOB_TYPES.map((t) => (
            <option key={t}>{t}</option>
          ))}
        </Select>
        <Input label="Location" maxLength={100} {...field('location')} />
        <Input label="Applied date" type="date" max={today()} {...field('appliedDate')} />
      </div>
      <Input label="Job link" type="url" placeholder="https://" {...field('jobLink')} />
      <Textarea
        label="Notes"
        maxLength={NOTES_MAX}
        helper={`${values.notes.length}/${NOTES_MAX}`}
        {...field('notes')}
      />
      <div className="flex justify-end gap-3">
        <Link
          to={cancelTo}
          className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-600"
        >
          Cancel
        </Link>
        <Button type="submit" loading={submitting}>
          {submitLabel}
        </Button>
      </div>
    </form>
  );
}
