// src/components/StudentModal.jsx
import React, { useState, useEffect } from 'react';
import { PERFORMANCE_LEVELS, COMMENT_TAGS, getSiteLogo } from '../config.js';
import {
  hasElStatus,
  getPlanBadges,
  hasHomelessFoster,
  parsePerfLevel,
  sortSbacNewestFirst,
  sortGradesNewestFirst,
  sortPlacementsNewestFirst,
  sortCommentsNewestFirst,
  normalizeTags,
  formatScheduleContext,
  formatDisplayDate,
  getLatestSbac,
  getLatestGrade
} from '../utils/elaHelpers.js';
import {
  X,
  User,
  ShieldAlert,
  FileText,
  Languages,
  Home,
  Award,
  BookOpen,
  Compass,
  MessageSquare,
  Send,
  Loader2,
  AlertCircle,
  CheckCircle2,
  Calendar,
  Pencil,
  Trash2,
  Check
} from 'lucide-react';

export default function StudentModal({
  student,
  onClose,
  onAddComment,
  onUpdateComment,
  onDeleteComment,
  canComment = true,
  currentUser = null
}) {
  const defaultContext = formatScheduleContext(student?.schedules?.[0]) || `Grade ${student?.grade || ''}`;
  const [selectedTags, setSelectedTags] = useState([]);
  const [contextInput, setContextInput] = useState(defaultContext);
  const [commentText, setCommentText] = useState('');
  const [isSaving, setIsSaving] = useState(false);
  const [saveError, setSaveError] = useState(null);
  const [saveSuccess, setSaveSuccess] = useState(false);

  // Inline Edit & Delete state
  const [editingCommentId, setEditingCommentId] = useState(null);
  const [editTags, setEditTags] = useState([]);
  const [editText, setEditText] = useState('');
  const [isUpdating, setIsUpdating] = useState(false);
  const [confirmDeleteId, setConfirmDeleteId] = useState(null);
  const [isDeletingId, setIsDeletingId] = useState(null);
  const [actionError, setActionError] = useState(null);

  useEffect(() => {
    if (!student) return;
    setSelectedTags([]);
    setContextInput(formatScheduleContext(student.schedules?.[0]) || `Grade ${student.grade || ''}`);
    setCommentText('');
    setSaveError(null);
    setSaveSuccess(false);
    setEditingCommentId(null);
    setConfirmDeleteId(null);
    setActionError(null);
  }, [student?.studentId]);

  useEffect(() => {
    const handleKeyDown = (e) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [onClose]);

  if (!student) return null;

  const sortedSbac = sortSbacNewestFirst(student.sbac);
  const sortedGrades = sortGradesNewestFirst(student.grades);
  const sortedPlacements = sortPlacementsNewestFirst(student.placementTests);
  const sortedComments = sortCommentsNewestFirst(student.comments);

  const latestSbac = getLatestSbac(student.sbac);
  const latestGrade = getLatestGrade(student.grades);
  const primarySchedule = student.schedules?.[0] || null;
  const siteLogo = getSiteLogo(student.schoolName || primarySchedule?.schoolName);

  const toggleTag = (tag) => {
    setSelectedTags(prev =>
      prev.includes(tag) ? prev.filter(t => t !== tag) : [...prev, tag]
    );
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!commentText.trim() || isSaving) return;

    setIsSaving(true);
    setSaveError(null);
    setSaveSuccess(false);

    try {
      await onAddComment({
        studentId: student.studentId,
        context: contextInput.trim() || defaultContext,
        tags: selectedTags,
        commentText: commentText.trim()
      });
      setCommentText('');
      setSelectedTags([]);
      setSaveSuccess(true);
      setTimeout(() => setSaveSuccess(false), 3000);
    } catch (err) {
      setSaveError(err?.message || 'Failed to save comment. Please try again.');
    } finally {
      setIsSaving(false);
    }
  };

  const getLevelBadge = (levelVal) => {
    const level = parsePerfLevel(levelVal);
    if (!level || !PERFORMANCE_LEVELS[level]) {
      return (
        <span className="px-2 py-0.5 text-xs font-medium bg-slate-100 text-slate-500 rounded border">
          N/A
        </span>
      );
    }
    const conf = PERFORMANCE_LEVELS[level];
    return (
      <span className={`px-2 py-0.5 text-xs font-semibold rounded border ${conf.badgeClass}`}>
        L{conf.level} · {conf.label}
      </span>
    );
  };

  return (
    <div
      className="fixed inset-0 z-50 overflow-y-auto bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-3 sm:p-5 animate-fade-in"
      onClick={onClose}
    >
      <div
        className="relative bg-white rounded-2xl shadow-2xl border border-slate-200 w-full max-w-5xl max-h-[92vh] flex flex-col overflow-hidden animate-slide-up"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="bg-gradient-to-r from-slate-900 via-slate-800 to-slate-900 text-white p-5 sm:p-6 shrink-0 relative">
          <button
            onClick={onClose}
            className="absolute top-4 right-4 p-2 text-slate-400 hover:text-white hover:bg-white/10 rounded-full transition-colors"
            title="Close modal (Esc)"
          >
            <X className="w-5 h-5" />
          </button>

          <div className="flex flex-wrap items-start justify-between gap-4 pr-10">
            <div className="flex items-start gap-3.5">
              {siteLogo && (
                <div className="w-12 h-12 sm:w-14 sm:h-14 rounded-xl bg-white p-1.5 shadow-md shrink-0 flex items-center justify-center">
                  <img
                    src={siteLogo}
                    alt={student.schoolName || 'School Logo'}
                    className="w-full h-full object-contain"
                  />
                </div>
              )}
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <span className="px-2 py-0.5 rounded text-xs font-semibold bg-blue-500/20 text-blue-300 border border-blue-500/30">
                    Grade {student.grade}
                  </span>
                  <span className="text-xs text-slate-400 font-mono">
                    ID: #{student.studentId}
                  </span>
                  {student.schoolName && (
                    <>
                      <span className="text-xs text-slate-400">•</span>
                      <span className="text-xs text-slate-300 font-medium">
                        {student.schoolName}
                      </span>
                    </>
                  )}
                </div>
                <h2 className="text-xl sm:text-2xl font-bold tracking-tight text-white mt-1">
                  {student.studentName}
                </h2>
                {primarySchedule && (
                  <div className="flex flex-wrap items-center gap-2 mt-2 text-xs text-slate-300">
                    <div className="flex items-center gap-1.5 bg-slate-800/80 px-2.5 py-1 rounded-md border border-slate-700">
                      <BookOpen className="w-3.5 h-3.5 text-blue-400" />
                      <span className="font-semibold text-white">
                        Period {primarySchedule.period} • {primarySchedule.courseTitle}
                      </span>
                    </div>
                    {primarySchedule.teacherName && (
                      <div className="flex items-center gap-1.5 bg-slate-800/80 px-2.5 py-1 rounded-md border border-slate-700">
                        <User className="w-3.5 h-3.5 text-emerald-400" />
                        <span className="text-slate-300">{primarySchedule.teacherName}</span>
                      </div>
                    )}
                  </div>
                )}
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {getPlanBadges(student).map((badge, idx) => (
                <span
                  key={idx}
                  className={`inline-flex items-center gap-1 px-2.5 py-1 text-xs font-bold rounded-md border ${
                    badge.type === '504'
                      ? 'bg-indigo-500/20 text-indigo-300 border-indigo-500/40'
                      : 'bg-purple-500/20 text-purple-300 border-purple-500/40'
                  }`}
                >
                  {badge.type === 'sped' ? (
                    <ShieldAlert className="w-3.5 h-3.5" />
                  ) : (
                    <FileText className="w-3.5 h-3.5" />
                  )}
                  {badge.label}
                </span>
              ))}
              {hasElStatus(student.elStatus) && (
                <span className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-bold rounded-md bg-teal-500/20 text-teal-300 border border-teal-500/40">
                  <Languages className="w-3.5 h-3.5" />
                  {student.elStatus}
                </span>
              )}
              {hasHomelessFoster(student.homelessFoster) && (
                <span className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-bold rounded-md bg-rose-500/20 text-rose-300 border border-rose-500/40">
                  <Home className="w-3.5 h-3.5" />
                  Homeless / Foster
                </span>
              )}
            </div>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mt-4 pt-4 border-t border-slate-800 text-xs">
            <div className="bg-slate-800/60 p-2.5 rounded-lg border border-slate-700/60">
              <span className="text-slate-400 block text-[11px]">Latest ELA SBAC</span>
              <div className="flex items-baseline gap-2 mt-0.5">
                <span className="text-base font-bold text-white font-mono">
                  {latestSbac?.scaledScore || '—'}
                </span>
                {latestSbac?.performanceLevel && (
                  <span className="text-[11px] font-semibold text-blue-300">
                    Level {parsePerfLevel(latestSbac.performanceLevel)}
                  </span>
                )}
              </div>
            </div>

            <div className="bg-slate-800/60 p-2.5 rounded-lg border border-slate-700/60">
              <span className="text-slate-400 block text-[11px]">Latest ELA Grade</span>
              <div className="flex items-baseline gap-2 mt-0.5">
                <span className="text-base font-bold text-white font-mono">
                  {latestGrade?.mark || '—'}
                </span>
                {latestGrade?.courseTitle && (
                  <span className="text-[11px] text-slate-300 truncate">
                    {latestGrade.courseTitle}
                  </span>
                )}
              </div>
            </div>

            <div className="bg-slate-800/60 p-2.5 rounded-lg border border-slate-700/60">
              <span className="text-slate-400 block text-[11px]">Placement Tests</span>
              <div className="mt-0.5 text-base font-bold text-white font-mono">
                {sortedPlacements.length}
              </div>
            </div>

            <div className="bg-slate-800/60 p-2.5 rounded-lg border border-slate-700/60">
              <span className="text-slate-400 block text-[11px]">Teacher Notes</span>
              <div className="mt-0.5 text-base font-bold text-white font-mono">
                {sortedComments.length}
              </div>
            </div>
          </div>
        </div>

        <div className="overflow-y-auto p-5 sm:p-6 space-y-8 bg-slate-50/70">
          <section className="space-y-4">
            <div className="flex items-center gap-2 border-b border-slate-200 pb-2">
              <Award className="w-5 h-5 text-blue-600" />
              <h3 className="text-base font-extrabold text-slate-900">
                Historical ELA Data
              </h3>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
              <div className="bg-white rounded-xl border border-slate-200 overflow-hidden shadow-xs">
                <div className="px-4 py-2.5 bg-slate-50 border-b border-slate-200 flex items-center justify-between">
                  <span className="text-xs font-bold uppercase tracking-wider text-slate-700 flex items-center gap-1.5">
                    <Award className="w-3.5 h-3.5 text-blue-600" />
                    SBAC ELA History
                  </span>
                  <span className="text-[11px] text-slate-400 font-mono">{sortedSbac.length} records</span>
                </div>
                {sortedSbac.length === 0 ? (
                  <p className="p-4 text-xs text-slate-400 italic">No SBAC records on file.</p>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full text-xs text-left">
                      <thead className="bg-slate-50/70 text-[11px] uppercase text-slate-500 border-b border-slate-100">
                        <tr>
                          <th className="px-3 py-2 font-semibold">Date Taken</th>
                          <th className="px-3 py-2 font-semibold">Grade</th>
                          <th className="px-3 py-2 font-semibold">Scale Score</th>
                          <th className="px-3 py-2 font-semibold">Level</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {sortedSbac.map((row, idx) => (
                          <tr key={idx} className="hover:bg-slate-50/60">
                            <td className="px-3 py-2 text-slate-700 font-medium whitespace-nowrap">
                              {formatDisplayDate(row.dateTaken)}
                            </td>
                            <td className="px-3 py-2 text-slate-600">Gr {row.gradeTaken || '—'}</td>
                            <td className="px-3 py-2 font-mono font-bold text-slate-900">{row.scaledScore ?? '—'}</td>
                            <td className="px-3 py-2">{getLevelBadge(row.performanceLevel)}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>

              <div className="bg-white rounded-xl border border-slate-200 overflow-hidden shadow-xs">
                <div className="px-4 py-2.5 bg-slate-50 border-b border-slate-200 flex items-center justify-between">
                  <span className="text-xs font-bold uppercase tracking-wider text-slate-700 flex items-center gap-1.5">
                    <Compass className="w-3.5 h-3.5 text-indigo-600" />
                    Placement Tests
                  </span>
                  <span className="text-[11px] text-slate-400 font-mono">{sortedPlacements.length} records</span>
                </div>
                {sortedPlacements.length === 0 ? (
                  <p className="p-4 text-xs text-slate-400 italic">No placement tests on file.</p>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full text-xs text-left">
                      <thead className="bg-slate-50/70 text-[11px] uppercase text-slate-500 border-b border-slate-100">
                        <tr>
                          <th className="px-3 py-2 font-semibold">Test Date</th>
                          <th className="px-3 py-2 font-semibold">Test Name</th>
                          <th className="px-3 py-2 font-semibold">Score</th>
                          <th className="px-3 py-2 font-semibold">Recommendation</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {sortedPlacements.map((row, idx) => (
                          <tr key={idx} className="hover:bg-slate-50/60">
                            <td className="px-3 py-2 text-slate-700 font-medium whitespace-nowrap">
                              {formatDisplayDate(row.testDate)}
                            </td>
                            <td className="px-3 py-2 text-slate-800 font-semibold">{row.testName || '—'}</td>
                            <td className="px-3 py-2 font-mono font-bold text-slate-900">{row.score || '—'}</td>
                            <td className="px-3 py-2 text-indigo-700 font-semibold">{row.recommendation || '—'}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            </div>

            <div className="bg-white rounded-xl border border-slate-200 overflow-hidden shadow-xs">
              <div className="px-4 py-2.5 bg-slate-50 border-b border-slate-200 flex items-center justify-between">
                <span className="text-xs font-bold uppercase tracking-wider text-slate-700 flex items-center gap-1.5">
                  <BookOpen className="w-3.5 h-3.5 text-emerald-600" />
                  ELA Grades History
                </span>
                <span className="text-[11px] text-slate-400 font-mono">{sortedGrades.length} records</span>
              </div>
              {sortedGrades.length === 0 ? (
                <p className="p-4 text-xs text-slate-400 italic">No historical ELA grades on file.</p>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-xs text-left">
                    <thead className="bg-slate-50/70 text-[11px] uppercase text-slate-500 border-b border-slate-100">
                      <tr>
                        <th className="px-4 py-2 font-semibold">Year</th>
                        <th className="px-4 py-2 font-semibold">Semester</th>
                        <th className="px-4 py-2 font-semibold">Course Title</th>
                        <th className="px-4 py-2 font-semibold text-right">Mark</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {sortedGrades.map((row, idx) => (
                        <tr key={idx} className="hover:bg-slate-50/60">
                          <td className="px-4 py-2 font-mono text-slate-700">{row.year || '—'}</td>
                          <td className="px-4 py-2 text-slate-600">
                            {row.semester || row.term || '—'}
                          </td>
                          <td className="px-4 py-2 font-semibold text-slate-800">{row.courseTitle || '—'}</td>
                          <td className="px-4 py-2 text-right">
                            <span className="px-2 py-0.5 rounded bg-slate-100 text-slate-900 font-mono font-bold border border-slate-200">
                              {row.mark || '—'}
                            </span>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </section>

          <section className="space-y-4">
            <div className="flex items-center justify-between gap-2 border-b border-slate-200 pb-2">
              <div className="flex items-center gap-2">
                <MessageSquare className="w-5 h-5 text-blue-600" />
                <h3 className="text-base font-extrabold text-slate-900">
                  Teacher Comments &amp; Articulation Notes
                </h3>
              </div>
              {!canComment && (
                <span className="px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-amber-50 text-amber-800 border border-amber-200">
                  Read-Only SPED View
                </span>
              )}
            </div>

            {canComment && (
            <form
              onSubmit={handleSubmit}
              className="bg-white rounded-xl border border-slate-200 p-4 sm:p-5 shadow-xs space-y-4"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h4 className="text-xs font-bold uppercase tracking-wider text-slate-700">
                  Add New ELA Note
                </h4>
                <div className="flex items-center gap-2 text-xs">
                  <span className="text-slate-400 font-medium">Context:</span>
                  <input
                    type="text"
                    value={contextInput}
                    onChange={(e) => setContextInput(e.target.value)}
                    placeholder="Period X - Course Title"
                    className="px-2.5 py-1 text-xs bg-slate-50 border border-slate-200 rounded-lg font-semibold text-slate-700 focus:bg-white focus:outline-none focus:border-blue-400"
                  />
                </div>
              </div>

              <div className="space-y-1.5">
                <span className="text-[11px] font-semibold text-slate-500 block">
                  Select Tags (Optional):
                </span>
                <div className="flex flex-wrap gap-1.5">
                  {COMMENT_TAGS.map(tag => {
                    const active = selectedTags.includes(tag);
                    return (
                      <button
                        key={tag}
                        type="button"
                        onClick={() => toggleTag(tag)}
                        className={`px-2.5 py-1 rounded-full text-xs font-semibold border transition-all ${
                          active
                            ? 'bg-blue-600 text-white border-blue-600 shadow-xs'
                            : 'bg-slate-50 text-slate-600 border-slate-200 hover:bg-slate-100'
                        }`}
                      >
                        {tag}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div>
                <textarea
                  rows={3}
                  value={commentText}
                  onChange={(e) => setCommentText(e.target.value)}
                  placeholder="Share actionable ELA observations, reading/writing strengths or gaps, or instructional strategies for next year's teacher..."
                  className="w-full p-3 text-xs sm:text-sm bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-400 transition-all resize-y"
                  required
                />
              </div>

              {saveError && (
                <div className="flex items-center gap-2 p-2.5 rounded-lg bg-rose-50 border border-rose-200 text-xs text-rose-700 font-medium">
                  <AlertCircle className="w-4 h-4 text-rose-600 shrink-0" />
                  <span>{saveError}</span>
                </div>
              )}

              {saveSuccess && (
                <div className="flex items-center gap-2 p-2.5 rounded-lg bg-emerald-50 border border-emerald-200 text-xs text-emerald-700 font-medium">
                  <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                  <span>Comment saved and added to student record.</span>
                </div>
              )}

              <div className="flex justify-end">
                <button
                  type="submit"
                  disabled={isSaving || !commentText.trim()}
                  className="inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-bold bg-blue-600 hover:bg-blue-700 disabled:opacity-50 disabled:cursor-not-allowed text-white shadow-sm transition-all"
                >
                  {isSaving ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" />
                      <span>Saving Comment...</span>
                    </>
                  ) : (
                    <>
                      <Send className="w-3.5 h-3.5" />
                      <span>Save Comment</span>
                    </>
                  )}
                </button>
              </div>
            </form>
            )}

            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <h4 className="text-xs font-bold uppercase tracking-wider text-slate-500">
                  Historical Comment Feed ({sortedComments.length})
                </h4>
              </div>

              {sortedComments.length === 0 ? (
                <div className="bg-white rounded-xl border border-slate-200 p-6 text-center text-xs text-slate-400 italic">
                  No teacher comments have been recorded for this student yet.
                </div>
              ) : (
                <div className="space-y-3">
                  {sortedComments.map((c, idx) => {
                    const tags = normalizeTags(c.tags);
                    const isOwner =
                      c.teacherEmail &&
                      currentUser?.email &&
                      c.teacherEmail.toLowerCase() === currentUser.email.toLowerCase();
                    const canModify = Boolean(canComment && c.commentId && (currentUser?.isAdmin || isOwner));
                    const isEditing = editingCommentId === c.commentId;
                    const isConfirmingDelete = confirmDeleteId === c.commentId;
                    const isDeleting = isDeletingId === c.commentId;

                    return (
                      <div
                        key={c.commentId || idx}
                        className="bg-white rounded-xl border border-slate-200 p-4 shadow-xs space-y-2"
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                          <div className="flex flex-wrap items-center gap-2">
                            {c.schoolYear && (
                              <span className="px-2 py-0.5 rounded-md bg-slate-900 text-white font-mono font-bold text-[11px]">
                                {c.schoolYear}
                              </span>
                            )}
                            {c.context && (
                              <span className="px-2 py-0.5 rounded-md bg-blue-50 text-blue-800 border border-blue-200 font-semibold text-[11px]">
                                {c.context}
                              </span>
                            )}
                            <span className="font-bold text-slate-800 flex items-center gap-1">
                              <User className="w-3.5 h-3.5 text-slate-400" />
                              {c.teacherName || c.teacherEmail || 'Staff'}
                            </span>
                          </div>

                          <div className="flex items-center gap-2">
                            <span className="text-[11px] text-slate-400 flex items-center gap-1 font-mono">
                              <Calendar className="w-3 h-3" />
                              {formatDisplayDate(c.timestamp)}
                            </span>

                            {canModify && !isEditing && (
                              <div className="flex items-center gap-1 ml-1">
                                <button
                                  type="button"
                                  onClick={() => {
                                    setActionError(null);
                                    setConfirmDeleteId(null);
                                    setEditingCommentId(c.commentId);
                                    setEditTags(tags);
                                    setEditText(c.commentText || '');
                                  }}
                                  className="p-1 text-slate-400 hover:text-blue-600 hover:bg-blue-50 rounded-md transition-colors"
                                  title="Edit comment"
                                >
                                  <Pencil className="w-3.5 h-3.5" />
                                </button>
                                {!isConfirmingDelete ? (
                                  <button
                                    type="button"
                                    onClick={() => {
                                      setActionError(null);
                                      setConfirmDeleteId(c.commentId);
                                    }}
                                    className="p-1 text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded-md transition-colors"
                                    title="Delete comment"
                                  >
                                    <Trash2 className="w-3.5 h-3.5" />
                                  </button>
                                ) : (
                                  <div className="inline-flex items-center gap-1 bg-rose-50 border border-rose-200 rounded-lg px-2 py-0.5 text-[11px]">
                                    <span className="text-rose-800 font-semibold">Delete?</span>
                                    <button
                                      type="button"
                                      disabled={isDeleting}
                                      onClick={async () => {
                                        setIsDeletingId(c.commentId);
                                        setActionError(null);
                                        try {
                                          await onDeleteComment?.({ studentId: student.studentId, commentId: c.commentId });
                                          setConfirmDeleteId(null);
                                        } catch (err) {
                                          setActionError(err?.message || 'Failed to delete comment.');
                                        } finally {
                                          setIsDeletingId(null);
                                        }
                                      }}
                                      className="px-1.5 py-0.5 rounded bg-rose-600 hover:bg-rose-700 text-white font-bold disabled:opacity-50"
                                    >
                                      {isDeleting ? '...' : 'Yes'}
                                    </button>
                                    <button
                                      type="button"
                                      disabled={isDeleting}
                                      onClick={() => setConfirmDeleteId(null)}
                                      className="px-1.5 py-0.5 rounded bg-white border border-slate-200 text-slate-600 hover:bg-slate-100 font-semibold"
                                    >
                                      No
                                    </button>
                                  </div>
                                )}
                              </div>
                            )}
                          </div>
                        </div>

                        {actionError && (isEditing || isConfirmingDelete) && (
                          <div className="flex items-center gap-1.5 p-2 rounded-lg bg-rose-50 border border-rose-200 text-xs text-rose-700 font-medium">
                            <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                            <span>{actionError}</span>
                          </div>
                        )}

                        {isEditing ? (
                          <div className="space-y-3 pt-1">
                            <div className="flex flex-wrap gap-1.5">
                              {COMMENT_TAGS.map(tag => {
                                const active = editTags.includes(tag);
                                return (
                                  <button
                                    key={tag}
                                    type="button"
                                    onClick={() =>
                                      setEditTags(prev =>
                                        prev.includes(tag) ? prev.filter(t => t !== tag) : [...prev, tag]
                                      )
                                    }
                                    className={`px-2 py-0.5 rounded-full text-[11px] font-semibold border transition-all ${
                                      active
                                        ? 'bg-blue-600 text-white border-blue-600'
                                        : 'bg-slate-50 text-slate-600 border-slate-200 hover:bg-slate-100'
                                    }`}
                                  >
                                    {tag}
                                  </button>
                                );
                              })}
                            </div>
                            <textarea
                              rows={3}
                              value={editText}
                              onChange={(e) => setEditText(e.target.value)}
                              className="w-full p-2.5 text-xs sm:text-sm bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-400"
                            />
                            <div className="flex items-center justify-end gap-2">
                              <button
                                type="button"
                                disabled={isUpdating}
                                onClick={() => {
                                  setEditingCommentId(null);
                                  setActionError(null);
                                }}
                                className="px-3 py-1.5 rounded-lg text-xs font-semibold text-slate-600 bg-slate-100 hover:bg-slate-200"
                              >
                                Cancel
                              </button>
                              <button
                                type="button"
                                disabled={isUpdating || !editText.trim()}
                                onClick={async () => {
                                  setIsUpdating(true);
                                  setActionError(null);
                                  try {
                                    await onUpdateComment?.({
                                      studentId: student.studentId,
                                      commentId: c.commentId,
                                      tags: editTags,
                                      commentText: editText.trim()
                                    });
                                    setEditingCommentId(null);
                                  } catch (err) {
                                    setActionError(err?.message || 'Failed to update comment.');
                                  } finally {
                                    setIsUpdating(false);
                                  }
                                }}
                                className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-bold bg-blue-600 hover:bg-blue-700 text-white disabled:opacity-50"
                              >
                                {isUpdating ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Check className="w-3.5 h-3.5" />}
                                <span>{isUpdating ? 'Saving...' : 'Save Changes'}</span>
                              </button>
                            </div>
                          </div>
                        ) : (
                          <>
                            {tags.length > 0 && (
                              <div className="flex flex-wrap gap-1.5">
                                {tags.map((tag, tIdx) => (
                                  <span
                                    key={tIdx}
                                    className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-indigo-50 text-indigo-700 border border-indigo-200"
                                  >
                                    {tag}
                                  </span>
                                ))}
                              </div>
                            )}

                            <p className="text-xs sm:text-sm text-slate-700 leading-relaxed whitespace-pre-wrap pt-1">
                              {c.commentText}
                            </p>
                          </>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </section>
        </div>
      </div>
    </div>
  );
}
