import React, { useEffect, useState } from 'react';
import { useProject } from '../contexts/ProjectContext';
import {
  loadProjectCsvsWithFingerprints,
  type CsvFingerprint
} from '../lib/strategicFavourites';
import {
  ArrowRight,
  BookmarkCheck,
  CheckCheck,
  CheckCircle2,
  Database,
  Download,
  FileCode2,
  HelpCircle,
  ListChecks,
  Lock,
  MessageSquare,
  MessagesSquare,
  Scale,
  SlidersHorizontal,
  Sparkles,
  Star,
  Target,
  Users,
  AlertTriangle
} from 'lucide-react';

export type WelcomeTargetTab =
  | 'files'
  | 'answer_strategically'
  | 'favourites'
  | 'answer_consistency';

interface WelcomeProps {
  onNavigateTab: (tab: WelcomeTargetTab) => void;
  isProRole: boolean;
}

interface DatasetReadinessState {
  loading: boolean;
  totalRows: number;
  fileCount: number;
  fingerprints: CsvFingerprint[];
  error?: string;
}

/* -------------------------------------------------------------------------- */
/* Custom SVG Human Persona Avatars                                           */
/* -------------------------------------------------------------------------- */

const UserAvatarSvg: React.FC<{ size?: number }> = ({ size = 48 }) => (
  <svg
    width={size}
    height={size}
    viewBox="0 0 64 64"
    fill="none"
    xmlns="http://www.w3.org/2000/svg"
    aria-label="You (User) avatar"
    className="shrink-0"
  >
    <rect x="2" y="2" width="60" height="60" rx="14" fill="#EFF6FF" stroke="#BFDBFE" strokeWidth="2" />
    {/* Shoulders / Shirt */}
    <path
      d="M14 56C14 45.5066 22.0589 39 32 39C41.9411 39 50 45.5066 50 56"
      fill="#1E40AF"
    />
    <path d="M27 39L32 45L37 39" fill="#DBEAFE" />
    {/* Neck */}
    <rect x="28" y="32" width="8" height="8" rx="3" fill="#F3C6A5" />
    {/* Hair back */}
    <path
      d="M20 24C20 15.7157 25.3726 11 32 11C38.6274 11 44 15.7157 44 24V27H20V24Z"
      fill="#1E293B"
    />
    {/* Face */}
    <circle cx="32" cy="25" r="10.5" fill="#F8D2B5" />
    {/* Hair front sweep */}
    <path
      d="M21.5 22C23.5 16.5 29 14 35.5 15C39.5 15.6 42 18 42.5 21.5C39.5 19.5 34.5 19 29 20C25.5 20.6 23 21.5 21.5 22Z"
      fill="#1E293B"
    />
    {/* Eyes & Smile */}
    <circle cx="28.2" cy="25" r="1.3" fill="#0F172A" />
    <circle cx="35.8" cy="25" r="1.3" fill="#0F172A" />
    <path
      d="M28.5 29.5C29.6 30.8 34.4 30.8 35.5 29.5"
      stroke="#9A5B3C"
      strokeWidth="1.6"
      strokeLinecap="round"
    />
  </svg>
);

const MissDsAvatarSvg: React.FC<{ size?: number }> = ({ size = 48 }) => (
  <svg
    width={size}
    height={size}
    viewBox="0 0 64 64"
    fill="none"
    xmlns="http://www.w3.org/2000/svg"
    aria-label="Miss.DS Virtual Data Scientist avatar"
    className="shrink-0"
  >
    <rect x="2" y="2" width="60" height="60" rx="14" fill="#EEF2FF" stroke="#C7D2FE" strokeWidth="2" />
    {/* Hair flowing back */}
    <path
      d="M17 26C17 15.5066 23.7157 10 32 10C40.2843 10 47 15.5066 47 26V40C47 42 45 43 43 43H21C19 43 17 42 17 40V26Z"
      fill="#312E81"
    />
    {/* Blazer / Top */}
    <path
      d="M14 56C14 45.5066 22.0589 39 32 39C41.9411 39 50 45.5066 50 56"
      fill="#2563EB"
    />
    <path d="M27 39L32 47L37 39H27Z" fill="#FFFFFF" />
    {/* Neck */}
    <rect x="28.5" y="32" width="7" height="8" rx="3" fill="#F2C09C" />
    {/* Face */}
    <circle cx="32" cy="24.5" r="10" fill="#F7CEB0" />
    {/* Parted bangs */}
    <path
      d="M22 22C23.5 16.5 28.5 14 32 14.5C36 14 40.5 16.5 42 22C38.5 19.5 35 18.5 32 19.5C29 18.5 25.5 19.5 22 22Z"
      fill="#312E81"
    />
    {/* Analytical glasses */}
    <rect x="24.5" y="22.3" width="6" height="4.4" rx="1.5" stroke="#1E293B" strokeWidth="1.4" fill="#FFFFFF" fillOpacity="0.25" />
    <rect x="33.5" y="22.3" width="6" height="4.4" rx="1.5" stroke="#1E293B" strokeWidth="1.4" fill="#FFFFFF" fillOpacity="0.25" />
    <path d="M30.5 24.3H33.5" stroke="#1E293B" strokeWidth="1.4" />
    <circle cx="27.5" cy="24.5" r="1.1" fill="#0F172A" />
    <circle cx="36.5" cy="24.5" r="1.1" fill="#0F172A" />
    {/* Smile */}
    <path
      d="M28.8 29.2C30 30.5 34 30.5 35.2 29.2"
      stroke="#9A5B3C"
      strokeWidth="1.5"
      strokeLinecap="round"
    />
    {/* Small sparkle badge corner */}
    <circle cx="51" cy="13" r="6" fill="#2563EB" />
    <path d="M51 9.8V16.2M47.8 13H54.2" stroke="#FFFFFF" strokeWidth="1.6" strokeLinecap="round" />
  </svg>
);

