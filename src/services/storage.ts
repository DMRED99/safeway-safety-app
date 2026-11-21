import {
  INITIAL_CONTACTS,
  INITIAL_JOURNEYS,
  SAMPLE_AREA_REPORTS,
} from '../data/kolkataData';
import { AreaReport, EmergencyContact, SavedJourney } from '../types';

/**
 * Modular repository contract for prototype workspace data (contacts, journeys,
 * area reports, safety checklist). Authentication and email OTP verification
 * are handled exclusively on the server (server.ts) — never in localStorage.
 */
export interface SafewayRepository {
  getContacts(): EmergencyContact[];
  saveContacts(contacts: EmergencyContact[]): EmergencyContact[];

  getJourneys(): SavedJourney[];
  addJourney(journey: SavedJourney): SavedJourney[];

  getAreaReports(): AreaReport[];
  addAreaReport(report: AreaReport): AreaReport[];

  getChecklistState(): Record<string, boolean>;
  saveChecklistState(state: Record<string, boolean>): Record<string, boolean>;
}

const KEYS = {
  CONTACTS: 'safeway_v1_contacts',
  JOURNEYS: 'safeway_v1_journeys',
  REPORTS: 'safeway_v1_area_reports',
  CHECKLIST: 'safeway_v1_safety_checklist',
};

function safeRead<T>(key: string, fallback: T): T {
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function safeWrite<T>(key: string, value: T): void {
  try {
    window.localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Ignore storage quota issues in restricted preview frames
  }
}

class LocalStorageSafewayRepository implements SafewayRepository {
  getContacts(): EmergencyContact[] {
    const stored = safeRead<EmergencyContact[] | null>(KEYS.CONTACTS, null);
    if (!stored) {
      safeWrite(KEYS.CONTACTS, INITIAL_CONTACTS);
      return INITIAL_CONTACTS;
    }
    return stored;
  }

  saveContacts(contacts: EmergencyContact[]): EmergencyContact[] {
    safeWrite(KEYS.CONTACTS, contacts);
    return contacts;
  }

  getJourneys(): SavedJourney[] {
    const stored = safeRead<SavedJourney[] | null>(KEYS.JOURNEYS, null);
    if (!stored) {
      safeWrite(KEYS.JOURNEYS, INITIAL_JOURNEYS);
      return INITIAL_JOURNEYS;
    }
    return stored;
  }

  addJourney(journey: SavedJourney): SavedJourney[] {
    const current = this.getJourneys();
    const next = [journey, ...current].slice(0, 20);
    safeWrite(KEYS.JOURNEYS, next);
    return next;
  }

  getAreaReports(): AreaReport[] {
    const stored = safeRead<AreaReport[] | null>(KEYS.REPORTS, null);
    if (!stored) {
      safeWrite(KEYS.REPORTS, SAMPLE_AREA_REPORTS);
      return SAMPLE_AREA_REPORTS;
    }
    return stored;
  }

  addAreaReport(report: AreaReport): AreaReport[] {
    const current = this.getAreaReports();
    const next = [report, ...current];
    safeWrite(KEYS.REPORTS, next);
    return next;
  }

  getChecklistState(): Record<string, boolean> {
    return safeRead<Record<string, boolean>>(KEYS.CHECKLIST, {
      chk_1: true,
      chk_2: true,
    });
  }

  saveChecklistState(state: Record<string, boolean>): Record<string, boolean> {
    safeWrite(KEYS.CHECKLIST, state);
    return state;
  }
}

export const safewayRepo: SafewayRepository = new LocalStorageSafewayRepository();
