import React, { useMemo, useState } from 'react';
import { Check, Copy, Phone, Search } from 'lucide-react';
import {
  COMMUTE_CHECKLIST_ITEMS,
  INDIA_EMERGENCY_RESOURCES,
  SAFETY_GUIDES,
} from '../data/kolkataData';
import { safewayRepo } from '../services/storage';
import { EmergencyResource } from '../types';

export const SafetyInfoView: React.FC = () => {
  const [resourceFilter, setResourceFilter] = useState<'All' | EmergencyResource['category']>(
    'All'
  );
  const [search, setSearch] = useState('');
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [checklist, setChecklist] = useState<Record<string, boolean>>(() =>
    safewayRepo.getChecklistState()
  );

  const filteredResources = useMemo(() => {
    const q = search.trim().toLowerCase();
    return INDIA_EMERGENCY_RESOURCES.filter((res) => {
      if (resourceFilter !== 'All' && res.category !== resourceFilter) return false;
      if (!q) return true;
      return (
        res.title.toLowerCase().includes(q) ||
        res.number.includes(q) ||
        res.description.toLowerCase().includes(q)
      );
    });
  }, [resourceFilter, search]);

  const handleCopyNumber = async (id: string, num: string) => {
    try {
      await navigator.clipboard.writeText(num);
    } catch {
      // Ignore if clipboard blocked
    }
    setCopiedId(id);
    window.setTimeout(() => setCopiedId(null), 1800);
  };

  const toggleChecklistItem = (id: string) => {
    const next = { ...checklist, [id]: !checklist[id] };
    setChecklist(next);
    safewayRepo.saveChecklistState(next);
  };

  const completedCount = COMMUTE_CHECKLIST_ITEMS.filter((item) => checklist[item.id]).length;

  return (
    <div className="space-y-8">
      <div>
        <h1 className="font-display text-2xl sm:text-3xl font-bold text-[#111936] tracking-tight">
          Safety Information &amp; India Emergency Resources
        </h1>
        <p className="mt-1 text-sm text-slate-600 max-w-2xl">
          Verified national and West Bengal helpline numbers alongside practical commute guidance
          for students and working women in Kolkata.
        </p>
      </div>

      {/* Emergency Helplines Section */}
      <section className="bg-white rounded-xl border border-slate-200 overflow-hidden">
        <div className="p-5 border-b border-slate-200 flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <h2 className="font-display text-lg font-bold text-[#111936]">
              Emergency Helplines in India &amp; Kolkata
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Tap Call to open your phone dialer directly, or copy any helpline number.
            </p>
          </div>

          <div className="relative w-full md:w-64">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search helpline or number..."
              className="w-full pl-9 pr-3 py-2 rounded-lg border border-slate-300 text-xs text-slate-900 focus:border-violet-600 focus:outline-none"
            />
          </div>
        </div>

        <div className="px-5 py-3 bg-slate-50 border-b border-slate-200 flex flex-wrap items-center gap-1.5">
          {(['All', 'Emergency', 'Women Safety', 'Transit', 'Cyber & Legal'] as const).map(
            (cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => setResourceFilter(cat)}
                className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors whitespace-nowrap cursor-pointer ${
                  resourceFilter === cat
                    ? 'bg-[#111936] text-white'
                    : 'bg-white text-slate-700 border border-slate-200 hover:bg-slate-100'
                }`}
              >
                {cat}
              </button>
            )
          )}
        </div>

        <div className="divide-y divide-slate-100">
          {filteredResources.map((res) => (
            <div
              key={res.id}
              className="p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
            >
              <div className="min-w-0 max-w-2xl">
                <div className="flex flex-wrap items-center gap-x-2.5 gap-y-0.5 text-xs text-slate-500">
                  <span className="font-semibold text-violet-700">{res.category}</span>
                  <span aria-hidden="true">·</span>
                  <span>{res.scope}</span>
                  <span aria-hidden="true">·</span>
                  <span>{res.availability}</span>
                </div>
                <h3 className="mt-1 font-display text-base font-bold text-[#111936]">
                  {res.title}
                </h3>
                <p className="mt-1 text-xs sm:text-sm text-slate-600 leading-relaxed">
                  {res.description}
                </p>
              </div>

              <div className="flex items-center gap-2.5 shrink-0">
                <span className="font-mono tabular-nums text-lg font-bold text-[#111936] mr-1">
                  {res.number}
                </span>
                <button
                  type="button"
                  onClick={() => handleCopyNumber(res.id, res.number)}
                  className="inline-flex items-center justify-center w-9 h-9 rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-50 cursor-pointer"
                  aria-label={`Copy ${res.number}`}
                  title="Copy number"
                >
                  {copiedId === res.id ? (
                    <Check className="w-4 h-4 text-teal-600" />
                  ) : (
                    <Copy className="w-4 h-4" />
                  )}
                </button>
                <a
                  href={`tel:${res.number}`}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-semibold text-white bg-rose-600 hover:bg-rose-700 transition-colors whitespace-nowrap"
                >
                  <Phone className="w-3.5 h-3.5" />
                  Call
                </a>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Practical Safety Guidance + Personal Readiness Checklist */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <div className="lg:col-span-8 space-y-4">
          <h2 className="font-display text-xl font-bold text-[#111936]">
            Practical Kolkata Commute Guidance
          </h2>

          <div className="grid grid-cols-1 gap-4">
            {SAFETY_GUIDES.map((guide, idx) => (
              <article
                key={guide.id}
                className="bg-white rounded-xl border border-slate-200 p-5 sm:p-6"
              >
                <p className="text-xs font-semibold text-violet-700">
                  0{idx + 1}. {guide.category}
                </p>
                <h3 className="mt-1 font-display text-lg font-bold text-[#111936]">
                  {guide.title}
                </h3>
                <p className="mt-1.5 text-sm text-slate-600 leading-relaxed">{guide.summary}</p>
                <ul className="mt-4 pt-4 border-t border-slate-100 space-y-2.5 text-sm text-slate-700">
                  {guide.steps.map((step, sIdx) => (
                    <li key={sIdx} className="flex items-start gap-2.5 leading-relaxed">
                      <span className="font-mono text-xs font-semibold text-slate-400 mt-1">
                        {sIdx + 1}.
                      </span>
                      <span>{step}</span>
                    </li>
                  ))}
                </ul>
              </article>
            ))}
          </div>
        </div>

        {/* Interactive Personal Commute Readiness Checklist */}
        <aside className="lg:col-span-4 bg-white rounded-xl border border-slate-200 p-5 sticky top-20">
          <div className="flex items-center justify-between gap-2">
            <h2 className="font-display text-base font-bold text-[#111936]">
              Commute Readiness Checklist
            </h2>
            <span className="font-mono tabular-nums text-xs font-semibold text-violet-700">
              {completedCount}/{COMMUTE_CHECKLIST_ITEMS.length}
            </span>
          </div>
          <p className="mt-1 text-xs text-slate-500">
            Quick preparedness habits saved locally on this device.
          </p>

          <div className="mt-4 h-1.5 w-full bg-slate-100 rounded-full overflow-hidden">
            <div
              className="h-full bg-violet-700 transition-all duration-200"
              style={{
                width: `${(completedCount / COMMUTE_CHECKLIST_ITEMS.length) * 100}%`,
              }}
            />
          </div>

          <div className="mt-5 space-y-3">
            {COMMUTE_CHECKLIST_ITEMS.map((item) => {
              const checked = Boolean(checklist[item.id]);
              return (
                <label
                  key={item.id}
                  className="flex items-start gap-3 text-sm text-slate-700 cursor-pointer select-none"
                >
                  <input
                    type="checkbox"
                    checked={checked}
                    onChange={() => toggleChecklistItem(item.id)}
                    className="mt-0.5 h-4 w-4 rounded border-slate-300 text-violet-700 focus:ring-violet-600 cursor-pointer"
                  />
                  <span className={checked ? 'line-through text-slate-400' : ''}>{item.text}</span>
                </label>
              );
            })}
          </div>
        </aside>
      </div>
    </div>
  );
};
