// src/utils/authStorage.js
import { jwtDecode } from 'jwt-decode';
import { isValidWvusdEmail } from '../config.js';

export const STORAGE_KEYS = {
  USER: 'wvusd_ela_user',
  CREDENTIAL: 'wvusd_ela_credential',
};

export function saveUserSession(user, rawCredential = null) {
  if (!user || !user.email) return;
  try {
    sessionStorage.setItem(STORAGE_KEYS.USER, JSON.stringify(user));
  } catch (err) {
    console.warn('Unable to persist user to sessionStorage:', err);
  }
  if (rawCredential) {
    try {
      sessionStorage.setItem(STORAGE_KEYS.CREDENTIAL, rawCredential);
    } catch (err) {
      console.warn('Unable to persist raw credential to sessionStorage:', err);
    }
  }
}

export function clearUserSession() {
  try {
    sessionStorage.removeItem(STORAGE_KEYS.USER);
    sessionStorage.removeItem(STORAGE_KEYS.CREDENTIAL);
  } catch (err) {
    console.warn('Error clearing storage:', err);
  }
}

export function getStoredSession() {
  const checkUserJson = (jsonStr) => {
    if (!jsonStr) return null;
    try {
      const parsed = JSON.parse(jsonStr);
      if (parsed && parsed.email && isValidWvusdEmail(parsed.email)) {
        return {
          user: parsed,
          email: parsed.email.toLowerCase().trim(),
          name: parsed.name || parsed.email.split('@')[0],
          source: 'sessionStorage'
        };
      }
    } catch {
      return null;
    }
    return null;
  };

  const checkCredentialToken = (token) => {
    if (!token) return null;
    try {
      const decoded = jwtDecode(token);
      if (!decoded || !decoded.email) return null;
      if (decoded.exp && (decoded.exp * 1000) <= Date.now()) return null;
      const email = decoded.email.toLowerCase().trim();
      if (!isValidWvusdEmail(email)) return null;
      return {
        email,
        name: decoded.name || email.split('@')[0],
        credential: token,
        source: 'sessionStorage_credential'
      };
    } catch {
      return null;
    }
  };

  try {
    const credSession = checkCredentialToken(sessionStorage.getItem(STORAGE_KEYS.CREDENTIAL));
    if (credSession) {
      const sessionUser = checkUserJson(sessionStorage.getItem(STORAGE_KEYS.USER));
      return {
        ...credSession,
        user: sessionUser ? sessionUser.user : null
      };
    }
  } catch (err) {
    console.warn('Error reading sessionStorage credential:', err);
  }

  return null;
}
