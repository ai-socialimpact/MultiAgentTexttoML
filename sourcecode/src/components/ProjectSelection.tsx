import React, { useEffect, useState } from 'react';
import { useProject } from '../contexts/ProjectContext';
import { useAuth, type UserRole } from '../contexts/AuthContext';
import {
  FolderPlus,
  Folder,
  LogOut,
  ShieldCheck,
  Sparkles,
  Layers,
  Lock,
  ArrowLeft,
  Eye,
  EyeOff,
  AlertCircle,
  RefreshCw,
  Clock,
} from 'lucide-react';

const FIRST_LOCKOUT_MS = 20 * 60 * 1000; // 20 minutes
const SECOND_LOCKOUT_MS = 60 * 60 * 1000; // 60 minutes

interface LockoutState {
  failedAttempts: number;
  lockedUntil: number | null;
}

function getLockoutStorageKey(userId?: string): string {
  return `impactlens_role_lockout_${userId || 'default'}`;
}

function loadLockoutState(storageKey: string): LockoutState {
  try {
    const raw = localStorage.getItem(storageKey);
    if (!raw) return { failedAttempts: 0, lockedUntil: null };
    const parsed = JSON.parse(raw);
    const failedAttempts = typeof parsed?.failedAttempts === 'number' ? parsed.failedAttempts : 0;
    const lockedUntil = typeof parsed?.lockedUntil === 'number' ? parsed.lockedUntil : null;
    return { failedAttempts, lockedUntil };
  } catch {
    return { failedAttempts: 0, lockedUntil: null };
  }
}

function saveLockoutState(storageKey: string, state: LockoutState) {
  try {
    if (state.failedAttempts === 0 && !state.lockedUntil) {
      localStorage.removeItem(storageKey);
    } else {
      localStorage.setItem(storageKey, JSON.stringify(state));
    }
  } catch {
    // Ignore storage errors
  }
}

function formatRemainingTime(ms: number): string {
  const totalSeconds = Math.max(0, Math.ceil(ms / 1000));
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;
  return `${minutes}:${seconds.toString().padStart(2, '0')}`;
}

