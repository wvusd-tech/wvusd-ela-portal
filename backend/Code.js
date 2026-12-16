/**
 * WVUSD ELA History & Placement Portal - Backend API
 * Hybrid Admin + SPED View-Only + 2-Stage Hydration + Nightly Drive JSON Cache
 * Tabs: ROSTER, CURRENT_SCHEDULE, SBAC, GRADES, TEACHER COMMENTS, PLACEMENT_TESTS
 */

const ALLOWED_DOMAIN = 'wvusd.org';
const MAX_SEARCH_RESULTS = 50;
const CACHE_FOLDER_ID = '1EQP3lEgCHzYldD9TPqaBOWkH7KA5CVSf';

const CACHE_KEYS = {
  META: 'CACHE_FILE_META',
  SBAC: 'CACHE_FILE_SBAC',
  GRADES: 'CACHE_FILE_GRADES',
  PLACEMENTS: 'CACHE_FILE_PLACEMENTS',
  OVERVIEW: 'CACHE_FILE_OVERVIEW',
  UPDATED_AT: 'CACHE_UPDATED_AT'
};

// ==========================================
// 1. AUTHENTICATION & HELPERS
// ==========================================
function verifyRequest_(idToken, secretToken) {
  const expectedSecret =
    PropertiesService.getScriptProperties().getProperty('APP_SECRET_TOKEN') ||
    'wvusd_ela_9K4xP2vL8nQ7rT3wZ6bM1cY5hJ0fD8sG4kV2pN9qR';
  if (!expectedSecret || secretToken !== expectedSecret) {
    throw new Error('401: Invalid application token.');
  }
  if (!idToken) {
    throw new Error('401: Missing Google ID token.');
  }

  const res = UrlFetchApp.fetch(
    'https://oauth2.googleapis.com/tokeninfo?id_token=' + encodeURIComponent(idToken),
    { muteHttpExceptions: true }
  );
  if (res.getResponseCode() !== 200) {
    throw new Error('401: Invalid or expired Google session.');
  }

  const payload = JSON.parse(res.getContentText());
  const email = (payload.email || '').toLowerCase().trim();
  if (!email.endsWith('@' + ALLOWED_DOMAIN) || payload.email_verified !== 'true') {
    throw new Error('403: Unauthorized domain.');
  }

  return { email: email, name: payload.name || email };
}

function getCurrentSchoolYear_() {
  const now = new Date();
  const year = now.getFullYear();
  const month = now.getMonth(); // 0 = Jan, 7 = Aug
  return month >= 7 ? `${year}-${year + 1}` : `${year - 1}-${year}`;
}

function jsonResponse_(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj))
    .setMimeType(ContentService.MimeType.JSON);
}

function readSheetRange_(ss, names, includeHeader) {
  for (let i = 0; i < names.length; i++) {
    const sh = ss.getSheetByName(names[i]);
    if (sh) {
      const lastRow = sh.getLastRow();
      const lastCol = sh.getLastColumn();
      if (lastRow < 1 || lastCol < 1) return [];
      const startRow = includeHeader ? 1 : 2;
      if (lastRow < startRow) return [];
      return sh.getRange(startRow, 1, lastRow - startRow + 1, lastCol).getValues();
    }
  }
  return [];
}

function readSheetRows_(ss, names) {
  return readSheetRange_(ss, names, false);
}

// ==========================================
// 1B. DRIVE JSON CACHE HELPERS & NIGHTLY BUILDER
// ==========================================
function writeCacheFile_(folder, props, propKey, fileName, dataObj) {
  const jsonStr = JSON.stringify(dataObj);
  const existingId = props.getProperty(propKey);
  if (existingId) {
    try {
      const existingFile = DriveApp.getFileById(existingId);
      existingFile.setContent(jsonStr);
      return existingId;
    } catch (e) {
      // File may have been deleted; recreate below
    }
  }

  const files = folder.getFilesByName(fileName);
  if (files.hasNext()) {
    const file = files.next();
    file.setContent(jsonStr);
    props.setProperty(propKey, file.getId());
    return file.getId();
  }

  const created = folder.createFile(fileName, jsonStr, MimeType.PLAIN_TEXT);
  props.setProperty(propKey, created.getId());
  return created.getId();
}

