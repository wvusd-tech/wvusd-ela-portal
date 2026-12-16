// src/services/api.js
import { APPS_SCRIPT_URL, APP_SECRET_TOKEN } from '../config.js';

function assertConfigured() {
  if (!APPS_SCRIPT_URL || !APPS_SCRIPT_URL.startsWith('http')) {
    throw new Error('VITE_APPS_SCRIPT_URL is not configured.');
  }
  if (!APP_SECRET_TOKEN) {
    throw new Error('VITE_APP_SECRET_TOKEN is not configured.');
  }
}

function makeForbiddenError(message) {
  const err = new Error(message || 'Access Denied: Unauthorized account.');
  err.status = 'Forbidden';
  err.isForbidden = true;
  return err;
}

async function fetchJsonWithTimeout(url, timeoutMs = 120000) {
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), timeoutMs);

  let response;
  try {
    response = await fetch(url, {
      method: 'GET',
      redirect: 'follow',
      signal: controller.signal
    });
  } catch (err) {
    if (err?.name === 'AbortError') {
      throw new Error('Request timed out. Please try again.');
    }
    throw err;
  } finally {
    clearTimeout(timeoutId);
  }

  if (response.status === 401 || response.status === 403) {
    throw makeForbiddenError(`Access Denied (HTTP ${response.status}).`);
  }

  if (!response.ok) {
    throw new Error(`Server returned HTTP ${response.status}`);
  }

  const data = await response.json();

  const msgLower = String(data?.message || data?.error || '').toLowerCase();
  if (
    !data ||
    data.status === 'Forbidden' ||
    data.status === 403 ||
    data.code === 403 ||
    data.success === false ||
    msgLower.includes('401:') ||
    msgLower.includes('403:') ||
    msgLower.includes('unauthorized') ||
    msgLower.includes('access denied')
  ) {
    throw makeForbiddenError(data?.message || data?.error || 'Access Denied: Unauthorized request.');
  }

  if (data.status !== 'ok') {
    throw new Error(data.message || data.error || 'Failed to load ELA portal data.');
  }

  return data;
}

export async function fetchElaPortalData(
  idToken,
  { fallbackName = '', search = '', impersonate = '', part = '', ids = [] } = {}
) {
  assertConfigured();

  if (typeof idToken !== 'string' || idToken.trim().length <= 40 || idToken.includes('@')) {
    throw makeForbiddenError('Valid Google Sign-In idToken is required.');
  }

  let url = `${APPS_SCRIPT_URL}?idToken=${encodeURIComponent(idToken.trim())}&token=${encodeURIComponent(APP_SECRET_TOKEN)}`;
  if (search && search.trim()) url += `&search=${encodeURIComponent(search.trim())}`;
  if (impersonate && impersonate.trim()) url += `&impersonate=${encodeURIComponent(impersonate.trim())}`;
  if (part && part.trim()) url += `&part=${encodeURIComponent(part.trim())}`;
  if (Array.isArray(ids) && ids.length > 0) url += `&ids=${encodeURIComponent(ids.join(','))}`;

  const data = await fetchJsonWithTimeout(url, 120000);

  const user = {
    email: data.user?.email || '',
    name: data.user?.name || fallbackName || (data.user?.email ? data.user.email.split('@')[0] : 'Staff'),
    isAdmin: Boolean(data.user?.isAdmin),
    isDistrictAdmin: Boolean(data.user?.isDistrictAdmin),
    isSped: Boolean(data.user?.isSped),
    spedSites: Array.isArray(data.user?.spedSites) ? data.user.spedSites : [],
    canComment: data.user?.canComment !== undefined ? Boolean(data.user.canComment) : !data.user?.isSped
  };

  const fallbackMode = impersonate && impersonate.trim()
    ? 'impersonate'
    : (search && search.trim()) || (Array.isArray(ids) && ids.length > 0)
      ? 'search'
      : user.isAdmin
        ? 'directory'
        : user.isSped
          ? 'sped'
          : 'teacher';

  return {
    user,
    mode: data.mode || fallbackMode,
    students: Array.isArray(data.students) ? data.students : [],
    directory: data.directory || null,
    overview: Array.isArray(data.overview) ? data.overview : null,
    totalMatches: typeof data.totalMatches === 'number' ? data.totalMatches : null,
    capped: Boolean(data.capped),
    impersonating: data.impersonating || null
  };
}

