import React, { useEffect, useState } from 'react';
import { useProject } from '../contexts/ProjectContext';
import { useAuth } from '../contexts/AuthContext';
import { LogOut, ArrowLeft, Wand2, Star, History as HistoryIcon, Database, Settings, Brain, Zap, Scale, Target, BookmarkCheck, ShieldCheck, RefreshCw, Compass } from 'lucide-react';
import { Welcome } from './Welcome';
import { Wizard } from './Wizard';
import { Favourites } from './Favourites';
import { History } from './History';
import { Files } from './Files';
import { AgentSettings } from './AgentSettings';
import { StrategistWizard } from './StrategistWizard';
import { FastTrack } from './FastTrack';
import { AnswerConsistency } from './AnswerConsistency';
import { AnswerStrategically } from './AnswerStrategically';
import { SavedQueriesRunner } from './SavedQueriesRunner';
import type { StrategicFavouriteBundle } from '../lib/strategicFavourites';

type Tab = 'welcome' | 'wizard' | 'answer_consistency' | 'answer_strategically' | 'saved_queries_runner' | 'strategist' | 'fasttrack' | 'favourites' | 'history' | 'files' | 'settings';

const BASIC_ALLOWED_TABS: ReadonlyArray<Tab> = [
  'welcome',
  'favourites',
  'history',
  'saved_queries_runner',
  'files',
];

