import { useState, type FormEvent } from 'react';
import { Eye, EyeOff, AlertCircle, ArrowRight } from 'lucide-react';
import { BrandMark } from './BrandMark';

interface AuthViewProps {
  onSubmitAuth: (params: {
    authMode: 'signin' | 'signup';
    username: string;
    password: string;
  }) => Promise<void>;
  onOpenFilesWithoutAuth: () => void;
}

export function AuthView({
  onSubmitAuth,
  onOpenFilesWithoutAuth,
}: AuthViewProps) {
  const [authMode, setAuthMode] = useState<'signin' | 'signup'>('signup');
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      await onSubmitAuth({ authMode, username, password });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Something went wrong.');
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="min-h-screen bg-[#0A0A0C] text-zinc-50 flex flex-col justify-between bg-[radial-gradient(ellipse_at_top,rgba(34,158,217,0.09),transparent_50%)]">
      <header className="h-16 px-6 flex items-center justify-between max-w-6xl w-full mx-auto">
        <BrandMark />
        <button
          type="button"
          onClick={onOpenFilesWithoutAuth}
          className="inline-flex items-center gap-1.5 text-sm font-medium text-zinc-400 hover:text-zinc-100 transition-colors cursor-pointer whitespace-nowrap"
        >
          Get Hosting Files
          <ArrowRight className="h-3.5 w-3.5" />
        </button>
      </header>

      <main className="flex-1 flex items-center justify-center px-6 py-10">
        <div className="w-full max-w-[400px] space-y-6">
          <div className="text-center space-y-2">
            <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-zinc-50">
              {authMode === 'signup' ? 'Create your account' : 'Welcome back'}
            </h1>
            <p className="text-sm text-zinc-400">
              Host HTML pages and ZIP websites with custom links.
            </p>
          </div>

          <section className="rounded-2xl border border-[#232328] bg-[#111114] p-6 sm:p-7">
            <div
              className="grid grid-cols-2 gap-1 rounded-lg bg-[#0A0A0C] p-1 border border-[#232328]"
              role="tablist"
            >
              <button
                type="button"
                role="tab"
                aria-selected={authMode === 'signup'}
                onClick={() => {
                  setAuthMode('signup');
                  setError('');
                }}
                className={`rounded-md py-2 text-sm font-medium transition-colors cursor-pointer ${
                  authMode === 'signup'
                    ? 'bg-[#1B1B20] text-zinc-50'
                    : 'text-zinc-400 hover:text-zinc-200'
                }`}
              >
                Sign Up
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={authMode === 'signin'}
                onClick={() => {
                  setAuthMode('signin');
                  setError('');
                }}
                className={`rounded-md py-2 text-sm font-medium transition-colors cursor-pointer ${
                  authMode === 'signin'
                    ? 'bg-[#1B1B20] text-zinc-50'
                    : 'text-zinc-400 hover:text-zinc-200'
                }`}
              >
                Sign In
              </button>
            </div>

            <form onSubmit={handleSubmit} className="mt-5 space-y-4">
              <div>
                <label
                  htmlFor="auth-username"
                  className="block text-sm font-medium text-zinc-300 mb-1.5"
                >
                  Username
                </label>
                <input
                  id="auth-username"
                  type="text"
                  autoComplete="username"
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  placeholder="your_name"
                  required
                  minLength={3}
                  className="w-full rounded-lg border border-[#232328] bg-[#0A0A0C] px-3.5 py-2.5 text-sm text-zinc-50 placeholder:text-zinc-600 focus:border-[#229ED9] focus:outline-none transition-colors"
                />
              </div>

              <div>
                <label
                  htmlFor="auth-password"
                  className="block text-sm font-medium text-zinc-300 mb-1.5"
                >
                  Password
                </label>
                <div className="relative">
                  <input
                    id="auth-password"
                    type={showPassword ? 'text' : 'password'}
                    autoComplete={
                      authMode === 'signin' ? 'current-password' : 'new-password'
                    }
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="At least 4 characters"
                    required
                    minLength={4}
                    className="w-full rounded-lg border border-[#232328] bg-[#0A0A0C] px-3.5 py-2.5 pr-10 text-sm text-zinc-50 placeholder:text-zinc-600 focus:border-[#229ED9] focus:outline-none transition-colors"
                  />
                  <button
                    type="button"
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                    onClick={() => setShowPassword((prev) => !prev)}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-zinc-500 hover:text-zinc-200 cursor-pointer"
                  >
                    {showPassword ? (
                      <EyeOff className="h-4 w-4" />
                    ) : (
                      <Eye className="h-4 w-4" />
                    )}
                  </button>
                </div>
              </div>

              {error && (
                <div
                  role="alert"
                  className="flex items-start gap-2 rounded-lg border border-red-500/25 bg-red-500/10 px-3 py-2.5 text-sm text-red-300"
                >
                  <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
                  <span>{error}</span>
                </div>
              )}

              <button
                type="submit"
                disabled={loading}
                className="w-full rounded-lg bg-[#229ED9] px-4 py-2.5 text-sm font-semibold text-[#04131C] transition-colors hover:bg-[#1D8EC4] disabled:opacity-50 cursor-pointer"
              >
                {loading
                  ? 'Please wait...'
                  : authMode === 'signup'
                  ? 'Create Account'
                  : 'Sign In'}
              </button>
            </form>
          </section>

          <p className="text-center text-xs text-zinc-500">
            Free static hosting powered by Telegram storage &amp; Cloudflare KV
          </p>
        </div>
      </main>

      <div className="h-8" />
    </div>
  );
}
