import React, { useState } from 'react';
import {
  ArrowRight,
  Clock,
  MapPin,
  Phone,
  Plus,
  Route,
  ShieldAlert,
  UserPlus,
} from 'lucide-react';
import { KOLKATA_LOCATIONS } from '../data/kolkataData';
import {
  AppView,
  AreaReport,
  EmergencyContact,
  SavedJourney,
  UserProfile,
} from '../types';
import { KolkataMap } from './KolkataMap';

interface DashboardViewProps {
  currentUser: UserProfile | null;
  journeys: SavedJourney[];
  contacts: EmergencyContact[];
  areaReports: AreaReport[];
  onNavigate: (view: AppView) => void;
  onQuickPlanRoute: (originId: string, destinationId: string) => void;
  onAddContact: (contact: Omit<EmergencyContact, 'id'>) => void;
  onOpenAuth: (mode: 'login' | 'register') => void;
}

export const DashboardView: React.FC<DashboardViewProps> = ({
  currentUser,
  journeys,
  contacts,
  areaReports,
  onNavigate,
  onQuickPlanRoute,
  onAddContact,
  onOpenAuth,
}) => {
  const [originId, setOriginId] = useState('loc_sec5');
  const [destinationId, setDestinationId] = useState('loc_ballygunge');
  const [showAddContact, setShowAddContact] = useState(false);
  const [newContactName, setNewContactName] = useState('');
  const [newContactRel, setNewContactRel] = useState('');
  const [newContactPhone, setNewContactPhone] = useState('');

  const hour = new Date().getHours();
  const greeting =
    hour < 12 ? 'Good morning' : hour < 17 ? 'Good afternoon' : 'Good evening';
  const displayName = currentUser ? currentUser.fullName.split(' ')[0] : 'Commuter';

  const handlePlanSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (originId === destinationId) return;
    onQuickPlanRoute(originId, destinationId);
  };

  const handleAddContactSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newContactName.trim() || !newContactPhone.trim()) return;
    onAddContact({
      name: newContactName.trim(),
      relationship: newContactRel.trim() || 'Trusted Contact',
      phone: newContactPhone.trim(),
      notifyInDemoSos: true,
    });
    setNewContactName('');
    setNewContactRel('');
    setNewContactPhone('');
    setShowAddContact(false);
  };

  const activeContactsCount = contacts.filter((c) => c.notifyInDemoSos).length;
  const cautionReportsCount = areaReports.filter((r) => r.category !== 'well-lit-safe').length;

  return (
    <div className="space-y-6">
      {/* Welcome Header */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div>
          <p className="text-sm font-medium text-violet-700">
            {currentUser
              ? `${currentUser.role} · ${currentUser.primaryHub}`
              : 'Guest Preview · Kolkata Commuter Hub'}
          </p>
          <h1 className="mt-1 font-display text-2xl sm:text-3xl font-bold text-[#111936] tracking-tight">
            {greeting}, {displayName}.
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Review Kolkata corridor context, plan a safer route, or update your trusted contacts.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {!currentUser && (
            <button
              type="button"
              onClick={() => onOpenAuth('register')}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-semibold text-[#111936] bg-white border border-slate-200 hover:bg-slate-50 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <UserPlus className="w-4 h-4 text-violet-700" />
              Create Profile
            </button>
          )}
          <button
            type="button"
            onClick={() => onNavigate('planner')}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-semibold text-white bg-violet-700 hover:bg-violet-800 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Route className="w-4 h-4" />
            Open Journey Planner
          </button>
        </div>
      </div>

      {/* Clean Single-Row Summary Metrics (Hairline Dividers, Zero Pill Clutter) */}
      <div className="bg-white rounded-xl border border-slate-200 grid grid-cols-2 lg:grid-cols-4 divide-y lg:divide-y-0 lg:divide-x divide-slate-200">
        <div className="p-5">
          <p className="text-xs font-medium text-slate-500">Logged Journeys</p>
          <p className="mt-1.5 font-mono tabular-nums text-2xl font-semibold text-[#111936]">
            {journeys.length}
          </p>
          <p className="mt-1 text-xs text-slate-500">Saved in your activity list</p>
        </div>
        <div className="p-5">
          <p className="text-xs font-medium text-slate-500">Trusted Contacts</p>
          <p className="mt-1.5 font-mono tabular-nums text-2xl font-semibold text-[#111936]">
            {activeContactsCount} / {contacts.length}
          </p>
          <p className="mt-1 text-xs text-slate-500">Selected for SOS demo preview</p>
        </div>
        <div className="p-5">
          <p className="text-xs font-medium text-slate-500">Kolkata Area Notes</p>
          <p className="mt-1.5 font-mono tabular-nums text-2xl font-semibold text-[#111936]">
            {cautionReportsCount}
          </p>
          <p className="mt-1 text-xs text-slate-500">Includes sample demonstration data</p>
        </div>
        <div className="p-5">
          <p className="text-xs font-medium text-slate-500">India Emergency Line</p>
          <a
            href="tel:112"
            className="mt-1.5 inline-block font-mono tabular-nums text-2xl font-semibold text-rose-600 hover:underline"
          >
            112
          </a>
          <p className="mt-1 text-xs text-slate-500">ERSS 24/7 · Women Helpline 1091</p>
        </div>
      </div>

      {/* Main Split: Interactive Kolkata Map + Quick Journey Planner */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <div className="lg:col-span-8 bg-white rounded-xl border border-slate-200 p-5">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-4">
            <div>
              <h2 className="font-display text-lg font-bold text-[#111936]">
                Interactive Kolkata Safety Map
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                OpenStreetMap view with Police Stations (P), Metro (M), 24/7 Hospitals (H), and
                sample demonstration area reports.
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('reports')}
              className="text-xs font-semibold text-violet-700 hover:text-violet-900 whitespace-nowrap shrink-0 cursor-pointer self-start sm:self-auto"
            >
              Report an Area →
            </button>
          </div>

          <KolkataMap
            heightClass="h-[380px] sm:h-[420px]"
            reports={areaReports}
            showLandmarksDefault={true}
            showReportsDefault={true}
          />
        </div>

        {/* Quick Journey Planning Panel */}
        <div className="lg:col-span-4 space-y-6">
          <div className="bg-white rounded-xl border border-slate-200 p-5">
            <h2 className="font-display text-lg font-bold text-[#111936]">Quick Journey Plan</h2>
            <p className="text-xs text-slate-500 mt-1">
              Compare shortest distance against arterial safety context in Kolkata.
            </p>

            <form onSubmit={handlePlanSubmit} className="mt-4 space-y-3.5">
              <div>
                <label
                  htmlFor="dash-origin"
                  className="block text-xs font-semibold text-slate-700 mb-1"
                >
                  Starting Point
                </label>
                <select
                  id="dash-origin"
                  value={originId}
                  onChange={(e) => setOriginId(e.target.value)}
                  className="w-full px-3 py-2.5 rounded-lg border border-slate-300 text-sm text-slate-900 bg-white focus:border-violet-600 focus:outline-none"
                >
                  {KOLKATA_LOCATIONS.map((loc) => (
                    <option key={loc.id} value={loc.id}>
                      {loc.name}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label
                  htmlFor="dash-dest"
                  className="block text-xs font-semibold text-slate-700 mb-1"
                >
                  Destination
                </label>
                <select
                  id="dash-dest"
                  value={destinationId}
                  onChange={(e) => setDestinationId(e.target.value)}
                  className="w-full px-3 py-2.5 rounded-lg border border-slate-300 text-sm text-slate-900 bg-white focus:border-violet-600 focus:outline-none"
                >
                  {KOLKATA_LOCATIONS.map((loc) => (
                    <option key={loc.id} value={loc.id}>
                      {loc.name}
                    </option>
                  ))}
                </select>
              </div>

              {originId === destinationId && (
                <p className="text-xs text-rose-600">
                  Choose a different destination from your starting point.
                </p>
              )}

              <button
                type="submit"
                disabled={originId === destinationId}
                className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg text-sm font-semibold text-white bg-[#111936] hover:bg-violet-700 disabled:opacity-50 transition-colors cursor-pointer"
              >
                Compare Routes on Map
                <ArrowRight className="w-4 h-4" />
              </button>
            </form>
          </div>

          {/* Emergency Readiness Shortcut Card */}
          <div className="bg-white rounded-xl border border-slate-200 p-5">
            <div className="flex items-start justify-between gap-3">
              <div>
                <h3 className="font-display text-base font-bold text-[#111936]">
                  SOS Demonstration Mode
                </h3>
                <p className="text-xs text-slate-600 mt-1 leading-relaxed">
                  Review your trusted contacts and test the check-in workflow without dispatching
                  real emergency alerts.
                </p>
              </div>
              <ShieldAlert className="w-5 h-5 text-rose-600 shrink-0 mt-0.5" />
            </div>
            <div className="mt-4 flex items-center gap-2.5">
              <button
                type="button"
                onClick={() => onNavigate('sos')}
                className="flex-1 px-3.5 py-2 rounded-lg text-xs font-semibold text-white bg-rose-600 hover:bg-rose-700 transition-colors cursor-pointer"
              >
                Open SOS Interface
              </button>
              <button
                type="button"
                onClick={() => onNavigate('safety')}
                className="px-3.5 py-2 rounded-lg text-xs font-semibold text-slate-700 border border-slate-200 hover:bg-slate-50 transition-colors cursor-pointer whitespace-nowrap"
              >
                India Helplines
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Bottom Split: Recent Journey Activity + Emergency Contacts */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Recent Journey Activity */}
        <div className="lg:col-span-7 bg-white rounded-xl border border-slate-200 overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between">
            <div>
              <h2 className="font-display text-base font-bold text-[#111936]">
                Recent Journey Activity
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Click any past route to reload it in the Journey Planner.
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('planner')}
              className="text-xs font-semibold text-violet-700 hover:underline cursor-pointer"
            >
              Plan New
            </button>
          </div>

          {journeys.length === 0 ? (
            <div className="p-8 text-center">
              <p className="text-sm text-slate-600">No journeys saved yet.</p>
              <button
                type="button"
                onClick={() => onNavigate('planner')}
                className="mt-3 px-4 py-2 rounded-lg text-xs font-semibold text-white bg-violet-700 cursor-pointer"
              >
                Plan First Journey
              </button>
            </div>
          ) : (
            <div className="divide-y divide-slate-100">
              {journeys.slice(0, 5).map((journey) => (
                <button
                  key={journey.id}
                  type="button"
                  onClick={() => {
                    if (journey.originId && journey.destinationId) {
                      onQuickPlanRoute(journey.originId, journey.destinationId);
                    } else {
                      onNavigate('planner');
                    }
                  }}
                  className="w-full px-5 py-3.5 hover:bg-slate-50 transition-colors text-left flex flex-col sm:flex-row sm:items-center justify-between gap-2 cursor-pointer"
                >
                  <div className="min-w-0">
                    <p className="text-sm font-semibold text-[#111936] truncate">
                      {journey.originName} → {journey.destinationName}
                    </p>
                    <div className="mt-1 flex flex-wrap items-center gap-x-2.5 gap-y-0.5 text-xs text-slate-500">
                      <span
                        className={
                          journey.routeType === 'Safer Context Route'
                            ? 'text-violet-700 font-medium'
                            : 'text-slate-600'
                        }
                      >
                        {journey.routeType}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span className="inline-flex items-center gap-1">
                        <Clock className="w-3 h-3" />
                        {journey.savedAt}
                      </span>
                    </div>
                  </div>

                  <div className="flex items-center gap-4 shrink-0 font-mono tabular-nums text-xs text-slate-700">
                    <span>{journey.distanceKm.toFixed(1)} km</span>
                    <span className="font-semibold text-[#111936]">{journey.durationMin} min</span>
                  </div>
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Emergency Contacts Panel */}
        <div className="lg:col-span-5 bg-white rounded-xl border border-slate-200 overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between">
            <div>
              <h2 className="font-display text-base font-bold text-[#111936]">
                Emergency Contacts
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Trusted people linked to your SOS demonstration profile.
              </p>
            </div>
            <button
              type="button"
              onClick={() => setShowAddContact((v) => !v)}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-semibold text-violet-700 bg-violet-50 hover:bg-violet-100 transition-colors cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              Add
            </button>
          </div>

          {showAddContact && (
            <form
              onSubmit={handleAddContactSubmit}
              className="p-4 bg-slate-50 border-b border-slate-200 space-y-2.5"
            >
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <input
                  type="text"
                  value={newContactName}
                  onChange={(e) => setNewContactName(e.target.value)}
                  placeholder="Contact Name"
                  className="px-3 py-2 rounded-lg border border-slate-300 bg-white text-xs text-slate-900 focus:border-violet-600 focus:outline-none"
                  required
                />
                <input
                  type="text"
                  value={newContactRel}
                  onChange={(e) => setNewContactRel(e.target.value)}
                  placeholder="Relationship (e.g. Sister)"
                  className="px-3 py-2 rounded-lg border border-slate-300 bg-white text-xs text-slate-900 focus:border-violet-600 focus:outline-none"
                />
              </div>
              <div className="flex items-center gap-2">
                <input
                  type="tel"
                  value={newContactPhone}
                  onChange={(e) => setNewContactPhone(e.target.value)}
                  placeholder="+91 98300 00000"
                  className="flex-1 px-3 py-2 rounded-lg border border-slate-300 bg-white text-xs text-slate-900 focus:border-violet-600 focus:outline-none"
                  required
                />
                <button
                  type="submit"
                  className="px-3.5 py-2 rounded-lg text-xs font-semibold text-white bg-[#111936] hover:bg-violet-700 cursor-pointer"
                >
                  Save
                </button>
              </div>
            </form>
          )}

          <div className="divide-y divide-slate-100">
            {contacts.map((contact) => (
              <div
                key={contact.id}
                className="px-5 py-3.5 flex items-center justify-between gap-3"
              >
                <div className="min-w-0">
                  <p className="text-sm font-semibold text-[#111936] truncate">{contact.name}</p>
                  <p className="text-xs text-slate-500">
                    {contact.relationship} ·{' '}
                    <span className="font-mono tabular-nums">{contact.phone}</span>
                  </p>
                </div>
                <a
                  href={`tel:${contact.phone.replace(/\s+/g, '')}`}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium text-slate-700 border border-slate-200 hover:bg-slate-50 shrink-0"
                >
                  <Phone className="w-3.5 h-3.5 text-violet-700" />
                  Call
                </a>
              </div>
            ))}
          </div>

          <div className="px-5 py-3 bg-slate-50 border-t border-slate-100 flex items-center justify-between text-xs">
            <span className="text-slate-500 inline-flex items-center gap-1.5">
              <MapPin className="w-3.5 h-3.5 text-slate-400" />
              Kolkata SOS Readiness
            </span>
            <button
              type="button"
              onClick={() => onNavigate('sos')}
              className="font-semibold text-violet-700 hover:underline cursor-pointer"
            >
              Manage in SOS →
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