export async function fetchHistoryPart(idToken, part, studentIds = []) {
  assertConfigured();
  if (!idToken || !part || !Array.isArray(studentIds) || studentIds.length === 0) {
    return {};
  }
  const url = `${APPS_SCRIPT_URL}?idToken=${encodeURIComponent(idToken.trim())}&token=${encodeURIComponent(APP_SECRET_TOKEN)}&part=${encodeURIComponent(part)}&ids=${encodeURIComponent(studentIds.join(','))}`;
  const data = await fetchJsonWithTimeout(url, 120000);
  return data.dataByStudent || {};
}

export async function postTeacherComment(idToken, { studentId, context, tags, commentText }) {
  assertConfigured();

  if (typeof idToken !== 'string' || idToken.trim().length <= 40) {
    throw makeForbiddenError('Valid Google Sign-In session is required to post comments.');
  }

  const response = await fetch(APPS_SCRIPT_URL, {
    method: 'POST',
    redirect: 'follow',
    headers: {
      'Content-Type': 'text/plain;charset=utf-8'
    },
    body: JSON.stringify({
      idToken: idToken.trim(),
      token: APP_SECRET_TOKEN,
      studentId,
      context,
      tags,
      commentText
    })
  });

  if (response.status === 401 || response.status === 403) {
    throw makeForbiddenError(`Access Denied (HTTP ${response.status}).`);
  }

  if (!response.ok) {
    throw new Error(`Server returned HTTP ${response.status}`);
  }

  const data = await response.json();

  if (!data || data.status === 'Forbidden' || data.status === 403 || data.code === 403) {
    throw makeForbiddenError(data?.message || data?.error || 'Access Denied: Unauthorized request.');
  }

  if (data.status !== 'ok' || !data.comment) {
    throw new Error(data.message || data.error || 'Failed to save teacher comment.');
  }

  return data.comment;
}

async function sendCommentPost(payload) {
  assertConfigured();
  const response = await fetch(APPS_SCRIPT_URL, {
    method: 'POST',
    redirect: 'follow',
    headers: {
      'Content-Type': 'text/plain;charset=utf-8'
    },
    body: JSON.stringify(payload)
  });

  if (response.status === 401 || response.status === 403) {
    throw makeForbiddenError(`Access Denied (HTTP ${response.status}).`);
  }

  if (!response.ok) {
    throw new Error(`Server returned HTTP ${response.status}`);
  }

  const data = await response.json();

  if (!data || data.status === 'Forbidden' || data.status === 403 || data.code === 403) {
    throw makeForbiddenError(data?.message || data?.error || 'Access Denied: Unauthorized request.');
  }

  if (data.status !== 'ok') {
    throw new Error(data.message || data.error || 'Comment request failed.');
  }

  return data;
}

export async function updateTeacherComment(idToken, { commentId, tags, commentText }) {
  if (typeof idToken !== 'string' || idToken.trim().length <= 40) {
    throw makeForbiddenError('Valid Google Sign-In session is required to edit comments.');
  }
  const data = await sendCommentPost({
    action: 'update',
    idToken: idToken.trim(),
    token: APP_SECRET_TOKEN,
    commentId,
    tags,
    commentText
  });
  if (!data.comment) throw new Error('Failed to update teacher comment.');
  return data.comment;
}

export async function deleteTeacherComment(idToken, { commentId }) {
  if (typeof idToken !== 'string' || idToken.trim().length <= 40) {
    throw makeForbiddenError('Valid Google Sign-In session is required to delete comments.');
  }
  const data = await sendCommentPost({
    action: 'delete',
    idToken: idToken.trim(),
    token: APP_SECRET_TOKEN,
    commentId
  });
  return data.deletedCommentId || commentId;
}
