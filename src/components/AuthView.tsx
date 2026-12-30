import { useState, type FormEvent } from 'react';
import { Eye, EyeOff, AlertCircle, Globe, FolderArchive, RefreshCw } from 'lucide-react';
import { BrandMark } from './BrandMark';

interface AuthViewProps {
  onSubmitAuth: (params: {
    authMode: 'signin' | 'signup';
    username: string;
    password: string;
  }) => Promise<void>;
}

export function AuthView({ onSubmitAuth }: AuthViewProps) {
  const [authMode, setAuthMode] = useState<'signin' | 'signup'>('signin');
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
    <div className="min-h-screen bg-[#09090B] text-zinc-50 flex flex-col bg-[radial-gradient(ellipse_80%_50%_at_50%_-10%,rgba(34,158,217,0.11),transparent)]">
      <header className="h-16 px-6 lg:px-10 flex items-center justify-between max-w-6xl w-full mx-auto">
        <BrandMark />
        <button
          type="button"
          onClick={() => {
            setAuthMode(authMode === 'signin' ? 'signup' : 'signin');
            setError('');
          }}
          className="text-sm font-medium text-zinc-400 hover:text-zinc-100 transition-colors cursor-pointer whitespace-nowrap"
        >
          {authMode === 'signin' ? 'Create account' : 'Sign in'}
        </button>
      </header>

      <main className="flex-1 mx-auto w-full max-w-6xl px-6 lg:px-10 py-10 lg:py-16 grid grid-cols-1 lg:grid-cols-12 gap-12 lg:gap-16 items-center">
        {/* Left product overview */}
        <section className="lg:col-span-7 space-y-8 hidden lg:block">
          <div className="space-y-4">
            <h1 className="font-display text-[clamp(2.5rem,4.2vw,3.75rem)] font-bold leading-[1.06] tracking-tight text-zinc-50 [text-wrap:balance]">
              Launch static sites under your own link
            </h1>
            <p className="text-base leading-relaxed text-zinc-400 max-w-lg">
              Upload an HTML file, drop a multi-file ZIP folder, or paste your markup directly. Your website goes live immediately with clean URLs and instant updates.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-6 border-t border-[#1F1F24] pt-7">
            <div className="space-y-2">
              <Globe className="h-4 w-4 text-[#229ED9]" />
              <div className="text-sm font-semibold text-zinc-100">Custom Links</div>
              <p className="text-xs leading-relaxed text-zinc-500">
                Check availability live and claim clean memorable paths.
              </p>
            </div>
            <div className="space-y-2">
              <FolderArchive className="h-4 w-4 text-[#229ED9]" />
              <div className="text-sm font-semibold text-zinc-100">ZIP &amp; HTML</div>
              <p className="text-xs leading-relaxed text-zinc-500">
                Full support for CSS, JavaScript, images, and nested folders.
              </p>
            </div>
            <div className="space-y-2">
              <RefreshCw className="h-4 w-4 text-[#229ED9]" />
              <div className="text-sm font-semibold text-zinc-100">Instant Updates</div>
              <p className="text-xs leading-relaxed text-zinc-500">
                Replace files, preview drafts, or download backups anytime.
              </p>
            </div>
          </div>
        </section>

        {/* Right authentication card */}
        <section className="lg:col-span-5 flex justify-center lg:justify-end">
          <div className="w-full max-w-[400px] space-y-5">
            <div className="lg:hidden text-center space-y-1.5 mb-2">
              <h1 className="font-display text-2xl font-bold tracking-tight text-zinc-50">
                {authMode === 'signin' ? 'Welcome back' : 'Create your account'}
              </h1>
              <p className="text-sm text-zinc-400">
                Host HTML pages and ZIP websites in seconds.
              </p>
            </div>

            <div className="rounded-2xl border border-[#232328] bg-[#111114] p-6 sm:p-7 shadow-2xl">
              <div className="hidden lg:block mb-5">
                <h2 className="font-display text-xl font-bold tracking-tight text-zinc-50">
                  {authMode === 'signin' ? 'Welcome back' : 'Create your account'}
                </h2>
                <p className="mt-1 text-sm text-zinc-400">
                  {authMode === 'signin'
                    ? 'Sign in to manage your hosted websites.'
                    : 'Get started with your free creator workspace.'}
                </p>
              </div>

              <div
                className="grid grid-cols-2 gap-1 rounded-lg bg-[#09090B] p-1 border border-[#232328]"
                role="tablist"
              >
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
                      ? 'bg-[#1C1C22] text-zinc-50'
                      : 'text-zinc-400 hover:text-zinc-200'
                  }`}
                >
                  Sign In
                </button>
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
                      ? 'bg-[#1C1C22] text-zinc-50'
                      : 'text-zinc-400 hover:text-zinc-200'
                  }`}
                >
                  Sign Up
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
                    className="w-full rounded-lg border border-[#232328] bg-[#09090B] px-3.5 py-2.5 text-sm text-zinc-50 placeholder:text-zinc-600 focus:border-[#229ED9] focus:outline-none transition-colors"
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
                      className="w-full rounded-lg border border-[#232328] bg-[#09090B] px-3.5 py-2.5 pr-10 text-sm text-zinc-50 placeholder:text-zinc-600 focus:border-[#229ED9] focus:outline-none transition-colors"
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
                    className="flex items-start gap-2 rounded-lg border border-red-500/25 bg-red-500/10 px-3 py-2.5 text-xs leading-relaxed text-red-300"
                  >
                    <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
                    <span className="break-words">{error}</span>
                  </div>
                )}

                <button
                  type="submit"
                  disabled={loading}
                  className="w-full rounded-lg bg-[#229ED9] px-4 py-2.5 text-sm font-semibold text-[#04131C] transition-colors hover:bg-[#1D8EC4] disabled:opacity-50 cursor-pointer"
                >
                  {loading
                    ? 'Please wait...'
                    : authMode === 'signin'
                    ? 'Sign In'
                    : 'Create Account'}
                </button>
              </form>
            </div>
          </div>
        </section>
      </main>
    </div>
  );
}
