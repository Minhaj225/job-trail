import { useState } from 'react';
import { Link } from 'react-router';
import { Eye, EyeOff } from 'lucide-react';
import { useAuth } from '../context/AuthContext.jsx';
import getErrorMessage from '../utils/getErrorMessage.js';
import Button from '../components/ui/Button.jsx';
import Input from '../components/ui/Input.jsx';

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/** Mirrors the server's register rules (name 2-50, password 8-72 with a letter and a number). */
function validate({ name, email, password }) {
  const errors = {};
  const trimmed = name.trim();
  if (trimmed.length < 2 || trimmed.length > 50) errors.name = 'Name must be 2-50 characters';
  if (!EMAIL_PATTERN.test(email.trim())) errors.email = 'Enter a valid email address';
  if (password.length < 8 || password.length > 72) {
    errors.password = 'Password must be 8-72 characters';
  } else if (!/[A-Za-z]/.test(password) || !/[0-9]/.test(password)) {
    errors.password = 'Password must include a letter and a number';
  }
  return errors;
}

/** Account creation. On success PublicOnlyRoute redirects to `state.from` or `/`. */
export default function RegisterPage() {
  const { register } = useAuth();
  const [form, setForm] = useState({ name: '', email: '', password: '' });
  const [errors, setErrors] = useState({});
  const [formError, setFormError] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const onChange = (e) => setForm((f) => ({ ...f, [e.target.name]: e.target.value }));

  const onSubmit = async (e) => {
    e.preventDefault();
    const found = validate(form);
    setErrors(found);
    setFormError('');
    if (Object.keys(found).length) return;

    setSubmitting(true);
    try {
      await register(form.name.trim(), form.email.trim(), form.password);
    } catch (err) {
      const apiError = err.response?.data?.error;
      if (apiError?.code === 'VALIDATION_ERROR') {
        // Show each server message next to its field.
        setErrors(Object.fromEntries(apiError.details.map((d) => [d.field, d.message])));
      } else if (apiError?.code === 'EMAIL_TAKEN') {
        setErrors({ email: apiError.message });
      } else {
        setFormError(getErrorMessage(err));
      }
      setSubmitting(false);
    }
  };

  return (
    <div className="flex min-h-screen items-center justify-center bg-slate-50 px-4">
      <div className="w-full max-w-sm rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
        <h1 className="text-2xl font-bold text-indigo-600">JobTrail</h1>
        <p className="mt-1 text-sm text-slate-500">Create an account to start tracking.</p>

        <form onSubmit={onSubmit} noValidate className="mt-6 space-y-4">
          {formError && (
            <p role="alert" className="rounded-lg bg-rose-50 px-3 py-2 text-sm text-rose-700">
              {formError}
            </p>
          )}
          <Input
            label="Name"
            name="name"
            autoComplete="name"
            value={form.name}
            onChange={onChange}
            error={errors.name}
          />
          <Input
            label="Email"
            name="email"
            type="email"
            autoComplete="email"
            value={form.email}
            onChange={onChange}
            error={errors.email}
          />
          <Input
            label="Password"
            name="password"
            type={showPassword ? 'text' : 'password'}
            autoComplete="new-password"
            value={form.password}
            onChange={onChange}
            error={errors.password}
            helper="At least 8 characters, including a letter and a number"
            trailing={
              <button
                type="button"
                onClick={() => setShowPassword((s) => !s)}
                aria-label={showPassword ? 'Hide password' : 'Show password'}
                className="rounded p-1 text-slate-500 hover:text-slate-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-600"
              >
                {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
              </button>
            }
          />
          <Button type="submit" loading={submitting} className="w-full">
            Create account
          </Button>
        </form>

        <p className="mt-4 text-center text-sm text-slate-500">
          Already registered?{' '}
          <Link to="/login" className="font-medium text-indigo-600 hover:underline">
            Log in
          </Link>
        </p>
      </div>
    </div>
  );
}
