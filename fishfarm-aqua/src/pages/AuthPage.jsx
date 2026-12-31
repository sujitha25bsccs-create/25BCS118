import { useMemo, useState } from 'react';
import {
  AlertTriangle,
  Check,
  Crown,
  Eye,
  EyeOff,
  KeyRound,
  Lock,
  Mail,
  ShieldCheck,
  User,
  Users,
  Waves,
  X,
} from 'lucide-react';
import { DEMO_ACCOUNTS, STAFF_INVITE_CODE, useAuth } from '../context/AuthContext';
import { useFarm } from '../context/FarmContext';
import { evaluatePasswordStrength } from '../utils/authCrypto';
import { Button } from '../components/ui/Button';
import { FormField, inputClass } from '../components/ui/FormField';

export function AuthPage() {
  const { login, register, resetPassword, isFirebaseConfigured, lockoutSeconds } = useAuth();
  const { notify } = useFarm();

  const [mode, setMode] = useState('login'); // 'login' | 'register'
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [resetMsg, setResetMsg] = useState('');

  const [showPassword, setShowPassword] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);

  // Login fields
  const [loginEmail, setLoginEmail] = useState('');
  const [loginPassword, setLoginPassword] = useState('');
  const [rememberMe, setRememberMe] = useState(true);

  // Register fields
  const [regRole, setRegRole] = useState('owner');
  const [regName, setRegName] = useState('');
  const [regEmail, setRegEmail] = useState('');
  const [regFarm, setRegFarm] = useState('BlueTide Aquaculture');
  const [regTitle, setRegTitle] = useState('');
  const [regInvite, setRegInvite] = useState('');
  const [regPassword, setRegPassword] = useState('');
  const [regConfirm, setRegConfirm] = useState('');

  const strength = useMemo(() => evaluatePasswordStrength(regPassword), [regPassword]);

  const switchMode = (next) => {
    setMode(next);
    setError('');
    setResetMsg('');
    setShowPassword(false);
    setShowConfirm(false);
  };

  const handleForgotPassword = async () => {
    setError('');
    setResetMsg('');
    const res = await resetPassword(loginEmail);
    if (!res.ok) {
      setError(res.error);
    } else {
      setResetMsg('Password reset email sent! Check your inbox.');
    }
  };

  const fillDemo = (account) => {
    setMode('login');
    setLoginEmail(account.email);
    setLoginPassword(account.password);
    setError('');
  };

  const handleLogin = async (e) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      const res = await login({
        email: loginEmail,
        password: loginPassword,
        rememberMe,
      });
      if (!res.ok) {
        setError(res.error);
      } else {
        notify(`Welcome back, ${res.user.name}!`);
      }
    } finally {
      setSubmitting(false);
    }
  };

  const handleRegister = async (e) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      const res = await register({
        name: regName,
        email: regEmail,
        password: regPassword,
        confirmPassword: regConfirm,
        role: regRole,
        farmName: regFarm,
        jobTitle: regTitle,
        inviteCode: regInvite,
      });
      if (!res.ok) {
        setError(res.error);
      } else {
        notify(`Account created for ${res.user.name}`);
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center p-4 sm:p-6 lg:p-10">
      <div className="w-full max-w-5xl rounded-[2rem] overflow-hidden bg-white dark:bg-navy-900 border border-sky-100/90 dark:border-slate-800 shadow-[0_24px_60px_-20px_rgba(3,98,153,0.18)] grid grid-cols-1 lg:grid-cols-12">
        {/* Left Ocean Blue & Light Green Brand Panel */}
        <div className="relative lg:col-span-5 bg-hero-gradient text-white p-7 sm:p-9 flex flex-col justify-between overflow-hidden">
          <div className="pointer-events-none absolute -top-24 -left-16 w-72 h-72 rounded-full bg-sky-300/25 blur-3xl" />
          <div className="pointer-events-none absolute -bottom-24 -right-16 w-72 h-72 rounded-full bg-mint-300/25 blur-3xl" />

          <div className="relative space-y-6">
            {/* Brand */}
            <div className="flex items-center gap-3">
              <div className="w-11 h-11 rounded-2xl bg-gradient-to-br from-mint-300 via-mint-400 to-ocean-400 text-ocean-950 flex items-center justify-center shadow-lg">
                <Waves className="w-6 h-6 stroke-[2.4]" />
              </div>
              <div>
                <p className="text-lg font-extrabold tracking-tight leading-tight">AquaFlow</p>
                <p className="text-xs font-semibold text-mint-200 leading-tight">
                  FishFarm Aqua Portal
                </p>
              </div>
            </div>

            <div className="space-y-2.5 pt-2">
              <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight leading-tight">
                Secure access for owners & farm staff.
              </h1>
              <p className="text-sm text-sky-100/90 leading-relaxed">
                Monitor ponds, fish populations, dissolved oxygen, feeding schedules, and harvests
                from one unified aquaculture command center.
              </p>
            </div>

            {/* Security features */}
            <div className="space-y-2.5 pt-1">
              {[
                {
                  icon: ShieldCheck,
                  title: 'PBKDF2-SHA256 Password Hashing',
                  desc: 'Salted 100k-iteration Web Crypto protection.',
                },
                {
                  icon: Users,
                  title: 'Role-Based Owner & Staff Access',
                  desc: 'Separate profiles with invite-code staff onboarding.',
                },
                {
                  icon: Lock,
                  title: 'Brute-Force Lockout & Expiry',
                  desc: 'Rate-limits failed attempts with timed sessions.',
                },
              ].map((item) => {
                const Icon = item.icon;
                return (
                  <div
                    key={item.title}
                    className="flex items-start gap-3 p-3 rounded-2xl bg-white/10 backdrop-blur-sm border border-white/15"
                  >
                    <div className="w-8 h-8 rounded-xl bg-mint-400/20 text-mint-200 flex items-center justify-center shrink-0">
                      <Icon className="w-4 h-4" />
                    </div>
                    <div>
                      <p className="text-xs font-bold text-white">{item.title}</p>
                      <p className="text-[11px] text-sky-100/80 mt-0.5">{item.desc}</p>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Demo Accounts Helper */}
          <div className="relative mt-7 pt-5 border-t border-white/15">
            <p className="text-[11px] font-bold uppercase tracking-wider text-mint-200 mb-2.5">
              Quick Demo Sign-In
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-1 gap-2">
              {DEMO_ACCOUNTS.map((acc) => (
                <button
                  key={acc.email}
                  type="button"
                  onClick={() => fillDemo(acc)}
                  className="w-full text-left flex items-center justify-between gap-2 px-3 py-2.5 rounded-xl bg-white/10 hover:bg-white/20 border border-white/15 transition-colors"
                >
                  <div className="min-w-0">
                    <p className="text-xs font-bold text-white flex items-center gap-1.5">
                      {acc.role === 'owner' ? (
                        <Crown className="w-3.5 h-3.5 text-mint-300" />
                      ) : (
                        <User className="w-3.5 h-3.5 text-sky-200" />
                      )}
                      {acc.role === 'owner' ? 'Farm Owner' : 'Farm Staff'} · {acc.name}
                    </p>
                    <p className="text-[11px] text-sky-100/80 truncate">{acc.email}</p>
                  </div>
                  <span className="text-[10px] font-bold uppercase px-2 py-0.5 rounded-full bg-mint-400/25 text-mint-100 shrink-0">
                    Fill
                  </span>
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Right Crisp White Form Panel */}
        <div className="lg:col-span-7 p-6 sm:p-10 flex flex-col justify-center">
          {/* Mode switcher */}
          <div className="flex items-center justify-between gap-4 mb-6 flex-wrap">
            <div>
              <h2 className="text-2xl font-extrabold text-ocean-950 dark:text-white tracking-tight">
                {mode === 'login' ? 'Sign in to AquaFlow' : 'Create an account'}
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                {mode === 'login'
                  ? 'Enter your credentials to access your fish farm dashboard.'
                  : 'Register as a Farm Owner or join your team as Farm Staff.'}
              </p>
            </div>
          </div>

          <div className="grid grid-cols-2 p-1 rounded-2xl bg-ocean-50 dark:bg-navy-800 border border-sky-100 dark:border-slate-700 mb-6">
            <button
              type="button"
              onClick={() => switchMode('login')}
              className={`py-2.5 text-sm font-bold rounded-xl transition-all ${
                mode === 'login'
                  ? 'bg-white dark:bg-navy-900 text-ocean-700 dark:text-mint-300 shadow-sm'
                  : 'text-slate-500 dark:text-slate-400 hover:text-ocean-700'
              }`}
            >
              Sign In
            </button>
            <button
              type="button"
              onClick={() => switchMode('register')}
              className={`py-2.5 text-sm font-bold rounded-xl transition-all ${
                mode === 'register'
                  ? 'bg-white dark:bg-navy-900 text-ocean-700 dark:text-mint-300 shadow-sm'
                  : 'text-slate-500 dark:text-slate-400 hover:text-ocean-700'
              }`}
            >
              Register
            </button>
          </div>

          {/* Lockout Alert */}
          {lockoutSeconds > 0 && mode === 'login' && (
            <div className="mb-4 flex items-center gap-2.5 px-4 py-3 rounded-xl bg-rose-50 dark:bg-rose-950/50 border border-rose-200 dark:border-rose-800 text-rose-700 dark:text-rose-300 text-xs font-semibold">
              <AlertTriangle className="w-4 h-4 shrink-0" />
              <span>
                Security lockout active due to repeated failed attempts. Retry in{' '}
                <strong className="tabular-nums">{lockoutSeconds}s</strong>.
              </span>
            </div>
          )}

          {/* Error Banner */}
          {error && (
            <div className="mb-4 flex items-center gap-2.5 px-4 py-3 rounded-xl bg-rose-50 dark:bg-rose-950/50 border border-rose-200 dark:border-rose-800 text-rose-700 dark:text-rose-300 text-xs font-semibold">
              <AlertTriangle className="w-4 h-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          {resetMsg && (
            <div className="mb-4 flex items-center gap-2.5 px-4 py-3 rounded-xl bg-mint-50 dark:bg-mint-900/30 border border-mint-200 dark:border-mint-800 text-mint-800 dark:text-mint-300 text-xs font-semibold">
              <Check className="w-4 h-4 shrink-0" />
              <span>{resetMsg}</span>
            </div>
          )}

          {mode === 'login' ? (
            <form onSubmit={handleLogin} className="space-y-4">
              <FormField label="Work Email Address">
                <div className="relative">
                  <Mail className="w-4 h-4 text-ocean-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type="email"
                    autoComplete="email"
                    className={`${inputClass} pl-10`}
                    placeholder="name@aquaflow.farm"
                    value={loginEmail}
                    onChange={(e) => setLoginEmail(e.target.value)}
                    required
                  />
                </div>
              </FormField>

              <FormField label="Password">
                <div className="relative">
                  <Lock className="w-4 h-4 text-ocean-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type={showPassword ? 'text' : 'password'}
                    autoComplete="current-password"
                    className={`${inputClass} pl-10 pr-10`}
                    placeholder="Enter your password"
                    value={loginPassword}
                    onChange={(e) => setLoginPassword(e.target.value)}
                    required
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((s) => !s)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-ocean-600"
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                  >
                    {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </FormField>

              <div className="flex items-center justify-between gap-2 text-xs">
                <label className="inline-flex items-center gap-2 cursor-pointer text-slate-600 dark:text-slate-300 font-medium">
                  <input
                    type="checkbox"
                    checked={rememberMe}
                    onChange={(e) => setRememberMe(e.target.checked)}
                    className="w-4 h-4 rounded border-sky-300 text-ocean-600 focus:ring-ocean-500"
                  />
                  Keep me signed in
                </label>
                <button
                  type="button"
                  onClick={handleForgotPassword}
                  className="font-semibold text-ocean-700 dark:text-mint-300 hover:underline"
                >
                  Forgot password?
                </button>
              </div>

              <Button
                type="submit"
                size="lg"
                className="w-full mt-2"
                disabled={submitting || lockoutSeconds > 0}
              >
                {submitting ? 'Verifying credentials…' : 'Sign In to Dashboard'}
              </Button>
            </form>
          ) : (
            <form onSubmit={handleRegister} className="space-y-4">
              {/* Role selector */}
              <div>
                <p className="text-xs font-bold text-ocean-900/80 dark:text-sky-100/85 mb-2">
                  Account Role
                </p>
                <div className="grid grid-cols-2 gap-3">
                  {[
                    {
                      id: 'owner',
                      label: 'Farm Owner',
                      desc: 'Full farm & team access',
                      icon: Crown,
                    },
                    {
                      id: 'staff',
                      label: 'Farm Staff',
                      desc: 'Daily ops & invite code',
                      icon: Users,
                    },
                  ].map((r) => {
                    const Icon = r.icon;
                    const active = regRole === r.id;
                    return (
                      <button
                        key={r.id}
                        type="button"
                        onClick={() => setRegRole(r.id)}
                        className={`text-left p-3 rounded-2xl border transition-all flex items-center gap-3 ${
                          active
                            ? 'border-mint-400 bg-gradient-to-br from-ocean-50 to-mint-50 dark:from-ocean-950/70 dark:to-mint-900/30 ring-2 ring-mint-300/40'
                            : 'border-sky-100 dark:border-slate-700 hover:border-ocean-300'
                        }`}
                      >
                        <div
                          className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${
                            active
                              ? 'bg-gradient-to-br from-ocean-600 to-mint-500 text-white'
                              : 'bg-ocean-50 dark:bg-navy-800 text-ocean-600 dark:text-sky-300'
                          }`}
                        >
                          <Icon className="w-4 h-4" />
                        </div>
                        <div className="min-w-0">
                          <p className="text-xs font-bold text-ocean-950 dark:text-white">
                            {r.label}
                          </p>
                          <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                            {r.desc}
                          </p>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <FormField label="Full Name *">
                  <div className="relative">
                    <User className="w-4 h-4 text-ocean-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      className={`${inputClass} pl-10`}
                      placeholder="e.g., Elena Gomez"
                      value={regName}
                      onChange={(e) => setRegName(e.target.value)}
                      required
                    />
                  </div>
                </FormField>
                <FormField label="Work Email *">
                  <div className="relative">
                    <Mail className="w-4 h-4 text-ocean-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      type="email"
                      autoComplete="email"
                      className={`${inputClass} pl-10`}
                      placeholder="elena@farm.com"
                      value={regEmail}
                      onChange={(e) => setRegEmail(e.target.value)}
                      required
                    />
                  </div>
                </FormField>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <FormField label="Farm Name">
                  <input
                    className={inputClass}
                    placeholder="BlueTide Aquaculture"
                    value={regFarm}
                    onChange={(e) => setRegFarm(e.target.value)}
                  />
                </FormField>
                {regRole === 'staff' ? (
                  <FormField
                    label="Staff Invite Code *"
                    hint={`Demo invite code: ${STAFF_INVITE_CODE}`}
                  >
                    <div className="relative">
                      <KeyRound className="w-4 h-4 text-ocean-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                      <input
                        className={`${inputClass} pl-10 uppercase`}
                        placeholder="AQUA-2026"
                        value={regInvite}
                        onChange={(e) => setRegInvite(e.target.value)}
                        required
                      />
                    </div>
                  </FormField>
                ) : (
                  <FormField label="Title / Role">
                    <input
                      className={inputClass}
                      placeholder="Managing Director"
                      value={regTitle}
                      onChange={(e) => setRegTitle(e.target.value)}
                    />
                  </FormField>
                )}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <FormField label="Password *">
                  <div className="relative">
                    <Lock className="w-4 h-4 text-ocean-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      type={showPassword ? 'text' : 'password'}
                      autoComplete="new-password"
                      className={`${inputClass} pl-10 pr-10`}
                      placeholder="Create strong password"
                      value={regPassword}
                      onChange={(e) => setRegPassword(e.target.value)}
                      required
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword((s) => !s)}
                      className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-ocean-600"
                    >
                      {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>
                </FormField>
                <FormField label="Confirm Password *">
                  <div className="relative">
                    <Lock className="w-4 h-4 text-ocean-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      type={showConfirm ? 'text' : 'password'}
                      autoComplete="new-password"
                      className={`${inputClass} pl-10 pr-10`}
                      placeholder="Repeat password"
                      value={regConfirm}
                      onChange={(e) => setRegConfirm(e.target.value)}
                      required
                    />
                    <button
                      type="button"
                      onClick={() => setShowConfirm((s) => !s)}
                      className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-ocean-600"
                    >
                      {showConfirm ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>
                </FormField>
              </div>

              {/* Password Strength Meter */}
              {regPassword.length > 0 && (
                <div className="p-3.5 rounded-2xl bg-ocean-50/60 dark:bg-navy-800/70 border border-sky-100 dark:border-slate-700 space-y-2.5">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-semibold text-ocean-900 dark:text-slate-200">
                      Password strength
                    </span>
                    <span className="font-bold text-ocean-700 dark:text-mint-300">
                      {strength.label} ({strength.score}/5)
                    </span>
                  </div>
                  <div className="grid grid-cols-5 gap-1.5">
                    {[1, 2, 3, 4, 5].map((step) => (
                      <div
                        key={step}
                        className={`h-1.5 rounded-full transition-all ${
                          step <= strength.score
                            ? strength.color
                            : 'bg-sky-100 dark:bg-slate-700'
                        }`}
                      />
                    ))}
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-1">
                    {strength.rules.map((rule) => (
                      <p
                        key={rule.key}
                        className={`flex items-center gap-1.5 text-[11px] font-medium ${
                          rule.passed
                            ? 'text-mint-700 dark:text-mint-300'
                            : 'text-slate-400 dark:text-slate-500'
                        }`}
                      >
                        {rule.passed ? (
                          <Check className="w-3 h-3 shrink-0" />
                        ) : (
                          <X className="w-3 h-3 shrink-0" />
                        )}
                        {rule.label}
                      </p>
                    ))}
                  </div>
                </div>
              )}

              <Button type="submit" size="lg" className="w-full" disabled={submitting}>
                {submitting
                  ? 'Securing account…'
                  : `Create ${regRole === 'owner' ? 'Owner' : 'Staff'} Account`}
              </Button>
            </form>
          )}

          <p className="mt-6 text-[11px] text-center text-slate-400 leading-relaxed">
            {isFirebaseConfigured ? (
              <span className="text-mint-700 dark:text-mint-400 font-semibold">
                Firebase Authentication &amp; Cloud Firestore connected.
              </span>
            ) : (
              <>
                Running in local demo mode. Add your keys in <code>.env</code> (see{' '}
                <code>FIREBASE_SETUP.md</code>) to enable live Firebase Auth &amp; Firestore sync.
              </>
            )}
          </p>
        </div>
      </div>
    </div>
  );
}