export const Dashboard: React.FC = () => {
  const { currentProject, setCurrentProject, pendingInitialTab, clearPendingInitialTab } = useProject();
  const { logout, userRole, clearRole } = useAuth();
  const isProRole = userRole === 'pro';
  const [activeTab, setActiveTab] = useState<Tab>(() => {
    if (pendingInitialTab === 'files') return 'files';
    return 'welcome';
  });
  const [consistencyFeedData, setConsistencyFeedData] = useState<{
    question: string;
    guidance: string;
    source?: 'strategic_dossier';
  } | null>(null);
  const [strategicLaunchData, setStrategicLaunchData] = useState<{
    fav: StrategicFavouriteBundle;
    autoRunWithoutAgent?: boolean;
  } | null>(null);

  useEffect(() => {
    if (pendingInitialTab === 'files' && currentProject) {
      setActiveTab('files');
      clearPendingInitialTab();
    }
  }, [pendingInitialTab, currentProject, clearPendingInitialTab]);

  useEffect(() => {
    if (!userRole) {
      setCurrentProject(null);
      return;
    }
    if (userRole === 'basic' && !BASIC_ALLOWED_TABS.includes(activeTab)) {
      setActiveTab('welcome');
    }
  }, [userRole, activeTab, setCurrentProject]);

  const handleFeedToAnswerConsistency = (data: {
    question: string;
    guidance: string;
    source?: 'strategic_dossier';
  }) => {
    if (!isProRole) return;
    setConsistencyFeedData(data);
    setActiveTab('answer_consistency');
  };

  const handleLaunchFavouriteInStudio = (
    fav: StrategicFavouriteBundle,
    autoRunWithoutAgent?: boolean
  ) => {
    if (!isProRole) return;
    setStrategicLaunchData({ fav, autoRunWithoutAgent });
    setActiveTab('answer_strategically');
  };

  if (!currentProject || !userRole) return null;

  const allTabs = [
    { id: 'welcome', label: 'Welcome', icon: Compass },
    { id: 'answer_strategically', label: 'Answer Strategically', icon: Target },
    { id: 'answer_consistency', label: 'Answer Consistency', icon: Scale },
    { id: 'favourites', label: 'Favourites', icon: Star },
    { id: 'wizard', label: 'Wizard', icon: Wand2 },
    { id: 'saved_queries_runner', label: 'Saved Queries', icon: BookmarkCheck },
    { id: 'strategist', label: 'Strategist Wizard', icon: Brain },
    { id: 'fasttrack', label: 'Fast track', icon: Zap },
    { id: 'history', label: 'History', icon: HistoryIcon },
    { id: 'files', label: 'Files in DB', icon: Database },
    { id: 'settings', label: 'Agent Settings', icon: Settings },
  ] as const;

  const tabs = isProRole
    ? allTabs
    : allTabs.filter((tab) => BASIC_ALLOWED_TABS.includes(tab.id));

  return (
    <div className="min-h-screen bg-gray-50 flex flex-col">
      {/* Header */}
      <header className="bg-white border-b border-gray-200 sticky top-0 z-10">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between">
          <div className="flex items-center gap-4">
            <button
              onClick={() => setCurrentProject(null)}
              className="p-2 text-gray-500 hover:text-gray-900 hover:bg-gray-100 rounded-full transition-colors"
              title="Back to Projects"
            >
              <ArrowLeft className="w-5 h-5" />
            </button>
            <h1 className="text-xl font-semibold text-gray-900 truncate max-w-[200px] sm:max-w-md">
              {currentProject.name}
            </h1>
          </div>
          <div className="flex items-center gap-3">
            <span
              className={`hidden sm:inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs font-semibold border ${
                isProRole
                  ? 'bg-blue-50 text-blue-700 border-blue-200'
                  : 'bg-slate-100 text-slate-700 border-slate-200'
              }`}
            >
              <ShieldCheck className="w-3.5 h-3.5" />
              {isProRole ? 'Role 1: Pro Level' : 'Role 2: Basic Level'}
            </span>
            <button
              onClick={() => {
                clearRole();
                setCurrentProject(null);
              }}
              className="flex items-center gap-1.5 text-gray-600 hover:text-gray-900 text-xs sm:text-sm font-medium px-2.5 py-1.5 rounded-md border border-gray-200 hover:bg-gray-50 transition-colors"
              title="Switch Role"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              <span className="hidden md:inline">Switch Role</span>
            </button>
            <button
              onClick={logout}
              className="flex items-center gap-2 text-gray-600 hover:text-gray-900 text-sm font-medium"
            >
              <LogOut className="w-4 h-4" />
              <span className="hidden sm:inline">Sign Out</span>
            </button>
          </div>
        </div>
        
        {/* Navigation Tabs */}
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <nav className="flex space-x-8 overflow-x-auto" aria-label="Tabs">
            {tabs.map((tab) => {
              const Icon = tab.icon;
              return (
                <button
                  key={tab.id}
                  onClick={() => setActiveTab(tab.id as Tab)}
                  className={`
                    flex items-center gap-2 py-4 px-1 border-b-2 font-medium text-sm whitespace-nowrap
                    ${activeTab === tab.id
                      ? 'border-blue-500 text-blue-600'
                      : 'border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300'
                    }
                  `}
                >
                  <Icon className="w-4 h-4" />
                  {tab.label}
                </button>
              );
            })}
          </nav>
        </div>
      </header>

      {/* Main Content Area */}
      <main className="flex-1 max-w-7xl w-full mx-auto p-4 sm:p-6 lg:p-8">
        {activeTab === 'welcome' && (
          <Welcome onNavigateTab={setActiveTab} isProRole={isProRole} />
        )}
        {isProRole && activeTab === 'wizard' && <Wizard />}
        {isProRole && activeTab === 'answer_consistency' && (
          <AnswerConsistency
            initialFeedData={consistencyFeedData}
            onClearInitialFeedData={() => setConsistencyFeedData(null)}
          />
        )}
        {isProRole && activeTab === 'answer_strategically' && (
          <AnswerStrategically
            onFeedToAnswerConsistency={handleFeedToAnswerConsistency}
            initialLaunchFavourite={strategicLaunchData}
            onClearInitialLaunchFavourite={() => setStrategicLaunchData(null)}
          />
        )}
        {activeTab === 'saved_queries_runner' && (
          <SavedQueriesRunner
            onOpenInAnswerStrategically={isProRole ? handleLaunchFavouriteInStudio : undefined}
          />
        )}
        {isProRole && activeTab === 'strategist' && <StrategistWizard />}
        {isProRole && activeTab === 'fasttrack' && <FastTrack />}
        {activeTab === 'favourites' && <Favourites />}
        {activeTab === 'history' && <History />}
        {activeTab === 'files' && <Files />}
        {isProRole && activeTab === 'settings' && <AgentSettings />}
      </main>
    </div>
  );
};