const MrQualityAvatarSvg: React.FC<{ size?: number }> = ({ size = 48 }) => (
  <svg
    width={size}
    height={size}
    viewBox="0 0 64 64"
    fill="none"
    xmlns="http://www.w3.org/2000/svg"
    aria-label="Mr.Quality Verification Lead avatar"
    className="shrink-0"
  >
    <rect x="2" y="2" width="60" height="60" rx="14" fill="#ECFDF5" stroke="#A7F3D0" strokeWidth="2" />
    {/* Suit / Collar */}
    <path
      d="M14 56C14 45.5066 22.0589 39 32 39C41.9411 39 50 45.5066 50 56"
      fill="#065F46"
    />
    <path d="M27.5 39L32 48L36.5 39H27.5Z" fill="#FFFFFF" />
    <path d="M30.8 41.5L32 48L33.2 41.5L32 39.5L30.8 41.5Z" fill="#059669" />
    {/* Neck */}
    <rect x="28" y="32" width="8" height="8" rx="3" fill="#ECC09E" />
    {/* Hair */}
    <path
      d="M21 22C21 14.5 25.8 10.5 32 10.5C38.2 10.5 43 14.5 43 22V25H21V22Z"
      fill="#334155"
    />
    {/* Face */}
    <circle cx="32" cy="25" r="10.2" fill="#F2C8A8" />
    {/* Neat hair line */}
    <path
      d="M22 21.5C24.5 16.5 30 15 35.5 16C39 16.7 41.2 18.5 42 21.5C38.5 19.2 26 19 22 21.5Z"
      fill="#334155"
    />
    {/* Crisp rectangular glasses */}
    <rect x="24" y="22.8" width="6.5" height="4.2" rx="1" stroke="#0F172A" strokeWidth="1.5" fill="#FFFFFF" fillOpacity="0.25" />
    <rect x="33.5" y="22.8" width="6.5" height="4.2" rx="1" stroke="#0F172A" strokeWidth="1.5" fill="#FFFFFF" fillOpacity="0.25" />
    <path d="M30.5 24.7H33.5" stroke="#0F172A" strokeWidth="1.5" />
    <circle cx="27.2" cy="24.9" r="1.1" fill="#0F172A" />
    <circle cx="36.8" cy="24.9" r="1.1" fill="#0F172A" />
    {/* Confident smile */}
    <path
      d="M28.5 29.8C30 30.9 34 30.9 35.5 29.8"
      stroke="#8C5438"
      strokeWidth="1.5"
      strokeLinecap="round"
    />
    {/* Verification check badge */}
    <circle cx="51" cy="13" r="6" fill="#059669" />
    <path
      d="M48.3 13.1L50.2 15L53.8 11.3"
      stroke="#FFFFFF"
      strokeWidth="1.7"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  </svg>
);

/* -------------------------------------------------------------------------- */
/* Custom SVG Time-of-Day Schematics                                          */
/* -------------------------------------------------------------------------- */

type TimeSlotKind = 'setup' | 'breakfast' | 'lunch' | 'coffee';

