// src/utils/elaHelpers.js

const EMPTY_FLAG_VALUES = new Set(['', 'NONE', 'NO', 'N', 'FALSE', '0', '-', 'N/A', 'NA']);

function isTruthyFlag(val) {
  if (val === true) return true;
  if (!val) return false;
  const clean = String(val).trim().toUpperCase();
  return clean.length > 0 && !EMPTY_FLAG_VALUES.has(clean);
}

export function hasElStatus(elStatus) {
  if (!elStatus) return false;
  const clean = String(elStatus).trim().toUpperCase();
  return clean.length > 0 && clean !== 'EO' && !EMPTY_FLAG_VALUES.has(clean);
}

export function hasCombinedPlan(studentOrVal) {
  if (!studentOrVal) return false;
  if (typeof studentOrVal === 'object') {
    return (
      isTruthyFlag(studentOrVal.combinedPlan) ||
      isTruthyFlag(studentOrVal.sped) ||
      isTruthyFlag(studentOrVal.iep) ||
      isTruthyFlag(studentOrVal.plan504)
    );
  }
  return isTruthyFlag(studentOrVal);
}

export function getPlanBadges(student) {
  if (!student) return [];
  const badges = [];
  const raw = student.combinedPlan ? String(student.combinedPlan).trim() : '';
  const upper = raw.toUpperCase();

  const hasSped = isTruthyFlag(student.sped) || isTruthyFlag(student.iep) || upper.includes('IEP') || upper.includes('SPED');
  const has504 = isTruthyFlag(student.plan504) || upper.includes('504');

  if (hasSped) badges.push({ type: 'sped', label: 'SPED (IEP)' });
  if (has504) badges.push({ type: '504', label: '504 Plan' });
  if (!hasSped && !has504 && isTruthyFlag(raw)) {
    const label = ['YES', 'Y', 'TRUE', '1'].includes(upper) ? '504 / IEP' : raw;
    badges.push({ type: 'other', label });
  }
  return badges;
}

export function hasHomelessFoster(val) {
  return isTruthyFlag(val);
}

export function parsePerfLevel(val) {
  if (val === null || val === undefined || val === '') return null;
  const match = String(val).match(/[1-4]/);
  return match ? Number(match[0]) : null;
}

export function sortSbacChronological(sbacList = []) {
  return [...(sbacList || [])].sort((a, b) => {
    const tA = a.dateTaken ? new Date(a.dateTaken).getTime() : 0;
    const tB = b.dateTaken ? new Date(b.dateTaken).getTime() : 0;
    if (!Number.isNaN(tA) && !Number.isNaN(tB) && tA !== tB) return tA - tB;
    return String(a.gradeTaken || '').localeCompare(String(b.gradeTaken || ''), undefined, { numeric: true });
  });
}

export function sortSbacNewestFirst(sbacList = []) {
  return sortSbacChronological(sbacList).reverse();
}

export function getLatestSbac(sbacList = []) {
  const sorted = sortSbacChronological(sbacList);
  return sorted.length > 0 ? sorted[sorted.length - 1] : null;
}

export function sortGradesNewestFirst(gradesList = []) {
  return [...(gradesList || [])].sort((a, b) => {
    const yCmp = String(b.year || '').localeCompare(String(a.year || ''), undefined, { numeric: true });
    if (yCmp !== 0) return yCmp;
    const sCmp = String(b.semester || '').localeCompare(String(a.semester || ''), undefined, { numeric: true });
    if (sCmp !== 0) return sCmp;
    return String(b.term || '').localeCompare(String(a.term || ''), undefined, { numeric: true });
  });
}

export function getLatestGrade(gradesList = []) {
  const sorted = sortGradesNewestFirst(gradesList);
  return sorted.length > 0 ? sorted[0] : null;
}

export function sortPlacementsNewestFirst(list = []) {
  return [...(list || [])].sort((a, b) => {
    const tA = a.testDate ? new Date(a.testDate).getTime() : 0;
    const tB = b.testDate ? new Date(b.testDate).getTime() : 0;
    if (!Number.isNaN(tA) && !Number.isNaN(tB) && tA !== tB) return tB - tA;
    return String(b.testDate || '').localeCompare(String(a.testDate || ''));
  });
}

export function sortCommentsNewestFirst(commentsList = []) {
  return [...(commentsList || [])].sort((a, b) => {
    const tA = a.timestamp ? new Date(a.timestamp).getTime() : 0;
    const tB = b.timestamp ? new Date(b.timestamp).getTime() : 0;
    if (!Number.isNaN(tA) && !Number.isNaN(tB) && tA !== tB) return tB - tA;
    return String(b.timestamp || '').localeCompare(String(a.timestamp || ''));
  });
}

export function normalizeTags(tags) {
  if (Array.isArray(tags)) return tags.map(t => String(t).trim()).filter(Boolean);
  if (typeof tags === 'string') return tags.split(',').map(t => t.trim()).filter(Boolean);
  return [];
}

export function formatScheduleContext(schedule) {
  if (!schedule) return '';
  const period = schedule.period ? `Period ${String(schedule.period).replace(/^Period\s*/i, '').trim()}` : '';
  const course = schedule.courseTitle || '';
  if (period && course) return `${period} - ${course}`;
  return period || course || '';
}

export function formatDisplayDate(dateStr) {
  if (!dateStr) return '—';
  const d = new Date(dateStr);
  if (Number.isNaN(d.getTime())) return String(dateStr);
  return d.toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric'
  });
}