function readCacheJson_(propKey) {
  try {
    const fileId = PropertiesService.getScriptProperties().getProperty(propKey);
    if (!fileId) return null;
    const text = DriveApp.getFileById(fileId).getBlob().getDataAsString();
    return text ? JSON.parse(text) : null;
  } catch (e) {
    return null;
  }
}

/**
 * Run manually once (to grant Drive permissions & warm cache) and schedule
 * on a daily Time-Driven Trigger (e.g. 2:00 AM - 3:00 AM).
 */
function rebuildStaticCache() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const folder = DriveApp.getFolderById(CACHE_FOLDER_ID);
  const props = PropertiesService.getScriptProperties();

  const rosterAll = readSheetRange_(ss, ['ROSTER'], true);
  const rosterHeader = rosterAll.length > 0 ? rosterAll[0] : [];
  const rosterRows = rosterAll.length > 1 ? rosterAll.slice(1) : [];
  const scheduleRows = readSheetRows_(ss, ['CURRENT_SCHEDULE']);

  const sbacAll = readSbacMap_(ss, null);
  const gradesAll = readGradesMap_(ss, null);
  const placementsAll = readPlacementsMap_(ss, null);
  const overviewAll = buildOverviewSummary_(rosterRows, scheduleRows, sbacAll, gradesAll);

  writeCacheFile_(folder, props, CACHE_KEYS.META, 'ela_portal_meta.json', {
    rosterHeader: rosterHeader,
    rosterRows: rosterRows,
    scheduleRows: scheduleRows
  });
  writeCacheFile_(folder, props, CACHE_KEYS.SBAC, 'ela_portal_sbac.json', sbacAll);
  writeCacheFile_(folder, props, CACHE_KEYS.GRADES, 'ela_portal_grades.json', gradesAll);
  writeCacheFile_(folder, props, CACHE_KEYS.PLACEMENTS, 'ela_portal_placements.json', placementsAll);
  writeCacheFile_(folder, props, CACHE_KEYS.OVERVIEW, 'ela_portal_overview.json', overviewAll);
  props.setProperty(CACHE_KEYS.UPDATED_AT, new Date().toISOString());
}

function isAreaBElaCourse_(courseTitle) {
  const lower = String(courseTitle || '').toLowerCase().trim();
  if (!lower) return false;

  // ELD Level 3 counts toward UC/CSU Area B English
  if (/\beld\s*(3|iii)\b/.test(lower)) return true;

  // Exclusions: ELD 1/2, Middle School, AltPwy, Support/Reading/Electives
  if (
    lower.includes('altpwy') ||
    lower.includes('eld') ||
    lower.includes('lang bk') ||
    lower.includes('language e') ||
    lower.includes('language f') ||
    lower.includes('eng enrich') ||
    lower.includes('rdg') ||
    lower.includes('reading') ||
    lower.includes('integ lang arts') ||
    lower.includes('humanities-la') ||
    lower.includes('adv lang arts') ||
    lower.includes('journ') ||
    lower.includes('yearbook') ||
    lower.includes('study skill') ||
    lower.includes('concepts')
  ) {
    return false;
  }

  return (
    lower === 'english' ||
    /\beng\s*(1|2|3|4|i|ii|iii|iv)\b/.test(lower) ||
    /\benglish\s*(1|2|3|4|9|10|11|12|i|ii|iii|iv)\b/.test(lower) ||
    lower.includes('english ib') ||
    lower.includes('eng lang/comp') ||
    lower.includes('ap seminar') ||
    lower.includes('csu erwc') ||
    lower.includes('erwc') ||
    lower.includes('exp/read/write') ||
    lower.includes('depth field lit') ||
    lower.includes('getreel english')
  );
}

