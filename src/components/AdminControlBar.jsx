// src/components/AdminControlBar.jsx
import React, { useState, useMemo } from 'react';
import {
  Search,
  School,
  UserCheck,
  X,
  AlertCircle,
  Loader2,
  ShieldCheck
} from 'lucide-react';

export default function AdminControlBar({
  isAdmin = true,
  isSped = false,
  spedSites = [],
  directory,
  mode,
  impersonating,
  capped,
  totalMatches,
  activeSearchTerm,
  isFetching,
  onGlobalSearch,
  onImpersonateTeacher,
  onClearAdminSelection
}) {
  const [query, setQuery] = useState('');
  const [selectedSchool, setSelectedSchool] = useState('ALL');
  const [selectedTeacherEmail, setSelectedTeacherEmail] = useState('');

  const schools = useMemo(() => {
    const list = directory?.schools || [];
    return [...list].sort((a, b) => String(a).localeCompare(String(b)));
  }, [directory]);

  const filteredTeachers = useMemo(() => {
    const list = directory?.teachers || [];
    const bySchool = selectedSchool === 'ALL'
      ? list
      : list.filter(t => t.schoolName === selectedSchool);
    return [...bySchool].sort((a, b) =>
      String(a.teacherName || a.teacherEmail).localeCompare(String(b.teacherName || b.teacherEmail))
    );
  }, [directory, selectedSchool]);

  const handleSearchSubmit = (e) => {
    e.preventDefault();
    const trimmed = query.trim();
    if (trimmed.length < 2) return;
    setSelectedTeacherEmail('');
    onGlobalSearch(trimmed);
  };

  const handleSchoolChange = (school) => {
    setSelectedSchool(school);
    setSelectedTeacherEmail('');
  };

  const handleTeacherChange = (email) => {
    setSelectedTeacherEmail(email);
    if (!email) {
      onClearAdminSelection();
      return;
    }
    onImpersonateTeacher(email);
  };

  const handleClear = () => {
    setQuery('');
    setSelectedTeacherEmail('');
    onClearAdminSelection();
  };

  const impersonatedTeacherObj = useMemo(() => {
    if (!impersonating) return null;
    if (typeof impersonating === 'object') return impersonating;
    const match = (directory?.teachers || []).find(
      t => t.teacherEmail?.toLowerCase() === String(impersonating).toLowerCase()
    );
    return match || { teacherName: impersonating, teacherEmail: impersonating };
  }, [impersonating, directory]);

  return (
    <div className="bg-slate-900 text-white border-b border-slate-800 shadow-sm">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-3.5 space-y-3">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <form
            onSubmit={handleSearchSubmit}
            className="flex flex-wrap sm:flex-nowrap items-center gap-2 flex-1 max-w-xl"
          >
            <div className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg border text-[11px] font-bold uppercase tracking-wider shrink-0 ${
              isAdmin
                ? 'bg-purple-500/20 text-purple-200 border-purple-500/30'
                : 'bg-amber-500/20 text-amber-200 border-amber-500/30'
            }`}>
              <ShieldCheck className={`w-3.5 h-3.5 ${isAdmin ? 'text-purple-300' : 'text-amber-300'}`} />
              <span>{isAdmin ? 'Admin' : 'SPED View-Only'}</span>
            </div>

            <div className="relative flex-1 min-w-[200px]">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
              <input
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder={isSped && !isAdmin ? 'Lookup student by ID or Name...' : 'Search any student by Name or ID...'}
                className="w-full pl-9 pr-3 py-1.5 text-xs bg-slate-800 text-white placeholder-slate-400 border border-slate-700 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500/40 focus:border-blue-400 transition-all"
              />
            </div>

            <button
              type="submit"
              disabled={query.trim().length < 2 || isFetching}
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl text-xs font-bold bg-blue-600 hover:bg-blue-500 disabled:opacity-40 disabled:cursor-not-allowed text-white transition-colors shrink-0"
            >
              {isFetching && mode === 'search' ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <Search className="w-3.5 h-3.5" />
              )}
              <span>Search</span>
            </button>
          </form>

          {isAdmin ? (
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400 hidden sm:inline">
              View as Teacher:
            </span>

            <div className="flex items-center gap-1.5 bg-slate-800 border border-slate-700 rounded-xl px-2.5 py-1.5 text-xs">
              <School className="w-3.5 h-3.5 text-slate-400 shrink-0" />
              <select
                value={selectedSchool}
                onChange={(e) => handleSchoolChange(e.target.value)}
                className="bg-transparent font-semibold text-slate-200 focus:outline-none cursor-pointer max-w-[180px]"
                aria-label="Select School for Teacher Directory"
              >
                <option value="ALL" className="bg-slate-900">All Schools ({schools.length})</option>
                {schools.map(s => (
                  <option key={s} value={s} className="bg-slate-900">{s}</option>
                ))}
              </select>
            </div>

            <div className="flex items-center gap-1.5 bg-slate-800 border border-slate-700 rounded-xl px-2.5 py-1.5 text-xs">
              <UserCheck className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
              <select
                value={selectedTeacherEmail}
                onChange={(e) => handleTeacherChange(e.target.value)}
                className="bg-transparent font-semibold text-slate-200 focus:outline-none cursor-pointer max-w-[220px]"
                aria-label="View as Teacher"
                disabled={isFetching}
              >
                <option value="" className="bg-slate-900">
                  Select Teacher ({filteredTeachers.length})...
                </option>
                {filteredTeachers.map(t => (
                  <option key={t.teacherEmail} value={t.teacherEmail} className="bg-slate-900">
                    {t.teacherName || t.teacherEmail}
                    {selectedSchool === 'ALL' && t.schoolName ? ` (${t.schoolName})` : ''}
                  </option>
                ))}
              </select>
            </div>
          </div>
          ) : (
            <div className="flex flex-wrap items-center gap-1.5 text-xs text-slate-300">
              <School className="w-3.5 h-3.5 text-amber-400 shrink-0" />
              <span className="text-slate-400 font-medium">Authorized Sites:</span>
              {spedSites.map(site => (
                <span key={site} className="px-2 py-0.5 rounded-md bg-slate-800 border border-slate-700 text-slate-200 font-semibold text-[11px]">
                  {site}
                </span>
              ))}
            </div>
          )}
        </div>

        {mode === 'impersonate' && impersonatedTeacherObj && (
          <div className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 rounded-xl bg-emerald-500/15 border border-emerald-500/30 text-xs text-emerald-200">
            <div className="flex items-center gap-2">
              <UserCheck className="w-4 h-4 text-emerald-400 shrink-0" />
              <span>
                Viewing roster as:{' '}
                <strong className="text-white font-bold">
                  {impersonatedTeacherObj.teacherName || impersonatedTeacherObj.teacherEmail}
                </strong>
                {impersonatedTeacherObj.schoolName ? ` (${impersonatedTeacherObj.schoolName})` : ''}
              </span>
            </div>
            <button
              type="button"
              onClick={handleClear}
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-emerald-500/20 hover:bg-emerald-500/30 text-emerald-100 font-bold transition-colors"
            >
              <X className="w-3.5 h-3.5" />
              <span>Clear</span>
            </button>
          </div>
        )}

        {mode === 'search' && activeSearchTerm && (
          <div className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 rounded-xl bg-blue-500/15 border border-blue-500/30 text-xs text-blue-200">
            <div className="flex items-center gap-2">
              <Search className="w-4 h-4 text-blue-300 shrink-0" />
              <span>
                Global search results for <strong className="text-white font-bold">"{activeSearchTerm}"</strong>
                {capped && typeof totalMatches === 'number' && (
                  <span className="ml-2 inline-flex items-center gap-1 text-amber-300 font-semibold">
                    <AlertCircle className="w-3.5 h-3.5" />
                    Showing first 50 of {totalMatches} matches. Refine your search.
                  </span>
                )}
              </span>
            </div>
            <button
              type="button"
              onClick={handleClear}
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-blue-500/20 hover:bg-blue-500/30 text-blue-100 font-bold transition-colors"
            >
              <X className="w-3.5 h-3.5" />
              <span>Clear</span>
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
