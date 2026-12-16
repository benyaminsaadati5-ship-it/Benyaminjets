/**
 * AIR DOMINANCE - Client-side auth (static/GitHub Pages compatible)
 * Stores accounts in localStorage. Passwords are hashed with PBKDF2 (Web Crypto), never plain text.
 * NOTE: This is a static-site demo auth system (no backend). Data is stored per browser/device.
 */
(function () {
  'use strict';

  const USERS_KEY = 'ad_users_v1';
  const SESSION_KEY = 'ad_session_v1';

  function nowISO() { return new Date().toISOString(); }

  function loadUsers() {
    try { return JSON.parse(localStorage.getItem(USERS_KEY) || '[]'); }
    catch (e) { return []; }
  }
  function saveUsers(users) {
    localStorage.setItem(USERS_KEY, JSON.stringify(users));
  }
  function getSession() {
    try { return JSON.parse(localStorage.getItem(SESSION_KEY) || 'null'); }
    catch (e) { return null; }
  }
  function setSession(session) {
    localStorage.setItem(SESSION_KEY, JSON.stringify(session));
  }
  function clearSession() {
    localStorage.removeItem(SESSION_KEY);
  }

  function normalizeEmail(email) { return String(email || '').trim().toLowerCase(); }
  function normalizeUsername(username) { return String(username || '').trim(); }
  function usernameKey(username) { return normalizeUsername(username).toLowerCase(); }
  function isValidEmail(email) { return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(email || '').trim()); }

  function bufToBase64(buf) {
    const bytes = new Uint8Array(buf);
    let binary = '';
    for (let i = 0; i < bytes.length; i++) binary += String.fromCharCode(bytes[i]);
    return btoa(binary);
  }
  function base64ToBuf(base64) {
    const binary = atob(base64);
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
    return bytes.buffer;
  }
  function randomSalt(len) {
    const bytes = new Uint8Array(len || 16);
    crypto.getRandomValues(bytes);
    return bufToBase64(bytes.buffer);
  }

  async function hashPassword(password, saltBase64) {
    const enc = new TextEncoder();
    const keyMaterial = await crypto.subtle.importKey('raw', enc.encode(password), { name: 'PBKDF2' }, false, ['deriveBits']);
    const bits = await crypto.subtle.deriveBits({ name: 'PBKDF2', salt: base64ToBuf(saltBase64), iterations: 120000, hash: 'SHA-256' }, keyMaterial, 256);
    return bufToBase64(bits);
  }

  function uid() {
    if (crypto.randomUUID) return crypto.randomUUID();
    return 'u_' + Math.random().toString(36).slice(2) + Date.now().toString(36);
  }

  function sanitizeUser(user) {
    if (!user) return null;
    return { id: user.id, username: user.username, email: user.email, avatar: user.avatar || '', createdAt: user.createdAt, updatedAt: user.updatedAt || user.createdAt };
  }

  function findUserByEmail(users, email) {
    const e = normalizeEmail(email);
    return users.find(u => normalizeEmail(u.email) === e) || null;
  }
  function findUserByUsername(users, username) {
    const n = usernameKey(username);
    return users.find(u => usernameKey(u.username) === n) || null;
  }
  function findUserById(users, id) { return users.find(u => u.id === id) || null; }

  async function register({ username, email, password }) {
    username = normalizeUsername(username);
    email = normalizeEmail(email);
    password = String(password || '');
    if (username.length < 3) throw new Error('Username must be at least 3 characters.');
    if (username.length > 24) throw new Error('Username must be 24 characters or less.');
    if (!/^[A-Za-z0-9_\- ]+$/.test(username)) throw new Error('Username can use letters, numbers, spaces, _ and -.');
    if (!isValidEmail(email)) throw new Error('Please enter a valid email address.');
    if (password.length < 8) throw new Error('Password must be at least 8 characters.');

    const users = loadUsers();
    if (findUserByEmail(users, email)) throw new Error('This email is already registered.');
    if (findUserByUsername(users, username)) throw new Error('This username is already taken.');

    const salt = randomSalt(16);
    const passwordHash = await hashPassword(password, salt);
    const user = { id: uid(), username, email, salt, passwordHash, avatar: '', createdAt: nowISO(), updatedAt: nowISO() };
    users.push(user);
    saveUsers(users);
    setSession({ userId: user.id, createdAt: nowISO() });
    return sanitizeUser(user);
  }

  async function login({ email, password }) {
    email = normalizeEmail(email);
    password = String(password || '');
    if (!isValidEmail(email)) throw new Error('Please enter a valid email address.');
    if (!password) throw new Error('Please enter your password.');
    const users = loadUsers();
    const user = findUserByEmail(users, email);
    if (!user) throw new Error('No account found with this email.');
    const hash = await hashPassword(password, user.salt);
    if (hash !== user.passwordHash) throw new Error('Incorrect password.');
    setSession({ userId: user.id, createdAt: nowISO() });
    return sanitizeUser(user);
  }

  function logout() { clearSession(); }

  function getCurrentUser() {
    const session = getSession();
    if (!session || !session.userId) return null;
    const users = loadUsers();
    const user = findUserById(users, session.userId);
    if (!user) { clearSession(); return null; }
    return sanitizeUser(user);
  }

  function requireAuth(redirectTo) {
    const user = getCurrentUser();
    if (!user) {
      const target = redirectTo || (window.location.pathname.split('/').pop() || 'index.html');
      window.location.href = 'login.html?next=' + encodeURIComponent(target);
      return null;
    }
    return user;
  }

  function redirectIfLoggedIn(target) {
    if (getCurrentUser()) { window.location.href = target || 'profile.html'; return true; }
    return false;
  }

  async function updateProfile({ username, email, avatar }) {
    const session = getSession();
    if (!session || !session.userId) throw new Error('You are not logged in.');
    const users = loadUsers();
    const user = findUserById(users, session.userId);
    if (!user) { clearSession(); throw new Error('Session expired. Please log in again.'); }

    username = normalizeUsername(username);
    email = normalizeEmail(email);
    if (username.length < 3) throw new Error('Username must be at least 3 characters.');
    if (username.length > 24) throw new Error('Username must be 24 characters or less.');
    if (!/^[A-Za-z0-9_\- ]+$/.test(username)) throw new Error('Username can use letters, numbers, spaces, _ and -.');
    if (!isValidEmail(email)) throw new Error('Please enter a valid email address.');

    const otherEmail = findUserByEmail(users, email);
    if (otherEmail && otherEmail.id !== user.id) throw new Error('This email is already used by another account.');
    const otherUsername = findUserByUsername(users, username);
    if (otherUsername && otherUsername.id !== user.id) throw new Error('This username is already taken.');

    user.username = username;
    user.email = email;
    if (typeof avatar === 'string') user.avatar = avatar;
    user.updatedAt = nowISO();
    saveUsers(users);
    return sanitizeUser(user);
  }

  async function changePassword({ currentPassword, newPassword }) {
    const session = getSession();
    if (!session || !session.userId) throw new Error('You are not logged in.');
    const users = loadUsers();
    const user = findUserById(users, session.userId);
    if (!user) { clearSession(); throw new Error('Session expired. Please log in again.'); }
    currentPassword = String(currentPassword || '');
    newPassword = String(newPassword || '');
    const currentHash = await hashPassword(currentPassword, user.salt);
    if (currentHash !== user.passwordHash) throw new Error('Current password is incorrect.');
    if (newPassword.length < 8) throw new Error('New password must be at least 8 characters.');
    if (newPassword === currentPassword) throw new Error('New password must be different from the current password.');
    const newSalt = randomSalt(16);
    user.salt = newSalt;
    user.passwordHash = await hashPassword(newPassword, newSalt);
    user.updatedAt = nowISO();
    saveUsers(users);
    return true;
  }

  function formatJoinDate(iso) {
    try { const d = new Date(iso); if (isNaN(d.getTime())) return '?'; return d.toLocaleDateString(undefined, { year: 'numeric', month: 'long', day: 'numeric' }); }
    catch (e) { return '?'; }
  }
  function escapeHTML(str) {
    return String(str || '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;');
  }
  function getInitials(name) {
    const parts = String(name || '').trim().split(/\s+/).filter(Boolean);
    if (!parts.length) return 'U';
    if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
    return (parts[0][0] + parts[1][0]).toUpperCase();
  }

  function initAuthUI() {
    const area = document.getElementById('auth-actions');
    if (!area) return;
    const user = getCurrentUser();
    const inSubfolder = window.location.pathname.replace(/\\/g, '/').indexOf('/fighters/') !== -1;
    const prefix = inSubfolder ? '../' : '';
    if (user) {
      const avatar = user.avatar
        ? '<img class="auth-avatar-img" src="' + escapeHTML(user.avatar) + '" alt="">'
        : '<span class="auth-avatar-initials">' + escapeHTML(getInitials(user.username)) + '</span>';
      area.innerHTML =
        '<a class="auth-user-chip" href="' + prefix + 'profile.html" aria-label="Open profile">' +
          '<span class="auth-avatar">' + avatar + '</span>' +
          '<span class="auth-user-name">' + escapeHTML(user.username) + '</span>' +
        '</a>' +
        '<button type="button" class="auth-logout-btn" id="auth-logout-btn">Log out</button>';
      const btn = document.getElementById('auth-logout-btn');
      if (btn) btn.addEventListener('click', function () { logout(); window.location.href = prefix + 'index.html'; });
    } else {
      area.innerHTML =
        '<a class="auth-link" href="' + prefix + 'login.html">Log in</a>' +
        '<a class="auth-link auth-link-primary" href="' + prefix + 'signup.html">Sign up</a>';
    }
  }

  window.ADAuth = { register, login, logout, getCurrentUser, requireAuth, redirectIfLoggedIn, updateProfile, changePassword, formatJoinDate, escapeHTML, getInitials, initAuthUI };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', initAuthUI); else initAuthUI();
})();
