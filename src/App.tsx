/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useState } from 'react';
import { AreaReportingView } from './components/AreaReportingView';
import { AuthView } from './components/AuthView';
import { DashboardView } from './components/DashboardView';
import { JourneyPlannerView } from './components/JourneyPlannerView';
import { LandingPage } from './components/LandingPage';
import { ProfileView } from './components/ProfileView';
import { SafetyInfoView } from './components/SafetyInfoView';
import { SosView } from './components/SosView';
import { WorkspaceShell } from './components/WorkspaceShell';
import { logoutSession, updateServerProfile } from './services/authApi';
import { safewayRepo } from './services/storage';
import { AppView, AreaReport, EmergencyContact, SavedJourney, UserProfile } from './types';

export default function App() {
  const [view, setView] = useState<AppView>('landing');
  const [authMode, setAuthMode] = useState<'login' | 'register'>('register');

  // Server-verified session held strictly in memory (never using localStorage as proof of verification)
  const [currentUser, setCurrentUser] = useState<UserProfile | null>(null);
  const [authToken, setAuthToken] = useState<string | null>(null);

  const [contacts, setContacts] = useState<EmergencyContact[]>(() => safewayRepo.getContacts());
  const [journeys, setJourneys] = useState<SavedJourney[]>(() => safewayRepo.getJourneys());
  const [areaReports, setAreaReports] = useState<AreaReport[]>(() => safewayRepo.getAreaReports());

  // Selected route pair passed when jumping from Dashboard to Journey Planner
  const [plannerOriginId, setPlannerOriginId] = useState<string>('loc_sec5');
  const [plannerDestinationId, setPlannerDestinationId] = useState<string>('loc_ballygunge');

  const navigate = (nextView: AppView) => {
    setView(nextView);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleOpenAuth = (mode: 'login' | 'register') => {
    setAuthMode(mode);
    navigate('auth');
  };

  const handleAuthSuccess = (user: UserProfile, token: string) => {
    setCurrentUser(user);
    setAuthToken(token);
    navigate('dashboard');
  };

  const handleSignOut = () => {
    if (authToken) {
      void logoutSession(authToken);
    }
    setAuthToken(null);
    setCurrentUser(null);
    navigate('landing');
  };

  const handleUpdateUser = (updated: UserProfile) => {
    setCurrentUser(updated);
    if (authToken) {
      void updateServerProfile(authToken, updated)
        .then((res) => {
          setCurrentUser(res.user);
          if (res.token) {
            setAuthToken(res.token);
          }
        })
        .catch(() => {
          // Retain current in-memory update if offline
        });
    }
  };

  const handleUpdateContacts = (next: EmergencyContact[]) => {
    const saved = safewayRepo.saveContacts(next);
    setContacts(saved);
  };

  const handleAddContact = (newContact: Omit<EmergencyContact, 'id'>) => {
    const next = [...contacts, { ...newContact, id: `cnt_${Date.now()}` }];
    handleUpdateContacts(next);
  };

  const handleSaveJourney = (journey: SavedJourney) => {
    const updated = safewayRepo.addJourney(journey);
    setJourneys(updated);
  };

  const handleAddAreaReport = (report: AreaReport) => {
    const updated = safewayRepo.addAreaReport(report);
    setAreaReports(updated);
  };

  const handleQuickPlanRoute = (originId: string, destinationId: string) => {
    setPlannerOriginId(originId);
    setPlannerDestinationId(destinationId);
    navigate('planner');
  };

  if (view === 'landing') {
    return (
      <LandingPage
        currentUser={currentUser}
        onNavigate={navigate}
        onOpenAuth={handleOpenAuth}
        onExploreMap={() => navigate('planner')}
      />
    );
  }

  if (view === 'auth') {
    return (
      <AuthView
        initialMode={authMode}
        onAuthSuccess={handleAuthSuccess}
        onBackHome={() => navigate('landing')}
      />
    );
  }

  return (
    <WorkspaceShell
      activeView={view}
      currentUser={currentUser}
      onNavigate={navigate}
      onOpenAuth={handleOpenAuth}
      onSignOut={handleSignOut}
    >
      {view === 'dashboard' && (
        <DashboardView
          currentUser={currentUser}
          journeys={journeys}
          contacts={contacts}
          areaReports={areaReports}
          onNavigate={navigate}
          onQuickPlanRoute={handleQuickPlanRoute}
          onAddContact={handleAddContact}
          onOpenAuth={handleOpenAuth}
        />
      )}

      {view === 'planner' && (
        <JourneyPlannerView
          initialOriginId={plannerOriginId}
          initialDestinationId={plannerDestinationId}
          areaReports={areaReports}
          onSaveJourney={handleSaveJourney}
        />
      )}

      {view === 'sos' && (
        <SosView
          currentUser={currentUser}
          contacts={contacts}
          onUpdateContacts={handleUpdateContacts}
        />
      )}

      {view === 'reports' && (
        <AreaReportingView
          currentUser={currentUser}
          reports={areaReports}
          onAddReport={handleAddAreaReport}
        />
      )}

      {view === 'safety' && <SafetyInfoView />}

      {view === 'profile' && (
        <ProfileView
          currentUser={currentUser}
          contactsCount={contacts.length}
          journeysCount={journeys.length}
          onUpdateUser={handleUpdateUser}
          onOpenAuth={handleOpenAuth}
          onOpenSos={() => navigate('sos')}
        />
      )}
    </WorkspaceShell>
  );
}
