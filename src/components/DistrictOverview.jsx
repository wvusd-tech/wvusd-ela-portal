// src/components/DistrictOverview.jsx
import React, { useState, useMemo } from 'react';
import { hasElStatus, hasHomelessFoster } from '../utils/elaHelpers.js';
import {
  Users,
  CheckCircle2,
  TrendingUp,
  AlertTriangle,
  School,
  GraduationCap,
  ShieldAlert,
  Languages,
  FileText,
  Home,
  RotateCcw,
  ChevronRight
} from 'lucide-react';

function classifyPathway(courseTitle, grade) {
  const lower = String(courseTitle || '').toLowerCase().trim();
  if (!lower || lower === 'no ela scheduled') return 'below';

  // ELD Level 3 counts as Area B On-Track
  if (/\beld\s*(3|iii)\b/.test(lower)) return 'ontrack';

  // Non-Area-B / Support / AltPwy / ELD 1-2 / Reading Intervention / Electives
  if (
    lower.includes('altpwy') ||
    lower.includes('eld') ||
    lower.includes('lang bk') ||
    lower.includes('language e') ||
    lower.includes('language f') ||
    lower.includes('eng enrich') ||
    lower.includes('rdg') ||
    lower.includes('reading') ||
    lower.includes('study skill') ||
    lower.includes('journ') ||
    lower.includes('yearbook') ||
    lower.includes('concepts')
  ) {
    return 'below';
  }

  // Accelerated: Honors / Pre-AP / AP / IB / Adv Lang Arts
  if (
    lower.includes('honor') ||
    lower.includes(' hp') ||
    lower.endsWith(' h') ||
    lower.includes('pre-ap') ||
    lower.includes(' ap') ||
    lower.startsWith('ap ') ||
    lower.includes(' ib ') ||
    lower.includes('adv lang arts')
  ) {
    return 'accel';
  }

  // Grade-level Area B English & MS Integ Lang Arts / Humanities-LA
  return 'ontrack';
}

function getCourseSortRank(courseTitle) {
  const lower = String(courseTitle || '').toLowerCase().trim();
  if (lower === 'no ela scheduled') return 999;
  if (lower.includes('6')) return 10;
  if (lower.includes('7')) return 20;
  if (lower.includes('8')) return 30;
  if (/\b(1|i|9)\b/.test(lower)) return 40 + (lower.includes('honor') || lower.includes('hp') || lower.includes('pre-ap') ? 1 : 0);
  if (/\b(2|ii|10)\b/.test(lower)) return 50 + (lower.includes('honor') || lower.includes('hp') || lower.includes('pre-ap') ? 1 : 0);
  if (/\b(3|iii|11)\b/.test(lower) || lower.includes('lang/comp') || lower.includes('seminar') || lower.includes('ib')) return 60;
  if (/\b(4|iv|12)\b/.test(lower) || lower.includes('erwc') || lower.includes('exp/read') || lower.includes('depth') || lower.includes('getreel')) return 70;
  if (lower.includes('eld') || lower.includes('lang')) return 80;
  if (lower.includes('altpwy') || lower.includes('rdg') || lower.includes('reading')) return 90;
  return 200;
}

function isSpedFlag(p) {
  const u = String(p || '').toUpperCase();
  return u.includes('IEP') || u.includes('SPED') || u === 'YES' || u === 'TRUE';
}

function is504Flag(p) {
  return String(p || '').toUpperCase().includes('504');
}

