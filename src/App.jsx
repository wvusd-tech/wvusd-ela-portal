// src/App.jsx
import React, { useState, useMemo, useEffect, useCallback } from 'react';
import { GoogleOAuthProvider } from '@react-oauth/google';
import { GOOGLE_CLIENT_ID, DISTRICT_LOGO } from './config.js';
import { fetchElaPortalData, fetchHistoryPart, postTeacherComment, updateTeacherComment, deleteTeacherComment } from './services/api.js';
import {
  saveUserSession,
  clearUserSession,
  getStoredSession,
  STORAGE_KEYS
} from './utils/authStorage.js';
import {
  hasElStatus,
  hasCombinedPlan,
  hasHomelessFoster,
  parsePerfLevel,
  getLatestSbac
} from './utils/elaHelpers.js';
import HeaderBar from './components/HeaderBar.jsx';
import AdminControlBar from './components/AdminControlBar.jsx';
import DistrictOverview from './components/DistrictOverview.jsx';
import FilterBar from './components/FilterBar.jsx';
import StudentCard from './components/StudentCard.jsx';
import StudentModal from './components/StudentModal.jsx';
import LoginView from './components/LoginView.jsx';
import { jwtDecode } from 'jwt-decode';
import { Loader2, Users, Search, AlertCircle, X, ArrowLeft, ChevronLeft, ChevronRight } from 'lucide-react';