function isDfMark_(mark) {
  const clean = String(mark || '').trim().toUpperCase();
  return clean === 'D' || clean === 'D+' || clean === 'D-' || clean === 'F';
}

function isPassingAgMark_(mark) {
  const clean = String(mark || '').trim().toUpperCase();
  return /^(A|B|C)[+-]?$/.test(clean) || clean === 'P' || clean === 'CR';
}

function buildOverviewSummary_(rosterRows, scheduleRows, sbacAll, gradesAll) {
  const primaryCourseByStudent = {};
  scheduleRows.forEach(r => {
    const id = String(r[0] || '').trim();
    const course = String(r[2] || '').trim();
    if (id && course && !primaryCourseByStudent[id]) {
      primaryCourseByStudent[id] = course;
    }
  });

  const summary = [];
  rosterRows.forEach(r => {
    const id = String(r[0] || '').trim();
    if (!id) return;
    const gradeStr = String(r[2] || '').trim();
    const gradeNum = parseInt(gradeStr, 10);
    if (isNaN(gradeNum) || gradeNum < 6 || gradeNum > 12) return;

    const sbacList = sbacAll[id] || [];
    let latestSbacLevel = null;
    if (sbacList.length > 0) {
      let bestTime = -1;
      sbacList.forEach(s => {
        const t = s.dateTaken ? new Date(s.dateTaken).getTime() : 0;
        if (t >= bestTime) {
          bestTime = t;
          const m = String(s.performanceLevel || '').match(/[1-4]/);
          latestSbacLevel = m ? Number(m[0]) : null;
        }
      });
    }

    const gradeList = gradesAll[id] || [];
    const hasDf = gradeList.some(g => isAreaBElaCourse_(g.courseTitle) && isDfMark_(g.mark));

    // Count passed Area B English semesters (2 semesters = 1 year, max 4 years)
    let passedSemesters = 0;
    gradeList.forEach(g => {
      if (isAreaBElaCourse_(g.courseTitle) && isPassingAgMark_(g.mark)) {
        passedSemesters++;
      }
    });

    const currentCourse = primaryCourseByStudent[id] || 'No ELA Scheduled';
    const areaBYrs = Math.min(4, passedSemesters / 2);
    const areaBInProg = isAreaBElaCourse_(currentCourse);

    summary.push({
      id: id,
      g: gradeNum,
      s: String(r[7] || '').trim(),
      c: currentCourse,
      el: String(r[8] || '').trim(),
      hf: String(r[9] || '').trim(),
      p: String(r[10] || '').trim(),
      sbac: latestSbacLevel,
      df: hasDf,
      elaYrs: areaBYrs,
      elaInProg: areaBInProg
    });
  });

  return summary;
}

function getOverviewData_(ss, meta) {
  const cached = readCacheJson_(CACHE_KEYS.OVERVIEW);
  if (Array.isArray(cached)) return cached;
  const sbacAll = getSbacData_(ss, null);
  const gradesAll = getGradesData_(ss, null);
  return buildOverviewSummary_(meta.rosterRows || [], meta.scheduleRows || [], sbacAll, gradesAll);
}

function filterMapByIds_(fullMap, allowedStudentIds) {
  if (!allowedStudentIds) return fullMap;
  const out = {};
  allowedStudentIds.forEach(id => {
    if (fullMap[id]) out[id] = fullMap[id];
  });
  return out;
}

function getSbacData_(ss, allowedStudentIds) {
  const cached = readCacheJson_(CACHE_KEYS.SBAC);
  if (cached) return filterMapByIds_(cached, allowedStudentIds);
  return readSbacMap_(ss, allowedStudentIds);
}

function getGradesData_(ss, allowedStudentIds) {
  const cached = readCacheJson_(CACHE_KEYS.GRADES);
  if (cached) return filterMapByIds_(cached, allowedStudentIds);
  return readGradesMap_(ss, allowedStudentIds);
}