const TimeOfDaySchematic: React.FC<{
  kind: TimeSlotKind;
  dayLabel: string;
  timeLabel: string;
}> = ({ kind, dayLabel, timeLabel }) => {
  return (
    <div className="flex items-center gap-3">
      <div className="w-11 h-11 rounded-xl border border-slate-200 bg-white flex items-center justify-center shrink-0">
        {kind === 'setup' && (
          <svg width="28" height="28" viewBox="0 0 28 28" fill="none" aria-hidden="true">
            <ellipse cx="14" cy="7.5" rx="8.5" ry="3.2" fill="#ECFDF5" stroke="#059669" strokeWidth="1.7" />
            <path d="M5.5 7.5V14C5.5 15.8 9.3 17.2 14 17.2C18.7 17.2 22.5 15.8 22.5 14V7.5" stroke="#059669" strokeWidth="1.7" />
            <path d="M5.5 14V20.5C5.5 22.3 9.3 23.7 14 23.7C18.7 23.7 22.5 22.3 22.5 20.5V14" stroke="#059669" strokeWidth="1.7" />
          </svg>
        )}
        {kind === 'breakfast' && (
          <svg width="28" height="28" viewBox="0 0 28 28" fill="none" aria-hidden="true">
            {/* Rising morning sun + horizon */}
            <path d="M4 19H24" stroke="#D97706" strokeWidth="1.7" strokeLinecap="round" />
            <path d="M8.5 19C8.5 15.9624 10.9624 13.5 14 13.5C17.0376 13.5 19.5 15.9624 19.5 19" fill="#FEF3C7" stroke="#D97706" strokeWidth="1.7" />
            <path d="M14 7V10M7.2 10.2L9.3 12.3M20.8 10.2L18.7 12.3M4.5 15.5H6.5M21.5 15.5H23.5" stroke="#D97706" strokeWidth="1.6" strokeLinecap="round" />
            <path d="M9 22.5H19" stroke="#94A3B8" strokeWidth="1.5" strokeLinecap="round" />
          </svg>
        )}
        {kind === 'lunch' && (
          <svg width="28" height="28" viewBox="0 0 28 28" fill="none" aria-hidden="true">
            {/* Midday sun + clock/plate rhythm */}
            <circle cx="14" cy="14" r="5" fill="#FEF9C3" stroke="#CA8A04" strokeWidth="1.7" />
            <path
              d="M14 4.5V6.8M14 21.2V23.5M4.5 14H6.8M21.2 14H23.5M7.3 7.3L8.9 8.9M19.1 19.1L20.7 20.7M20.7 7.3L19.1 8.9M8.9 19.1L7.3 20.7"
              stroke="#CA8A04"
              strokeWidth="1.6"
              strokeLinecap="round"
            />
          </svg>
        )}
        {kind === 'coffee' && (
          <svg width="28" height="28" viewBox="0 0 28 28" fill="none" aria-hidden="true">
            {/* Evening coffee mug with steam */}
            <path d="M10.5 7.5C10.5 6.3 11.5 5.8 11.5 4.8M14.5 7.5C14.5 6.3 15.5 5.8 15.5 4.8" stroke="#92400E" strokeWidth="1.5" strokeLinecap="round" />
            <path d="M6.5 10.5H18.5V17.5C18.5 20.2614 16.2614 22.5 13.5 22.5H11.5C8.73858 22.5 6.5 20.2614 6.5 17.5V10.5Z" fill="#FEF3C7" stroke="#92400E" strokeWidth="1.7" />
            <path d="M18.5 12H20.5C21.8807 12 23 13.1193 23 14.5C23 15.8807 21.8807 17 20.5 17H18.5" stroke="#92400E" strokeWidth="1.7" />
            <path d="M5.5 24.5H19.5" stroke="#CBD5E1" strokeWidth="1.5" strokeLinecap="round" />
          </svg>
        )}
      </div>
      <div>
        <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
          {dayLabel}
        </div>
        <div className="text-base font-bold text-slate-900 leading-tight">
          {timeLabel}
        </div>
      </div>
    </div>
  );
};

/* -------------------------------------------------------------------------- */
/* Persona Conversation Pair Header                                           */
/* -------------------------------------------------------------------------- */

const PersonaPair: React.FC<{
  partner: 'miss_ds' | 'mr_quality' | 'solo';
  interactionLabel: string;
}> = ({ partner, interactionLabel }) => {
  return (
    <div className="flex items-center gap-2.5 bg-slate-50 border border-slate-200 rounded-xl px-3 py-2">
      <div className="flex flex-col items-center">
        <UserAvatarSvg size={42} />
        <span className="text-[11px] font-semibold text-slate-700 mt-1">You (User)</span>
      </div>

      {partner !== 'solo' && (
        <>
          <div className="flex flex-col items-center px-1">
            <span className="text-[10px] font-medium text-slate-500 mb-0.5 whitespace-nowrap">
              {interactionLabel}
            </span>
            <svg width="36" height="12" viewBox="0 0 36 12" fill="none" aria-hidden="true">
              <path d="M2 6H33" stroke="#94A3B8" strokeWidth="1.5" strokeDasharray="3 2" />
              <path d="M29 2.5L33.5 6L29 9.5" stroke="#64748B" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
          </div>

          {partner === 'miss_ds' ? (
            <div className="flex flex-col items-center">
              <MissDsAvatarSvg size={42} />
              <span className="text-[11px] font-semibold text-blue-700 mt-1">Miss.DS</span>
            </div>
          ) : (
            <div className="flex flex-col items-center">
              <MrQualityAvatarSvg size={42} />
              <span className="text-[11px] font-semibold text-emerald-700 mt-1">Mr.Quality</span>
            </div>
          )}
        </>
      )}
    </div>
  );
};

/* -------------------------------------------------------------------------- */
/* Task Row Primitive                                                         */
/* -------------------------------------------------------------------------- */

