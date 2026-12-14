// src/components/HeaderBar.jsx
import React, { useState } from 'react';
import { getSiteLogo, DISTRICT_LOGO } from '../config.js';
import { LogOut, Search } from 'lucide-react';
import { getLatestGrade, getLatestSbac } from '../utils/elaHelpers.js';

export default function HeaderBar({
  user,
  onLogout,
  selectedSchool,
  onSearchSelect,
  students = []
}) {
  const [searchQuery, setSearchQuery] = useState('');
  const [showSearchResults, setShowSearchResults] = useState(false);

  const siteLogo = getSiteLogo(selectedSchool && selectedSchool !== 'ALL' ? selectedSchool : '');

  const searchResults = searchQuery.trim().length >= 2
    ? students.filter(s =>
        (s.studentName || '').toLowerCase().includes(searchQuery.toLowerCase()) ||
        String(s.studentId || '').includes(searchQuery.trim())
      ).slice(0, 8)
    : [];

  return (
    <header className="sticky top-0 z-40 bg-white/95 backdrop-blur-md border-b border-slate-200/80 shadow-sm">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex items-center justify-between h-16 gap-4">
          <div className="flex items-center gap-3 shrink-0">
            <div className="flex items-center gap-2">
              <img
                src={DISTRICT_LOGO}
                alt="WVUSD ELA Portal Logo"
                className="h-10 w-auto object-contain drop-shadow-sm rounded-lg"
              />
              {siteLogo && siteLogo !== DISTRICT_LOGO && (
                <>
                  <span className="text-slate-300 hidden sm:inline">/</span>
                  <img
                    src={siteLogo}
                    alt="School Logo"
                    className="h-9 w-auto object-contain hidden sm:inline-block drop-shadow-sm"
                  />
                </>
              )}
            </div>

            <div className="hidden md:block border-l border-slate-200 pl-3">
              <h1 className="text-sm font-bold text-slate-900 leading-tight">
                WVUSD ELA Longitudinal Portal
              </h1>
              <p className="text-[11px] text-slate-500 font-medium">
                Walnut Valley Unified School District • ELA Articulation &amp; Data
              </p>
            </div>
          </div>

          <div className="flex-1 max-w-md relative hidden sm:block">
            <div className="relative">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
              <input
                type="text"
                placeholder="Quick search student name or ID..."
                value={searchQuery}
                onChange={(e) => {
                  setSearchQuery(e.target.value);
                  setShowSearchResults(true);
                }}
                onFocus={() => setShowSearchResults(true)}
                className="w-full pl-9 pr-4 py-1.5 text-xs bg-slate-100 hover:bg-slate-100/80 focus:bg-white border border-transparent focus:border-blue-400 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500/20 transition-all"
              />
            </div>

            {showSearchResults && searchResults.length > 0 && (
              <div
                className="absolute top-full left-0 right-0 mt-1.5 bg-white rounded-xl shadow-xl border border-slate-200 py-1.5 z-50 animate-fade-in"
                onMouseLeave={() => setShowSearchResults(false)}
              >
                <div className="px-3 py-1 text-[10px] font-bold uppercase tracking-wider text-slate-400 border-b border-slate-100">
                  Matching Students ({searchResults.length})
                </div>
                {searchResults.map(s => {
                  const latestSbac = getLatestSbac(s.sbac);
                  const latestGrade = getLatestGrade(s.grades);
                  return (
                    <div
                      key={s.studentId}
                      onClick={() => {
                        onSearchSelect(s);
                        setShowSearchResults(false);
                        setSearchQuery('');
                      }}
                      className="px-3 py-2 hover:bg-blue-50/70 cursor-pointer flex items-center justify-between transition-colors text-xs"
                    >
                      <div>
                        <span className="font-semibold text-slate-900">{s.studentName}</span>
                        <span className="ml-2 text-slate-400 font-mono text-[11px]">#{s.studentId}</span>
                        <div className="text-[11px] text-slate-500">
                          {s.schoolName} • Gr {s.grade}
                        </div>
                      </div>
                      <div className="text-right font-mono text-xs flex items-center gap-2">
                        {latestSbac?.performanceLevel && (
                          <span className="text-blue-700 font-bold">SBAC L{latestSbac.performanceLevel}</span>
                        )}
                        {latestGrade?.mark && (
                          <span className="text-emerald-700 font-bold">{latestGrade.mark}</span>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          <div className="flex items-center gap-2 sm:gap-3">
            <div className="hidden sm:flex flex-col items-end text-right">
              <div className="flex items-center gap-1.5">
                <span className="text-xs font-bold text-slate-800">{user?.name || 'Staff'}</span>
                <span className={`px-2 py-0.5 text-[10px] font-bold rounded-full border ${
                  user?.isDistrictAdmin
                    ? 'bg-indigo-100 text-indigo-800 border-indigo-300'
                    : user?.isAdmin
                      ? 'bg-purple-100 text-purple-800 border-purple-300'
                      : user?.isSped
                        ? 'bg-amber-100 text-amber-800 border-amber-300'
                        : 'bg-emerald-100 text-emerald-800 border-emerald-300'
                }`}>
                  {user?.isDistrictAdmin ? 'District Admin' : user?.isAdmin ? 'Admin' : user?.isSped ? 'SPED (View Only)' : 'ELA Teacher'}
                </span>
              </div>
              <span className="text-[11px] text-slate-400 font-mono">{user?.email}</span>
            </div>

            <button
              onClick={onLogout}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-slate-600 hover:text-rose-700 bg-slate-100 hover:bg-rose-50 border border-slate-200 hover:border-rose-200 rounded-xl transition-colors"
              title="Sign out"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Sign Out</span>
            </button>
          </div>
        </div>
      </div>
    </header>
  );
}