export const ProjectSelection: React.FC = () => {
  const { projects, setCurrentProject, createProject, isLoading } = useProject();
  const { user, logout, userRole, verifyAndSetRole, clearRole } = useAuth();
  const [newProjectName, setNewProjectName] = useState('');
  const [isCreating, setIsCreating] = useState(false);

  // Welcome Role Gate Modal State
  const [selectedRole, setSelectedRole] = useState<UserRole | null>(null);
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [passwordError, setPasswordError] = useState<string | null>(null);

  const lockoutStorageKey = getLockoutStorageKey(user?.uid);
  const [lockout, setLockout] = useState<LockoutState>(() => loadLockoutState(lockoutStorageKey));
  const [now, setNow] = useState<number>(() => Date.now());

  useEffect(() => {
    setLockout(loadLockoutState(lockoutStorageKey));
  }, [lockoutStorageKey]);

  const remainingMs = lockout.lockedUntil ? Math.max(0, lockout.lockedUntil - now) : 0;
  const isLockedOut = remainingMs > 0;

  useEffect(() => {
    if (!lockout.lockedUntil || lockout.lockedUntil <= Date.now()) {
      return;
    }
    setNow(Date.now());
    const timer = window.setInterval(() => {
      const current = Date.now();
      setNow(current);
      if (lockout.lockedUntil && current >= lockout.lockedUntil) {
        const cleared: LockoutState = {
          failedAttempts: lockout.failedAttempts,
          lockedUntil: null,
        };
        setLockout(cleared);
        saveLockoutState(lockoutStorageKey, cleared);
        window.clearInterval(timer);
      }
    }, 1000);
    return () => window.clearInterval(timer);
  }, [lockout.lockedUntil, lockout.failedAttempts, lockoutStorageKey]);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newProjectName.trim() || !userRole) return;
    setIsCreating(true);
    await createProject(newProjectName.trim());
    setIsCreating(false);
    setNewProjectName('');
  };

  const handleSelectRole = (role: UserRole) => {
    setSelectedRole(role);
    setPassword('');
    setPasswordError(null);
    setShowPassword(false);
  };

  const handlePasswordSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedRole) return;

    const current = Date.now();
    setNow(current);
    if (lockout.lockedUntil && lockout.lockedUntil > current) {
      return;
    }

    const isValid = verifyAndSetRole(selectedRole, password);
    if (!isValid) {
      const nextAttempts = lockout.failedAttempts + 1;
      const durationMs = nextAttempts === 1 ? FIRST_LOCKOUT_MS : SECOND_LOCKOUT_MS;
      const durationMinutes = nextAttempts === 1 ? 20 : 60;
      const nextState: LockoutState = {
        failedAttempts: nextAttempts,
        lockedUntil: current + durationMs,
      };
      setLockout(nextState);
      saveLockoutState(lockoutStorageKey, nextState);
      setPasswordError(
        `Incorrect password (attempt #${nextAttempts}). Access is disabled for ${durationMinutes} minutes.`
      );
      return;
    }

    const resetState: LockoutState = { failedAttempts: 0, lockedUntil: null };
    setLockout(resetState);
    saveLockoutState(lockoutStorageKey, resetState);
    setPasswordError(null);
    setPassword('');
    setSelectedRole(null);
  };

  const handleSwitchRole = () => {
    setSelectedRole(null);
    setPassword('');
    setPasswordError(null);
    clearRole();
  };

  return (
    <div className="min-h-screen bg-gray-50 p-6 relative">
      <div className={`max-w-4xl mx-auto transition-all duration-200 ${!userRole ? 'blur-sm pointer-events-none select-none' : ''}`}>
        <div className="flex flex-wrap justify-between items-center gap-4 mb-8">
          <div className="flex items-center gap-3">
            <h1 className="text-3xl font-bold text-gray-900">Your Projects</h1>
            {userRole && (
              <span
                className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-md text-xs font-semibold border ${
                  userRole === 'pro'
                    ? 'bg-blue-50 text-blue-700 border-blue-200'
                    : 'bg-slate-100 text-slate-700 border-slate-200'
                }`}
              >
                <ShieldCheck className="w-3.5 h-3.5" />
                {userRole === 'pro' ? 'Role 1: Pro Level' : 'Role 2: Basic Level'}
              </span>
            )}
          </div>
          <div className="flex items-center gap-4">
            {userRole && (
              <button
                onClick={handleSwitchRole}
                className="flex items-center gap-1.5 text-sm font-medium text-gray-600 hover:text-gray-900 px-3 py-1.5 rounded-md border border-gray-200 bg-white hover:bg-gray-50 transition-colors"
              >
                <RefreshCw className="w-3.5 h-3.5" />
                Switch Role
              </button>
            )}
            <button
              onClick={logout}
              className="flex items-center gap-2 text-gray-600 hover:text-gray-900"
            >
              <LogOut className="w-4 h-4" />
              Sign Out
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {/* Create New Project Card */}
          <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-6 flex flex-col justify-center items-center text-center min-h-[200px]">
            <div className="w-12 h-12 bg-blue-50 text-blue-600 rounded-full flex items-center justify-center mb-4">
              <FolderPlus className="w-6 h-6" />
            </div>
            <h3 className="text-lg font-medium text-gray-900 mb-4">Create New Project</h3>
            <form onSubmit={handleCreate} className="w-full">
              <input
                type="text"
                placeholder="Project Name"
                value={newProjectName}
                onChange={(e) => setNewProjectName(e.target.value)}
                className="w-full px-3 py-2 border border-gray-300 rounded-md mb-3 focus:outline-none focus:ring-2 focus:ring-blue-500"
                disabled={isCreating || !userRole}
              />
              <button
                type="submit"
                disabled={!newProjectName.trim() || isCreating || !userRole}
                className="w-full bg-blue-600 text-white py-2 rounded-md hover:bg-blue-700 disabled:opacity-50 transition-colors"
              >
                {isCreating ? 'Creating...' : 'Create'}
              </button>
            </form>
          </div>

          {/* Existing Projects */}
          {isLoading ? (
            <div className="col-span-full text-center py-12 text-gray-500">Loading projects...</div>
          ) : (
            projects.map((project) => (
              <button
                key={project.projectId}
                onClick={() => userRole && setCurrentProject(project)}
                disabled={!userRole}
                className="bg-white rounded-xl shadow-sm border border-gray-200 p-6 text-left hover:border-blue-500 hover:shadow-md transition-all flex flex-col min-h-[200px]"
              >
                <div className="w-12 h-12 bg-gray-50 text-gray-600 rounded-full flex items-center justify-center mb-4">
                  <Folder className="w-6 h-6" />
                </div>
                <h3 className="text-xl font-semibold text-gray-900 mb-2 line-clamp-2">{project.name}</h3>
                <p className="text-sm text-gray-500 mt-auto">
                  Created {new Date(project.createdAt).toLocaleDateString()}
                </p>
              </button>
            ))
          )}
        </div>
      </div>

      {/* Welcome Role Selection Pop-up */}
      {!userRole && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-gray-900/55 backdrop-blur-xs p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="welcome-role-title"
        >
          <div className="bg-white rounded-2xl shadow-2xl border border-gray-200 max-w-lg w-full overflow-hidden">
            {/* Modal Header */}
            <div className="px-6 pt-6 pb-4 border-b border-gray-100 flex items-start justify-between gap-4">
              <div>
                <p className="text-xs font-semibold uppercase tracking-wider text-blue-600 mb-1">
                  ImpactLens Access Control
                </p>
                <h2 id="welcome-role-title" className="text-2xl font-bold text-gray-900">
                  Welcome{user?.displayName ? `, ${user.displayName}` : ''}
                </h2>
                <p className="text-sm text-gray-600 mt-1">
                  {selectedRole
                    ? `Enter the password for ${selectedRole === 'pro' ? 'Role 1: Pro Level' : 'Role 2: Basic Level'} to enter the app.`
                    : 'Choose your access role to continue to Your Projects.'}
                </p>
              </div>
              <button
                onClick={logout}
                className="text-xs font-medium text-gray-500 hover:text-gray-800 flex items-center gap-1 shrink-0 py-1 px-2 rounded-md hover:bg-gray-100 transition-colors"
                title="Sign out"
              >
                <LogOut className="w-3.5 h-3.5" />
                Sign Out
              </button>
            </div>

            {/* Modal Body */}
            <div className="p-6 space-y-4">
              {isLockedOut && (
                <div className="flex items-start gap-2.5 text-sm text-amber-900 bg-amber-50 border border-amber-200 rounded-lg px-3.5 py-2.5">
                  <Clock className="w-4 h-4 shrink-0 mt-0.5 text-amber-600" />
                  <div>
                    <p className="font-semibold">
                      Too many incorrect password attempts
                    </p>
                    <p className="text-xs text-amber-800 mt-0.5">
                      Login button is disabled for{' '}
                      <span className="font-mono font-semibold">
                        {formatRemainingTime(remainingMs)}
                      </span>
                      {' '}before you can try again.
                    </p>
                  </div>
                </div>
              )}

              {!selectedRole ? (
                <div className="space-y-3">
                  <button
                    type="button"
                    onClick={() => handleSelectRole('pro')}
                    className="w-full text-left p-4 rounded-xl border border-gray-200 hover:border-blue-500 hover:bg-blue-50/50 transition-all group flex items-start gap-4"
                  >
                    <div className="w-11 h-11 rounded-lg bg-blue-100 text-blue-600 flex items-center justify-center shrink-0 group-hover:bg-blue-600 group-hover:text-white transition-colors">
                      <Sparkles className="w-5 h-5" />
                    </div>
                    <div className="flex-1">
                      <div className="flex items-center justify-between">
                        <span className="font-semibold text-gray-900">Role 1: Pro Level</span>
                        <span className="text-xs font-medium text-blue-600 bg-blue-50 px-2 py-0.5 rounded">
                          All Tabs Active
                        </span>
                      </div>
                      <p className="text-sm text-gray-600 mt-1">
                        Full workspace access including Wizards, Answer Consistency, Answer Strategically, Fast track, and Agent Settings.
                      </p>
                    </div>
                  </button>

                  <button
                    type="button"
                    onClick={() => handleSelectRole('basic')}
                    className="w-full text-left p-4 rounded-xl border border-gray-200 hover:border-blue-500 hover:bg-blue-50/50 transition-all group flex items-start gap-4"
                  >
                    <div className="w-11 h-11 rounded-lg bg-slate-100 text-slate-700 flex items-center justify-center shrink-0 group-hover:bg-slate-800 group-hover:text-white transition-colors">
                      <Layers className="w-5 h-5" />
                    </div>
                    <div className="flex-1">
                      <div className="flex items-center justify-between">
                        <span className="font-semibold text-gray-900">Role 2: Basic Level</span>
                        <span className="text-xs font-medium text-slate-600 bg-slate-100 px-2 py-0.5 rounded">
                          Standard Access
                        </span>
                      </div>
                      <p className="text-sm text-gray-600 mt-1">
                        Access limited to Favourites, History, Saved Queries, and Files in DB.
                      </p>
                    </div>
                  </button>
                </div>
              ) : (
                <form onSubmit={handlePasswordSubmit} className="space-y-4">
                  <div className="flex items-center justify-between p-3 rounded-lg bg-gray-50 border border-gray-200">
                    <div className="flex items-center gap-2.5">
                      <div
                        className={`w-8 h-8 rounded-md flex items-center justify-center ${
                          selectedRole === 'pro'
                            ? 'bg-blue-100 text-blue-600'
                            : 'bg-slate-200 text-slate-700'
                        }`}
                      >
                        {selectedRole === 'pro' ? (
                          <Sparkles className="w-4 h-4" />
                        ) : (
                          <Layers className="w-4 h-4" />
                        )}
                      </div>
                      <div>
                        <p className="text-sm font-semibold text-gray-900">
                          {selectedRole === 'pro' ? 'Role 1: Pro Level' : 'Role 2: Basic Level'}
                        </p>
                        <p className="text-xs text-gray-500">
                          {selectedRole === 'pro'
                            ? 'All tabs active'
                            : 'Favourites, History, Saved Queries, Files in DB'}
                        </p>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        setSelectedRole(null);
                        setPassword('');
                        setPasswordError(null);
                      }}
                      className="text-xs font-medium text-blue-600 hover:text-blue-700 flex items-center gap-1"
                    >
                      <ArrowLeft className="w-3.5 h-3.5" />
                      Change Role
                    </button>
                  </div>

                  <div>
                    <label
                      htmlFor="role-password-input"
                      className="block text-sm font-medium text-gray-700 mb-1.5"
                    >
                      Role Password
                    </label>
                    <div className="relative">
                      <Lock className="w-4 h-4 text-gray-400 absolute left-3 top-1/2 -translate-y-1/2" />
                      <input
                        id="role-password-input"
                        type={showPassword ? 'text' : 'password'}
                        value={password}
                        onChange={(e) => {
                          setPassword(e.target.value);
                          if (passwordError) setPasswordError(null);
                        }}
                        disabled={isLockedOut}
                        placeholder={isLockedOut ? 'Temporarily locked' : 'Enter password'}
                        autoFocus={!isLockedOut}
                        className="w-full pl-9 pr-10 py-2.5 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 text-sm disabled:bg-gray-100 disabled:text-gray-500"
                      />
                      <button
                        type="button"
                        onClick={() => setShowPassword((prev) => !prev)}
                        disabled={isLockedOut}
                        className="absolute right-2.5 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600 p-1 disabled:opacity-50"
                        aria-label={showPassword ? 'Hide password' : 'Show password'}
                      >
                        {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                      </button>
                    </div>
                  </div>

                  {passwordError && (
                    <div className="flex items-center gap-2 text-sm text-red-700 bg-red-50 border border-red-200 rounded-lg px-3 py-2">
                      <AlertCircle className="w-4 h-4 shrink-0" />
                      <span>{passwordError}</span>
                    </div>
                  )}

                  <div className="flex items-center gap-3 pt-1">
                    <button
                      type="button"
                      onClick={() => {
                        setSelectedRole(null);
                        setPassword('');
                        setPasswordError(null);
                      }}
                      className="px-4 py-2.5 rounded-lg border border-gray-300 text-sm font-medium text-gray-700 hover:bg-gray-50 transition-colors"
                    >
                      Back
                    </button>
                    <button
                      type="submit"
                      disabled={!password || isLockedOut}
                      className="flex-1 bg-blue-600 text-white py-2.5 px-4 rounded-lg text-sm font-medium hover:bg-blue-700 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
                    >
                      {isLockedOut ? `Locked (${formatRemainingTime(remainingMs)})` : 'Enter App'}
                    </button>
                  </div>
                </form>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