const TaskRow: React.FC<{
  icon: React.ReactNode;
  accentClass?: string;
  title: string;
  description: string;
}> = ({ icon, accentClass = 'bg-slate-50 border-slate-200 text-slate-700', title, description }) => (
  <div className="flex items-start gap-3 py-2.5 border-b border-slate-100 last:border-b-0">
    <div
      className={`w-8 h-8 rounded-lg border flex items-center justify-center shrink-0 mt-0.5 ${accentClass}`}
    >
      {icon}
    </div>
    <div className="min-w-0">
      <div className="text-sm font-semibold text-slate-900">{title}</div>
      <p className="text-sm text-slate-600 leading-relaxed mt-0.5">{description}</p>
    </div>
  </div>
);

/* -------------------------------------------------------------------------- */
/* Role-Aware Tab Hyperlink Button                                            */
/* -------------------------------------------------------------------------- */

const TabHyperlinkButton: React.FC<{
  label: string;
  targetTab: WelcomeTargetTab;
  requiresPro?: boolean;
  isProRole: boolean;
  icon: React.ReactNode;
  variant?: 'primary' | 'secondary';
  onNavigate: (tab: WelcomeTargetTab) => void;
  onBlockedClick?: (tabName: string) => void;
}> = ({
  label,
  targetTab,
  requiresPro = false,
  isProRole,
  icon,
  variant = 'primary',
  onNavigate,
  onBlockedClick
}) => {
  const locked = requiresPro && !isProRole;

  return (
    <button
      type="button"
      onClick={() => {
        if (locked) {
          onBlockedClick?.(label);
          return;
        }
        onNavigate(targetTab);
      }}
      className={`inline-flex items-center gap-2 px-3.5 py-2 rounded-lg text-sm font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
        locked
          ? 'bg-slate-100 text-slate-500 border border-slate-200 hover:bg-slate-200/70'
          : variant === 'primary'
          ? 'bg-blue-600 text-white hover:bg-blue-700 border border-blue-600'
          : 'bg-white text-slate-800 hover:bg-slate-50 border border-slate-300'
      }`}
    >
      {icon}
      <span>{label}</span>
      {locked ? (
        <span className="inline-flex items-center gap-1 text-xs font-medium text-slate-500 ml-1 pl-2 border-l border-slate-300">
          <Lock className="w-3 h-3" />
          Pro Level
        </span>
      ) : (
        <ArrowRight className="w-4 h-4" />
      )}
    </button>
  );
};

/* -------------------------------------------------------------------------- */
/* Main Welcome View                                                          */
/* -------------------------------------------------------------------------- */

