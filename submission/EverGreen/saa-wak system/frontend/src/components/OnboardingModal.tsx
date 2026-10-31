import React, { useState } from 'react';
import { ArrowRight, ShieldCheck, CheckCircle2, UserPlus, LogIn, Loader2, AlertCircle } from 'lucide-react';
import { User, UserRole } from '../types';
import { register, login } from '../lib/api';
import { useLanguage } from '../context/LanguageContext';

interface OnboardingModalProps {
  isOpen: boolean;
  onClose: () => void;
  users: User[];
  currentUserId: string;
  onSelectUser: (user: User) => void | Promise<void>;
}

type Tab = 'demo' | 'register' | 'login';

export const OnboardingModal: React.FC<OnboardingModalProps> = ({
  isOpen,
  onClose,
  users,
  currentUserId,
  onSelectUser,
}) => {
  const [tab, setTab] = useState<Tab>('demo');
  const [selectedRole, setSelectedRole] = useState<UserRole>('farmer');
  const [selectedUserId, setSelectedUserId] = useState<string>(currentUserId);

  const { t } = useLanguage();

  // Register form state
  const [regName, setRegName] = useState('');
  const [regEmail, setRegEmail] = useState('');
  const [regPassword, setRegPassword] = useState('');
  const [regRole, setRegRole] = useState<UserRole>('farmer');
  const [regDistrict, setRegDistrict] = useState('Hyderabad');
  const [regPhone, setRegPhone] = useState('');

  // Login form state
  const [loginEmail, setLoginEmail] = useState('');
  const [loginPassword, setLoginPassword] = useState('');

  // Shared
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!isOpen) return null;

  const filteredUsers = users.filter((u) => u.role === selectedRole);

  const handleRoleChange = (role: UserRole) => {
    setSelectedRole(role);
    const firstOfRole = users.find((u) => u.role === role);
    if (firstOfRole) setSelectedUserId(firstOfRole.id);
  };

  const handleDemoConfirm = async () => {
    const chosenUser = users.find((u) => u.id === selectedUserId);
    if (!chosenUser) return;
    setError(null);
    setIsLoading(true);
    try {
      // Backend mode: this signs the selected demo profile in via
      // /auth/login and receives a fresh JWT before closing the modal.
      await onSelectUser(chosenUser);
      onClose();
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Could not activate this demo profile. Is the backend running?'
      );
    } finally {
      setIsLoading(false);
    }
  };

  const handleRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setIsLoading(true);
    try {
      const result = await register({
        email: regEmail,
        displayName: regName,
        password: regPassword,
        role: regRole,
        district: regDistrict,
        phone: regPhone || undefined,
      });
      await onSelectUser(result.user as User);
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Registration failed. Please try again.');
    } finally {
      setIsLoading(false);
    }
  };

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setIsLoading(true);
    try {
      const result = await login(loginEmail, loginPassword);
      await onSelectUser(result.user as User);
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Login failed. Check your email and password.');
    } finally {
      setIsLoading(false);
    }
  };

  const DISTRICTS = [
    'Hyderabad', 'Sukkur', 'Mirpur Khas', 'Larkana', 'Nawabshah',
    'Khairpur', 'Jacobabad', 'Shikarpur', 'Tharparkar', 'Thatta', 'Badin', 'Dadu',
  ];

  const tabClass = (t: Tab) =>
    `flex-1 py-2 text-xs font-semibold rounded-lg transition-all cursor-pointer ${
      tab === t
        ? 'bg-[#2D452B] text-white shadow-sm'
        : 'text-[#666B60] hover:text-[#2D452B]'
    }`;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/40 backdrop-blur-xs">
      <div className="bg-white rounded-2xl max-w-lg w-full p-6 sm:p-8 shadow-xl border border-[#E8E7DF] relative animate-in fade-in zoom-in-95 duration-150">

        {/* Header */}
        <div className="text-center mb-5">
          <div className="text-3xl mb-2">🌱</div>
          <div className="flex items-center justify-center gap-2 mb-1">
            <h2 className="text-2xl font-bold tracking-tight text-[#2D452B]">saa-wak</h2>
            <span className="text-xl font-bold text-[#4A6B42]">ساوڪ</span>
          </div>
          <p className="text-xs font-semibold text-[#4A6B42]">Know the market. Grow with confidence.</p>
        </div>

        {/* Tabs */}
        <div className="flex gap-1 bg-[#F3F2EE] rounded-xl p-1 mb-5">
          <button className={tabClass('demo')} onClick={() => { setTab('demo'); setError(null); }}>
            🌾 {t('ob.demoAccess')}
          </button>
          <button className={tabClass('register')} onClick={() => { setTab('register'); setError(null); }}>
            <span className="flex items-center justify-center gap-1"><UserPlus className="w-3 h-3" />{t('ob.register')}</span>
          </button>
          <button className={tabClass('login')} onClick={() => { setTab('login'); setError(null); }}>
            <span className="flex items-center justify-center gap-1"><LogIn className="w-3 h-3" />{t('ob.login')}</span>
          </button>
        </div>

        {/* Error Banner */}
        {error && (
          <div className="mb-4 p-3 bg-red-50 border border-red-200 rounded-xl flex items-start gap-2 text-xs text-red-700">
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
            <span>{error}</span>
          </div>
        )}

        {/* ── TAB: DEMO ─────────────────────────────────────────── */}
        {tab === 'demo' && (
          <>
            <div className="mb-5">
              <label className="block text-[11px] font-bold text-[#767B70] uppercase tracking-wider mb-2">
                {t('ob.step1')}
              </label>
              <div className="grid grid-cols-2 gap-3">
                <button
                  type="button"
                  onClick={() => handleRoleChange('farmer')}
                  className={`p-4 rounded-xl border text-left transition-all cursor-pointer relative ${
                    selectedRole === 'farmer'
                      ? 'border-[#4A6B42] bg-[#EEF2E8] shadow-xs'
                      : 'border-[#E8E7DF] bg-[#FAF9F5] hover:bg-white'
                  }`}
                >
                  {selectedRole === 'farmer' && (
                    <CheckCircle2 className="w-4 h-4 text-[#4A6B42] absolute top-3 right-3" />
                  )}
                  <div className="text-xl mb-1">🌾</div>
                  <div className="font-semibold text-xs text-[#2D452B]">Farmer (کسان / کاشتکار)</div>
                  <p className="text-[11px] text-[#767B70] mt-1 leading-snug">
                    Track Mandi rates, set threshold alerts, simulate profit & list crops.
                  </p>
                </button>

                <button
                  type="button"
                  onClick={() => handleRoleChange('buyer')}
                  className={`p-4 rounded-xl border text-left transition-all cursor-pointer relative ${
                    selectedRole === 'buyer'
                      ? 'border-[#4A6B42] bg-[#EEF2E8] shadow-xs'
                      : 'border-[#E8E7DF] bg-[#FAF9F5] hover:bg-white'
                  }`}
                >
                  {selectedRole === 'buyer' && (
                    <CheckCircle2 className="w-4 h-4 text-[#4A6B42] absolute top-3 right-3" />
                  )}
                  <div className="text-xl mb-1">🏪</div>
                  <div className="font-semibold text-xs text-[#2D452B]">Buyer (خریدار / تاجر)</div>
                  <p className="text-[11px] text-[#767B70] mt-1 leading-snug">
                    Compare mandi quotes & discover Sindh farm produce lots.
                  </p>
                </button>
              </div>
            </div>

            <div className="mb-5">
              <label className="block text-[11px] font-bold text-[#767B70] uppercase tracking-wider mb-2">
                {t('ob.step2')}
              </label>
              <div className="space-y-1.5 max-h-40 overflow-y-auto pr-1">
                {filteredUsers.map((u) => (
                  <label
                    key={u.id}
                    className={`flex items-center justify-between p-2.5 rounded-xl border cursor-pointer transition-colors ${
                      selectedUserId === u.id
                        ? 'border-[#4A6B42] bg-[#EEF2E8]/60 text-[#2D452B]'
                        : 'border-[#E8E7DF] hover:bg-[#FAF9F5] text-[#2F332C]'
                    }`}
                  >
                    <div className="flex items-center gap-2.5">
                      <input
                        type="radio"
                        name="demoUser"
                        value={u.id}
                        checked={selectedUserId === u.id}
                        onChange={() => setSelectedUserId(u.id)}
                        className="accent-[#4A6B42]"
                      />
                      <div>
                        <div className="text-xs font-semibold">{u.displayName}</div>
                        <div className="text-[11px] text-[#767B70]">
                          {u.district} District · Demo: {u.phone}
                        </div>
                      </div>
                    </div>
                    <span className="text-[10px] font-medium text-[#4A6B42] bg-[#EEF2E8] px-2 py-0.5 rounded capitalize">
                      {u.role}
                    </span>
                  </label>
                ))}
              </div>
            </div>

            <div className="p-3 bg-[#FAF9F5] rounded-xl border border-[#E8E7DF] mb-5 flex items-start gap-2 text-xs text-[#666B60]">
              <ShieldCheck className="w-4 h-4 text-[#4A6B42] shrink-0 mt-0.5" />
              <span>Demonstration mode using fictional sample data. Switch profiles anytime. Or <button onClick={() => setTab('register')} className="text-[#4A6B42] underline font-semibold cursor-pointer">create a real account →</button></span>
            </div>

            <button
              type="button"
              onClick={handleDemoConfirm}
              disabled={isLoading}
              className="w-full bg-[#2D452B] hover:bg-[#4A6B42] disabled:opacity-60 text-white py-3 px-4 rounded-xl font-semibold text-xs flex items-center justify-center gap-2 transition-colors cursor-pointer"
            >
              {isLoading ? <Loader2 className="w-4 h-4 animate-spin" /> : <ArrowRight className="w-4 h-4" />}
              <span>{isLoading ? t('ob.signingIn') : t('ob.enter')}</span>
            </button>
          </>
        )}

        {/* ── TAB: REGISTER ─────────────────────────────────────── */}
        {tab === 'register' && (
          <form onSubmit={handleRegister} className="space-y-3">
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-[11px] font-bold text-[#767B70] uppercase tracking-wider mb-1">Full Name *</label>
                <input
                  required
                  value={regName}
                  onChange={(e) => setRegName(e.target.value)}
                  placeholder="Ali Nawaz Khan"
                  className="w-full border border-[#E8E7DF] rounded-lg px-3 py-2 text-xs focus:outline-none focus:border-[#4A6B42]"
                />
              </div>
              <div>
                <label className="block text-[11px] font-bold text-[#767B70] uppercase tracking-wider mb-1">Role *</label>
                <select
                  value={regRole}
                  onChange={(e) => setRegRole(e.target.value as UserRole)}
                  className="w-full border border-[#E8E7DF] rounded-lg px-3 py-2 text-xs focus:outline-none focus:border-[#4A6B42] bg-white"
                >
                  <option value="farmer">🌾 Farmer (کسان / کاشتکار)</option>
                  <option value="buyer">🏪 Buyer (خریدار / تاجر)</option>
                </select>
              </div>
            </div>

            <div>
              <label className="block text-[11px] font-bold text-[#767B70] uppercase tracking-wider mb-1">Email *</label>
              <input
                required
                type="email"
                value={regEmail}
                onChange={(e) => setRegEmail(e.target.value)}
                placeholder="you@example.com"
                className="w-full border border-[#E8E7DF] rounded-lg px-3 py-2 text-xs focus:outline-none focus:border-[#4A6B42]"
              />
            </div>

            <div>
              <label className="block text-[11px] font-bold text-[#767B70] uppercase tracking-wider mb-1">Password * (min 8 chars)</label>
              <input
                required
                type="password"
                value={regPassword}
                onChange={(e) => setRegPassword(e.target.value)}
                placeholder="••••••••"
                className="w-full border border-[#E8E7DF] rounded-lg px-3 py-2 text-xs focus:outline-none focus:border-[#4A6B42]"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-[11px] font-bold text-[#767B70] uppercase tracking-wider mb-1">District *</label>
                <select
                  value={regDistrict}
                  onChange={(e) => setRegDistrict(e.target.value)}
                  className="w-full border border-[#E8E7DF] rounded-lg px-3 py-2 text-xs focus:outline-none focus:border-[#4A6B42] bg-white"
                >
                  {DISTRICTS.map((d) => <option key={d} value={d}>{d}</option>)}
                </select>
              </div>
              <div>
                <label className="block text-[11px] font-bold text-[#767B70] uppercase tracking-wider mb-1">Phone (optional)</label>
                <input
                  type="tel"
                  value={regPhone}
                  onChange={(e) => setRegPhone(e.target.value)}
                  placeholder="0300-0000000"
                  className="w-full border border-[#E8E7DF] rounded-lg px-3 py-2 text-xs focus:outline-none focus:border-[#4A6B42]"
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={isLoading}
              className="w-full bg-[#2D452B] hover:bg-[#4A6B42] disabled:opacity-60 text-white py-3 px-4 rounded-xl font-semibold text-xs flex items-center justify-center gap-2 transition-colors cursor-pointer mt-1"
            >
              {isLoading ? <Loader2 className="w-4 h-4 animate-spin" /> : <UserPlus className="w-4 h-4" />}
              <span>{isLoading ? 'Creating account...' : 'Create Account & Enter'}</span>
            </button>

            <p className="text-center text-[11px] text-[#767B70]">
              Already have an account?{' '}
              <button type="button" onClick={() => { setTab('login'); setError(null); }} className="text-[#4A6B42] underline font-semibold cursor-pointer">
                Sign in
              </button>
            </p>
          </form>
        )}

        {/* ── TAB: LOGIN ────────────────────────────────────────── */}
        {tab === 'login' && (
          <form onSubmit={handleLogin} className="space-y-3">
            <div>
              <label className="block text-[11px] font-bold text-[#767B70] uppercase tracking-wider mb-1">Email *</label>
              <input
                required
                type="email"
                value={loginEmail}
                onChange={(e) => setLoginEmail(e.target.value)}
                placeholder="you@example.com"
                className="w-full border border-[#E8E7DF] rounded-lg px-3 py-2 text-xs focus:outline-none focus:border-[#4A6B42]"
              />
            </div>
            <div>
              <label className="block text-[11px] font-bold text-[#767B70] uppercase tracking-wider mb-1">Password *</label>
              <input
                required
                type="password"
                value={loginPassword}
                onChange={(e) => setLoginPassword(e.target.value)}
                placeholder="••••••••"
                className="w-full border border-[#E8E7DF] rounded-lg px-3 py-2 text-xs focus:outline-none focus:border-[#4A6B42]"
              />
            </div>

            <div className="p-3 bg-[#FAF9F5] rounded-xl border border-[#E8E7DF] flex items-start gap-2 text-xs text-[#666B60]">
              <ShieldCheck className="w-4 h-4 text-[#4A6B42] shrink-0 mt-0.5" />
              <span>Demo password for all seeded accounts: <strong className="text-[#2D452B]">Demo@1234</strong></span>
            </div>

            <button
              type="submit"
              disabled={isLoading}
              className="w-full bg-[#2D452B] hover:bg-[#4A6B42] disabled:opacity-60 text-white py-3 px-4 rounded-xl font-semibold text-xs flex items-center justify-center gap-2 transition-colors cursor-pointer"
            >
              {isLoading ? <Loader2 className="w-4 h-4 animate-spin" /> : <LogIn className="w-4 h-4" />}
              <span>{isLoading ? 'Signing in...' : 'Sign In & Enter'}</span>
            </button>

            <p className="text-center text-[11px] text-[#767B70]">
              No account yet?{' '}
              <button type="button" onClick={() => { setTab('register'); setError(null); }} className="text-[#4A6B42] underline font-semibold cursor-pointer">
                Create one free
              </button>
            </p>
          </form>
        )}

      </div>
    </div>
  );
};