export default function DistrictOverview({ overview = [], onDrillDown }) {
  const [selectedSchool, setSelectedSchool] = useState('ALL');
  const [selectedGrade, setSelectedGrade] = useState('ALL');
  const [activeSubgroup, setActiveSubgroup] = useState(null);
  const [activePathway, setActivePathway] = useState(null);

  const schoolsList = useMemo(() => {
    const set = new Set();
    overview.forEach(s => {
      if (s.s) set.add(s.s);
    });
    return [...set].sort();
  }, [overview]);

  const schoolGradeCohort = useMemo(() => {
    return overview.filter(s => {
      if (selectedSchool !== 'ALL' && s.s !== selectedSchool) return false;
      if (selectedGrade !== 'ALL' && s.g !== selectedGrade) return false;
      return true;
    });
  }, [overview, selectedSchool, selectedGrade]);

  const demographicCounts = useMemo(() => {
    const total = schoolGradeCohort.length;
    let sped = 0;
    let plan504 = 0;
    let el = 0;
    let hf = 0;
    let df = 0;

    for (const s of schoolGradeCohort) {
      if (isSpedFlag(s.p)) sped++;
      if (is504Flag(s.p)) plan504++;
      if (hasElStatus(s.el)) el++;
      if (hasHomelessFoster(s.hf)) hf++;
      if (s.df) df++;
    }

    return {
      total,
      sped,
      spedPct: total > 0 ? ((sped / total) * 100).toFixed(1) : '0.0',
      plan504,
      el,
      elPct: total > 0 ? ((el / total) * 100).toFixed(1) : '0.0',
      hf,
      df
    };
  }, [schoolGradeCohort]);

  const filteredCohort = useMemo(() => {
    return schoolGradeCohort
      .filter(s => {
        if (activeSubgroup === 'SPED' && !isSpedFlag(s.p)) return false;
        if (activeSubgroup === '504' && !is504Flag(s.p)) return false;
        if (activeSubgroup === 'EL' && !hasElStatus(s.el)) return false;
        if (activeSubgroup === 'HF' && !hasHomelessFoster(s.hf)) return false;
        if (activeSubgroup === 'DF' && !s.df) return false;
        if (activePathway && classifyPathway(s.c, s.g) !== activePathway) return false;
        return true;
      })
      .sort((a, b) => (b.g || 0) - (a.g || 0));
  }, [schoolGradeCohort, activeSubgroup, activePathway]);

  const analytics = useMemo(() => {
    const total = filteredCohort.length;
    let belowCount = 0;
    let ontrackCount = 0;
    let accelCount = 0;
    const flaggedIds = [];
    const elaMet4Ids = [];
    const elaShort1Ids = [];
    const elaShort2Ids = [];
    const elaShort3Ids = [];
    let hsTotal = 0;
    let elaCacheMissing = true;

    const courseMap = new Map();

    for (const s of filteredCohort) {
      const pathway = classifyPathway(s.c, s.g);
      if (pathway === 'below') belowCount++;
      else if (pathway === 'accel') accelCount++;
      else ontrackCount++;

      const isPlacementMismatch = pathway === 'accel' && (s.sbac === 1 || s.sbac === 2);
      if (pathway === 'below' || s.df || isPlacementMismatch) {
        flaggedIds.push(s.id);
      }

      if (s.g >= 9) {
        hsTotal++;
        if (typeof s.elaYrs === 'number') {
          elaCacheMissing = false;
          if (s.elaYrs >= 4) elaMet4Ids.push(s.id);
          else if (s.elaYrs >= 3) elaShort1Ids.push(s.id);
          else if (s.elaYrs >= 2) elaShort2Ids.push(s.id);
          else elaShort3Ids.push(s.id);
        } else {
          elaShort3Ids.push(s.id);
        }
      }

      const courseName = s.c || 'No ELA Scheduled';
      if (!courseMap.has(courseName)) {
        courseMap.set(courseName, {
          courseTitle: courseName,
          pathway,
          ids: [],
          spedIds: [],
          plan504Ids: [],
          elIds: [],
          sbacLowIds: [],
          dfIds: []
        });
      }
      const row = courseMap.get(courseName);
      row.ids.push(s.id);
      if (isSpedFlag(s.p)) row.spedIds.push(s.id);
      if (is504Flag(s.p)) row.plan504Ids.push(s.id);
      if (hasElStatus(s.el)) row.elIds.push(s.id);
      if (s.sbac === 1 || s.sbac === 2) row.sbacLowIds.push(s.id);
      if (s.df) row.dfIds.push(s.id);
    }

    const courses = [...courseMap.values()].sort((a, b) => {
      const rankDiff = getCourseSortRank(a.courseTitle) - getCourseSortRank(b.courseTitle);
      if (rankDiff !== 0) return rankDiff;
      return a.courseTitle.localeCompare(b.courseTitle);
    });

    const onTrackTotal = ontrackCount + accelCount;
    return {
      total,
      belowCount,
      ontrackCount,
      accelCount,
      onTrackPct: total > 0 ? ((onTrackTotal / total) * 100).toFixed(1) : '0.0',
      onTrackTotal,
      accelPct: total > 0 ? ((accelCount / total) * 100).toFixed(1) : '0.0',
      belowPct: total > 0 ? ((belowCount / total) * 100).toFixed(1) : '0.0',
      ontrackOnlyPct: total > 0 ? ((ontrackCount / total) * 100).toFixed(1) : '0.0',
      flaggedIds,
      hsTotal,
      elaCacheMissing: hsTotal > 0 && elaCacheMissing,
      elaMet4Ids,
      elaShort1Ids,
      elaShort2Ids,
      elaShort3Ids,
      courses
    };
  }, [filteredCohort]);

  const toggleSubgroup = (key) => setActiveSubgroup(prev => (prev === key ? null : key));
  const togglePathway = (key) => setActivePathway(prev => (prev === key ? null : key));

  const scopeLabel = `${selectedSchool === 'ALL' ? 'All Schools' : selectedSchool} • ${
    selectedGrade === 'ALL' ? 'Grades 6–12' : `Grade ${selectedGrade}`
  }${activeSubgroup ? ` • ${activeSubgroup}` : ''}${
    activePathway ? ` • ${activePathway === 'below' ? 'Below Area B' : activePathway === 'ontrack' ? 'On-Track' : 'Honors / AP / IB'}` : ''
  }`;

  return (
    <div className="space-y-5 max-w-7xl mx-auto">
      {/* 1. Scope Bar */}
      <div className="bg-white rounded-2xl border border-slate-200/90 p-3.5 shadow-xs flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-3">
          <div className="flex items-center gap-2 bg-slate-50 border border-slate-200 rounded-xl px-3 py-1.5 text-xs">
            <School className="w-4 h-4 text-blue-600 shrink-0" />
            <span className="text-slate-500 font-semibold">School:</span>
            <select
              value={selectedSchool}
              onChange={(e) => setSelectedSchool(e.target.value)}
              className="bg-transparent font-bold text-slate-900 focus:outline-none cursor-pointer"
            >
              <option value="ALL">All Schools ({schoolsList.length})</option>
              {schoolsList.map(s => (
                <option key={s} value={s}>{s}</option>
              ))}
            </select>
          </div>

          <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-xl border border-slate-200 text-xs font-bold">
            <GraduationCap className="w-4 h-4 text-slate-500 ml-1.5 mr-1 shrink-0" />
            {[6, 7, 8, 9, 10, 11, 12, 'ALL'].map(g => (
              <button
                key={g}
                type="button"
                onClick={() => setSelectedGrade(g)}
                className={`px-2.5 py-1 rounded-lg transition-all ${
                  selectedGrade === g
                    ? 'bg-white text-blue-700 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {g === 'ALL' ? 'All (6–12)' : `Gr ${g}`}
              </button>
            ))}
          </div>
        </div>

        <span className="text-xs text-slate-400 font-medium hidden md:inline">
          District Area B &amp; ELA Placement Overview (Nightly Cached)
        </span>
      </div>

      {/* 2. Four KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white rounded-2xl border border-slate-200/90 p-5 shadow-xs flex items-start justify-between">
          <div>
            <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
              Total Filtered Cohort
            </span>
            <div className="text-3xl font-black text-slate-900 mt-1 font-mono">
              {analytics.total.toLocaleString()}
            </div>
            <p className="text-xs text-slate-500 mt-1">
              {selectedGrade === 'ALL' ? 'Grades 6–12' : `Grade ${selectedGrade}`} enrolled
            </p>
          </div>
          <div className="w-10 h-10 rounded-xl bg-blue-50 text-blue-600 flex items-center justify-center">
            <Users className="w-5 h-5" />
          </div>
        </div>

        <div className="bg-white rounded-2xl border border-slate-200/90 p-5 shadow-xs flex items-start justify-between">
          <div>
            <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
              On-Track / Area B English
            </span>
            <div className="text-3xl font-black text-emerald-600 mt-1 font-mono">
              {analytics.onTrackPct}%
            </div>
            <p className="text-xs text-slate-500 mt-1">
              {analytics.onTrackTotal.toLocaleString()} of {analytics.total.toLocaleString()} in Area B+ (incl. ELD 3)
            </p>
          </div>
          <div className="w-10 h-10 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center">
            <CheckCircle2 className="w-5 h-5" />
          </div>
        </div>

        <div className="bg-white rounded-2xl border border-slate-200/90 p-5 shadow-xs flex items-start justify-between">
          <div>
            <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
              Honors / Pre-AP / AP / IB
            </span>
            <div className="text-3xl font-black text-blue-600 mt-1 font-mono">
              {analytics.accelPct}%
            </div>
            <p className="text-xs text-slate-500 mt-1">
              {analytics.accelCount.toLocaleString()} students in Honors/AP/IB
            </p>
          </div>
          <div className="w-10 h-10 rounded-xl bg-indigo-50 text-indigo-600 flex items-center justify-center">
            <TrendingUp className="w-5 h-5" />
          </div>
        </div>

        <button
          type="button"
          onClick={() => analytics.flaggedIds.length > 0 && onDrillDown(`Flagged for Review (${scopeLabel})`, analytics.flaggedIds, 'subject')}
          disabled={analytics.flaggedIds.length === 0}
          className="text-left bg-white hover:bg-amber-50/40 rounded-2xl border border-slate-200/90 hover:border-amber-300 p-5 shadow-xs flex items-start justify-between transition-all disabled:opacity-60 disabled:cursor-default"
        >
          <div>
            <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
              Flagged for Review
            </span>
            <div className="text-3xl font-black text-amber-600 mt-1 font-mono">
              {analytics.flaggedIds.length.toLocaleString()}
            </div>
            <p className="text-xs text-slate-500 mt-1">
              Non-Area-B, D/F risk, or L1/L2 in Honors/AP →
            </p>
          </div>
          <div className="w-10 h-10 rounded-xl bg-amber-50 text-amber-600 flex items-center justify-center">
            <AlertTriangle className="w-5 h-5" />
          </div>
        </button>
      </div>

      {/* 3. Demographics Strip */}
      <div className="bg-white rounded-2xl border border-slate-200/90 px-4 py-3 shadow-xs flex flex-wrap items-center justify-between gap-2">
        <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
          Cohort Demographics &amp; Support Flags:
        </span>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => toggleSubgroup('SPED')}
            className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold border transition-all ${
              activeSubgroup === 'SPED'
                ? 'bg-purple-600 text-white border-purple-600 shadow-xs'
                : 'bg-purple-50 text-purple-800 border-purple-200 hover:bg-purple-100'
            }`}
          >
            <ShieldAlert className="w-3.5 h-3.5" />
            <span>SPED (IEP): {demographicCounts.sped} ({demographicCounts.spedPct}%)</span>
          </button>

          <button
            type="button"
            onClick={() => toggleSubgroup('EL')}
            className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold border transition-all ${
              activeSubgroup === 'EL'
                ? 'bg-teal-600 text-white border-teal-600 shadow-xs'
                : 'bg-teal-50 text-teal-800 border-teal-200 hover:bg-teal-100'
            }`}
          >
            <Languages className="w-3.5 h-3.5" />
            <span>EL Status: {demographicCounts.el} ({demographicCounts.elPct}%)</span>
          </button>

          <button
            type="button"
            onClick={() => toggleSubgroup('504')}
            className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold border transition-all ${
              activeSubgroup === '504'
                ? 'bg-indigo-600 text-white border-indigo-600 shadow-xs'
                : 'bg-indigo-50 text-indigo-800 border-indigo-200 hover:bg-indigo-100'
            }`}
          >
            <FileText className="w-3.5 h-3.5" />
            <span>504 Plans: {demographicCounts.plan504}</span>
          </button>

          <button
            type="button"
            onClick={() => toggleSubgroup('HF')}
            className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold border transition-all ${
              activeSubgroup === 'HF'
                ? 'bg-rose-600 text-white border-rose-600 shadow-xs'
                : 'bg-rose-50 text-rose-800 border-rose-200 hover:bg-rose-100'
            }`}
          >
            <Home className="w-3.5 h-3.5" />
            <span>Homeless / Foster: {demographicCounts.hf}</span>
          </button>

          <button
            type="button"
            onClick={() => toggleSubgroup('DF')}
            className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold border transition-all ${
              activeSubgroup === 'DF'
                ? 'bg-amber-600 text-white border-amber-600 shadow-xs'
                : 'bg-amber-50 text-amber-800 border-amber-200 hover:bg-amber-100'
            }`}
          >
            <AlertTriangle className="w-3.5 h-3.5" />
            <span>Area B D/F History: {demographicCounts.df}</span>
          </button>

          {activeSubgroup && (
            <button
              type="button"
              onClick={() => setActiveSubgroup(null)}
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-semibold text-slate-600 bg-slate-100 hover:bg-slate-200"
            >
              <RotateCcw className="w-3 h-3" />
              <span>Clear</span>
            </button>
          )}
        </div>
      </div>

      {/* 3B. UC/CSU Area B 4-Year English Progress (Grades 9-12 Only) */}
      {analytics.hsTotal > 0 && (
        <div className="bg-white rounded-2xl border border-slate-200/90 p-5 shadow-xs space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="text-sm font-extrabold text-slate-900">
                UC/CSU A-G Area B Progress (4 Years of English) — Grades 9–12 ({analytics.hsTotal.toLocaleString()} students)
              </h3>
              <p className="text-xs text-slate-500">
                Tracks passed college-prep English years (C- or better; includes ELD Level 3, excludes ELD 1/2 &amp; AltPwy). Click any bucket to view students.
              </p>
            </div>
            {analytics.elaCacheMissing && (
              <span className="px-2.5 py-1 rounded-lg bg-amber-50 border border-amber-200 text-[11px] font-semibold text-amber-800">
                Run rebuildStaticCache() in Apps Script to populate Area B history
              </span>
            )}
          </div>

          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
            {[
              {
                label: 'Area B Met (4/4 Yrs)',
                sub: '8+ semesters passed',
                ids: analytics.elaMet4Ids,
                cls: 'bg-blue-50/70 border-blue-200 hover:border-blue-400 text-blue-900',
                pctCls: 'text-blue-700'
              },
              {
                label: '1 Year Short (3–3.5/4)',
                sub: 'Needs up to 1 year',
                ids: analytics.elaShort1Ids,
                cls: 'bg-emerald-50/70 border-emerald-200 hover:border-emerald-400 text-emerald-900',
                pctCls: 'text-emerald-700'
              },
              {
                label: '2 Years Short (2–2.5/4)',
                sub: 'Needs 1.5–2 years',
                ids: analytics.elaShort2Ids,
                cls: 'bg-amber-50/70 border-amber-200 hover:border-amber-400 text-amber-900',
                pctCls: 'text-amber-700'
              },
              {
                label: '3+ Years Short (0–1.5/4)',
                sub: '0–3 semesters passed',
                ids: analytics.elaShort3Ids,
                cls: 'bg-rose-50/70 border-rose-200 hover:border-rose-400 text-rose-900',
                pctCls: 'text-rose-700'
              }
            ].map(bucket => {
              const pct = analytics.hsTotal > 0 ? ((bucket.ids.length / analytics.hsTotal) * 100).toFixed(1) : '0.0';
              return (
                <button
                  key={bucket.label}
                  type="button"
                  disabled={bucket.ids.length === 0}
                  onClick={() => onDrillDown(`${bucket.label} (${scopeLabel})`, bucket.ids, 'grade')}
                  className={`text-left p-3.5 rounded-xl border transition-all disabled:opacity-50 disabled:cursor-default ${bucket.cls}`}
                >
                  <div className="flex items-baseline justify-between gap-2">
                    <span className="text-xs font-extrabold">{bucket.label}</span>
                    <span className={`text-xs font-mono font-bold ${bucket.pctCls}`}>{pct}%</span>
                  </div>
                  <div className="text-2xl font-black font-mono mt-1">{bucket.ids.length.toLocaleString()}</div>
                  <div className="text-[11px] opacity-80 mt-0.5">{bucket.sub}</div>
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* 4. Stacked Pathway Bar + Horizontal Course Placement Table */}
      <div className="bg-white rounded-2xl border border-slate-200/90 shadow-xs overflow-hidden">
        <div className="p-5 border-b border-slate-100 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="text-sm font-extrabold text-slate-900">
                ELA Course Placement &amp; Pathway Distribution
              </h3>
              <p className="text-xs text-slate-500">
                Click any course row or flagged count below to inspect those students.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2 text-[11px] font-semibold">
              <button
                type="button"
                onClick={() => togglePathway('below')}
                className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full border transition-all ${
                  activePathway === 'below'
                    ? 'bg-rose-600 text-white border-rose-600 shadow-xs'
                    : 'bg-rose-50 text-rose-700 border-rose-200 hover:bg-rose-100'
                }`}
              >
                <span className={`w-2 h-2 rounded-full ${activePathway === 'below' ? 'bg-white' : 'bg-rose-500'}`} />
                <span>Below Area B ({analytics.belowPct}%)</span>
              </button>
              <button
                type="button"
                onClick={() => togglePathway('ontrack')}
                className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full border transition-all ${
                  activePathway === 'ontrack'
                    ? 'bg-emerald-600 text-white border-emerald-600 shadow-xs'
                    : 'bg-emerald-50 text-emerald-700 border-emerald-200 hover:bg-emerald-100'
                }`}
              >
                <span className={`w-2 h-2 rounded-full ${activePathway === 'ontrack' ? 'bg-white' : 'bg-emerald-500'}`} />
                <span>On-Track ({analytics.ontrackOnlyPct}%)</span>
              </button>
              <button
                type="button"
                onClick={() => togglePathway('accel')}
                className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full border transition-all ${
                  activePathway === 'accel'
                    ? 'bg-blue-600 text-white border-blue-600 shadow-xs'
                    : 'bg-blue-50 text-blue-700 border-blue-200 hover:bg-blue-100'
                }`}
              >
                <span className={`w-2 h-2 rounded-full ${activePathway === 'accel' ? 'bg-white' : 'bg-blue-600'}`} />
                <span>Honors / AP / IB ({analytics.accelPct}%)</span>
              </button>
              {activePathway && (
                <>
                  <button
                    type="button"
                    onClick={() =>
                      onDrillDown(
                        `${activePathway === 'below' ? 'Below Area B' : activePathway === 'ontrack' ? 'On-Track' : 'Honors / AP / IB'} (${scopeLabel})`,
                        filteredCohort.map(s => s.id),
                        'subject'
                      )
                    }
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-slate-900 hover:bg-slate-800 text-white font-bold transition-colors"
                  >
                    <span>View {filteredCohort.length} Students →</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setActivePathway(null)}
                    className="inline-flex items-center gap-1 px-2 py-1 rounded-full bg-slate-100 hover:bg-slate-200 text-slate-600"
                  >
                    <RotateCcw className="w-3 h-3" />
                    <span>Clear</span>
                  </button>
                </>
              )}
            </div>
          </div>

          <div className="w-full h-3.5 rounded-full bg-slate-100 overflow-hidden flex">
            {analytics.belowCount > 0 && (
              <button
                type="button"
                onClick={() => togglePathway('below')}
                style={{ width: `${analytics.belowPct}%` }}
                className="bg-rose-500 hover:bg-rose-600 transition-all cursor-pointer h-full"
                title={`Filter Below Area B: ${analytics.belowCount} (${analytics.belowPct}%)`}
              />
            )}
            {analytics.ontrackCount > 0 && (
              <button
                type="button"
                onClick={() => togglePathway('ontrack')}
                style={{ width: `${analytics.ontrackOnlyPct}%` }}
                className="bg-emerald-500 hover:bg-emerald-600 transition-all cursor-pointer h-full"
                title={`Filter On-Track: ${analytics.ontrackCount} (${analytics.ontrackOnlyPct}%)`}
              />
            )}
            {analytics.accelCount > 0 && (
              <button
                type="button"
                onClick={() => togglePathway('accel')}
                style={{ width: `${analytics.accelPct}%` }}
                className="bg-blue-600 hover:bg-blue-700 transition-all cursor-pointer h-full"
                title={`Filter Honors / AP / IB: ${analytics.accelCount} (${analytics.accelPct}%)`}
              />
            )}
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-xs text-left">
            <thead className="bg-slate-800 text-white text-[11px] uppercase tracking-wider">
              <tr>
                <th className="px-4 py-3 font-bold">ELA Course</th>
                <th className="px-4 py-3 font-bold text-right"># Enrolled</th>
                <th className="px-4 py-3 font-bold text-right">% Enrolled</th>
                <th className="px-4 py-3 font-bold text-right">SPED</th>
                <th className="px-4 py-3 font-bold text-right">504</th>
                <th className="px-4 py-3 font-bold text-right">EL</th>
                <th className="px-4 py-3 font-bold text-right">SBAC L1–L2</th>
                <th className="px-4 py-3 font-bold text-right">D/F History</th>
                <th className="px-3 py-3 w-8"></th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {analytics.courses.length === 0 ? (
                <tr>
                  <td colSpan={9} className="px-4 py-8 text-center text-slate-400 italic">
                    No students match the selected filters.
                  </td>
                </tr>
              ) : (
                analytics.courses.map(row => {
                  const pct = analytics.total > 0 ? ((row.ids.length / analytics.total) * 100).toFixed(1) : '0.0';
                  const rowBg =
                    row.pathway === 'below'
                      ? 'bg-rose-50/50 hover:bg-rose-50'
                      : row.pathway === 'accel'
                        ? 'bg-emerald-50/30 hover:bg-blue-50/50'
                        : 'hover:bg-slate-50';

                  return (
                    <tr
                      key={row.courseTitle}
                      onClick={() => onDrillDown(`${row.courseTitle} (${scopeLabel})`, row.ids, 'name')}
                      className={`cursor-pointer transition-colors ${rowBg}`}
                    >
                      <td className="px-4 py-2.5 font-bold text-slate-900 flex items-center gap-2">
                        <span
                          className={`w-2 h-2 rounded-full shrink-0 ${
                            row.pathway === 'below'
                              ? 'bg-rose-500'
                              : row.pathway === 'accel'
                                ? 'bg-blue-600'
                                : 'bg-emerald-500'
                          }`}
                        />
                        <span>{row.courseTitle}</span>
                      </td>
                      <td className="px-4 py-2.5 text-right font-mono font-bold text-slate-900">
                        {row.ids.length}
                      </td>
                      <td className="px-4 py-2.5 text-right font-mono text-slate-600">
                        {pct}%
                      </td>
                      <td
                        className="px-4 py-2.5 text-right font-mono"
                        onClick={(e) => {
                          if (row.spedIds.length === 0) return;
                          e.stopPropagation();
                          onDrillDown(`${row.courseTitle} • SPED (${scopeLabel})`, row.spedIds, 'name');
                        }}
                      >
                        {row.spedIds.length > 0 ? (
                          <span className="px-2 py-0.5 rounded bg-purple-100 text-purple-800 font-bold hover:underline">
                            {row.spedIds.length}
                          </span>
                        ) : (
                          <span className="text-slate-300">0</span>
                        )}
                      </td>
                      <td
                        className="px-4 py-2.5 text-right font-mono"
                        onClick={(e) => {
                          if (row.plan504Ids.length === 0) return;
                          e.stopPropagation();
                          onDrillDown(`${row.courseTitle} • 504 (${scopeLabel})`, row.plan504Ids, 'name');
                        }}
                      >
                        {row.plan504Ids.length > 0 ? (
                          <span className="px-2 py-0.5 rounded bg-indigo-100 text-indigo-800 font-bold hover:underline">
                            {row.plan504Ids.length}
                          </span>
                        ) : (
                          <span className="text-slate-300">0</span>
                        )}
                      </td>
                      <td
                        className="px-4 py-2.5 text-right font-mono"
                        onClick={(e) => {
                          if (row.elIds.length === 0) return;
                          e.stopPropagation();
                          onDrillDown(`${row.courseTitle} • EL (${scopeLabel})`, row.elIds, 'name');
                        }}
                      >
                        {row.elIds.length > 0 ? (
                          <span className="px-2 py-0.5 rounded bg-teal-100 text-teal-800 font-bold hover:underline">
                            {row.elIds.length}
                          </span>
                        ) : (
                          <span className="text-slate-300">0</span>
                        )}
                      </td>
                      <td
                        className="px-4 py-2.5 text-right font-mono"
                        onClick={(e) => {
                          if (row.sbacLowIds.length === 0) return;
                          e.stopPropagation();
                          onDrillDown(`${row.courseTitle} • SBAC L1–L2 (${scopeLabel})`, row.sbacLowIds, 'name');
                        }}
                      >
                        {row.sbacLowIds.length > 0 ? (
                          <span className="px-2 py-0.5 rounded bg-amber-100 text-amber-800 font-bold hover:underline">
                            {row.sbacLowIds.length}
                          </span>
                        ) : (
                          <span className="text-slate-300">0</span>
                        )}
                      </td>
                      <td
                        className="px-4 py-2.5 text-right font-mono"
                        onClick={(e) => {
                          if (row.dfIds.length === 0) return;
                          e.stopPropagation();
                          onDrillDown(`${row.courseTitle} • D/F History (${scopeLabel})`, row.dfIds, 'name');
                        }}
                      >
                        {row.dfIds.length > 0 ? (
                          <span className="px-2 py-0.5 rounded bg-rose-100 text-rose-800 font-bold hover:underline">
                            {row.dfIds.length}
                          </span>
                        ) : (
                          <span className="text-slate-300">0</span>
                        )}
                      </td>
                      <td className="px-3 py-2.5 text-right text-slate-300">
                        <ChevronRight className="w-4 h-4 inline" />
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
            {analytics.courses.length > 0 && (
              <tfoot className="bg-slate-900 text-white font-bold text-xs">
                <tr>
                  <td className="px-4 py-2.5">Total</td>
                  <td className="px-4 py-2.5 text-right font-mono">{analytics.total}</td>
                  <td className="px-4 py-2.5 text-right font-mono">100%</td>
                  <td className="px-4 py-2.5 text-right font-mono">
                    {analytics.courses.reduce((sum, r) => sum + r.spedIds.length, 0)}
                  </td>
                  <td className="px-4 py-2.5 text-right font-mono">
                    {analytics.courses.reduce((sum, r) => sum + r.plan504Ids.length, 0)}
                  </td>
                  <td className="px-4 py-2.5 text-right font-mono">
                    {analytics.courses.reduce((sum, r) => sum + r.elIds.length, 0)}
                  </td>
                  <td className="px-4 py-2.5 text-right font-mono">
                    {analytics.courses.reduce((sum, r) => sum + r.sbacLowIds.length, 0)}
                  </td>
                  <td className="px-4 py-2.5 text-right font-mono">
                    {analytics.courses.reduce((sum, r) => sum + r.dfIds.length, 0)}
                  </td>
                  <td />
                </tr>
              </tfoot>
            )}
          </table>
        </div>
      </div>
    </div>
  );
}
