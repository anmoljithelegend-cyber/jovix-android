import React, { useState } from 'react';
import { Eye, EyeOff, Loader2, ArrowRight, Smartphone } from 'lucide-react';
import { supabase } from '../lib/supabase';
import { JovixIconMark, JovixWordmark } from './JovixPrimitives';

interface AuthViewProps {
  onOpenAndroidHub: () => void;
}

export function AuthView({ onOpenAndroidHub }: AuthViewProps) {
  const [mode, setMode] = useState<'login' | 'signup'>('login');
  const [fullName, setFullName] = useState('');
  const [username, setUsername] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setNotice(null);

    const cleanEmail = email.trim();
    if (!cleanEmail || !password) {
      setError('Enter your email and password.');
      return;
    }

    setLoading(true);
    try {
      if (mode === 'signup') {
        const cleanUsername = username.trim().toLowerCase().replace(/[^a-z0-9._]/g, '');
        const cleanFullName = fullName.trim();
        if (!cleanFullName) {
          throw new Error('Enter your full name.');
        }
        if (cleanUsername.length < 3) {
          throw new Error('Username must be at least 3 characters.');
        }
        if (password.length < 6) {
          throw new Error('Password must be at least 6 characters.');
        }

        const { data, error: signUpErr } = await supabase.auth.signUp({
          email: cleanEmail,
          password,
          options: {
            data: {
              username: cleanUsername,
              full_name: cleanFullName,
            },
          },
        });
        if (signUpErr) throw signUpErr;

        if (!data.session) {
          setNotice('Account created. Check your email to confirm, then sign in.');
          setMode('login');
        }
      } else {
        const { error: signInErr } = await supabase.auth.signInWithPassword({
          email: cleanEmail,
          password,
        });
        if (signInErr) throw signInErr;
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Authentication failed.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#050507] flex flex-col justify-center items-center px-5 py-10">
      <div className="w-full max-w-[400px]">
        <div className="flex flex-col items-center text-center mb-8">
          <JovixIconMark size={68} className="mb-4 shadow-2xl" />
          <JovixWordmark size="lg" />
          <p className="text-sm text-[#9494A3] mt-2 max-w-xs leading-relaxed">
            Share photos, vertical reels, 24-hour stories, and real-time notes with your circle.
          </p>
        </div>

        <div className="bg-[#0F0F13] border border-[#24242E] rounded-2xl p-6">
          <div className="grid grid-cols-2 gap-1 p-1 bg-[#18181F] rounded-xl mb-6">
            <button
              type="button"
              onClick={() => {
                setMode('login');
                setError(null);
                setNotice(null);
              }}
              className={`py-2 text-sm font-semibold rounded-lg transition-all cursor-pointer ${
                mode === 'login'
                  ? 'bg-[#262632] text-[#F5F5F7]'
                  : 'text-[#9494A3] hover:text-[#F5F5F7]'
              }`}
            >
              Sign in
            </button>
            <button
              type="button"
              onClick={() => {
                setMode('signup');
                setError(null);
                setNotice(null);
              }}
              className={`py-2 text-sm font-semibold rounded-lg transition-all cursor-pointer ${
                mode === 'signup'
                  ? 'bg-[#262632] text-[#F5F5F7]'
                  : 'text-[#9494A3] hover:text-[#F5F5F7]'
              }`}
            >
              Create account
            </button>
          </div>

          <form onSubmit={handleSubmit} className="space-y-3.5">
            {mode === 'signup' && (
              <>
                <div>
                  <label className="block text-xs font-medium text-[#9494A3] mb-1.5">Full name</label>
                  <input
                    type="text"
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    placeholder="Maya Patel"
                    autoComplete="name"
                    className="w-full h-11 px-3.5 rounded-xl bg-[#18181F] border border-[#262632] text-sm text-[#F5F5F7] placeholder:text-[#656575] focus:outline-none focus:border-[#EC4899] transition-colors"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#9494A3] mb-1.5">Username</label>
                  <input
                    type="text"
                    value={username}
                    onChange={(e) => setUsername(e.target.value)}
                    placeholder="maya.creates"
                    autoComplete="username"
                    className="w-full h-11 px-3.5 rounded-xl bg-[#18181F] border border-[#262632] text-sm text-[#F5F5F7] placeholder:text-[#656575] focus:outline-none focus:border-[#EC4899] transition-colors"
                  />
                </div>
              </>
            )}

            <div>
              <label className="block text-xs font-medium text-[#9494A3] mb-1.5">Email</label>
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@example.com"
                autoComplete="email"
                required
                className="w-full h-11 px-3.5 rounded-xl bg-[#18181F] border border-[#262632] text-sm text-[#F5F5F7] placeholder:text-[#656575] focus:outline-none focus:border-[#EC4899] transition-colors"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-[#9494A3] mb-1.5">Password</label>
              <div className="relative">
                <input
                  type={showPassword ? 'text' : 'password'}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
                  autoComplete={mode === 'signup' ? 'new-password' : 'current-password'}
                  required
                  className="w-full h-11 pl-3.5 pr-11 rounded-xl bg-[#18181F] border border-[#262632] text-sm text-[#F5F5F7] placeholder:text-[#656575] focus:outline-none focus:border-[#EC4899] transition-colors"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((prev) => !prev)}
                  className="absolute right-0 top-0 h-11 w-11 flex items-center justify-center text-[#9494A3] hover:text-[#F5F5F7] cursor-pointer"
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                >
                  {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>

            {error && (
              <p className="text-xs text-rose-400 bg-rose-500/10 border border-rose-500/20 rounded-xl px-3 py-2.5 leading-relaxed">
                {error}
              </p>
            )}
            {notice && (
              <p className="text-xs text-emerald-300 bg-emerald-500/10 border border-emerald-500/20 rounded-xl px-3 py-2.5 leading-relaxed">
                {notice}
              </p>
            )}

            <button
              type="submit"
              disabled={loading}
              className="w-full h-11 mt-2 rounded-xl jovix-gradient text-white text-sm font-semibold flex items-center justify-center gap-2 hover:opacity-95 active:scale-[0.98] transition-all disabled:opacity-60 cursor-pointer"
            >
              {loading ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <>
                  <span>{mode === 'signup' ? 'Sign up' : 'Sign in'}</span>
                  <ArrowRight className="w-4 h-4" />
                </>
              )}
            </button>
          </form>
        </div>

        <div className="mt-6 flex items-center justify-center">
          <button
            type="button"
            onClick={onOpenAndroidHub}
            className="inline-flex items-center gap-2 text-xs font-medium text-[#9494A3] hover:text-[#F5F5F7] transition-colors cursor-pointer py-2 px-3 rounded-lg hover:bg-[#14141A]"
          >
            <Smartphone className="w-3.5 h-3.5 text-[#EC4899]" />
            <span>Open Android Kotlin Project (com.myzyra.jovix)</span>
          </button>
        </div>
      </div>
    </div>
  );
}
