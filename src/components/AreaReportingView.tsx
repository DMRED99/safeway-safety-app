import React, { useMemo, useState } from 'react';
import { CheckCircle2, Info, MapPin, Plus, Search } from 'lucide-react';
import { KOLKATA_LOCATIONS, REPORT_CATEGORY_META } from '../data/kolkataData';
import { AreaReport, ReportCategory, ReportSeverity, UserProfile } from '../types';
import { KolkataMap } from './KolkataMap';

interface AreaReportingViewProps {
  currentUser: UserProfile | null;
  reports: AreaReport[];
  onAddReport: (report: AreaReport) => void;
}

export const AreaReportingView: React.FC<AreaReportingViewProps> = ({
  currentUser,
  reports,
  onAddReport,
}) => {
  const [filterCategory, setFilterCategory] = useState<'all' | ReportCategory>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [focusedReportId, setFocusedReportId] = useState<string | null>(null);

  // Submission form state
  const [title, setTitle] = useState('');
  const [locality, setLocality] = useState('Salt Lake Sector V');
  const [category, setCategory] = useState<ReportCategory>('poorly-lit');
  const [severity, setSeverity] = useState<ReportSeverity>('Moderate');
  const [observedWindow, setObservedWindow] = useState('After 8:00 PM');
  const [description, setDescription] = useState('');
  const [pickedCoords, setPickedCoords] = useState<{ lat: number; lng: number }>({
    lat: 22.5736,
    lng: 88.4316,
  });
  const [submittedSuccess, setSubmittedSuccess] = useState(false);

  const filteredReports = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return reports.filter((r) => {
      if (filterCategory !== 'all' && r.category !== filterCategory) return false;
      if (!q) return true;
      return (
        r.title.toLowerCase().includes(q) ||
        r.locality.toLowerCase().includes(q) ||
        r.description.toLowerCase().includes(q)
      );
    });
  }, [reports, filterCategory, searchQuery]);

  const handleSelectPresetLocality = (locId: string) => {
    const loc = KOLKATA_LOCATIONS.find((l) => l.id === locId);
    if (!loc) return;
    setLocality(loc.locality);
    setPickedCoords({ lat: loc.lat, lng: loc.lng });
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !description.trim()) return;

    const newReport: AreaReport = {
      id: `rep_user_${Date.now()}`,
      title: title.trim(),
      locality: locality.trim() || 'Kolkata',
      lat: pickedCoords.lat,
      lng: pickedCoords.lng,
      category,
      severity,
      description: description.trim(),
      observedWindow,
      reportedAt: 'Just now',
      reportedBy: currentUser?.fullName ?? 'Session Commuter',
      isSampleData: false,
    };

    onAddReport(newReport);
    setFocusedReportId(newReport.id);
    setTitle('');
    setDescription('');
    setSubmittedSuccess(true);
    window.setTimeout(() => setSubmittedSuccess(false), 3500);
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-2xl sm:text-3xl font-bold text-[#111936] tracking-tight">
          Kolkata Area Reporting
        </h1>
        <p className="mt-1 text-sm text-slate-600">
          Report poorly lit streets, isolated approaches, or late-evening transport gaps to build
          shared commute awareness.
        </p>
      </div>

      {/* Transparent Sample Demonstration Data Banner */}
      <div className="rounded-xl border border-violet-200 bg-violet-50/70 px-4 py-3.5 flex items-start gap-3">
        <Info className="w-4 h-4 text-violet-700 shrink-0 mt-0.5" />
        <p className="text-xs text-violet-950 leading-relaxed">
          <strong>Demonstration Data Notice:</strong> Pre-populated markers and listings below are
          labelled <strong>Sample demonstration data</strong> created for this prototype. New
          reports you submit appear immediately on the map and persist locally in your browser
          session.
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left: Report Submission Form */}
        <div className="lg:col-span-5 bg-white rounded-xl border border-slate-200 p-5">
          <h2 className="font-display text-lg font-bold text-[#111936]">Submit Area Observation</h2>
          <p className="text-xs text-slate-500 mt-1">
            Click anywhere on the Kolkata map to drop a pin, or choose a nearby locality below.
          </p>

          {submittedSuccess && (
            <div className="mt-4 p-3 rounded-lg border border-teal-200 bg-teal-50 text-xs text-teal-900 flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 text-teal-700 shrink-0" />
              Observation added to the Kolkata map and local feed.
            </div>
          )}

          <form onSubmit={handleSubmit} className="mt-4 space-y-3.5">
            <div>
              <label
                htmlFor="rep-category"
                className="block text-xs font-semibold text-slate-700 mb-1"
              >
                Observation Type
              </label>
              <select
                id="rep-category"
                value={category}
                onChange={(e) => setCategory(e.target.value as ReportCategory)}
                className="w-full px-3 py-2.5 rounded-lg border border-slate-300 text-sm text-slate-900 bg-white focus:border-violet-600 focus:outline-none"
              >
                <option value="poorly-lit">Poorly Lit Road</option>
                <option value="isolated-area">Isolated Area</option>
                <option value="transport-difficulty">Transport Difficulty (Bus / Auto / Cab)</option>
                <option value="unsafe-stop">Crowded or Unsafe Stop</option>
                <option value="well-lit-safe">Well-Lit Active Stretch (Positive Note)</option>
              </select>
            </div>

            <div>
              <label
                htmlFor="rep-title"
                className="block text-xs font-semibold text-slate-700 mb-1"
              >
                Short Headline
              </label>
              <input
                id="rep-title"
                type="text"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="e.g. Broken streetlights near Salt Lake bus bay"
                className="w-full px-3 py-2.5 rounded-lg border border-slate-300 text-sm text-slate-900 focus:border-violet-600 focus:outline-none"
                required
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label
                  htmlFor="rep-preset"
                  className="block text-xs font-semibold text-slate-700 mb-1"
                >
                  Quick Kolkata Area
                </label>
                <select
                  id="rep-preset"
                  onChange={(e) => handleSelectPresetLocality(e.target.value)}
                  defaultValue=""
                  className="w-full px-3 py-2.5 rounded-lg border border-slate-300 text-sm text-slate-900 bg-white focus:border-violet-600 focus:outline-none"
                >
                  <option value="" disabled>
                    Jump to hub...
                  </option>
                  {KOLKATA_LOCATIONS.map((loc) => (
                    <option key={loc.id} value={loc.id}>
                      {loc.name}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label
                  htmlFor="rep-locality"
                  className="block text-xs font-semibold text-slate-700 mb-1"
                >
                  Locality Name
                </label>
                <input
                  id="rep-locality"
                  type="text"
                  value={locality}
                  onChange={(e) => setLocality(e.target.value)}
                  className="w-full px-3 py-2.5 rounded-lg border border-slate-300 text-sm text-slate-900 focus:border-violet-600 focus:outline-none"
                  required
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label
                  htmlFor="rep-severity"
                  className="block text-xs font-semibold text-slate-700 mb-1"
                >
                  Caution Level
                </label>
                <select
                  id="rep-severity"
                  value={severity}
                  onChange={(e) => setSeverity(e.target.value as ReportSeverity)}
                  className="w-full px-3 py-2.5 rounded-lg border border-slate-300 text-sm text-slate-900 bg-white focus:border-violet-600 focus:outline-none"
                >
                  <option value="Low">Low</option>
                  <option value="Moderate">Moderate</option>
                  <option value="High">High</option>
                </select>
              </div>
              <div>
                <label
                  htmlFor="rep-window"
                  className="block text-xs font-semibold text-slate-700 mb-1"
                >
                  Observed Window
                </label>
                <select
                  id="rep-window"
                  value={observedWindow}
                  onChange={(e) => setObservedWindow(e.target.value)}
                  className="w-full px-3 py-2.5 rounded-lg border border-slate-300 text-sm text-slate-900 bg-white focus:border-violet-600 focus:outline-none"
                >
                  <option value="After 7:00 PM">After 7:00 PM</option>
                  <option value="After 8:00 PM">After 8:00 PM</option>
                  <option value="Late Night (10 PM+)">Late Night (10 PM+)</option>
                  <option value="Early Morning">Early Morning</option>
                  <option value="All Day">All Day</option>
                </select>
              </div>
            </div>

            <div>
              <label
                htmlFor="rep-desc"
                className="block text-xs font-semibold text-slate-700 mb-1"
              >
                Practical Details for Fellow Commuters
              </label>
              <textarea
                id="rep-desc"
                rows={3}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Describe street lighting, footfall, or a safer nearby road/stop to use instead."
                className="w-full px-3 py-2.5 rounded-lg border border-slate-300 text-sm text-slate-900 focus:border-violet-600 focus:outline-none resize-none"
                required
              />
            </div>

            <div className="flex items-center justify-between text-xs text-slate-500 pt-1">
              <span className="inline-flex items-center gap-1.5">
                <MapPin className="w-3.5 h-3.5 text-violet-700" />
                Pin:{' '}
                <span className="font-mono tabular-nums text-slate-700">
                  {pickedCoords.lat.toFixed(4)}, {pickedCoords.lng.toFixed(4)}
                </span>
              </span>
              <span>Click map to adjust</span>
            </div>

            <button
              type="submit"
              className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg text-sm font-semibold text-white bg-violet-700 hover:bg-violet-800 transition-colors cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              Post Observation to Map
            </button>
          </form>
        </div>

        {/* Right: Interactive Map + Filterable Feed */}
        <div className="lg:col-span-7 space-y-5">
          <div className="bg-white rounded-xl border border-slate-200 p-4">
            <KolkataMap
              heightClass="h-[380px] sm:h-[420px]"
              reports={filteredReports}
              pickedPoint={pickedCoords}
              focusedReportId={focusedReportId}
              onMapClick={(lat, lng) => setPickedCoords({ lat, lng })}
              interactiveHint="Click anywhere on the map to set coordinates for a new area observation."
            />
          </div>

          {/* Filter & Search Bar + Reports Feed */}
          <div className="bg-white rounded-xl border border-slate-200 overflow-hidden">
            <div className="p-4 border-b border-slate-200 space-y-3">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <h2 className="font-display text-base font-bold text-[#111936]">
                  Reported Kolkata Locations ({filteredReports.length})
                </h2>
                <div className="relative w-full sm:w-64">
                  <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Filter by locality or keyword..."
                    className="w-full pl-9 pr-3 py-1.5 rounded-lg border border-slate-300 text-xs text-slate-900 focus:border-violet-600 focus:outline-none"
                  />
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-1.5">
                {(
                  [
                    { id: 'all', label: 'All Reports' },
                    { id: 'poorly-lit', label: 'Poor Lighting' },
                    { id: 'isolated-area', label: 'Isolated Areas' },
                    { id: 'transport-difficulty', label: 'Transport Gaps' },
                    { id: 'well-lit-safe', label: 'Well-Lit Corridors' },
                  ] as const
                ).map((tab) => (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setFilterCategory(tab.id)}
                    className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors whitespace-nowrap cursor-pointer ${
                      filterCategory === tab.id
                        ? 'bg-[#111936] text-white'
                        : 'bg-slate-100 text-slate-700 hover:bg-slate-200/70'
                    }`}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>
            </div>

            {filteredReports.length === 0 ? (
              <div className="p-8 text-center text-sm text-slate-500">
                No area reports match the current filter.
              </div>
            ) : (
              <div className="divide-y divide-slate-100 max-h-[420px] overflow-y-auto">
                {filteredReports.map((rep) => {
                  const meta = REPORT_CATEGORY_META[rep.category];
                  const isFocused = focusedReportId === rep.id;
                  return (
                    <button
                      key={rep.id}
                      type="button"
                      onClick={() => setFocusedReportId(rep.id)}
                      className={`w-full text-left p-4 transition-colors cursor-pointer ${
                        isFocused ? 'bg-violet-50/50' : 'hover:bg-slate-50'
                      }`}
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                        <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
                          <span className={`font-semibold ${meta.textClass}`}>{meta.label}</span>
                          <span className="text-slate-300" aria-hidden="true">
                            ·
                          </span>
                          <span className="text-slate-600">{rep.severity} caution</span>
                          <span className="text-slate-300" aria-hidden="true">
                            ·
                          </span>
                          <span className="text-slate-500">
                            {rep.isSampleData
                              ? 'Sample demonstration data'
                              : 'Your session report'}
                          </span>
                        </div>
                        <span className="text-slate-400">{rep.reportedAt}</span>
                      </div>

                      <h3 className="mt-1.5 font-display text-sm font-bold text-[#111936]">
                        {rep.title}
                      </h3>
                      <p className="mt-1 text-xs text-slate-600 leading-relaxed">
                        {rep.description}
                      </p>
                      <p className="mt-2 text-[11px] text-slate-500">
                        {rep.locality} · Observed: {rep.observedWindow}
                      </p>
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
