// src/components/FilterBar.jsx
import React from 'react';
import {
  Search,
  School,
  User,
  Clock,
  BookOpen,
  Languages,
  FileText,
  Home,
  MessageSquare,
  RotateCcw,
  Award
} from 'lucide-react';

export default function FilterBar({
  isAdmin = false,
  searchQuery,
  onSearchChange,
  schools = [],
  selectedSchool,
  onSchoolChange,
  teachers = [],
  selectedTeacher,
  onTeacherChange,
  periods = [],
  selectedPeriod,
  onPeriodChange,
  courses = [],
  selectedCourse,
  onCourseChange,
  sbacLevelFilter,
  onSbacLevelChange,
  chipFilters,
  onToggleChip,
  onResetFilters,
  totalCount,
  filteredCount
}) {
  const hasActiveFilters =
    searchQuery.trim() !== '' ||
    selectedSchool !== 'ALL' ||
    selectedTeacher !== 'ALL' ||
    selectedPeriod !== 'ALL' ||
    selectedCourse !== 'ALL' ||
    sbacLevelFilter !== 'ALL' ||
    chipFilters.el ||
    chipFilters.plan504Iep ||
    chipFilters.homelessFoster ||
    chipFilters.hasComments;

  return (
    <div className="bg-white border-b border-slate-200/80 shadow-xs">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-4 space-y-3">
        <div className="flex flex-wrap items-center gap-2.5">
          <div className="relative flex-1 min-w-[210px] max-w-xs">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
            <input
              type="text"
              placeholder="Search student name or ID..."
              value={searchQuery}
              onChange={(e) => onSearchChange(e.target.value)}
              className="w-full pl-9 pr-3 py-1.5 text-xs bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-400 transition-all"
            />
          </div>

          {isAdmin && (
            <div className="flex items-center gap-1.5 bg-slate-50 border border-slate-200 rounded-xl px-2.5 py-1.5 text-xs">
              <School className="w-3.5 h-3.5 text-slate-400 shrink-0" />
              <select
                value={selectedSchool}
                onChange={(e) => onSchoolChange(e.target.value)}
                className="bg-transparent font-semibold text-slate-700 focus:outline-none cursor-pointer"
                aria-label="Filter by School"
              >
                <option value="ALL">All Schools</option>
                {schools.map(s => (
                  <option key={s} value={s}>{s}</option>
                ))}
              </select>
            </div>
          )}

          {isAdmin && (
            <div className="flex items-center gap-1.5 bg-slate-50 border border-slate-200 rounded-xl px-2.5 py-1.5 text-xs">
              <User className="w-3.5 h-3.5 text-slate-400 shrink-0" />
              <select
                value={selectedTeacher}
                onChange={(e) => onTeacherChange(e.target.value)}
                className="bg-transparent font-semibold text-slate-700 focus:outline-none cursor-pointer max-w-[180px]"
                aria-label="Filter by Teacher"
              >
                <option value="ALL">All Teachers</option>
                {teachers.map(t => (
                  <option key={t} value={t}>{t}</option>
                ))}
              </select>
            </div>
          )}

          <div className="flex items-center gap-1.5 bg-slate-50 border border-slate-200 rounded-xl px-2.5 py-1.5 text-xs">
            <Clock className="w-3.5 h-3.5 text-slate-400 shrink-0" />
            <select
              value={selectedPeriod}
              onChange={(e) => onPeriodChange(e.target.value)}
              className="bg-transparent font-semibold text-slate-700 focus:outline-none cursor-pointer"
              aria-label="Filter by Period"
            >
              <option value="ALL">All Periods</option>
              {periods.map(p => (
                <option key={p} value={p}>Period {p}</option>
              ))}
            </select>
          </div>

          <div className="flex items-center gap-1.5 bg-slate-50 border border-slate-200 rounded-xl px-2.5 py-1.5 text-xs">
            <BookOpen className="w-3.5 h-3.5 text-slate-400 shrink-0" />
            <select
              value={selectedCourse}
              onChange={(e) => onCourseChange(e.target.value)}
              className="bg-transparent font-semibold text-slate-700 focus:outline-none cursor-pointer max-w-[200px]"
              aria-label="Filter by Course Title"
            >
              <option value="ALL">All Courses</option>
              {courses.map(c => (
                <option key={c} value={c}>{c}</option>
              ))}
            </select>
          </div>

          <div className="flex items-center gap-1.5 bg-slate-50 border border-slate-200 rounded-xl px-2.5 py-1.5 text-xs">
            <Award className="w-3.5 h-3.5 text-slate-400 shrink-0" />
            <select
              value={sbacLevelFilter}
              onChange={(e) => onSbacLevelChange(e.target.value)}
              className="bg-transparent font-semibold text-slate-700 focus:outline-none cursor-pointer"
              aria-label="Filter by SBAC Level"
            >
              <option value="ALL">All SBAC Levels</option>
              <option value="1">Level 1 · Not Met</option>
              <option value="2">Level 2 · Nearly Met</option>
              <option value="3">Level 3 · Standard Met</option>
              <option value="4">Level 4 · Exceeded</option>
              <option value="NONE">Untested / No SBAC</option>
            </select>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => onToggleChip('el')}
              className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold border transition-all ${
                chipFilters.el
                  ? 'bg-teal-600 text-white border-teal-600 shadow-xs'
                  : 'bg-teal-50 text-teal-800 border-teal-200 hover:bg-teal-100'
              }`}
            >
              <Languages className="w-3.5 h-3.5" />
              <span>EL</span>
            </button>

            <button
              type="button"
              onClick={() => onToggleChip('plan504Iep')}
              className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold border transition-all ${
                chipFilters.plan504Iep
                  ? 'bg-purple-600 text-white border-purple-600 shadow-xs'
                  : 'bg-purple-50 text-purple-800 border-purple-200 hover:bg-purple-100'
              }`}
            >
              <FileText className="w-3.5 h-3.5" />
              <span>504 / IEP</span>
            </button>

            <button
              type="button"
              onClick={() => onToggleChip('homelessFoster')}
              className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold border transition-all ${
                chipFilters.homelessFoster
                  ? 'bg-rose-600 text-white border-rose-600 shadow-xs'
                  : 'bg-rose-50 text-rose-800 border-rose-200 hover:bg-rose-100'
              }`}
            >
              <Home className="w-3.5 h-3.5" />
              <span>Homeless / Foster</span>
            </button>

            <button
              type="button"
              onClick={() => onToggleChip('hasComments')}
              className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold border transition-all ${
                chipFilters.hasComments
                  ? 'bg-blue-600 text-white border-blue-600 shadow-xs'
                  : 'bg-blue-50 text-blue-800 border-blue-200 hover:bg-blue-100'
              }`}
            >
              <MessageSquare className="w-3.5 h-3.5" />
              <span>Has Comments</span>
            </button>

            {hasActiveFilters && (
              <button
                type="button"
                onClick={onResetFilters}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-semibold text-slate-600 hover:text-slate-900 bg-slate-100 hover:bg-slate-200 transition-colors"
              >
                <RotateCcw className="w-3 h-3" />
                <span>Reset</span>
              </button>
            )}
          </div>

          <div className="text-xs text-slate-500 font-medium">
            Showing <strong className="text-slate-900 font-bold">{filteredCount}</strong> of{' '}
            <strong className="text-slate-700">{totalCount}</strong> students
          </div>
        </div>
      </div>
    </div>
  );
}