function getPlacementsData_(ss, allowedStudentIds) {
  const cached = readCacheJson_(CACHE_KEYS.PLACEMENTS);
  if (cached) return filterMapByIds_(cached, allowedStudentIds);
  return readPlacementsMap_(ss, allowedStudentIds);
}

function getMetaData_(ss) {
  const cached = readCacheJson_(CACHE_KEYS.META);
  if (cached && Array.isArray(cached.rosterRows) && Array.isArray(cached.scheduleRows)) {
    return cached;
  }
  const rosterAll = readSheetRange_(ss, ['ROSTER'], true);
  return {
    rosterHeader: rosterAll.length > 0 ? rosterAll[0] : [],
    rosterRows: rosterAll.length > 1 ? rosterAll.slice(1) : [],
    scheduleRows: readSheetRows_(ss, ['CURRENT_SCHEDULE'])
  };
}

// ==========================================
// 1C. SHEET PARSERS
// ==========================================
function readSbacMap_(ss, allowedStudentIds) {
  const sbacByStudent = {};
  readSheetRows_(ss, ['SBAC']).forEach(r => {
    const id = String(r[0] || '').trim();
    if (!id || (allowedStudentIds && !allowedStudentIds.has(id))) return;
    if (!sbacByStudent[id]) sbacByStudent[id] = [];
    sbacByStudent[id].push({
      gradeTaken: String(r[1] || '').trim(),
      dateTaken: r[2] instanceof Date ? Utilities.formatDate(r[2], 'America/Los_Angeles', 'yyyy-MM-dd') : String(r[2] || '').trim(),
      scaledScore: r[3] !== '' ? Number(r[3]) : null,
      performanceLevel: String(r[4] || '').trim()
    });
  });
  return sbacByStudent;
}

function readGradesMap_(ss, allowedStudentIds) {
  const gradesByStudent = {};
  readSheetRows_(ss, ['GRADES']).forEach(r => {
    const id = String(r[0] || '').trim();
    if (!id || (allowedStudentIds && !allowedStudentIds.has(id))) return;
    if (!gradesByStudent[id]) gradesByStudent[id] = [];
    gradesByStudent[id].push({
      year: String(r[1] || '').trim(),
      term: String(r[2] || '').trim(),
      courseTitle: String(r[3] || '').trim(),
      mark: String(r[4] || '').trim(),
      semester: String(r[5] || '').trim()
    });
  });
  return gradesByStudent;
}

function readPlacementsMap_(ss, allowedStudentIds) {
  const placementByStudent = {};
  readSheetRows_(ss, ['PLACEMENT_TESTS', 'PLACEMENT TESTS']).forEach(r => {
    const id = String(r[0] || '').trim();
    if (!id || (allowedStudentIds && !allowedStudentIds.has(id))) return;
    if (!placementByStudent[id]) placementByStudent[id] = [];
    placementByStudent[id].push({
      testDate: r[1] instanceof Date ? Utilities.formatDate(r[1], 'America/Los_Angeles', 'yyyy-MM-dd') : String(r[1] || '').trim(),
      testName: String(r[2] || '').trim(),
      score: String(r[3] || '').trim(),
      recommendation: String(r[4] || '').trim()
    });
  });
  return placementByStudent;
}

function readCommentsMap_(ss, allowedStudentIds) {
  const commentsByStudent = {};
  readSheetRows_(ss, ['TEACHER COMMENTS', 'TEACHER_COMMENTS']).forEach(r => {
    const id = String(r[1] || '').trim();
    if (!id || (allowedStudentIds && !allowedStudentIds.has(id))) return;
    if (!commentsByStudent[id]) commentsByStudent[id] = [];
    commentsByStudent[id].push({
      commentId: String(r[0] || '').trim(),
      studentId: id,
      timestamp: r[2] instanceof Date ? r[2].toISOString() : String(r[2] || '').trim(),
      schoolYear: String(r[3] || '').trim(),
      teacherEmail: String(r[4] || '').trim(),
      teacherName: String(r[5] || '').trim(),
      context: String(r[6] || '').trim(),
      tags: String(r[7] || '').split(',').map(t => t.trim()).filter(Boolean),
      commentText: String(r[8] || '').trim()
    });
  });
  return commentsByStudent;
}

