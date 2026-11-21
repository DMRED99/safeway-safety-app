import React, { useState } from 'react';
import { CheckCircle2, LogIn, Save, Shield } from 'lucide-react';
import { CommuterRole, UserProfile } from '../types';

interface ProfileViewProps {
  currentUser: UserProfile | null;
  contactsCount: number;
  journeysCount: number;
  onUpdateUser: (user: UserProfile) => void;
  onOpenAuth: (mode: 'login' | 'register') => void;
  onOpenSos: () => void;
}

export const ProfileView: React.FC<ProfileViewProps> = ({
  currentUser,
  contactsCount,
  journeysCount,
  onUpdateUser,
  onOpenAuth,
  onOpenSos,
}) => {
  const [fullName, setFullName] = useState(currentUser?.fullName ?? '');
  const [email, setEmail] = useState(currentUser?.email ?? '');
  const [phone, setPhone] = useState(currentUser?.phone ?? '');
  const [role, setRole] = useState<CommuterRole>(currentUser?.role ?? 'Working Professional');
  const [institution, setInstitution] = useState(currentUser?.institutionOrWorkplace ?? '');
  const [primaryHub, setPrimaryHub] = useState(currentUser?.primaryHub ?? 'Salt Lake Sector V');
  const [homeNeighborhood, setHomeNeighborhood] = useState(
    currentUser?.homeNeighborhood ?? 'Ballygunge, South Kolkata'
  );
  const [preferWellLit, setPreferWellLit] = useState(
    currentUser?.preferences.preferWellLitArterials ?? true
  );
  const [prioritizeMetro, setPrioritizeMetro] = useState(
    currentUser?.preferences.prioritizeMetroCorridors ?? true
  );
  const [eveningThreshold, setEveningThreshold] = useState(
    currentUser?.preferences.eveningAlertThreshold ?? '19:30'
  );
  const [saved, setSaved] = useState(false);

  if (!currentUser) {
    return (
      <div className="max-w-xl mx-auto bg-white rounded-xl border border-slate-200 p-8 text-center">
        <div className="w-12 h-12 rounded-xl bg-violet-50 text-violet-700 flex items-center justify-center mx-auto">
          <Shield className="w-6 h-6" />
        </div>
        <h1 className="mt-4 font-display text-2xl font-bold text-[#111936]">
          Sign in to manage your commuter profile
        </h1>
        <p className="mt-2 text-sm text-slate-600 leading-relaxed">
          Save your Kolkata campus or workplace corridor, set evening route preferences, and keep
          your trusted contacts synced across sessions on this device.
        </p>
        <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
          <button
            type="button"
            onClick={() => onOpenAuth('register')}
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg text-sm font-semibold text-white bg-violet-700 hover:bg-violet-800 transition-colors cursor-pointer"
          >
            <LogIn className="w-4 h-4" />
            Create Account or Use Demo Profile
          </button>
          <button
            type="button"
            onClick={() => onOpenAuth('login')}
            className="px-5 py-2.5 rounded-lg text-sm font-semibold text-[#111936] border border-slate-200 hover:bg-slate-50 transition-colors cursor-pointer"
          >
            Sign In
          </button>
        </div>
      </div>
    );
  }

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    const updated: UserProfile = {
      ...currentUser,
      fullName: fullName.trim() || currentUser.fullName,
      email: email.trim() || currentUser.email,
      phone: phone.trim() || currentUser.phone,
      role,
      institutionOrWorkplace: institution.trim(),
      primaryHub: primaryHub.trim(),
      homeNeighborhood: homeNeighborhood.trim(),
      preferences: {
        ...currentUser.preferences,
        preferWellLitArterials: preferWellLit,
        prioritizeMetroCorridors: prioritizeMetro,
        eveningAlertThreshold: eveningThreshold,
      },
    };
    onUpdateUser(updated);
    setSaved(true);
    window.setTimeout(() => setSaved(false), 3000);
  };

  return (
    <div className="max-w-4xl space-y-6">
      <div>
        <h1 className="font-display text-2xl sm:text-3xl font-bold text-[#111936] tracking-tight">
          User Profile &amp; Safety Preferences
        </h1>
        <p className="mt-1 text-sm text-slate-600">
          Tailor SAFEWAY to your daily Kolkata commute hub and route preferences.
        </p>
      </div>

      {/* Profile Header Summary */}
      <div className="bg-white rounded-xl border border-slate-200 p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-5">
        <div className="flex items-center gap-4">
          {currentUser.avatarUrl ? (
            <img
              src={currentUser.avatarUrl}
              alt={currentUser.fullName}
              referrerPolicy="no-referrer"
              className="w-16 h-16 rounded-full object-cover border border-slate-200 shrink-0"
            />
          ) : (
            <div className="w-16 h-16 rounded-full bg-[#111936] text-white font-display text-xl font-bold flex items-center justify-center shrink-0">
              {currentUser.fullName
                .split(' ')
                .map((n) => n[0])
                .join('')
                .slice(0, 2)
                .toUpperCase()}
            </div>
          )}
          <div>
            <h2 className="font-display text-xl font-bold text-[#111936]">
              {currentUser.fullName}
            </h2>
            <p className="text-sm text-slate-600">
              {currentUser.role} · {currentUser.primaryHub}
            </p>
            <p className="text-xs text-slate-500 mt-0.5">
              {currentUser.emailVerified ? 'Email verified' : 'Demo profile'} · Member since{' '}
              {currentUser.joinedDate} ·{' '}
              <span className="font-mono tabular-nums">{journeysCount}</span> saved journeys ·{' '}
              <span className="font-mono tabular-nums">{contactsCount}</span> trusted contacts
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={onOpenSos}
          className="px-4 py-2 rounded-lg text-xs font-semibold text-violet-700 bg-violet-50 hover:bg-violet-100 transition-colors whitespace-nowrap shrink-0 cursor-pointer self-start sm:self-center"
        >
          Manage Trusted Contacts
        </button>
      </div>

      {/* Editable Profile Form */}
      <form onSubmit={handleSave} className="bg-white rounded-xl border border-slate-200 p-6 space-y-6">
        {saved && (
          <div className="p-3.5 rounded-lg border border-teal-200 bg-teal-50 text-xs font-medium text-teal-900 flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 text-teal-700" />
            Profile and route safety preferences saved.
          </div>
        )}

        <div>
          <h3 className="font-display text-base font-bold text-[#111936] mb-4">
            Personal &amp; Commute Details
          </h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label htmlFor="prof-name" className="block text-xs font-semibold text-slate-700 mb-1">
                Full Name
              </label>
              <input
                id="prof-name"
                type="text"
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 text-sm text-slate-900 focus:border-violet-600 focus:outline-none"
                required
              />
            </div>

            <div>
              <label htmlFor="prof-email" className="block text-xs font-semibold text-slate-700 mb-1">
                Email Address {currentUser.emailVerified ? '(Verified)' : '(Demo)'}
              </label>
              <input
                id="prof-email"
                type="email"
                value={email}
                readOnly
                className="w-full px-3.5 py-2.5 rounded-lg border border-slate-200 bg-slate-50 text-sm text-slate-600 cursor-not-allowed"
              />
            </div>

            <div>
              <label htmlFor="prof-phone" className="block text-xs font-semibold text-slate-700 mb-1">
                Mobile Number
              </label>
              <input
                id="prof-phone"
                type="tel"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 text-sm text-slate-900 focus:border-violet-600 focus:outline-none"
              />
            </div>

            <div>
              <label htmlFor="prof-role" className="block text-xs font-semibold text-slate-700 mb-1">
                Commuter Category
              </label>
              <select
                id="prof-role"
                value={role}
                onChange={(e) => setRole(e.target.value as CommuterRole)}
                className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 text-sm text-slate-900 bg-white focus:border-violet-600 focus:outline-none"
              >
                <option value="College Student">College Student</option>
                <option value="Working Professional">Working Professional</option>
                <option value="Researcher / Postgraduate">Researcher / Postgraduate</option>
                <option value="Other">Other</option>
              </select>
            </div>

            <div>
              <label htmlFor="prof-inst" className="block text-xs font-semibold text-slate-700 mb-1">
                College / Workplace
              </label>
              <input
                id="prof-inst"
                type="text"
                value={institution}
                onChange={(e) => setInstitution(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 text-sm text-slate-900 focus:border-violet-600 focus:outline-none"
              />
            </div>

            <div>
              <label htmlFor="prof-hub" className="block text-xs font-semibold text-slate-700 mb-1">
                Primary Kolkata Hub
              </label>
              <input
                id="prof-hub"
                type="text"
                value={primaryHub}
                onChange={(e) => setPrimaryHub(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 text-sm text-slate-900 focus:border-violet-600 focus:outline-none"
              />
            </div>

            <div className="sm:col-span-2">
              <label htmlFor="prof-home" className="block text-xs font-semibold text-slate-700 mb-1">
                Home Neighbourhood (City Area Only)
              </label>
              <input
                id="prof-home"
                type="text"
                value={homeNeighborhood}
                onChange={(e) => setHomeNeighborhood(e.target.value)}
                placeholder="e.g. Ballygunge, South Kolkata"
                className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 text-sm text-slate-900 focus:border-violet-600 focus:outline-none"
              />
            </div>
          </div>
        </div>

        <div className="pt-5 border-t border-slate-200">
          <h3 className="font-display text-base font-bold text-[#111936] mb-3.5">
            Route Safety Preferences
          </h3>

          <div className="space-y-3">
            <label className="flex items-start gap-3 text-sm text-slate-700 cursor-pointer">
              <input
                type="checkbox"
                checked={preferWellLit}
                onChange={(e) => setPreferWellLit(e.target.checked)}
                className="mt-1 h-4 w-4 rounded border-slate-300 text-violet-700 focus:ring-violet-600 cursor-pointer"
              />
              <span>
                <strong className="text-[#111936] block">
                  Default to Safety Context Arterial Routes
                </strong>
                <span className="text-xs text-slate-500">
                  Highlight well-lit main avenues ahead of direct inner connectors in the Journey
                  Planner.
                </span>
              </span>
            </label>

            <label className="flex items-start gap-3 text-sm text-slate-700 cursor-pointer">
              <input
                type="checkbox"
                checked={prioritizeMetro}
                onChange={(e) => setPrioritizeMetro(e.target.checked)}
                className="mt-1 h-4 w-4 rounded border-slate-300 text-violet-700 focus:ring-violet-600 cursor-pointer"
              />
              <span>
                <strong className="text-[#111936] block">
                  Highlight Nearby Metro Stations &amp; 24/7 Police Landmarks
                </strong>
                <span className="text-xs text-slate-500">
                  Keep landmark pins enabled by default when viewing the Kolkata map.
                </span>
              </span>
            </label>

            <div className="pt-2 max-w-xs">
              <label
                htmlFor="prof-threshold"
                className="block text-xs font-semibold text-slate-700 mb-1"
              >
                Evening Commute Context Starts At
              </label>
              <input
                id="prof-threshold"
                type="time"
                value={eveningThreshold}
                onChange={(e) => setEveningThreshold(e.target.value)}
                className="px-3.5 py-2 rounded-lg border border-slate-300 text-sm font-mono tabular-nums text-slate-900 focus:border-violet-600 focus:outline-none"
              />
            </div>
          </div>
        </div>

        <div className="pt-4 border-t border-slate-100 flex justify-end">
          <button
            type="submit"
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg text-sm font-semibold text-white bg-violet-700 hover:bg-violet-800 transition-colors cursor-pointer"
          >
            <Save className="w-4 h-4" />
            Save Changes
          </button>
        </div>
      </form>
    </div>
  );
};
