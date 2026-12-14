// src/components/StudentCard.jsx
import React from 'react';
import { PERFORMANCE_LEVELS, getSiteLogo } from '../config.js';
import {
  hasElStatus,
  getPlanBadges,
  hasHomelessFoster,
  parsePerfLevel,
  getLatestSbac,
  getLatestGrade
} from '../utils/elaHelpers.js';
import {
  ShieldAlert,
  FileText,
  Languages,
  Home,
  MessageSquare,
  ChevronRight
} from 'lucide-react';

export default function StudentCard({ student, onClick, showSchoolLogo = false, elaInfo = null }) {
  if (!student) return null;

  const {
    studentId = '—',
    studentName = 'Unknown Student',
    grade = '—',
    schoolName = '',
    elStatus = '',
    homelessFoster = '',
    schedules = [],
    sbac = [],
    grades = [],
    comments = []
  } = student;

  const siteLogo = showSchoolLogo ? getSiteLogo(schoolName || schedules[0]?.schoolName) : null;
  const latestSbac = getLatestSbac(sbac);
  const latestLevel = parsePerfLevel(latestSbac?.performanceLevel);
  const latestGrade = getLatestGrade(grades);
  const noteCount = Array.isArray(comments) ? comments.length : 0;

  const showEl = hasElStatus(elStatus);
  const planBadges = getPlanBadges(student);
  const showHomelessFoster = hasHomelessFoster(homelessFoster);

  const getLevelBadge = (level) => {
    if (!level || !PERFORMANCE_LEVELS[level]) {
      return (
        <span className="px-2 py-0.5 text-[11px] font-medium bg-slate-100 text-slate-400 rounded border border-slate-200 whitespace-nowrap">
          SBAC —
        </span>
      );
    }
    const conf = PERFORMANCE_LEVELS[level];
    return (
      <span className={`px-2 py-0.5 text-[11px] font-bold rounded border whitespace-nowrap ${conf.badgeClass}`}>
        SBAC L{conf.level}
      </span>
    );
  };

  return (
    <div
      onClick={onClick}
      className="group px-3.5 py-2 hover:bg-blue-50/50 transition-colors cursor-pointer flex flex-wrap sm:flex-nowrap items-center justify-between gap-2 sm:gap-3"
    >
      <div className="flex items-center gap-2 min-w-0 w-full sm:w-72 shrink-0">
        {siteLogo && (
          <img
            src={siteLogo}
            alt={schoolName || 'School'}
            title={schoolName || ''}
            className="w-6 h-6 object-contain shrink-0 rounded"
          />
        )}
        <span className="text-sm font-bold text-slate-900 group-hover:text-blue-600 transition-colors truncate">
          {studentName}
        </span>
        <span className="text-xs text-slate-400 font-mono shrink-0">
          #{studentId}
        </span>
        <span className="px-1.5 py-0.5 rounded bg-slate-100 text-slate-700 font-semibold text-[11px] shrink-0">
          Gr {grade}
        </span>
      </div>

      <div className="flex flex-wrap items-center gap-1.5 flex-1 min-w-0">
        {planBadges.map((badge, idx) => (
          <span
            key={idx}
            className={`inline-flex items-center gap-1 px-2 py-0.5 text-[11px] font-bold rounded-md border ${
              badge.type === '504'
                ? 'bg-indigo-100 text-indigo-800 border-indigo-200'
                : 'bg-purple-100 text-purple-800 border-purple-200'
            }`}
          >
            {badge.type === 'sped' ? (
              <ShieldAlert className="w-3 h-3 text-purple-600" />
            ) : (
              <FileText className={`w-3 h-3 ${badge.type === '504' ? 'text-indigo-600' : 'text-purple-600'}`} />
            )}
            {badge.label}
          </span>
        ))}
        {showEl && (
          <span className="inline-flex items-center gap-1 px-2 py-0.5 text-[11px] font-bold rounded-md bg-teal-100 text-teal-800 border border-teal-200">
            <Languages className="w-3 h-3 text-teal-600" />
            {elStatus}
          </span>
        )}
        {showHomelessFoster && (
          <span className="inline-flex items-center gap-1 px-2 py-0.5 text-[11px] font-bold rounded-md bg-rose-100 text-rose-800 border border-rose-200">
            <Home className="w-3 h-3 text-rose-600" />
            Homeless/Foster
          </span>
        )}
      </div>

      <div className="flex items-center gap-2 shrink-0">
        {elaInfo && typeof elaInfo.elaYrs === 'number' && elaInfo.g >= 9 && (
          <span
            className={`px-2 py-0.5 text-[11px] font-bold rounded border whitespace-nowrap ${
              elaInfo.elaYrs >= 4
                ? 'bg-blue-50 text-blue-800 border-blue-200'
                : elaInfo.elaYrs >= 3
                  ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                  : elaInfo.elaYrs >= 2
                    ? 'bg-amber-50 text-amber-800 border-amber-200'
                    : 'bg-rose-50 text-rose-800 border-rose-200'
            }`}
            title={`Area B English: ${elaInfo.elaYrs} of 4 years passed${elaInfo.elaInProg ? ' (Area B course in progress)' : ''}`}
          >
            {elaInfo.elaYrs >= 4
              ? 'Area B Met (4/4)'
              : `Area B: ${elaInfo.elaYrs}/4 Yrs${elaInfo.elaInProg ? ' · In Prog' : ''}`}
          </span>
        )}
        <div className="flex items-center gap-1.5" title={latestSbac?.scaledScore ? `SBAC Scale Score: ${latestSbac.scaledScore}` : 'No SBAC on file'}>
          {getLevelBadge(latestLevel)}
        </div>

        <div className="w-10 text-center" title={latestGrade?.courseTitle ? `${latestGrade.year || ''} • ${latestGrade.courseTitle}` : 'No grade on file'}>
          {latestGrade?.mark ? (
            <span className="px-2 py-0.5 text-xs font-extrabold font-mono rounded bg-slate-100 text-slate-800 border border-slate-200">
              {latestGrade.mark}
            </span>
          ) : (
            <span className="text-xs text-slate-300 font-mono">—</span>
          )}
        </div>

        <span
          className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-semibold border min-w-[74px] justify-center ${
            noteCount > 0
              ? 'bg-blue-50 text-blue-700 border-blue-200'
              : 'bg-slate-50 text-slate-400 border-slate-200'
          }`}
          title={`${noteCount} historical teacher ${noteCount === 1 ? 'note' : 'notes'}`}
        >
          <MessageSquare className="w-3 h-3" />
          <span>{noteCount} {noteCount === 1 ? 'Note' : 'Notes'}</span>
        </span>

        <ChevronRight className="w-4 h-4 text-slate-300 group-hover:text-blue-500 transition-colors" />
      </div>
    </div>
  );
}