function buildStudentPayload_(ss, rosterRows, scheduleRows, allowedStudentIds, filterTeacherEmail, rosterOnly) {
  if (allowedStudentIds.size === 0) return [];

  const scheduleByStudent = {};
  scheduleRows.forEach(r => {
    const id = String(r[0] || '').trim();
    if (!allowedStudentIds.has(id)) return;
    const tEmail = String(r[4] || '').toLowerCase().trim();
    if (filterTeacherEmail && tEmail !== filterTeacherEmail) return;

    if (!scheduleByStudent[id]) scheduleByStudent[id] = [];
    scheduleByStudent[id].push({
      period: String(r[1] || '').trim(),
      courseTitle: String(r[2] || '').trim(),
      teacherName: String(r[3] || '').trim(),
      teacherEmail: tEmail,
      grade: String(r[5] || '').trim(),
      schoolNumber: String(r[6] || '').trim(),
      schoolName: String(r[7] || '').trim()
    });
  });

  const sbacByStudent = rosterOnly ? {} : getSbacData_(ss, allowedStudentIds);
  const gradesByStudent = rosterOnly ? {} : getGradesData_(ss, allowedStudentIds);
  const placementByStudent = rosterOnly ? {} : getPlacementsData_(ss, allowedStudentIds);
  const commentsByStudent = readCommentsMap_(ss, allowedStudentIds);

  const students = [];
  rosterRows.forEach(r => {
    const id = String(r[0] || '').trim();
    if (!id || !allowedStudentIds.has(id)) return;

    const comments = (commentsByStudent[id] || []).sort((a, b) => new Date(b.timestamp) - new Date(a.timestamp));
    students.push({
      studentId: id,
      studentName: String(r[1] || '').trim(),
      grade: String(r[2] || '').trim(),
      gender: String(r[3] || '').trim(),
      ethnicity: String(r[4] || '').trim(),
      race: String(r[5] || '').trim(),
      schoolNumber: String(r[6] || '').trim(),
      schoolName: String(r[7] || '').trim(),
      elStatus: String(r[8] || '').trim(),
      homelessFoster: String(r[9] || '').trim(),
      combinedPlan: String(r[10] || '').trim(),
      schedules: scheduleByStudent[id] || [],
      sbac: sbacByStudent[id] || [],
      grades: gradesByStudent[id] || [],
      placementTests: placementByStudent[id] || [],
      comments: comments
    });
  });

  return students;
}

