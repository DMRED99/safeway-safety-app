import React, { useState } from 'react';
import {
  ArrowRight,
  Compass,
  MapPin,
  Menu,
  PhoneCall,
  Route,
  ShieldAlert,
  X,
} from 'lucide-react';
import { ASSETS } from '../data/kolkataData';
import { AppView, UserProfile } from '../types';
import { BrandLogo } from './BrandLogo';

interface LandingPageProps {
  currentUser: UserProfile | null;
  onNavigate: (view: AppView) => void;
  onOpenAuth: (mode: 'login' | 'register') => void;
  onExploreMap: () => void;
}

export const LandingPage: React.FC<LandingPageProps> = ({
  currentUser,
  onNavigate,
  onOpenAuth,
  onExploreMap,
}) => {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [heroImgFailed, setHeroImgFailed] = useState(false);
  const [campusImgFailed, setCampusImgFailed] = useState(false);

  const handlePrimaryStart = () => {
    if (currentUser) {
      onNavigate('dashboard');
    } else {
      onOpenAuth('register');
    }
  };

  return (
    <div className="min-h-screen bg-white text-slate-900">
      {/* Strict 3-Zone Top Bar Contract */}
      <header className="sticky top-0 z-40 bg-white/95 backdrop-blur-sm border-b border-slate-200/80">
        <div className="max-w-7xl mx-auto px-5 sm:px-8 h-16 flex items-center justify-between gap-8">
          <BrandLogo onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })} />

          <nav
            aria-label="Primary Navigation"
            className="hidden md:flex items-center gap-7 text-sm font-medium text-slate-600"
          >
            <a
              href="#capabilities"
              className="hover:text-[#111936] transition-colors whitespace-nowrap shrink-0 py-1 border-b-2 border-transparent hover:border-violet-600"
            >
              Features
            </a>
            <a
              href="#how-it-works"
              className="hover:text-[#111936] transition-colors whitespace-nowrap shrink-0 py-1 border-b-2 border-transparent hover:border-violet-600"
            >
              How It Works
            </a>
            <button
              type="button"
              onClick={onExploreMap}
              className="hover:text-[#111936] transition-colors whitespace-nowrap shrink-0 py-1 border-b-2 border-transparent hover:border-violet-600 cursor-pointer"
            >
              Explore Map
            </button>
            <button
              type="button"
              onClick={() => onNavigate('safety')}
              className="hover:text-[#111936] transition-colors whitespace-nowrap shrink-0 py-1 border-b-2 border-transparent hover:border-violet-600 cursor-pointer"
            >
              Safety Guide
            </button>
          </nav>

          <div className="flex items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={handlePrimaryStart}
              className="hidden sm:inline-flex items-center justify-center px-4 py-2 rounded-lg text-sm font-semibold text-white bg-[#111936] hover:bg-violet-700 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              {currentUser ? 'Open Dashboard' : 'Get Started'}
            </button>
            <button
              type="button"
              onClick={() => setMobileMenuOpen((v) => !v)}
              className="md:hidden inline-flex items-center justify-center w-10 h-10 rounded-lg border border-slate-200 text-slate-700 hover:bg-slate-50 cursor-pointer"
              aria-label="Toggle navigation menu"
            >
              {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
            </button>
          </div>
        </div>

        {/* Mobile Menu Drawer */}
        {mobileMenuOpen && (
          <div className="md:hidden border-t border-slate-200 bg-white px-5 py-4 space-y-3">
            <a
              href="#capabilities"
              onClick={() => setMobileMenuOpen(false)}
              className="block py-2 text-sm font-medium text-slate-700"
            >
              Features
            </a>
            <a
              href="#how-it-works"
              onClick={() => setMobileMenuOpen(false)}
              className="block py-2 text-sm font-medium text-slate-700"
            >
              How It Works
            </a>
            <button
              type="button"
              onClick={() => {
                setMobileMenuOpen(false);
                onExploreMap();
              }}
              className="block w-full text-left py-2 text-sm font-medium text-slate-700 cursor-pointer"
            >
              Explore Map
            </button>
            <button
              type="button"
              onClick={() => {
                setMobileMenuOpen(false);
                onNavigate('safety');
              }}
              className="block w-full text-left py-2 text-sm font-medium text-slate-700 cursor-pointer"
            >
              Safety Guide
            </button>
            <div className="pt-2 border-t border-slate-100 flex flex-col gap-2">
              <button
                type="button"
                onClick={() => {
                  setMobileMenuOpen(false);
                  handlePrimaryStart();
                }}
                className="w-full py-2.5 px-4 rounded-lg text-sm font-semibold text-white bg-[#111936] text-center cursor-pointer"
              >
                {currentUser ? 'Open Dashboard' : 'Get Started'}
              </button>
              {!currentUser && (
                <button
                  type="button"
                  onClick={() => {
                    setMobileMenuOpen(false);
                    onOpenAuth('login');
                  }}
                  className="w-full py-2.5 px-4 rounded-lg text-sm font-medium text-slate-700 border border-slate-200 text-center cursor-pointer"
                >
                  Sign In
                </button>
              )}
            </div>
          </div>
        )}
      </header>

      <main>
        {/* Hero Section — Balanced 2-Column Split */}
        <section className="max-w-7xl mx-auto px-5 sm:px-8 pt-12 pb-10 lg:pt-16 lg:pb-14">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-stretch">
            <div className="lg:col-span-6 flex flex-col justify-center">
              <p className="text-sm font-semibold text-violet-700 tracking-tight mb-4">
                Your Safer Journey · Built for Kolkata Commuters
              </p>
              <h1
                className="font-display font-bold text-[#111936] tracking-tight leading-[1.08]"
                style={{
                  fontSize: 'clamp(2.25rem, 4vw, 3.65rem)',
                  textWrap: 'balance',
                }}
              >
                Navigate Kolkata with clearer route safety context.
              </h1>
              <p className="mt-5 text-base sm:text-lg text-slate-600 leading-relaxed max-w-xl">
                SAFEWAY helps college students and working women across Kolkata compare shortest
                paths against well-lit arterial routes, review community area observations, and
                keep verified India emergency contacts within immediate reach.
              </p>

              <div className="mt-8 flex flex-wrap items-center gap-3.5">
                <button
                  type="button"
                  onClick={handlePrimaryStart}
                  className="inline-flex items-center gap-2 px-6 py-3 rounded-lg text-sm font-semibold text-white bg-violet-700 hover:bg-violet-800 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  {currentUser ? 'Go to Dashboard' : 'Get Started'}
                  <ArrowRight className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={onExploreMap}
                  className="inline-flex items-center gap-2 px-6 py-3 rounded-lg text-sm font-semibold text-[#111936] bg-white border border-slate-300 hover:bg-slate-50 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <Compass className="w-4 h-4 text-violet-700" />
                  Explore Map
                </button>
              </div>

              <div className="mt-7 flex flex-wrap items-center gap-x-4 gap-y-1.5 text-xs text-slate-500">
                <span>OpenStreetMap Powered</span>
                <span aria-hidden="true">·</span>
                <span>Salt Lake Sector V, Jadavpur, Park Street &amp; South Kolkata</span>
                <span aria-hidden="true">·</span>
                <button
                  type="button"
                  onClick={() => onOpenAuth('login')}
                  className="text-violet-700 font-medium hover:underline cursor-pointer"
                >
                  Existing member? Sign in
                </button>
              </div>
            </div>

            <div className="lg:col-span-6">
              <div className="relative h-full min-h-[300px] lg:min-h-[420px] w-full rounded-2xl overflow-hidden border border-slate-200 bg-[#111936]">
                {!heroImgFailed ? (
                  <img
                    src={ASSETS.heroCommute}
                    alt="Young Indian woman commuter walking calmly along a well-lit Kolkata avenue at dusk"
                    referrerPolicy="no-referrer"
                    onError={() => setHeroImgFailed(true)}
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <div className="w-full h-full flex flex-col items-center justify-center p-8 text-center bg-gradient-to-br from-[#111936] via-[#1B264F] to-violet-950 text-white">
                    <Compass className="w-10 h-10 text-violet-300 mb-3" />
                    <p className="font-display font-semibold text-lg">Kolkata Evening Commute</p>
                    <p className="text-sm text-slate-300 mt-1">
                      Well-lit arterial route context across central and south Kolkata
                    </p>
                  </div>
                )}
                <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-[#0B1120]/90 via-[#0B1120]/45 to-transparent p-6 pt-16 text-white">
                  <p className="text-xs text-rose-200 font-medium">
                    Park Street to Ballygunge Corridor · Evening Context
                  </p>
                  <p className="text-sm sm:text-base font-medium text-white mt-1">
                    Compare direct shortcuts against continuous street-lit main avenues before you
                    step out.
                  </p>
                </div>
              </div>
            </div>
          </div>

          {/* Full-width 4-column Kolkata Coverage Strip below Hero Split */}
          <div className="mt-12 pt-8 border-t border-slate-200 grid grid-cols-2 lg:grid-cols-4 gap-6 lg:gap-0 lg:divide-x lg:divide-slate-200">
            <div className="lg:pr-8">
              <p className="font-mono tabular-nums text-2xl font-semibold text-[#111936]">16+</p>
              <p className="mt-1 text-sm text-slate-600">
                Key Kolkata campuses, IT parks, and Metro transit hubs mapped
              </p>
            </div>
            <div className="lg:px-8">
              <p className="font-mono tabular-nums text-2xl font-semibold text-[#111936]">2 Views</p>
              <p className="mt-1 text-sm text-slate-600">
                Side-by-side Shortest Route vs. Safety Context arterial path
              </p>
            </div>
            <div className="lg:px-8">
              <p className="font-mono tabular-nums text-2xl font-semibold text-[#111936]">112 / 1091</p>
              <p className="mt-1 text-sm text-slate-600">
                Direct verified India &amp; Kolkata emergency helpline directory
              </p>
            </div>
            <div className="lg:pl-8">
              <p className="font-mono tabular-nums text-2xl font-semibold text-[#111936]">OSM</p>
              <p className="mt-1 text-sm text-slate-600">
                OpenStreetMap mapping with zero paid API requirements
              </p>
            </div>
          </div>
        </section>

        {/* Core Capabilities — Asymmetric Bento Layout */}
        <section id="capabilities" className="bg-slate-50/75 border-y border-slate-200/80 py-16 lg:py-24">
          <div className="max-w-7xl mx-auto px-5 sm:px-8">
            <div className="max-w-2xl">
              <p className="text-sm font-semibold text-violet-700">Platform Capabilities</p>
              <h2
                className="mt-2 font-display text-3xl sm:text-4xl font-bold text-[#111936] tracking-tight"
                style={{ textWrap: 'balance' }}
              >
                Practical tools built around how women actually travel in Kolkata.
              </h2>
              <p className="mt-3 text-base text-slate-600 leading-relaxed">
                From evening classes at Jadavpur or College Street to late shifts in Salt Lake
                Sector V, every screen focuses on calm clarity and real geographic context.
              </p>
            </div>

            <div className="mt-12 grid grid-cols-1 lg:grid-cols-12 gap-6">
              {/* Marquee Feature Block (Span 7) */}
              <div className="lg:col-span-7 bg-white rounded-2xl border border-slate-200 overflow-hidden flex flex-col justify-between">
                <div className="p-7 sm:p-8">
                  <div className="flex items-center gap-2 text-xs text-slate-500">
                    <span>01. Journey Planner</span>
                    <span aria-hidden="true">·</span>
                    <span>Route Context Comparison</span>
                  </div>
                  <h3 className="mt-3 font-display text-2xl font-bold text-[#111936] tracking-tight">
                    Distinguish the shortest shortcut from well-lit main corridors.
                  </h3>
                  <p className="mt-3 text-sm sm:text-base text-slate-600 leading-relaxed">
                    Standard map apps optimize strictly for minutes saved, often routing commuters
                    through quiet service lanes or dimly lit shortcuts. SAFEWAY displays the direct
                    route alongside an arterial option annotated with nearby police stations, Metro
                    access, 24/7 hospitals, and sample area observations.
                  </p>
                  <button
                    type="button"
                    onClick={onExploreMap}
                    className="mt-6 inline-flex items-center gap-2 text-sm font-semibold text-violet-700 hover:text-violet-900 transition-colors cursor-pointer"
                  >
                    Open Interactive Route Planner
                    <ArrowRight className="w-4 h-4" />
                  </button>
                </div>
                <div className="h-56 sm:h-64 w-full border-t border-slate-100 bg-slate-100 overflow-hidden">
                  {!campusImgFailed ? (
                    <img
                      src={ASSETS.campusEvening}
                      alt="College students walking along a brightly lit heritage avenue in Kolkata at evening"
                      referrerPolicy="no-referrer"
                      onError={() => setCampusImgFailed(true)}
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <div className="w-full h-full flex items-center justify-center bg-slate-100 text-slate-500 text-sm">
                      Kolkata Campus Avenue Context
                    </div>
                  )}
                </div>
              </div>

              {/* Right Column Stacked Capabilities (Span 5) */}
              <div className="lg:col-span-5 flex flex-col gap-6">
                <div className="flex-1 bg-white rounded-2xl border border-slate-200 p-7 flex flex-col justify-between">
                  <div>
                    <div className="w-10 h-10 rounded-lg bg-violet-50 text-violet-700 flex items-center justify-center">
                      <MapPin className="w-5 h-5" />
                    </div>
                    <h3 className="mt-4 font-display text-xl font-bold text-[#111936]">
                      02. Community Area Reporting
                    </h3>
                    <p className="mt-2.5 text-sm text-slate-600 leading-relaxed">
                      Log poorly lit roads, isolated approaches, or late-evening bus and auto wait
                      gaps directly on the Kolkata map. Sample prototype entries are transparently
                      marked as demonstration data.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => onNavigate('reports')}
                    className="mt-5 inline-flex items-center gap-1.5 text-sm font-semibold text-[#111936] hover:text-violet-700 transition-colors cursor-pointer"
                  >
                    View Area Reports
                    <ArrowRight className="w-4 h-4" />
                  </button>
                </div>

                <div className="flex-1 bg-white rounded-2xl border border-slate-200 p-7 flex flex-col justify-between">
                  <div>
                    <div className="w-10 h-10 rounded-lg bg-rose-50 text-rose-600 flex items-center justify-center">
                      <ShieldAlert className="w-5 h-5" />
                    </div>
                    <h3 className="mt-4 font-display text-xl font-bold text-[#111936]">
                      03. SOS Readiness (Demonstration Mode)
                    </h3>
                    <p className="mt-2.5 text-sm text-slate-600 leading-relaxed">
                      Organize trusted family and colleague contacts, preview emergency location
                      check-in messages, and dial verified Indian emergency lines like 112 directly—
                      with clear demonstration boundaries and zero false dispatch claims.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => onNavigate('sos')}
                    className="mt-5 inline-flex items-center gap-1.5 text-sm font-semibold text-[#111936] hover:text-rose-600 transition-colors cursor-pointer"
                  >
                    Inspect SOS Interface
                    <ArrowRight className="w-4 h-4" />
                  </button>
                </div>
              </div>

              {/* Lower Secondary Row */}
              <div className="lg:col-span-6 bg-white rounded-2xl border border-slate-200 p-7 flex flex-col sm:flex-row sm:items-center justify-between gap-5">
                <div>
                  <div className="flex items-center gap-2 text-xs text-slate-500">
                    <span>04. Emergency Directory</span>
                    <span aria-hidden="true">·</span>
                    <span>India &amp; West Bengal</span>
                  </div>
                  <h3 className="mt-2 font-display text-xl font-bold text-[#111936]">
                    Verified Helplines &amp; Practical Guidance
                  </h3>
                  <p className="mt-2 text-sm text-slate-600 leading-relaxed">
                    Quick-dial access to 112 ERSS, 1091 Women Helpline, 181, Kolkata Police (100),
                    and Railway Security (139), paired with concise commute checklists.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => onNavigate('safety')}
                  className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg text-sm font-semibold text-[#111936] border border-slate-200 hover:bg-slate-50 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <PhoneCall className="w-4 h-4 text-violet-700" />
                  Open Guide
                </button>
              </div>

              <div className="lg:col-span-6 bg-[#111936] text-white rounded-2xl p-7 flex flex-col sm:flex-row sm:items-center justify-between gap-5">
                <div>
                  <div className="flex items-center gap-2 text-xs text-slate-300">
                    <span>05. Commuter Workspace</span>
                    <span aria-hidden="true">·</span>
                    <span>Personal Hub</span>
                  </div>
                  <h3 className="mt-2 font-display text-xl font-bold text-white">
                    Save Frequent Routes &amp; Trusted Contacts
                  </h3>
                  <p className="mt-2 text-sm text-slate-300 leading-relaxed">
                    Create a profile tailored to your campus or workplace corridor and revisit your
                    recent Kolkata commutes in one click.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={handlePrimaryStart}
                  className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg text-sm font-semibold text-[#111936] bg-white hover:bg-violet-50 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <Route className="w-4 h-4 text-violet-700" />
                  {currentUser ? 'Dashboard' : 'Create Account'}
                </button>
              </div>
            </div>
          </div>
        </section>

        {/* How It Works Section */}
        <section id="how-it-works" className="max-w-7xl mx-auto px-5 sm:px-8 py-16 lg:py-24">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 items-start">
            <div className="lg:col-span-4">
              <p className="text-sm font-semibold text-violet-700">How It Works</p>
              <h2
                className="mt-2 font-display text-3xl font-bold text-[#111936] tracking-tight"
                style={{ textWrap: 'balance' }}
              >
                Three clear steps before every evening trip.
              </h2>
              <p className="mt-3 text-sm sm:text-base text-slate-600 leading-relaxed">
                Designed to take less than thirty seconds before stepping out of campus, office, or
                a Metro station.
              </p>
            </div>

            <div className="lg:col-span-8 divide-y divide-slate-200 border-t border-b border-slate-200">
              <div className="py-7 grid grid-cols-1 sm:grid-cols-12 gap-4">
                <div className="sm:col-span-2 font-mono text-sm font-semibold text-violet-700">
                  01.
                </div>
                <div className="sm:col-span-10">
                  <h3 className="font-display text-lg font-bold text-[#111936]">
                    Select your Kolkata origin, destination, and commute window
                  </h3>
                  <p className="mt-2 text-sm text-slate-600 leading-relaxed">
                    Choose from major campuses, Sector V / New Town hubs, Metro stations, or click
                    anywhere on the OpenStreetMap canvas. Set whether you are travelling during the
                    day, evening, or late night.
                  </p>
                </div>
              </div>

              <div className="py-7 grid grid-cols-1 sm:grid-cols-12 gap-4">
                <div className="sm:col-span-2 font-mono text-sm font-semibold text-violet-700">
                  02.
                </div>
                <div className="sm:col-span-10">
                  <h3 className="font-display text-lg font-bold text-[#111936]">
                    Compare Shortest Route against Safety Context Route
                  </h3>
                  <p className="mt-2 text-sm text-slate-600 leading-relaxed">
                    Inspect exact distance, travel time, street-lighting context, nearby police
                    stations, 24/7 hospitals, and area reports—clearly separating direct shortcuts
                    from main arterial corridors.
                  </p>
                </div>
              </div>

              <div className="py-7 grid grid-cols-1 sm:grid-cols-12 gap-4">
                <div className="sm:col-span-2 font-mono text-sm font-semibold text-violet-700">
                  03.
                </div>
                <div className="sm:col-span-10">
                  <h3 className="font-display text-lg font-bold text-[#111936]">
                    Keep trusted contacts and verified emergency numbers ready
                  </h3>
                  <p className="mt-2 text-sm text-slate-600 leading-relaxed">
                    Copy a concise trip check-in message for family or roommates, review your
                    trusted contact list in SOS demonstration mode, or dial 112 / 1091 immediately if
                    needed.
                  </p>
                </div>
              </div>
            </div>
          </div>

          {/* Grounded Scenario Examples — Claim-to-Proof Adjacent */}
          <div className="mt-16 pt-12 border-t border-slate-200">
            <p className="text-xs font-semibold text-slate-500 mb-6">
              Illustrative Kolkata Commuter Workflows (Prototype Scenarios)
            </p>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              <div className="p-6 rounded-xl border border-slate-200 bg-white">
                <p className="text-sm text-slate-700 leading-relaxed">
                  “Leaving Sector V after an 8 PM release, I previously took an app cab through dark
                  bypass service connectors. Checking the arterial view shows the main EM Bypass
                  approach adds only 4 minutes while staying near lighted junctions.”
                </p>
                <div className="mt-5 pt-4 border-t border-slate-100">
                  <p className="text-sm font-semibold text-[#111936]">Ananya Sen</p>
                  <p className="text-xs text-slate-500">
                    Product Analyst · Salt Lake Sector V to Ballygunge
                  </p>
                </div>
              </div>

              <div className="p-6 rounded-xl border border-slate-200 bg-white">
                <p className="text-sm text-slate-700 leading-relaxed">
                  “After evening library hours near Jadavpur Gate 4, knowing which stretch toward
                  Gariahat has active storefronts and where Gariahat Police Station sits makes
                  choosing our walk or auto stand straightforward.”
                </p>
                <div className="mt-5 pt-4 border-t border-slate-100">
                  <p className="text-sm font-semibold text-[#111936]">Sohini Chatterjee</p>
                  <p className="text-xs text-slate-500">
                    Postgraduate Student · Jadavpur University
                  </p>
                </div>
              </div>

              <div className="p-6 rounded-xl border border-slate-200 bg-white">
                <p className="text-sm text-slate-700 leading-relaxed">
                  “Having 112, 1091, Railway 139, and my local emergency checklist organized in one
                  clean screen removes panic searching when commuting via Sealdah or Esplanade.”
                </p>
                <div className="mt-5 pt-4 border-t border-slate-100">
                  <p className="text-sm font-semibold text-[#111936]">Madhumita Das</p>
                  <p className="text-xs text-slate-500">
                    Clinical Intern · College Street to South Kolkata
                  </p>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Final Call to Action */}
        <section className="bg-[#111936] text-white py-16">
          <div className="max-w-7xl mx-auto px-5 sm:px-8 flex flex-col lg:flex-row lg:items-center justify-between gap-8">
            <div className="max-w-2xl">
              <h2
                className="font-display text-3xl font-bold tracking-tight"
                style={{ textWrap: 'balance' }}
              >
                Ready to plan your next Kolkata commute with clearer safety context?
              </h2>
              <p className="mt-3 text-sm sm:text-base text-slate-300 leading-relaxed">
                Start with the interactive OpenStreetMap explorer or sign in as the demo commuter to
                test route comparisons, area reporting, and emergency readiness tools.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-3 shrink-0">
              <button
                type="button"
                onClick={handlePrimaryStart}
                className="inline-flex items-center gap-2 px-6 py-3 rounded-lg text-sm font-semibold text-[#111936] bg-white hover:bg-violet-50 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                {currentUser ? 'Open Dashboard' : 'Get Started'}
                <ArrowRight className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={onExploreMap}
                className="inline-flex items-center gap-2 px-6 py-3 rounded-lg text-sm font-semibold text-white border border-white/25 hover:bg-white/10 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                Explore Map
              </button>
            </div>
          </div>
        </section>
      </main>

      {/* Quiet Editorial Footer */}
      <footer className="bg-white border-t border-slate-200 py-10">
        <div className="max-w-7xl mx-auto px-5 sm:px-8 flex flex-col md:flex-row md:items-center justify-between gap-6">
          <div>
            <BrandLogo size="sm" />
            <p className="mt-2 text-xs text-slate-500 max-w-md leading-relaxed">
              SAFEWAY — Your Safer Journey. Prototype web application for Kolkata women commuters.
              Map reports include labelled sample demonstration data, and SOS features operate in
              demonstration mode only. In any real emergency in India, dial 112 immediately.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-6 text-sm text-slate-600">
            <button
              type="button"
              onClick={onExploreMap}
              className="hover:text-[#111936] cursor-pointer"
            >
              Journey Planner
            </button>
            <button
              type="button"
              onClick={() => onNavigate('reports')}
              className="hover:text-[#111936] cursor-pointer"
            >
              Area Reports
            </button>
            <button
              type="button"
              onClick={() => onNavigate('sos')}
              className="hover:text-[#111936] cursor-pointer"
            >
              SOS Demo
            </button>
            <button
              type="button"
              onClick={() => onNavigate('safety')}
              className="hover:text-[#111936] cursor-pointer"
            >
              India Helplines
            </button>
          </div>
        </div>
      </footer>
    </div>
  );
};