export const Welcome: React.FC<WelcomeProps> = ({ onNavigateTab, isProRole }) => {
  const { currentProject } = useProject();
  const [readiness, setReadiness] = useState<DatasetReadinessState>({
    loading: true,
    totalRows: 0,
    fileCount: 0,
    fingerprints: []
  });
  const [proNotice, setProNotice] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;

    const inspectProjectData = async () => {
      if (!currentProject) {
        if (!cancelled) {
          setReadiness({ loading: false, totalRows: 0, fileCount: 0, fingerprints: [] });
        }
        return;
      }

      setReadiness((prev) => ({ ...prev, loading: true, error: undefined }));
      try {
        const result = await loadProjectCsvsWithFingerprints(currentProject);
        if (!cancelled) {
          setReadiness({
            loading: false,
            totalRows: result.totalRows,
            fileCount: result.fingerprints.length,
            fingerprints: result.fingerprints
          });
        }
      } catch (err: any) {
        if (!cancelled) {
          setReadiness({
            loading: false,
            totalRows: 0,
            fileCount: 0,
            fingerprints: [],
            error: err?.message || 'Unable to inspect local CSV files.'
          });
        }
      }
    };

    inspectProjectData();
    return () => {
      cancelled = true;
    };
  }, [currentProject?.projectId, currentProject?.dataFiles]);

  const primaryShaShort =
    readiness.fingerprints.length > 0
      ? readiness.fingerprints[0].columnsSha256.slice(0, 8)
      : null;

  const handleProBlockedClick = (tabLabel: string) => {
    setProNotice(
      `"${tabLabel}" requires Role 1 (Pro Level). Use Switch Role in the top bar to unlock Miss.DS and Mr.Quality interactive studios.`
    );
  };

  return (
    <div className="max-w-5xl mx-auto space-y-6 pb-12">
      {/* Top Hero / Overview Header */}
      <section className="bg-white border border-slate-200 rounded-xl p-6">
        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-6">
          <div className="space-y-2 max-w-2xl">
            <div className="text-xs font-semibold uppercase tracking-wider text-blue-600">
              Guided 2-Day Research &amp; Verification Workflow
            </div>
            <h2 className="text-2xl font-bold text-slate-900 tracking-tight">
              Welcome to {currentProject?.name || 'ImpactLens'}
            </h2>
            <p className="text-sm text-slate-600 leading-relaxed">
              Follow this day-by-day schematic to move from raw project files to a strategic answer with{' '}
              <span className="font-semibold text-slate-900">Miss.DS</span> on Day 1 and independent 5-team verification with{' '}
              <span className="font-semibold text-slate-900">Mr.Quality</span> on Day 2.
            </p>
          </div>

          {/* Persona Roster Strip */}
          <div className="grid grid-cols-3 gap-3 shrink-0">
            <div className="flex flex-col items-center bg-slate-50 border border-slate-200 rounded-xl p-3 text-center">
              <UserAvatarSvg size={44} />
              <div className="text-xs font-bold text-slate-900 mt-1.5">You</div>
              <div className="text-[11px] text-slate-500">Decision Lead</div>
            </div>
            <div className="flex flex-col items-center bg-slate-50 border border-slate-200 rounded-xl p-3 text-center">
              <MissDsAvatarSvg size={44} />
              <div className="text-xs font-bold text-blue-700 mt-1.5">Miss.DS</div>
              <div className="text-[11px] text-slate-500">Virtual Data Scientist</div>
            </div>
            <div className="flex flex-col items-center bg-slate-50 border border-slate-200 rounded-xl p-3 text-center">
              <MrQualityAvatarSvg size={44} />
              <div className="text-xs font-bold text-emerald-700 mt-1.5">Mr.Quality</div>
              <div className="text-[11px] text-slate-500">5-Team Auditor</div>
            </div>
          </div>
        </div>

        {/* Role-gated click feedback banner */}
        {proNotice && (
          <div className="mt-4 flex items-start justify-between gap-3 bg-amber-50 border border-amber-200 rounded-lg px-4 py-3 text-sm text-amber-900">
            <div className="flex items-start gap-2.5">
              <AlertTriangle className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" />
              <span>{proNotice}</span>
            </div>
            <button
              type="button"
              onClick={() => setProNotice(null)}
              className="text-xs font-semibold text-amber-800 hover:text-amber-950 shrink-0 cursor-pointer"
            >
              Dismiss
            </button>
          </div>
        )}
      </section>

      {/* Visual Timeline */}
      <div className="relative pl-5 sm:pl-9 space-y-6">
        {/* Continuous vertical timeline rail */}
        <div
          aria-hidden="true"
          className="absolute left-2 sm:left-4 top-6 bottom-6 w-px bg-slate-200"
        />

        {/* ================================================================ */}
        {/* STEP 0: Point to the Data (Files in DB)                          */}
        {/* ================================================================ */}
        <article className="relative bg-white border border-slate-200 rounded-xl p-5 sm:p-6">
          <div
            aria-hidden="true"
            className="absolute -left-[18px] sm:-left-[26px] top-7 w-3.5 h-3.5 rounded-full bg-emerald-600 ring-4 ring-gray-50"
          />

          <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4 pb-4 border-b border-slate-100">
            <TimeOfDaySchematic
              kind="setup"
              dayLabel="Step 0 · Data Foundation"
              timeLabel="Point to the Data"
            />

            <TabHyperlinkButton
              label="Open Files in DB"
              targetTab="files"
              isProRole={isProRole}
              icon={<Database className="w-4 h-4" />}
              variant="secondary"
              onNavigate={onNavigateTab}
            />
          </div>

          <div className="mt-4 space-y-3">
            {/* Live Dataset Status Readout */}
            {readiness.loading ? (
              <div className="border border-slate-200 bg-slate-50 rounded-lg p-4 animate-pulse space-y-2">
                <div className="h-4 w-56 bg-slate-200 rounded" />
                <div className="h-3 w-40 bg-slate-200 rounded" />
              </div>
            ) : readiness.fileCount > 0 ? (
              <div className="border border-emerald-200 bg-emerald-50/60 rounded-lg p-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
                <div className="flex items-start gap-3">
                  <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0 mt-0.5" />
                  <div>
                    <div className="text-sm font-bold text-slate-900 flex flex-wrap items-center gap-2">
                      <span>Ready</span>
                      <span className="text-slate-400">·</span>
                      <span className="font-mono tabular-nums text-emerald-800">
                        {readiness.totalRows.toLocaleString()} rows ready
                        {primaryShaShort ? ` · Col SHA ${primaryShaShort}` : ''}
                      </span>
                    </div>
                    <div className="mt-1.5 flex flex-wrap gap-x-4 gap-y-1 text-xs text-slate-600 font-mono tabular-nums">
                      {readiness.fingerprints.map((fp) => (
                        <span key={fp.fileName}>
                          {fp.fileName}: {fp.rowCount.toLocaleString()} rows · SHA {fp.columnsSha256.slice(0, 8)}
                        </span>
                      ))}
                    </div>
                  </div>
                </div>
                <span className="text-xs font-semibold text-emerald-700 whitespace-nowrap shrink-0">
                  {readiness.fileCount} CSV {readiness.fileCount === 1 ? 'file' : 'files'} verified
                </span>
              </div>
            ) : (
              <div className="border border-amber-200 bg-amber-50/70 rounded-lg p-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
                <div className="flex items-start gap-3">
                  <Database className="w-5 h-5 text-amber-700 shrink-0 mt-0.5" />
                  <div>
                    <div className="text-sm font-bold text-slate-900">
                      No CSV datasets loaded yet
                    </div>
                    <p className="text-xs text-slate-600 mt-0.5">
                      {readiness.error
                        ? readiness.error
                        : 'Upload local CSVs or fetch encrypted files from GitHub in the "Files in DB" tab to prepare your workspace.'}
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => onNavigateTab('files')}
                  className="text-xs font-semibold text-amber-900 underline hover:text-amber-700 whitespace-nowrap shrink-0 cursor-pointer"
                >
                  Load dataset now
                </button>
              </div>
            )}

            <TaskRow
              icon={<Database className="w-4 h-4 text-emerald-700" />}
              accentClass="bg-emerald-50 border-emerald-200"
              title="Verify data & schema files"
              description="Point the project to your CSV datasets and context files in the Files in DB tab so Miss.DS and Mr.Quality work from verified columns and rows."
            />
          </div>
        </article>

        {/* ================================================================ */}
        {/* DAY 1 · BREAKFAST TIME: Meet Miss.DS                             */}
        {/* ================================================================ */}
        <article className="relative bg-white border border-slate-200 rounded-xl p-5 sm:p-6">
          <div
            aria-hidden="true"
            className="absolute -left-[18px] sm:-left-[26px] top-7 w-3.5 h-3.5 rounded-full bg-blue-600 ring-4 ring-gray-50"
          />

          <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4 pb-4 border-b border-slate-100">
            <TimeOfDaySchematic
              kind="breakfast"
              dayLabel="Day 1 · Morning Session"
              timeLabel="Breakfast Time — Meet Miss.DS"
            />
            <PersonaPair partner="miss_ds" interactionLabel="Ask question" />
          </div>

          <div className="mt-4 space-y-1">
            <TaskRow
              icon={<HelpCircle className="w-4 h-4 text-blue-700" />}
              accentClass="bg-blue-50 border-blue-200"
              title="Tell Miss.DS you want to find an answer to a question"
              description="Type your research or program question to your Virtual Data Scientist, Miss.DS, and let her analyze the dataset step by step."
            />
            <TaskRow
              icon={<Sparkles className="w-4 h-4 text-blue-700" />}
              accentClass="bg-blue-50 border-blue-200"
              title="Let Miss.DS plan and run the analysis"
              description="Miss.DS formulates a structured analytical plan, writes and runs calculations against your live CSV rows, and prepares evidence."
            />
            <TaskRow
              icon={<SlidersHorizontal className="w-4 h-4 text-slate-700" />}
              accentClass="bg-slate-100 border-slate-200"
              title="Optional Co-Pilot Tip: Unselect 'Auto-progress'"
              description="Advanced users can collaborate with Miss.DS or even guide Miss.DS step by step by unselecting 'Auto-progress' in the 'Answer Strategically' tab."
            />
          </div>

          <div className="mt-4 pt-4 border-t border-slate-100 flex flex-wrap items-center justify-between gap-3">
            <span className="text-xs text-slate-500">
              Start Day 1 analysis inside the strategic workspace
            </span>
            <TabHyperlinkButton
              label="Go to Answer Strategically"
              targetTab="answer_strategically"
              requiresPro
              isProRole={isProRole}
              icon={<Target className="w-4 h-4" />}
              onNavigate={onNavigateTab}
              onBlockedClick={handleProBlockedClick}
            />
          </div>
        </article>

        {/* ================================================================ */}
        {/* DAY 1 · LUNCH TIME: Lunch Interview & HTML Report                */}
        {/* ================================================================ */}
        <article className="relative bg-white border border-slate-200 rounded-xl p-5 sm:p-6">
          <div
            aria-hidden="true"
            className="absolute -left-[18px] sm:-left-[26px] top-7 w-3.5 h-3.5 rounded-full bg-blue-600 ring-4 ring-gray-50"
          />

          <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4 pb-4 border-b border-slate-100">
            <TimeOfDaySchematic
              kind="lunch"
              dayLabel="Day 1 · Midday Review"
              timeLabel="Lunch Time — Review & Interview Miss.DS"
            />
            <PersonaPair partner="miss_ds" interactionLabel="Lunch Q&A" />
          </div>

          <div className="mt-4 space-y-1">
            <TaskRow
              icon={<MessageSquare className="w-4 h-4 text-blue-700" />}
              accentClass="bg-blue-50 border-blue-200"
              title="Ask Miss.DS what the answer is & ask follow-up questions"
              description="Meet Miss.DS again at lunch. Review her headline verdict and use interactive question answering to ask deeper questions about her findings and methodology."
            />
            <TaskRow
              icon={<FileCode2 className="w-4 h-4 text-emerald-700" />}
              accentClass="bg-emerald-50 border-emerald-200"
              title="Receive a downloadable HTML report"
              description="Based on your lunch interview and follow-up clarifications, Miss.DS compiles and hands over a polished HTML report ready to share with stakeholders."
            />
          </div>

          <div className="mt-4 pt-4 border-t border-slate-100 flex flex-wrap items-center justify-between gap-3">
            <span className="text-xs text-slate-500">
              Interactive Q&amp;A and HTML report export live in Answer Strategically
            </span>
            <TabHyperlinkButton
              label="Open Answer Strategically"
              targetTab="answer_strategically"
              requiresPro
              isProRole={isProRole}
              icon={<Target className="w-4 h-4" />}
              variant="secondary"
              onNavigate={onNavigateTab}
              onBlockedClick={handleProBlockedClick}
            />
          </div>
        </article>

        {/* ================================================================ */}
        {/* DAY 1 · EVENING COFFEE TIME: Save Question to Favourites         */}
        {/* ================================================================ */}
        <article className="relative bg-white border border-slate-200 rounded-xl p-5 sm:p-6">
          <div
            aria-hidden="true"
            className="absolute -left-[18px] sm:-left-[26px] top-7 w-3.5 h-3.5 rounded-full bg-amber-600 ring-4 ring-gray-50"
          />

          <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4 pb-4 border-b border-slate-100">
            <TimeOfDaySchematic
              kind="coffee"
              dayLabel="Day 1 · Wrap-Up"
              timeLabel="Evening Coffee Time — Save to Favourites"
            />
            <PersonaPair partner="solo" interactionLabel="Bookmark" />
          </div>

          <div className="mt-4 space-y-1">
            <TaskRow
              icon={<Star className="w-4 h-4 text-amber-600" />}
              accentClass="bg-amber-50 border-amber-200"
              title="Save the question to Favourites"
              description="Bookmark your validated question, reasoning bundle, and dataset checksums so your team can revisit or re-run it anytime in one click."
            />
          </div>

          <div className="mt-4 pt-4 border-t border-slate-100 flex flex-wrap items-center justify-between gap-3">
            <span className="text-xs text-slate-500">
              Access saved investigations across both Pro and Basic roles
            </span>
            <TabHyperlinkButton
              label="Go to Favourites"
              targetTab="favourites"
              isProRole={isProRole}
              icon={<BookmarkCheck className="w-4 h-4" />}
              variant="secondary"
              onNavigate={onNavigateTab}
            />
          </div>
        </article>

        {/* ================================================================ */}
        {/* DAY 2 · BREAKFAST TIME: Meet Mr.Quality & 5-Team Verification    */}
        {/* ================================================================ */}
        <article className="relative bg-white border border-slate-200 rounded-xl p-5 sm:p-6">
          <div
            aria-hidden="true"
            className="absolute -left-[18px] sm:-left-[26px] top-7 w-3.5 h-3.5 rounded-full bg-emerald-600 ring-4 ring-gray-50"
          />

          <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4 pb-4 border-b border-slate-100">
            <TimeOfDaySchematic
              kind="breakfast"
              dayLabel="Day 2 · Morning Audit"
              timeLabel="Breakfast Time — Meet Mr.Quality"
            />
            <PersonaPair partner="mr_quality" interactionLabel="Assign audit" />
          </div>

          <div className="mt-4 space-y-4">
            {/* 3 Accepted Input Modes */}
            <div>
              <div className="text-xs font-semibold uppercase tracking-wider text-slate-500 mb-2.5">
                Give Mr.Quality any of these 3 types of tasks
              </div>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                <div className="border border-slate-200 rounded-lg p-3.5 bg-slate-50/70">
                  <div className="flex items-center gap-2 mb-1.5">
                    <div className="w-7 h-7 rounded-md bg-white border border-slate-200 flex items-center justify-center shrink-0">
                      <HelpCircle className="w-4 h-4 text-emerald-700" />
                    </div>
                    <span className="text-xs font-bold text-slate-900">1. A question</span>
                  </div>
                  <p className="text-xs text-slate-600 leading-relaxed">
                    Find an answer to this question independently from scratch.
                  </p>
                </div>

                <div className="border border-slate-200 rounded-lg p-3.5 bg-slate-50/70">
                  <div className="flex items-center gap-2 mb-1.5">
                    <div className="w-7 h-7 rounded-md bg-white border border-slate-200 flex items-center justify-center shrink-0">
                      <CheckCheck className="w-4 h-4 text-emerald-700" />
                    </div>
                    <span className="text-xs font-bold text-slate-900">2. A question &amp; answer</span>
                  </div>
                  <p className="text-xs text-slate-600 leading-relaxed">
                    Check if the provided answer is correct or NOT.
                  </p>
                </div>

                <div className="border border-slate-200 rounded-lg p-3.5 bg-slate-50/70">
                  <div className="flex items-center gap-2 mb-1.5">
                    <div className="w-7 h-7 rounded-md bg-white border border-slate-200 flex items-center justify-center shrink-0">
                      <ListChecks className="w-4 h-4 text-emerald-700" />
                    </div>
                    <span className="text-xs font-bold text-slate-900">3. Question, answer &amp; steps</span>
                  </div>
                  <p className="text-xs text-slate-600 leading-relaxed">
                    Check if Miss.DS&apos;s answer and analytical steps are correct or NOT.
                  </p>
                </div>
              </div>
            </div>

            {/* 5-Team Delegation & Consolidation Visual Schematic */}
            <div className="border border-slate-200 rounded-lg p-4 bg-slate-50/60">
              <div className="flex items-center gap-2 text-xs font-semibold text-slate-800 mb-3">
                <Users className="w-4 h-4 text-emerald-700" />
                <span>How Mr.Quality verifies: Delegates to 5 independent teams &amp; consolidates consensus</span>
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-[auto_1fr_auto] items-center gap-3">
                {/* Left: Mr.Quality Dispatch */}
                <div className="flex items-center gap-2.5 bg-white border border-slate-200 rounded-lg px-3 py-2">
                  <MrQualityAvatarSvg size={32} />
                  <div className="text-xs">
                    <div className="font-bold text-slate-900">Mr.Quality</div>
                    <div className="text-slate-500">Assigns task</div>
                  </div>
                </div>

                {/* Center: 5 Teams Grid */}
                <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
                  {[
                    { num: '1', label: 'Team 1', method: 'Method A' },
                    { num: '2', label: 'Team 2', method: 'Method B' },
                    { num: '3', label: 'Team 3', method: 'Method C' },
                    { num: '4', label: 'Team 4', method: 'Method D' },
                    { num: '5', label: 'Team 5', method: 'Method E' }
                  ].map((team) => (
                    <div
                      key={team.num}
                      className="bg-white border border-slate-200 rounded-lg px-2.5 py-2 text-center"
                    >
                      <div className="text-xs font-bold text-slate-900">{team.label}</div>
                      <div className="text-[11px] text-slate-500">{team.method}</div>
                    </div>
                  ))}
                </div>

                {/* Right: Consolidated Answer */}
                <div className="flex items-center gap-2 bg-emerald-50 border border-emerald-200 rounded-lg px-3 py-2">
                  <Scale className="w-4 h-4 text-emerald-700 shrink-0" />
                  <div className="text-xs">
                    <div className="font-bold text-emerald-900">Consolidated</div>
                    <div className="text-emerald-700">Consensus verdict</div>
                  </div>
                </div>
              </div>
            </div>
          </div>

          <div className="mt-4 pt-4 border-t border-slate-100 flex flex-wrap items-center justify-between gap-3">
            <span className="text-xs text-slate-500">
              Run 5-team independent verification in Answer Consistency
            </span>
            <TabHyperlinkButton
              label="Go to Answer Consistency"
              targetTab="answer_consistency"
              requiresPro
              isProRole={isProRole}
              icon={<Scale className="w-4 h-4" />}
              onNavigate={onNavigateTab}
              onBlockedClick={handleProBlockedClick}
            />
          </div>
        </article>

        {/* ================================================================ */}
        {/* DAY 2 · LUNCH TIME: Final Discussion & HTML Report Download      */}
        {/* ================================================================ */}
        <article className="relative bg-white border border-slate-200 rounded-xl p-5 sm:p-6">
          <div
            aria-hidden="true"
            className="absolute -left-[18px] sm:-left-[26px] top-7 w-3.5 h-3.5 rounded-full bg-emerald-600 ring-4 ring-gray-50"
          />

          <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4 pb-4 border-b border-slate-100">
            <TimeOfDaySchematic
              kind="lunch"
              dayLabel="Day 2 · Final Sign-Off"
              timeLabel="Lunch Time — Discuss & Download Report"
            />
            <PersonaPair partner="mr_quality" interactionLabel="Audit Q&A" />
          </div>

          <div className="mt-4 space-y-1">
            <TaskRow
              icon={<MessagesSquare className="w-4 h-4 text-emerald-700" />}
              accentClass="bg-emerald-50 border-emerald-200"
              title="Meet Mr.Quality and discuss the consolidated answer"
              description="Review the agreement score across all 5 teams, inspect edge cases or divergences, and ask Mr.Quality any further clarifying questions."
            />
            <TaskRow
              icon={<Download className="w-4 h-4 text-emerald-700" />}
              accentClass="bg-emerald-50 border-emerald-200"
              title="Download an HTML report based on your interview"
              description="Export the complete verification dossier and interview Q&A as a standalone HTML report ready for leadership and audit trails."
            />
          </div>

          <div className="mt-4 pt-4 border-t border-slate-100 flex flex-wrap items-center justify-between gap-3">
            <span className="text-xs text-slate-500">
              Discuss findings and download the verification HTML report in Answer Consistency
            </span>
            <TabHyperlinkButton
              label="Open Answer Consistency"
              targetTab="answer_consistency"
              requiresPro
              isProRole={isProRole}
              icon={<Scale className="w-4 h-4" />}
              variant="secondary"
              onNavigate={onNavigateTab}
              onBlockedClick={handleProBlockedClick}
            />
          </div>
        </article>
      </div>
    </div>
  );
};