// ==========================================
// 2. READ ENDPOINT (doGet)
// ==========================================
function doGet(e) {
  try {
    const idToken = e.parameter.idToken || '';
    const secretToken = e.parameter.token || '';
    const searchQuery = String(e.parameter.search || '').trim().toLowerCase();
    const impersonateEmail = String(e.parameter.impersonate || '').trim().toLowerCase();
    const part = String(e.parameter.part || '').trim().toLowerCase();
    const idsParam = String(e.parameter.ids || '').trim();

    const user = verifyRequest_(idToken, secretToken);
    const ss = SpreadsheetApp.getActiveSpreadsheet();

    if (part === 'sbac' || part === 'grades' || part === 'placements') {
      const idList = idsParam ? idsParam.split(',').map(s => s.trim()).filter(Boolean) : [];
      const allowedSet = idList.length > 0 ? new Set(idList) : null;
      let dataByStudent = {};
      if (part === 'sbac') dataByStudent = getSbacData_(ss, allowedSet);
      else if (part === 'grades') dataByStudent = getGradesData_(ss, allowedSet);
      else if (part === 'placements') dataByStudent = getPlacementsData_(ss, allowedSet);

      return jsonResponse_({
        status: 'ok',
        part: part,
        dataByStudent: dataByStudent
      });
    }

    const meta = getMetaData_(ss);
    const rosterHeader = meta.rosterHeader || [];
    const rosterRows = meta.rosterRows || [];
    const scheduleRows = meta.scheduleRows || [];
    const rosterOnly = part === 'roster';

    const adminEmails = new Set(
      rosterRows.map(r => String(r[11] || '').toLowerCase().trim()).filter(Boolean)
    );
    const districtAdminEmails = new Set(
      rosterRows.map(r => String(r[17] || '').toLowerCase().trim()).filter(Boolean)
    );
    const isDistrictAdmin = districtAdminEmails.has(user.email);
    const isAdmin = adminEmails.has(user.email) || isDistrictAdmin;

    const spedSites = [];
    for (let col = 12; col <= 16; col++) {
      const siteHeader = String(rosterHeader[col] || '').trim();
      if (!siteHeader) continue;
      const hasEmail = rosterRows.some(r => String(r[col] || '').toLowerCase().trim() === user.email);
      if (hasEmail) {
        spedSites.push(siteHeader);
      }
    }

    if (isAdmin) {
      if (idsParam) {
        const idList = idsParam.split(',').map(s => s.trim()).filter(Boolean);
        const matchedIds = new Set(idList.slice(0, 200));
        const students = buildStudentPayload_(ss, rosterRows, scheduleRows, matchedIds, null, rosterOnly);
        return jsonResponse_({
          status: 'ok',
          mode: 'search',
          user: { email: user.email, name: user.name, isAdmin: true, isDistrictAdmin: isDistrictAdmin, isSped: false, canComment: true },
          totalMatches: idList.length,
          capped: idList.length > 200,
          students: students
        });
      }

      if (searchQuery) {
        if (searchQuery.length < 2) {
          return jsonResponse_({ status: 'error', message: 'Enter at least 2 characters to search.' });
        }
        const matchedIds = new Set();
        let totalMatches = 0;

        rosterRows.forEach(r => {
          const id = String(r[0] || '').trim();
          const name = String(r[1] || '').toLowerCase();
          if (!id) return;
          if (id.toLowerCase().includes(searchQuery) || name.includes(searchQuery)) {
            totalMatches++;
            if (matchedIds.size < MAX_SEARCH_RESULTS) matchedIds.add(id);
          }
        });

        const students = buildStudentPayload_(ss, rosterRows, scheduleRows, matchedIds, null, rosterOnly);
        return jsonResponse_({
          status: 'ok',
          mode: 'search',
          user: { email: user.email, name: user.name, isAdmin: true, isDistrictAdmin: isDistrictAdmin, isSped: false, canComment: true },
          query: searchQuery,
          totalMatches: totalMatches,
          capped: totalMatches > MAX_SEARCH_RESULTS,
          students: students
        });
      }

      if (impersonateEmail) {
        const teacherStudentIds = new Set();
        scheduleRows.forEach(r => {
          const id = String(r[0] || '').trim();
          const tEmail = String(r[4] || '').toLowerCase().trim();
          if (id && tEmail === impersonateEmail) teacherStudentIds.add(id);
        });

        const students = buildStudentPayload_(ss, rosterRows, scheduleRows, teacherStudentIds, impersonateEmail, rosterOnly);
        return jsonResponse_({
          status: 'ok',
          mode: 'impersonate',
          user: { email: user.email, name: user.name, isAdmin: true, isDistrictAdmin: isDistrictAdmin, isSped: false, canComment: true },
          impersonating: impersonateEmail,
          students: students
        });
      }

      const schoolMap = {};
      const teacherMap = {};

      scheduleRows.forEach(r => {
        const tName = String(r[3] || '').trim();
        const tEmail = String(r[4] || '').toLowerCase().trim();
        const sNum = String(r[6] || '').trim();
        const sName = String(r[7] || '').trim();
        if (sName) schoolMap[sName] = sNum;
        if (tEmail) {
          const key = `${tEmail}|${sName}`;
          if (!teacherMap[key]) {
            teacherMap[key] = { teacherName: tName || tEmail, teacherEmail: tEmail, schoolNumber: sNum, schoolName: sName };
          }
        }
      });

      const schools = Object.keys(schoolMap).sort();
      const teachers = Object.values(teacherMap).sort((a, b) => a.teacherName.localeCompare(b.teacherName));
      const overview = isDistrictAdmin ? getOverviewData_(ss, meta) : null;

      return jsonResponse_({
        status: 'ok',
        mode: 'directory',
        user: { email: user.email, name: user.name, isAdmin: true, isDistrictAdmin: isDistrictAdmin, isSped: false, canComment: true },
        directory: { schools: schools, teachers: teachers },
        overview: overview,
        students: []
      });
    }

    const teacherStudentIds = new Set();
    scheduleRows.forEach(r => {
      const id = String(r[0] || '').trim();
      const tEmail = String(r[4] || '').toLowerCase().trim();
      if (id && tEmail === user.email) teacherStudentIds.add(id);
    });

    if (teacherStudentIds.size > 0) {
      const students = buildStudentPayload_(ss, rosterRows, scheduleRows, teacherStudentIds, user.email, rosterOnly);
      return jsonResponse_({
        status: 'ok',
        mode: 'teacher',
        user: { email: user.email, name: user.name, isAdmin: false, isSped: false, canComment: true },
        students: students
      });
    }

    if (spedSites.length > 0) {
      const allowedSiteSet = new Set(spedSites.map(s => s.toLowerCase().trim()));

      if (searchQuery) {
        if (searchQuery.length < 2) {
          return jsonResponse_({ status: 'error', message: 'Enter at least 2 characters to search.' });
        }
        const matchedIds = new Set();
        let totalMatches = 0;

        rosterRows.forEach(r => {
          const id = String(r[0] || '').trim();
          const name = String(r[1] || '').toLowerCase();
          const school = String(r[7] || '').toLowerCase().trim();
          if (!id || !allowedSiteSet.has(school)) return;
          if (id.toLowerCase().includes(searchQuery) || name.includes(searchQuery)) {
            totalMatches++;
            if (matchedIds.size < MAX_SEARCH_RESULTS) matchedIds.add(id);
          }
        });

        const students = buildStudentPayload_(ss, rosterRows, scheduleRows, matchedIds, null, rosterOnly);
        return jsonResponse_({
          status: 'ok',
          mode: 'search',
          user: {
            email: user.email,
            name: user.name,
            isAdmin: false,
            isSped: true,
            spedSites: spedSites,
            canComment: false
          },
          query: searchQuery,
          totalMatches: totalMatches,
          capped: totalMatches > MAX_SEARCH_RESULTS,
          students: students
        });
      }

      return jsonResponse_({
        status: 'ok',
        mode: 'sped',
        user: {
          email: user.email,
          name: user.name,
          isAdmin: false,
          isSped: true,
          spedSites: spedSites,
          canComment: false
        },
        students: []
      });
    }

    return jsonResponse_({
      status: 'error',
      code: 403,
      message: 'Access denied. No ELA roster or SPED access found for ' + user.email
    });

  } catch (err) {
    return jsonResponse_({ status: 'error', message: err.message });
  }
}