export default function App() {
  const [user, setUser] = useState(() => {
    const session = getStoredSession();
    return session?.user || null;
  });

  const [isAuthResolving, setIsAuthResolving] = useState(() => {
    const session = getStoredSession();
    return Boolean(session && session.email);
  });

  const [students, setStudents] = useState([]);
  const [mode, setMode] = useState('teacher');
  const [directory, setDirectory] = useState(null);
  const [overview, setOverview] = useState(null);
  const [drillDownLabel, setDrillDownLabel] = useState('');
  const [drillDownIds, setDrillDownIds] = useState([]);
  const [drillDownPage, setDrillDownPage] = useState(0);
  const [drillDownSort, setDrillDownSort] = useState('name');
  const [impersonating, setImpersonating] = useState(null);
  const DRILLDOWN_PAGE_SIZE = 200;
  const [totalMatches, setTotalMatches] = useState(null);
  const [capped, setCapped] = useState(false);
  const [activeSearchTerm, setActiveSearchTerm] = useState('');

  const [isLoading, setIsLoading] = useState(false);
  const [isHydrating, setIsHydrating] = useState(false);
  const [loadingSeconds, setLoadingSeconds] = useState(0);
  const [authError, setAuthError] = useState(null);
  const [isForbiddenError, setIsForbiddenError] = useState(false);

  const [searchQuery, setSearchQuery] = useState('');
  const [selectedSchool, setSelectedSchool] = useState('ALL');
  const [selectedTeacher, setSelectedTeacher] = useState('ALL');
  const [selectedPeriod, setSelectedPeriod] = useState('ALL');
  const [selectedCourse, setSelectedCourse] = useState('ALL');
  const [sbacLevelFilter, setSbacLevelFilter] = useState('ALL');
  const [chipFilters, setChipFilters] = useState({
    el: false,
    plan504Iep: false,
    homelessFoster: false,
    hasComments: false
  });

  const [activeStudentId, setActiveStudentId] = useState(null);

  const activeModalStudent = useMemo(() => {
    if (!activeStudentId) return null;
    return students.find(s => s.studentId === activeStudentId) || null;
  }, [students, activeStudentId]);

  const handleResetFilters = useCallback(() => {
    setSearchQuery('');
    setSelectedSchool('ALL');
    setSelectedTeacher('ALL');
    setSelectedPeriod('ALL');
    setSelectedCourse('ALL');
    setSbacLevelFilter('ALL');
    setChipFilters({
      el: false,
      plan504Iep: false,
      homelessFoster: false,
      hasComments: false
    });
  }, []);

  const hydrateStudentsInBackground = useCallback(async (idToken, studentList) => {
    const ids = (studentList || []).map(s => s.studentId).filter(Boolean);
    if (!idToken || ids.length === 0) return;

    setIsHydrating(true);
    try {
      const [sbacRes, gradesRes, placementsRes] = await Promise.allSettled([
        fetchHistoryPart(idToken, 'sbac', ids),
        fetchHistoryPart(idToken, 'grades', ids),
        fetchHistoryPart(idToken, 'placements', ids)
      ]);

      const sbacMap = sbacRes.status === 'fulfilled' ? sbacRes.value : {};
      const gradesMap = gradesRes.status === 'fulfilled' ? gradesRes.value : {};
      const placementsMap = placementsRes.status === 'fulfilled' ? placementsRes.value : {};

      setStudents(prev =>
        prev.map(s => ({
          ...s,
          sbac: sbacMap[s.studentId] ?? s.sbac ?? [],
          grades: gradesMap[s.studentId] ?? s.grades ?? [],
          placementTests: placementsMap[s.studentId] ?? s.placementTests ?? []
        }))
      );
    } catch (err) {
      console.warn('Background hydration error:', err);
    } finally {
      setIsHydrating(false);
    }
  }, []);

  const loadPortalData = useCallback(async (idToken, { fallbackName = '', search = '', impersonate = '', ids = [], overrideTotal = null, overrideCapped = false } = {}) => {
    setIsLoading(true);
    setIsHydrating(false);
    setAuthError(null);
    setIsForbiddenError(false);

    try {
      const data = await fetchElaPortalData(idToken, {
        fallbackName,
        search,
        impersonate,
        ids,
        part: 'roster'
      });
      saveUserSession(data.user, idToken);
      setUser(data.user);
      setMode(data.mode);
      setStudents(data.students);
      if (data.directory) setDirectory(data.directory);
      if (data.overview) setOverview(data.overview);
      setImpersonating(data.impersonating || null);
      setTotalMatches(overrideTotal !== null ? overrideTotal : data.totalMatches);
      setCapped(overrideCapped || data.capped);
      setActiveSearchTerm(search || '');
      handleResetFilters();

      if (data.students.length > 0) {
        hydrateStudentsInBackground(idToken, data.students);
      }
    } catch (err) {
      if (err?.isForbidden || err?.status === 'Forbidden') {
        clearUserSession();
        setUser(null);
        setStudents([]);
        setDirectory(null);
        setIsForbiddenError(true);
        setAuthError(err.message || 'Access Denied: Unauthorized account.');
      } else {
        setAuthError(err.message || 'Failed to load ELA Portal data.');
      }
    } finally {
      setIsLoading(false);
      setIsAuthResolving(false);
    }
  }, [handleResetFilters, hydrateStudentsInBackground]);

  useEffect(() => {
    if (!isLoading) {
      setLoadingSeconds(0);
      return;
    }
    const interval = setInterval(() => setLoadingSeconds(s => s + 1), 1000);
    return () => clearInterval(interval);
  }, [isLoading]);

  useEffect(() => {
    const session = getStoredSession();
    if (session && session.credential) {
      loadPortalData(session.credential, { fallbackName: session.name || '' });
    } else {
      setIsAuthResolving(false);
    }
  }, [loadPortalData]);

  const handleLoginSuccess = (email, name, credential) => {
    loadPortalData(credential, { fallbackName: name });
  };

  const handleLogout = () => {
    clearUserSession();
    setUser(null);
    setStudents([]);
    setDirectory(null);
    setOverview(null);
    setDrillDownLabel('');
    setDrillDownIds([]);
    setDrillDownPage(0);
    setMode('teacher');
    setImpersonating(null);
    setTotalMatches(null);
    setCapped(false);
    setActiveSearchTerm('');
    setActiveStudentId(null);
    setAuthError(null);
    setIsForbiddenError(false);
  };

  const getValidCredentialOrExpire = useCallback(() => {
    const idToken = sessionStorage.getItem(STORAGE_KEYS.CREDENTIAL) || '';
    if (!idToken) return null;
    try {
      const decoded = jwtDecode(idToken);
      if (decoded?.exp && decoded.exp * 1000 <= Date.now()) {
        clearUserSession();
        setUser(null);
        setStudents([]);
        setDirectory(null);
        setIsForbiddenError(false);
        setAuthError('Your Google Sign-In session expired. Please sign in again.');
        return null;
      }
      return idToken;
    } catch {
      return idToken;
    }
  }, []);

  const handleAdminGlobalSearch = (query) => {
    const idToken = getValidCredentialOrExpire();
    if (!idToken) return;
    setDrillDownLabel('');
    loadPortalData(idToken, { search: query });
  };

  const handleAdminImpersonate = (teacherEmail) => {
    const idToken = getValidCredentialOrExpire();
    if (!idToken) return;
    setDrillDownLabel('');
    loadPortalData(idToken, { impersonate: teacherEmail });
  };

  const handleDrillDown = (label, ids, sortBy = 'name') => {
    const idToken = getValidCredentialOrExpire();
    if (!idToken || !Array.isArray(ids) || ids.length === 0) return;
    setDrillDownLabel(label);
    setDrillDownIds(ids);
    setDrillDownPage(0);
    setDrillDownSort(sortBy);
    const pageIds = ids.slice(0, DRILLDOWN_PAGE_SIZE);
    loadPortalData(idToken, {
      ids: pageIds,
      overrideTotal: ids.length,
      overrideCapped: ids.length > DRILLDOWN_PAGE_SIZE
    });
  };

  const handleDrillDownPageChange = (newPage) => {
    const idToken = getValidCredentialOrExpire();
    if (!idToken || drillDownIds.length === 0) return;
    const totalPages = Math.ceil(drillDownIds.length / DRILLDOWN_PAGE_SIZE);
    if (newPage < 0 || newPage >= totalPages) return;
    setDrillDownPage(newPage);
    const start = newPage * DRILLDOWN_PAGE_SIZE;
    const pageIds = drillDownIds.slice(start, start + DRILLDOWN_PAGE_SIZE);
    loadPortalData(idToken, {
      ids: pageIds,
      overrideTotal: drillDownIds.length,
      overrideCapped: drillDownIds.length > DRILLDOWN_PAGE_SIZE
    });
    if (typeof window !== 'undefined') window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleClearAdminSelection = () => {
    setMode(user?.isAdmin ? 'directory' : 'sped');
    setStudents([]);
    setDrillDownLabel('');
    setDrillDownIds([]);
    setDrillDownPage(0);
    setImpersonating(null);
    setTotalMatches(null);
    setCapped(false);
    setActiveSearchTerm('');
    setIsHydrating(false);
    handleResetFilters();
  };

  const handleToggleChip = (key) => {
    setChipFilters(prev => ({ ...prev, [key]: !prev[key] }));
  };

  const handleAddComment = async ({ studentId, context, tags, commentText }) => {
    const idToken = sessionStorage.getItem(STORAGE_KEYS.CREDENTIAL) || '';
    const newComment = await postTeacherComment(idToken, {
      studentId,
      context,
      tags,
      commentText
    });

    setStudents(prev =>
      prev.map(s => {
        if (s.studentId !== studentId) return s;
        return {
          ...s,
          comments: [newComment, ...(Array.isArray(s.comments) ? s.comments : [])]
        };
      })
    );
  };

  const handleUpdateComment = async ({ studentId, commentId, tags, commentText }) => {
    const idToken = sessionStorage.getItem(STORAGE_KEYS.CREDENTIAL) || '';
    const updated = await updateTeacherComment(idToken, { commentId, tags, commentText });
    setStudents(prev =>
      prev.map(s => {
        if (s.studentId !== studentId) return s;
        return {
          ...s,
          comments: (Array.isArray(s.comments) ? s.comments : []).map(c =>
            c.commentId === commentId ? updated : c
          )
        };
      })
    );
  };

  const handleDeleteComment = async ({ studentId, commentId }) => {
    const idToken = sessionStorage.getItem(STORAGE_KEYS.CREDENTIAL) || '';
    await deleteTeacherComment(idToken, { commentId });
    setStudents(prev =>
      prev.map(s => {
        if (s.studentId !== studentId) return s;
        return {
          ...s,
          comments: (Array.isArray(s.comments) ? s.comments : []).filter(c => c.commentId !== commentId)
        };
      })
    );
  };

  const filterOptions = useMemo(() => {
    const schoolSet = new Set();
    const teacherSet = new Set();
    const periodSet = new Set();
    const courseSet = new Set();

    for (const s of students) {
      if (s.schoolName) schoolSet.add(s.schoolName);
      for (const sched of s.schedules || []) {
        if (sched.teacherName) teacherSet.add(sched.teacherName);
        if (sched.period) periodSet.add(String(sched.period));
        if (sched.courseTitle) courseSet.add(sched.courseTitle);
      }
    }

    return {
      schools: [...schoolSet].sort(),
      teachers: [...teacherSet].sort(),
      periods: [...periodSet].sort((a, b) => a.localeCompare(b, undefined, { numeric: true })),
      courses: [...courseSet].sort()
    };
  }, [students]);

  const filteredStudents = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();

    return students.filter(s => {
      if (q) {
        const nameMatch = (s.studentName || '').toLowerCase().includes(q);
        const idMatch = String(s.studentId || '').toLowerCase().includes(q);
        if (!nameMatch && !idMatch) return false;
      }

      if (selectedSchool !== 'ALL' && s.schoolName !== selectedSchool) return false;

      const scheds = s.schedules || [];
      if (selectedTeacher !== 'ALL' && !scheds.some(sc => sc.teacherName === selectedTeacher)) return false;
      if (selectedPeriod !== 'ALL' && !scheds.some(sc => String(sc.period) === selectedPeriod)) return false;
      if (selectedCourse !== 'ALL' && !scheds.some(sc => sc.courseTitle === selectedCourse)) return false;

      if (sbacLevelFilter !== 'ALL') {
        const latestSbac = getLatestSbac(s.sbac);
        const lvl = parsePerfLevel(latestSbac?.performanceLevel);
        if (sbacLevelFilter === 'NONE') {
          if (lvl !== null) return false;
        } else if (String(lvl) !== sbacLevelFilter) {
          return false;
        }
      }

      if (chipFilters.el && !hasElStatus(s.elStatus)) return false;
      if (chipFilters.plan504Iep && !hasCombinedPlan(s)) return false;
      if (chipFilters.homelessFoster && !hasHomelessFoster(s.homelessFoster)) return false;
      if (chipFilters.hasComments && (!Array.isArray(s.comments) || s.comments.length === 0)) return false;

      return true;
    });
  }, [
    students,
    searchQuery,
    selectedSchool,
    selectedTeacher,
    selectedPeriod,
    selectedCourse,
    sbacLevelFilter,
    chipFilters
  ]);

  const overviewById = useMemo(() => {
    const map = {};
    if (Array.isArray(overview)) {
      for (const item of overview) {
        if (item?.id) map[item.id] = item;
      }
    }
    return map;
  }, [overview]);

  const alphabeticalStudents = useMemo(() => {
    return [...filteredStudents].sort((a, b) =>
      String(a.studentName || '').localeCompare(String(b.studentName || ''))
    );
  }, [filteredStudents]);

  const drillDownSummary = useMemo(() => {
    if (!drillDownLabel || filteredStudents.length === 0) return null;
    const schoolCounts = {};
    let spedCount = 0;
    let elCount = 0;
    let lowSbacCount = 0;

    for (const s of filteredStudents) {
      const sch = s.schoolName || 'Unknown';
      schoolCounts[sch] = (schoolCounts[sch] || 0) + 1;
      if (hasCombinedPlan(s)) spedCount++;
      if (hasElStatus(s.elStatus)) elCount++;
      const latest = getLatestSbac(s.sbac);
      const lvl = parsePerfLevel(latest?.performanceLevel);
      if (lvl === 1 || lvl === 2) lowSbacCount++;
    }

    const schoolText = Object.entries(schoolCounts)
      .sort((a, b) => b[1] - a[1])
      .map(([name, count]) => `${name} (${count})`)
      .join(' • ');

    return {
      total: filteredStudents.length,
      schoolText,
      spedCount,
      elCount,
      lowSbacCount
    };
  }, [drillDownLabel, filteredStudents]);

  const groupedByCourse = useMemo(() => {
    const groups = new Map();
    for (const s of alphabeticalStudents) {
      const courseKey = s.schedules?.[0]?.courseTitle || overviewById[s.studentId]?.c || 'No ELA Scheduled';
      if (!groups.has(courseKey)) {
        groups.set(courseKey, { courseTitle: courseKey, students: [] });
      }
      groups.get(courseKey).students.push(s);
    }
    return [...groups.values()].sort((a, b) => a.courseTitle.localeCompare(b.courseTitle));
  }, [alphabeticalStudents, overviewById]);

  const groupedByGrade = useMemo(() => {
    const groups = new Map();
    for (const s of alphabeticalStudents) {
      const gNum = parseInt(s.grade, 10);
      const gradeKey = !Number.isNaN(gNum) ? gNum : -1;
      if (!groups.has(gradeKey)) {
        groups.set(gradeKey, { grade: gradeKey, students: [] });
      }
      groups.get(gradeKey).students.push(s);
    }
    return [...groups.values()].sort((a, b) => b.grade - a.grade);
  }, [alphabeticalStudents]);

  const groupedByPeriod = useMemo(() => {
    const groups = new Map();
    for (const s of filteredStudents) {
      const scheds = s.schedules || [];
      const matchedSched =
        selectedPeriod !== 'ALL'
          ? scheds.find(sc => String(sc.period) === selectedPeriod)
          : scheds[0];
      const periodKey = matchedSched?.period ? String(matchedSched.period).trim() : 'Unassigned';
      if (!groups.has(periodKey)) {
        groups.set(periodKey, {
          period: periodKey,
          courses: new Set(),
          students: []
        });
      }
      const grp = groups.get(periodKey);
      if (matchedSched?.courseTitle) grp.courses.add(matchedSched.courseTitle);
      grp.students.push(s);
    }

    return [...groups.values()].sort((a, b) => {
      if (a.period === 'Unassigned') return 1;
      if (b.period === 'Unassigned') return -1;
      return a.period.localeCompare(b.period, undefined, { numeric: true });
    });
  }, [filteredStudents, selectedPeriod]);

  const activeHeaderSchool = useMemo(() => {
    if (selectedSchool && selectedSchool !== 'ALL') return selectedSchool;
    if (impersonating?.schoolName) return impersonating.schoolName;
    if (filterOptions.schools.length === 1) return filterOptions.schools[0];
    return 'ALL';
  }, [selectedSchool, impersonating, filterOptions.schools]);

  if (isAuthResolving) {
    return (
      <div className="min-h-screen bg-slate-50 flex flex-col items-center justify-center gap-4">
        <img src={DISTRICT_LOGO} alt="WVUSD ELA Portal" className="h-16 w-auto animate-pulse rounded-xl" />
        <div className="flex items-center gap-2 text-xs font-semibold text-slate-500">
          <Loader2 className="w-4 h-4 animate-spin text-blue-600" />
          <span>Verifying session &amp; loading ELA Portal...</span>
        </div>
      </div>
    );
  }

  return (
    <GoogleOAuthProvider clientId={GOOGLE_CLIENT_ID}>
      {!user ? (
        <LoginView
          onLoginSuccess={handleLoginSuccess}
          isLoading={isLoading}
          authError={authError}
          isForbiddenError={isForbiddenError}
        />
      ) : (
        <div className="min-h-screen flex flex-col bg-slate-50 text-slate-900 font-sans">
          <HeaderBar
            user={user}
            onLogout={handleLogout}
            selectedSchool={activeHeaderSchool}
            onSearchSelect={(s) => setActiveStudentId(s.studentId)}
            students={students}
          />

          {(user.isAdmin || user.isSped) && (
            <AdminControlBar
              isAdmin={Boolean(user.isAdmin)}
              isSped={Boolean(user.isSped)}
              spedSites={user.spedSites || []}
              directory={directory}
              mode={mode}
              impersonating={impersonating}
              capped={capped}
              totalMatches={totalMatches}
              activeSearchTerm={activeSearchTerm}
              isFetching={isLoading}
              onGlobalSearch={handleAdminGlobalSearch}
              onImpersonateTeacher={handleAdminImpersonate}
              onClearAdminSelection={handleClearAdminSelection}
            />
          )}

          {(students.length > 0 || (!user.isAdmin && !user.isSped)) && (
            <FilterBar
              isAdmin={Boolean(user?.isAdmin)}
              searchQuery={searchQuery}
              onSearchChange={setSearchQuery}
              schools={filterOptions.schools}
              selectedSchool={selectedSchool}
              onSchoolChange={setSelectedSchool}
              teachers={filterOptions.teachers}
              selectedTeacher={selectedTeacher}
              onTeacherChange={setSelectedTeacher}
              periods={filterOptions.periods}
              selectedPeriod={selectedPeriod}
              onPeriodChange={setSelectedPeriod}
              courses={filterOptions.courses}
              selectedCourse={selectedCourse}
              onCourseChange={setSelectedCourse}
              sbacLevelFilter={sbacLevelFilter}
              onSbacLevelChange={setSbacLevelFilter}
              chipFilters={chipFilters}
              onToggleChip={handleToggleChip}
              onResetFilters={handleResetFilters}
              totalCount={students.length}
              filteredCount={filteredStudents.length}
            />
          )}

          <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-6">
            {drillDownLabel && students.length > 0 && (
              <div className="mb-5 max-w-5xl mx-auto rounded-2xl bg-slate-900 text-white p-4 shadow-sm space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-3">
                    <button
                      type="button"
                      onClick={handleClearAdminSelection}
                      className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-xs font-bold shadow-sm ring-1 ring-blue-400/50 transition-colors"
                    >
                      <ArrowLeft className="w-3.5 h-3.5" />
                      <span>Back to Overview</span>
                    </button>
                    <div>
                      <div className="text-sm font-extrabold text-white">
                        {drillDownLabel}
                      </div>
                      {drillDownSummary && (
                        <div className="text-xs text-slate-300 mt-0.5">
                          {drillDownSummary.total} {drillDownSummary.total === 1 ? 'student' : 'students'} (
                          {drillDownSort === 'grade'
                            ? 'By Grade 12→6'
                            : drillDownSort === 'subject'
                              ? 'Grouped by Subject'
                              : 'Alphabetical A–Z'}
                          )
                          {drillDownSummary.schoolText ? ` • ${drillDownSummary.schoolText}` : ''}
                        </div>
                      )}
                    </div>
                  </div>

                  {drillDownIds.length > DRILLDOWN_PAGE_SIZE && (
                    <div className="flex items-center gap-2 bg-slate-800 border border-slate-700 rounded-xl px-2.5 py-1 text-xs">
                      <button
                        type="button"
                        onClick={() => handleDrillDownPageChange(drillDownPage - 1)}
                        disabled={drillDownPage === 0 || isLoading}
                        className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-slate-700 hover:bg-slate-600 disabled:opacity-40 disabled:cursor-not-allowed font-bold transition-colors"
                      >
                        <ChevronLeft className="w-3.5 h-3.5" />
                        <span>Prev 200</span>
                      </button>
                      <span className="font-mono text-slate-200 px-1">
                        {drillDownPage * DRILLDOWN_PAGE_SIZE + 1}–{Math.min((drillDownPage + 1) * DRILLDOWN_PAGE_SIZE, drillDownIds.length)} of {drillDownIds.length.toLocaleString()}
                      </span>
                      <button
                        type="button"
                        onClick={() => handleDrillDownPageChange(drillDownPage + 1)}
                        disabled={(drillDownPage + 1) * DRILLDOWN_PAGE_SIZE >= drillDownIds.length || isLoading}
                        className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-blue-600 hover:bg-blue-500 disabled:opacity-40 disabled:cursor-not-allowed font-bold transition-colors"
                      >
                        <span>Next 200</span>
                        <ChevronRight className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  )}
                </div>

                {drillDownSummary && (
                  <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-slate-800 text-[11px] text-slate-300">
                    <span className="px-2 py-0.5 rounded bg-slate-800 border border-slate-700">
                      504/IEP: <strong className="text-white">{drillDownSummary.spedCount}</strong>
                    </span>
                    <span className="px-2 py-0.5 rounded bg-slate-800 border border-slate-700">
                      EL: <strong className="text-white">{drillDownSummary.elCount}</strong>
                    </span>
                    <span className="px-2 py-0.5 rounded bg-slate-800 border border-slate-700">
                      SBAC L1–L2: <strong className="text-white">{drillDownSummary.lowSbacCount}</strong>
                    </span>
                    <div className="flex items-center gap-1 ml-auto bg-slate-800 p-0.5 rounded-lg border border-slate-700">
                      <span className="px-1.5 text-slate-400">Group:</span>
                      {[
                        { key: 'grade', label: 'Grade (12→9)' },
                        { key: 'subject', label: 'Subject' },
                        { key: 'name', label: 'A–Z Name' }
                      ].map(opt => (
                        <button
                          key={opt.key}
                          type="button"
                          onClick={() => setDrillDownSort(opt.key)}
                          className={`px-2 py-0.5 rounded-md font-bold transition-colors ${
                            drillDownSort === opt.key
                              ? 'bg-blue-600 text-white'
                              : 'text-slate-300 hover:text-white'
                          }`}
                        >
                          {opt.label}
                        </button>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            )}
            {isHydrating && (
              <div className="mb-4 max-w-5xl mx-auto flex items-center gap-2 px-3.5 py-2 rounded-xl bg-blue-50 border border-blue-200 text-xs text-blue-700 font-semibold">
                <Loader2 className="w-3.5 h-3.5 animate-spin text-blue-600 shrink-0" />
                <span>Hydrating SBAC scores, historical grades &amp; placement tests in the background...</span>
              </div>
            )}
            {authError && (
              <div className="mb-4 flex items-center justify-between gap-3 p-3.5 rounded-xl bg-rose-50 border border-rose-200 text-xs text-rose-800 font-medium">
                <div className="flex items-center gap-2">
                  <AlertCircle className="w-4 h-4 text-rose-600 shrink-0" />
                  <span>{authError}</span>
                </div>
                <button
                  type="button"
                  onClick={() => setAuthError(null)}
                  className="p-1 text-rose-500 hover:text-rose-800 rounded-lg"
                  aria-label="Dismiss error"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            )}
            {isLoading ? (
              <div className="flex flex-col items-center justify-center py-20 gap-3 text-slate-500 text-xs font-semibold">
                <Loader2 className="w-6 h-6 animate-spin text-blue-600" />
                <span>
                  Loading student ELA records from Apps Script...
                  {loadingSeconds >= 2 ? ` (${loadingSeconds}s)` : ''}
                </span>
              </div>
            ) : user.isDistrictAdmin && mode === 'directory' && students.length === 0 && overview ? (
              <DistrictOverview overview={overview} onDrillDown={handleDrillDown} />
            ) : (user.isAdmin || user.isSped) && (mode === 'directory' || mode === 'sped') && students.length === 0 ? (
              <div className="bg-white rounded-2xl border border-slate-200 p-10 text-center max-w-lg mx-auto my-10 space-y-3 shadow-xs">
                <div className="w-12 h-12 rounded-2xl bg-blue-50 text-blue-600 flex items-center justify-center mx-auto">
                  <Search className="w-6 h-6" />
                </div>
                <h3 className="text-base font-bold text-slate-900">
                  {user.isAdmin ? 'Admin Directory Ready' : 'SPED Student Lookup Ready'}
                </h3>
                <p className="text-xs sm:text-sm text-slate-500 leading-relaxed">
                  {user.isAdmin
                    ? 'Search for a student above or select a school and teacher to view their ELA roster.'
                    : 'Enter a Student ID or Name above to view ELA history, placement tests, and teacher notes for students at your authorized site(s).'}
                </p>
              </div>
            ) : filteredStudents.length === 0 ? (
              <div className="bg-white rounded-2xl border border-slate-200 p-10 text-center max-w-md mx-auto my-8 space-y-3 shadow-xs">
                <div className="w-12 h-12 rounded-2xl bg-slate-100 text-slate-400 flex items-center justify-center mx-auto">
                  <Users className="w-6 h-6" />
                </div>
                <h3 className="text-sm font-bold text-slate-800">No Matching Students</h3>
                <p className="text-xs text-slate-500">
                  {students.length === 0
                    ? 'No student records were returned for this selection.'
                    : 'Try adjusting your search or clearing active filters.'}
                </p>
                {students.length > 0 && (
                  <button
                    type="button"
                    onClick={handleResetFilters}
                    className="px-4 py-2 rounded-xl text-xs font-bold bg-blue-600 text-white hover:bg-blue-700 transition"
                  >
                    Clear All Filters
                  </button>
                )}
              </div>
            ) : drillDownLabel && drillDownSort === 'grade' ? (
              <div className="space-y-6 max-w-5xl mx-auto">
                {groupedByGrade.map(group => (
                  <section key={group.grade} className="space-y-3">
                    <div className="flex items-center gap-3">
                      <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-slate-900 text-white text-xs font-bold shadow-xs shrink-0">
                        <span>{group.grade > 0 ? `Grade ${group.grade}` : 'Grade Unassigned'}</span>
                      </div>
                      <div className="h-px flex-1 bg-slate-200" />
                      <span className="text-xs font-semibold text-slate-500 shrink-0">
                        {group.students.length} {group.students.length === 1 ? 'student' : 'students'}
                      </span>
                    </div>
                    <div className="bg-white rounded-2xl border border-slate-200/90 shadow-xs divide-y divide-slate-100 overflow-hidden">
                      {group.students.map(student => (
                        <StudentCard
                          key={student.studentId}
                          student={student}
                          showSchoolLogo={true}
                          elaInfo={overviewById[student.studentId] || null}
                          onClick={() => setActiveStudentId(student.studentId)}
                        />
                      ))}
                    </div>
                  </section>
                ))}
              </div>
            ) : drillDownLabel && drillDownSort === 'subject' ? (
              <div className="space-y-6 max-w-5xl mx-auto">
                {groupedByCourse.map(group => (
                  <section key={group.courseTitle} className="space-y-3">
                    <div className="flex items-center gap-3">
                      <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-blue-700 text-white text-xs font-bold shadow-xs shrink-0">
                        <span>{group.courseTitle}</span>
                      </div>
                      <div className="h-px flex-1 bg-slate-200" />
                      <span className="text-xs font-semibold text-slate-500 shrink-0">
                        {group.students.length} {group.students.length === 1 ? 'student' : 'students'}
                      </span>
                    </div>
                    <div className="bg-white rounded-2xl border border-slate-200/90 shadow-xs divide-y divide-slate-100 overflow-hidden">
                      {group.students.map(student => (
                        <StudentCard
                          key={student.studentId}
                          student={student}
                          showSchoolLogo={true}
                          elaInfo={overviewById[student.studentId] || null}
                          onClick={() => setActiveStudentId(student.studentId)}
                        />
                      ))}
                    </div>
                  </section>
                ))}
              </div>
            ) : drillDownLabel ? (
              <div className="max-w-5xl mx-auto bg-white rounded-2xl border border-slate-200/90 shadow-xs divide-y divide-slate-100 overflow-hidden">
                {alphabeticalStudents.map(student => (
                  <StudentCard
                    key={student.studentId}
                    student={student}
                    showSchoolLogo={true}
                    elaInfo={overviewById[student.studentId] || null}
                    onClick={() => setActiveStudentId(student.studentId)}
                  />
                ))}
              </div>
            ) : (
              <div className="space-y-6 max-w-5xl mx-auto">
                {groupedByPeriod.map(group => {
                  const courseSummary = [...group.courses].join(' / ');
                  const label = group.period === 'Unassigned' ? 'No Period Assigned' : `Period ${group.period}`;
                  return (
                    <section key={group.period} className="space-y-3.5">
                      <div className="flex items-center gap-3">
                        <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-slate-900 text-white text-xs font-bold shadow-xs shrink-0">
                          <span>{label}</span>
                          {courseSummary && (
                            <>
                              <span className="text-slate-400">•</span>
                              <span className="text-blue-200 font-semibold">{courseSummary}</span>
                            </>
                          )}
                        </div>
                        <div className="h-px flex-1 bg-slate-200" />
                        <span className="text-xs font-semibold text-slate-500 shrink-0">
                          {group.students.length} {group.students.length === 1 ? 'student' : 'students'}
                        </span>
                      </div>

                      <div className="bg-white rounded-2xl border border-slate-200/90 shadow-xs divide-y divide-slate-100 overflow-hidden">
                        {group.students.map(student => (
                          <StudentCard
                            key={student.studentId}
                            student={student}
                            onClick={() => setActiveStudentId(student.studentId)}
                          />
                        ))}
                      </div>
                    </section>
                  );
                })}
              </div>
            )}
          </main>

          <footer className="border-t border-slate-200/80 bg-white py-4 text-center text-xs text-slate-400">
            © 2026 Walnut Valley Unified School District • WVUSD ELA Longitudinal &amp; Notes Portal
          </footer>

          {activeModalStudent && (
            <StudentModal
              student={activeModalStudent}
              onClose={() => setActiveStudentId(null)}
              onAddComment={handleAddComment}
              onUpdateComment={handleUpdateComment}
              onDeleteComment={handleDeleteComment}
              canComment={user?.canComment !== false}
              currentUser={user}
            />
          )}
        </div>
      )}
    </GoogleOAuthProvider>
  );
}
