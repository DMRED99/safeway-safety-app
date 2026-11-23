import React, { useEffect, useRef, useState } from 'react';
import Ably from 'ably';
import {
  AlertTriangle,
  Check,
  Copy,
  Info,
  Phone,
  Plus,
  Radio,
  RotateCcw,
  ShieldAlert,
  Trash2,
} from 'lucide-react';
import { EmergencyContact, UserProfile } from '../types';

const ABLY_SOS_CHANNEL = 'safeway-sos';
const ABLY_SOS_EVENT = 'sos-triggered';

interface HardwareSosEvent {
  eventId: string;
  deviceId: string;
  event: string;
  receivedAt: string;
}

interface SosViewProps {
  currentUser: UserProfile | null;
  contacts: EmergencyContact[];
  onUpdateContacts: (contacts: EmergencyContact[]) => void;
}

export const SosView: React.FC<SosViewProps> = ({
  currentUser,
  contacts,
  onUpdateContacts,
}) => {
  const [holdProgress, setHoldProgress] = useState(0);
  const [isHolding, setIsHolding] = useState(false);
  const [demoTriggeredAt, setDemoTriggeredAt] = useState<string | null>(null);
  const [hardwareEvent, setHardwareEvent] = useState<HardwareSosEvent | null>(null);
  const [realtimeError, setRealtimeError] = useState<string | null>(null);
  const [copiedMsg, setCopiedMsg] = useState(false);

  const [newName, setNewName] = useState('');
  const [newRel, setNewRel] = useState('');
  const [newPhone, setNewPhone] = useState('');
  const [formError, setFormError] = useState<string | null>(null);

  const timerRef = useRef<number | null>(null);
  const lastHandledEventIdRef = useRef<string | null>(null);

  const selectedContacts = contacts.filter((c) => c.notifyInDemoSos);
  const userName = currentUser?.fullName ?? 'SAFEWAY Commuter';
  const userHub = currentUser?.primaryHub ?? 'Kolkata, West Bengal';

  // Subscribe to real-time ESP32-C6 SOS alerts via Ably Token Auth (/api/ably-token)
  useEffect(() => {
    let disposed = false;
    let client: Ably.Realtime | null = null;
    let channel: Ably.RealtimeChannel | null = null;

    const connectRealtime = async () => {
      try {
        // Check token endpoint first so unconfigured ABLY_API_KEY shows a clear message without retry spam
        const probe = await fetch('/api/ably-token', { cache: 'no-store' });
        if (!probe.ok) {
          const data = (await probe.json().catch(() => ({}))) as { error?: string };
          if (!disposed) {
            setRealtimeError(
              data.error ||
                'Real-time ESP32-C6 listener unavailable. Configure ABLY_API_KEY on the server.'
            );
          }
          return;
        }

        if (disposed) return;
        setRealtimeError(null);

        client = new Ably.Realtime({
          authUrl: '/api/ably-token',
          autoConnect: true,
        });

        client.connection.on('failed', () => {
          if (!disposed) {
            setRealtimeError(
              'Real-time Ably connection failed. Verify ABLY_API_KEY configuration on the server.'
            );
          }
        });

        channel = client.channels.get(ABLY_SOS_CHANNEL);
        await channel.subscribe(ABLY_SOS_EVENT, (message) => {
          if (disposed) return;

          const data =
            message.data && typeof message.data === 'object'
              ? (message.data as Record<string, unknown>)
              : {};
          const eventId =
            typeof data.eventId === 'string'
              ? data.eventId
              : message.id || `evt_${Date.now()}`;

          // Idempotency guard against duplicate deliveries on reconnect
          if (lastHandledEventIdRef.current === eventId) return;
          lastHandledEventIdRef.current = eventId;

          const deviceId =
            typeof data.device_id === 'string' ? data.device_id : 'SAFEWAY-ESP32';
          const eventName = typeof data.event === 'string' ? data.event : 'SOS';
          const isoTime =
            typeof data.receivedAt === 'string'
              ? data.receivedAt
              : new Date().toISOString();

          const parsedDate = new Date(isoTime);
          const safeDate = Number.isNaN(parsedDate.getTime()) ? new Date() : parsedDate;
          const formattedTime = safeDate.toLocaleTimeString('en-IN', {
            hour: '2-digit',
            minute: '2-digit',
            second: '2-digit',
          });

          setHardwareEvent({
            eventId,
            deviceId,
            event: eventName,
            receivedAt: formattedTime,
          });
          setDemoTriggeredAt(formattedTime);
        });
      } catch {
        if (!disposed) {
          setRealtimeError(
            'Unable to connect to real-time ESP32-C6 SOS channel. Check network or server configuration.'
          );
        }
      }
    };

    void connectRealtime();

    return () => {
      disposed = true;
      if (channel) {
        channel.unsubscribe(ABLY_SOS_EVENT);
      }
      if (client) {
        client.close();
      }
    };
  }, []);

  const stopHold = () => {
    setIsHolding(false);
    if (timerRef.current !== null) {
      window.clearInterval(timerRef.current);
      timerRef.current = null;
    }
    setHoldProgress(0);
  };

  const startHold = () => {
    if (demoTriggeredAt) return;
    setIsHolding(true);
    const startTime = Date.now();
    const durationMs = 1500;

    if (timerRef.current !== null) {
      window.clearInterval(timerRef.current);
    }

    timerRef.current = window.setInterval(() => {
      const elapsed = Date.now() - startTime;
      const pct = Math.min(100, Math.round((elapsed / durationMs) * 100));
      setHoldProgress(pct);
      if (pct >= 100) {
        if (timerRef.current !== null) {
          window.clearInterval(timerRef.current);
          timerRef.current = null;
        }
        setIsHolding(false);
        setHardwareEvent(null);
        setDemoTriggeredAt(
          new Date().toLocaleTimeString('en-IN', {
            hour: '2-digit',
            minute: '2-digit',
            second: '2-digit',
          })
        );
      }
    }, 30);
  };

  useEffect(() => {
    return () => {
      if (timerRef.current !== null) {
        window.clearInterval(timerRef.current);
      }
    };
  }, []);

  const handleInstantPreview = () => {
    setHardwareEvent(null);
    setDemoTriggeredAt(
      new Date().toLocaleTimeString('en-IN', {
        hour: '2-digit',
        minute: '2-digit',
        second: '2-digit',
      })
    );
  };

  const handleResetDemo = () => {
    setDemoTriggeredAt(null);
    setHardwareEvent(null);
    setHoldProgress(0);
  };

  const draftMessage = `Check-in / Safety Alert Draft (Manually shared by ${userName}): Currently near ${userHub}, Kolkata (22.5448° N, 88.3639° E). Please reach out on my phone. Emergency reference: 112 (India ERSS).`;

  const handleCopyDraft = async () => {
    try {
      await navigator.clipboard.writeText(draftMessage);
    } catch {
      // Clipboard may be unavailable in restricted frames
    }
    setCopiedMsg(true);
    window.setTimeout(() => setCopiedMsg(false), 2400);
  };

  const handleAddContact = (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);
    if (!newName.trim() || !newPhone.trim()) {
      setFormError('Enter both contact name and phone number.');
      return;
    }
    const next: EmergencyContact[] = [
      ...contacts,
      {
        id: `cnt_${Date.now()}`,
        name: newName.trim(),
        relationship: newRel.trim() || 'Trusted Contact',
        phone: newPhone.trim(),
        notifyInDemoSos: true,
      },
    ];
    onUpdateContacts(next);
    setNewName('');
    setNewRel('');
    setNewPhone('');
  };

  const handleToggleNotify = (id: string) => {
    onUpdateContacts(
      contacts.map((c) => (c.id === id ? { ...c, notifyInDemoSos: !c.notifyInDemoSos } : c))
    );
  };

  const handleDeleteContact = (id: string) => {
    onUpdateContacts(contacts.filter((c) => c.id !== id));
  };

  return (
    <div className="space-y-6">
      {/* Unmistakable Demonstration Mode Notice */}
      <div className="rounded-xl border border-amber-300 bg-amber-50 p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-start gap-3">
          <AlertTriangle className="w-5 h-5 text-amber-700 shrink-0 mt-0.5" />
          <div>
            <p className="text-sm font-bold text-amber-950">
              Demonstration Mode — Does Not Dispatch Real Emergency Services
            </p>
            <p className="text-xs text-amber-900 mt-1 leading-relaxed">
              This SOS module demonstrates how a commuter emergency check-in workflow behaves. It
              does not send real SMS messages, place automated calls, or alert police. In any real
              emergency in India, call <strong>112</strong> or <strong>1091</strong> directly from
              your phone.
            </p>
          </div>
        </div>
        <a
          href="tel:112"
          className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg text-sm font-semibold text-white bg-rose-700 hover:bg-rose-800 transition-colors whitespace-nowrap shrink-0"
        >
          <Phone className="w-4 h-4" />
          Dial 112 Now
        </a>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left SOS Interactive Demonstration Module */}
        <div className="lg:col-span-7 bg-white rounded-xl border border-slate-200 p-6 sm:p-8">
          <div className="flex items-center justify-between gap-3 pb-4 border-b border-slate-100">
            <div>
              <p className="text-xs font-semibold text-rose-600">
                SOS Interface · Demonstration Mode
              </p>
              <h1 className="mt-1 font-display text-2xl font-bold text-[#111936] tracking-tight">
                Emergency SOS Readiness
              </h1>
            </div>
            {demoTriggeredAt && (
              <button
                type="button"
                onClick={handleResetDemo}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold text-slate-700 border border-slate-200 hover:bg-slate-50 cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                {hardwareEvent ? 'Clear Alert' : 'Reset Demo'}
              </button>
            )}
          </div>

          {realtimeError && (
            <div className="mt-4 rounded-lg border border-slate-200 bg-slate-50 px-4 py-3 flex items-start gap-2.5 text-left">
              <Info className="w-4 h-4 text-slate-500 shrink-0 mt-0.5" />
              <p className="text-xs text-slate-600 leading-relaxed">
                <strong className="text-[#111936]">Hardware SOS listener not active:</strong>{' '}
                {realtimeError}
              </p>
            </div>
          )}

          {!demoTriggeredAt ? (
            <div className="py-8 flex flex-col items-center text-center">
              <p className="text-sm text-slate-600 max-w-md mb-7">
                Press and hold the SOS button for 1.5 seconds (or use the preview button below) to
                inspect the emergency check-in payload prepared for your trusted contacts.
              </p>

              {/* Large Tactile SOS Trigger Button */}
              <div className="relative flex items-center justify-center">
                <svg className="w-52 h-52 -rotate-90" viewBox="0 0 200 200" aria-hidden="true">
                  <circle
                    cx="100"
                    cy="100"
                    r="90"
                    fill="none"
                    stroke="#FFE4E6"
                    strokeWidth="8"
                  />
                  <circle
                    cx="100"
                    cy="100"
                    r="90"
                    fill="none"
                    stroke="#E11D48"
                    strokeWidth="8"
                    strokeLinecap="round"
                    strokeDasharray={565.48}
                    strokeDashoffset={565.48 - (565.48 * holdProgress) / 100}
                    className="transition-[stroke-dashoffset] duration-75"
                  />
                </svg>

                <button
                  type="button"
                  onMouseDown={startHold}
                  onMouseUp={stopHold}
                  onMouseLeave={stopHold}
                  onTouchStart={startHold}
                  onTouchEnd={stopHold}
                  className={`absolute w-40 h-40 rounded-full flex flex-col items-center justify-center text-white select-none transition-transform cursor-pointer focus-visible:outline-4 focus-visible:outline-rose-300 ${
                    isHolding
                      ? 'bg-rose-700 scale-95'
                      : 'bg-rose-600 hover:bg-rose-700 shadow-lg shadow-rose-600/25'
                  }`}
                  aria-label="Hold to preview SOS Demonstration Mode"
                >
                  <ShieldAlert className="w-9 h-9 mb-1" />
                  <span className="font-display text-2xl font-extrabold tracking-tight">SOS</span>
                  <span className="text-[11px] font-medium text-rose-100 mt-0.5">
                    {isHolding ? `Holding ${holdProgress}%` : 'Hold 1.5s (Demo)'}
                  </span>
                </button>
              </div>

              <button
                type="button"
                onClick={handleInstantPreview}
                className="mt-6 text-xs font-semibold text-violet-700 hover:underline cursor-pointer"
              >
                Or click here to preview the Demonstration SOS Screen immediately
              </button>

              <p className="mt-4 text-xs text-slate-500 max-w-sm">
                Active trusted contacts in preview:{' '}
                <strong className="text-[#111936] font-mono tabular-nums">
                  {selectedContacts.length}
                </strong>
                . No external network alert will be sent.
              </p>
            </div>
          ) : (
            <div className="py-6 space-y-5">
              {hardwareEvent ? (
                /* Live ESP32-C6 Hardware SOS Alert */
                <div
                  role="alert"
                  className="rounded-xl border border-rose-300 bg-rose-50 p-5"
                >
                  <div className="flex items-start gap-3">
                    <Radio className="w-5 h-5 text-rose-700 shrink-0 mt-0.5" />
                    <div className="min-w-0">
                      <h2 className="font-display text-base font-bold text-rose-950">
                        Hardware SOS Alert Received — {hardwareEvent.deviceId}
                      </h2>
                      <p className="mt-1 text-xs text-rose-900 leading-relaxed">
                        A real-time <strong className="font-mono">{hardwareEvent.event}</strong>{' '}
                        trigger was delivered from{' '}
                        <strong className="font-mono">{hardwareEvent.deviceId}</strong> at{' '}
                        <span className="font-mono tabular-nums font-semibold">
                          {hardwareEvent.receivedAt}
                        </span>
                        . Reference ID:{' '}
                        <span className="font-mono tabular-nums">{hardwareEvent.eventId}</span>.
                        Automated SMS or police dispatch is not active in Demonstration Mode — use
                        the direct call shortcuts below if this is a real emergency.
                      </p>
                    </div>
                  </div>
                </div>
              ) : (
                /* Honest Demonstration State Box */
                <div className="rounded-xl border border-rose-200 bg-rose-50/70 p-5">
                  <div className="flex items-start gap-3">
                    <Info className="w-5 h-5 text-rose-700 shrink-0 mt-0.5" />
                    <div>
                      <h2 className="font-display text-base font-bold text-rose-950">
                        Demonstration Mode Activated at {demoTriggeredAt} — No Real Alert Was Sent
                      </h2>
                      <p className="mt-1 text-xs text-rose-900 leading-relaxed">
                        SAFEWAY is running in prototype demonstration mode. No SMS, push alert, or
                        police dispatch was transmitted. Below is the structured check-in payload
                        you can copy manually or dial real emergency services directly.
                      </p>
                    </div>
                  </div>
                </div>
              )}

              {/* Prepared Payload Preview */}
              <div className="rounded-xl border border-slate-200 p-4 space-y-3 bg-slate-50/60">
                <div className="flex items-center justify-between gap-2">
                  <h3 className="text-xs font-semibold text-slate-700">
                    Prepared Emergency Check-In Draft (Not Sent)
                  </h3>
                  <button
                    type="button"
                    onClick={handleCopyDraft}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold text-[#111936] bg-white border border-slate-200 hover:bg-slate-50 cursor-pointer"
                  >
                    {copiedMsg ? (
                      <>
                        <Check className="w-3.5 h-3.5 text-teal-600" />
                        Copied
                      </>
                    ) : (
                      <>
                        <Copy className="w-3.5 h-3.5 text-slate-500" />
                        Copy Text to Share Manually
                      </>
                    )}
                  </button>
                </div>

                <p className="text-xs font-mono text-slate-700 bg-white border border-slate-200 rounded-lg p-3 leading-relaxed">
                  {draftMessage}
                </p>

                <div className="text-xs text-slate-600">
                  <span className="font-semibold text-[#111936]">
                    Intended Recipients (Demo List Only):{' '}
                  </span>
                  {selectedContacts.length > 0
                    ? selectedContacts.map((c) => `${c.name} (${c.phone})`).join(' · ')
                    : 'No trusted contacts selected yet.'}
                </div>
              </div>

              {/* Direct Real Emergency Dial Links */}
              <div>
                <h3 className="text-xs font-semibold text-slate-700 mb-2.5">
                  Real Emergency Call Shortcuts (Opens Device Dialer)
                </h3>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                  <a
                    href="tel:112"
                    className="flex items-center justify-between px-4 py-3 rounded-lg bg-rose-600 text-white hover:bg-rose-700 transition-colors"
                  >
                    <div>
                      <p className="text-xs text-rose-100">India ERSS</p>
                      <p className="font-mono tabular-nums text-base font-bold">112</p>
                    </div>
                    <Phone className="w-4 h-4" />
                  </a>
                  <a
                    href="tel:1091"
                    className="flex items-center justify-between px-4 py-3 rounded-lg bg-[#111936] text-white hover:bg-violet-800 transition-colors"
                  >
                    <div>
                      <p className="text-xs text-slate-300">Women Helpline</p>
                      <p className="font-mono tabular-nums text-base font-bold">1091</p>
                    </div>
                    <Phone className="w-4 h-4" />
                  </a>
                  <a
                    href="tel:100"
                    className="flex items-center justify-between px-4 py-3 rounded-lg bg-white border border-slate-300 text-[#111936] hover:bg-slate-50 transition-colors"
                  >
                    <div>
                      <p className="text-xs text-slate-500">Kolkata Police</p>
                      <p className="font-mono tabular-nums text-base font-bold">100</p>
                    </div>
                    <Phone className="w-4 h-4 text-violet-700" />
                  </a>
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Right Trusted Contact List Management */}
        <div className="lg:col-span-5 bg-white rounded-xl border border-slate-200 overflow-hidden">
          <div className="p-5 border-b border-slate-200">
            <h2 className="font-display text-lg font-bold text-[#111936]">
              Trusted Contact List
            </h2>
            <p className="text-xs text-slate-500 mt-1">
              Manage family members, roommates, or colleagues included in your demonstration check-in
              list.
            </p>
          </div>

          <div className="divide-y divide-slate-100">
            {contacts.length === 0 ? (
              <p className="p-6 text-sm text-slate-500 text-center">
                No trusted contacts saved yet. Add one below.
              </p>
            ) : (
              contacts.map((contact) => (
                <div
                  key={contact.id}
                  className="px-5 py-3.5 flex items-center justify-between gap-3"
                >
                  <div className="flex items-start gap-3 min-w-0">
                    <input
                      type="checkbox"
                      checked={contact.notifyInDemoSos}
                      onChange={() => handleToggleNotify(contact.id)}
                      aria-label={`Include ${contact.name} in demonstration SOS preview`}
                      className="mt-1 h-4 w-4 rounded border-slate-300 text-violet-700 focus:ring-violet-600 cursor-pointer"
                    />
                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-[#111936] truncate">
                        {contact.name}
                      </p>
                      <p className="text-xs text-slate-500">
                        {contact.relationship} ·{' '}
                        <span className="font-mono tabular-nums">{contact.phone}</span>
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-1.5 shrink-0">
                    <a
                      href={`tel:${contact.phone.replace(/\s+/g, '')}`}
                      className="p-2 rounded-lg text-slate-600 hover:bg-slate-100 hover:text-[#111936]"
                      title={`Call ${contact.name}`}
                      aria-label={`Call ${contact.name}`}
                    >
                      <Phone className="w-4 h-4" />
                    </a>
                    <button
                      type="button"
                      onClick={() => handleDeleteContact(contact.id)}
                      className="p-2 rounded-lg text-slate-400 hover:bg-rose-50 hover:text-rose-600 cursor-pointer"
                      title={`Remove ${contact.name}`}
                      aria-label={`Remove ${contact.name}`}
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>

          {/* Add Trusted Contact Form */}
          <form
            onSubmit={handleAddContact}
            className="p-5 bg-slate-50 border-t border-slate-200 space-y-3"
          >
            <p className="text-xs font-semibold text-[#111936]">Add a Trusted Contact</p>
            {formError && <p className="text-xs text-rose-600">{formError}</p>}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <input
                type="text"
                value={newName}
                onChange={(e) => setNewName(e.target.value)}
                placeholder="Full Name"
                className="px-3 py-2 rounded-lg border border-slate-300 bg-white text-sm text-slate-900 focus:border-violet-600 focus:outline-none"
                required
              />
              <input
                type="text"
                value={newRel}
                onChange={(e) => setNewRel(e.target.value)}
                placeholder="Relationship"
                className="px-3 py-2 rounded-lg border border-slate-300 bg-white text-sm text-slate-900 focus:border-violet-600 focus:outline-none"
              />
            </div>

            <div className="flex items-center gap-2.5">
              <input
                type="tel"
                value={newPhone}
                onChange={(e) => setNewPhone(e.target.value)}
                placeholder="+91 98300 00000"
                className="flex-1 px-3 py-2 rounded-lg border border-slate-300 bg-white text-sm text-slate-900 focus:border-violet-600 focus:outline-none"
                required
              />
              <button
                type="submit"
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-sm font-semibold text-white bg-[#111936] hover:bg-violet-700 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Plus className="w-4 h-4" />
                Add
              </button>
            </div>
          </form>
        </div>
      </div>
    </div>
  );
};