// ==========================================
// 3. WRITE ENDPOINT (doPost - Create / Update / Delete Comment)
// ==========================================
function doPost(e) {
  const lock = LockService.getScriptLock();
  try {
    const body = JSON.parse(e.postData.contents);
    const user = verifyRequest_(body.idToken, body.token);
    const action = String(body.action || 'create').trim().toLowerCase();

    const ss = SpreadsheetApp.getActiveSpreadsheet();
    const meta = getMetaData_(ss);
    const rosterRows = meta.rosterRows || [];
    const isAdmin = rosterRows.some(r =>
      String(r[11] || '').toLowerCase().trim() === user.email ||
      String(r[17] || '').toLowerCase().trim() === user.email
    );

    if (action === 'update' || action === 'delete') {
      const targetCommentId = String(body.commentId || '').trim();
      if (!targetCommentId) {
        throw new Error('400: commentId is required.');
      }

      lock.waitLock(10000);
      const commentSheet = ss.getSheetByName('TEACHER COMMENTS') || ss.getSheetByName('TEACHER_COMMENTS');
      if (!commentSheet) {
        throw new Error('TEACHER COMMENTS sheet not found.');
      }
      const rows = commentSheet.getDataRange().getValues();
      let foundRowIdx = -1;
      for (let i = 1; i < rows.length; i++) {
        if (String(rows[i][0] || '').trim() === targetCommentId) {
          foundRowIdx = i;
          break;
        }
      }
      if (foundRowIdx === -1) {
        return jsonResponse_({ status: 'error', message: 'Comment not found.' });
      }

      const row = rows[foundRowIdx];
      const rowEmail = String(row[4] || '').toLowerCase().trim();
      if (!isAdmin && rowEmail !== user.email) {
        return jsonResponse_({ status: 'error', code: 403, message: 'You can only modify your own comments.' });
      }

      if (action === 'delete') {
        commentSheet.deleteRow(foundRowIdx + 1);
        return jsonResponse_({
          status: 'ok',
          deletedCommentId: targetCommentId
        });
      }

      const newCommentText = String(body.commentText || '').trim();
      if (!newCommentText) {
        throw new Error('400: commentText is required.');
      }
      const newTags = Array.isArray(body.tags) ? body.tags.join(', ') : String(body.tags || '').trim();

      commentSheet.getRange(foundRowIdx + 1, 8).setValue(newTags);
      commentSheet.getRange(foundRowIdx + 1, 9).setValue(newCommentText);

      return jsonResponse_({
        status: 'ok',
        comment: {
          commentId: targetCommentId,
          studentId: String(row[1] || '').trim(),
          timestamp: row[2] instanceof Date ? row[2].toISOString() : String(row[2] || '').trim(),
          schoolYear: String(row[3] || '').trim(),
          teacherEmail: rowEmail,
          teacherName: String(row[5] || '').trim(),
          context: String(row[6] || '').trim(),
          tags: newTags ? newTags.split(',').map(t => t.trim()).filter(Boolean) : [],
          commentText: newCommentText
        }
      });
    }

    const studentId = String(body.studentId || '').trim();
    const commentText = String(body.commentText || '').trim();
    const tags = Array.isArray(body.tags) ? body.tags.join(', ') : String(body.tags || '').trim();
    const context = String(body.context || '').trim();

    if (!studentId || !commentText) {
      throw new Error('400: studentId and commentText are required.');
    }

    let isAssignedTeacher = false;
    if (!isAdmin) {
      const scheduleRows = meta.scheduleRows || [];
      isAssignedTeacher = scheduleRows.some(
        r => String(r[0] || '').trim() === studentId && String(r[4] || '').toLowerCase().trim() === user.email
      );
    }

    if (!isAdmin && !isAssignedTeacher) {
      return jsonResponse_({ status: 'error', code: 403, message: 'Unauthorized to comment on this student.' });
    }

    lock.waitLock(10000);
    const commentSheet = ss.getSheetByName('TEACHER COMMENTS') || ss.getSheetByName('TEACHER_COMMENTS');
    const commentId = Utilities.getUuid();
    const timestamp = new Date().toISOString();
    const schoolYear = getCurrentSchoolYear_();

    commentSheet.appendRow([
      commentId,
      studentId,
      timestamp,
      schoolYear,
      user.email,
      user.name,
      context,
      tags,
      commentText
    ]);

    return jsonResponse_({
      status: 'ok',
      comment: {
        commentId: commentId,
        studentId: studentId,
        timestamp: timestamp,
        schoolYear: schoolYear,
        teacherEmail: user.email,
        teacherName: user.name,
        context: context,
        tags: tags ? tags.split(',').map(t => t.trim()).filter(Boolean) : [],
        commentText: commentText
      }
    });

  } catch (err) {
    return jsonResponse_({ status: 'error', message: err.message });
  } finally {
    if (lock.hasLock()) lock.releaseLock();
  }
}
