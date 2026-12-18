// Supabase's email flow returns the recovery session in a fragment.
// Keep it in this page's memory only, separate from the player and its session.
(() => {
  'use strict';
  const byId = id => document.getElementById(id);
  const config = window.OPENWAVE_CLOUD;
  const requestForm = byId('request');
  const changeForm = byId('change');
  const originalIntro = byId('intro').textContent;
  let access = '';
  let accountId = '';

  function notify(message = '', error = false) {
    byId('notice').classList.toggle('error', error);
    byId('notice').textContent = message;
  }

  function clearRecovery() {
    access = '';
    accountId = '';
    changeForm.reset();
    changeForm.hidden = true;
  }

  function requestLink(message = '') {
    clearRecovery();
    byId('title').textContent = 'Reset your password';
    byId('intro').textContent = originalIntro;
    requestForm.hidden = false;
    notify(message, Boolean(message));
  }

  function readLink() {
    const params = new URLSearchParams(location.hash.slice(1));
    const query = new URLSearchParams(location.search);
    const linked = Boolean(location.hash || location.search);
    if (linked) history.replaceState(null, '', location.pathname);
    if (params.has('error') || params.has('error_code') || query.has('error') ||
        query.has('error_code') || query.has('code')) return 'invalid';
    if (params.get('type') === 'recovery' && params.get('access_token')) {
      access = params.get('access_token');
      return 'verify';
    }
    return params.has('access_token') || params.has('type') ? 'invalid' : 'request';
  }

  async function auth(path, method, body, token) {
    const headers = {apikey:config.anonKey};
    if (token) headers.Authorization = 'Bearer ' + token;
    if (body) headers['Content-Type'] = 'application/json';
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 15000);
    try {
      const response = await fetch(config.url + '/auth/v1/' + path, {
        method, headers, body:body ? JSON.stringify(body) : undefined,
        cache:'no-store', credentials:'omit', referrerPolicy:'no-referrer',
        redirect:'error', signal:controller.signal
      });
      const result = await response.json().catch(() => ({}));
      if (!response.ok) throw {status:response.status, code:result.error_code || result.code};
      return result;
    } finally {
      clearTimeout(timer);
    }
  }

  const expired = 'This link is invalid, expired or already used. Request a fresh email and open its link once.';
  const limited = 'Too many requests. Wait before trying again. A new email may take up to an hour to request.';

  requestForm.addEventListener('submit', async event => {
    event.preventDefault();
    const email = byId('email').value.trim();
    const send = byId('send');
    if (!email || requestForm.hidden || send.disabled) return;
    send.disabled = true;
    notify('Requesting your link…');
    try {
      const target = new URL('./reset-password.html', location.href).href;
      await auth('recover?redirect_to=' + encodeURIComponent(target), 'POST', {email});
      requestForm.reset();
      requestForm.hidden = true;
      byId('title').textContent = 'Check your email';
      byId('intro').textContent = 'If the account is eligible, you’ll receive a reset link. Open the newest email and use the link once. Check your spam folder too.';
      notify();
    } catch (error) {
      notify(error.status === 429 ? limited : 'Could not request a link. Check your connection and try again later.', true);
    } finally {
      send.disabled = false;
    }
  });

  changeForm.addEventListener('submit', async event => {
    event.preventDefault();
    const save = byId('save');
    if (!access || !accountId || changeForm.hidden || save.disabled) return;
    const password = byId('password').value;
    if (!password || password !== byId('confirm').value) {
      notify('Enter the same new password in both fields.', true);
      byId('confirm').focus();
      return;
    }
    save.disabled = true;
    notify('Saving your new password…');
    try {
      const user = await auth('user', 'PUT', {password}, access);
      if (user.id !== accountId) throw new Error('Account not confirmed');
      const session = access;
      const updatedId = accountId;
      clearRecovery();
      // Discard only a stale session for this same user. Never touch favourites.
      try {
        const key = 'openwave_admin_session';
        if (JSON.parse(localStorage.getItem(key))?.user?.id === updatedId) localStorage.removeItem(key);
      } catch {}
      byId('title').textContent = 'Password updated';
      byId('intro').textContent = 'Return to OpenWave TV and choose Admin sign in. Use your email and new password.';
      byId('back').textContent = 'Return to OpenWave TV';
      notify();
      byId('back').focus();
      // Supabase may already have invalidated this temporary session.
      void auth('logout?scope=local', 'POST', null, session).catch(() => {});
    } catch (error) {
      if (error.status === 401 || error.status === 403 || error.code === 'session_not_found') {
        requestLink(expired);
      } else if (error.code === 'weak_password' || error.code === 'same_password') {
        notify(error.code === 'same_password' ? 'Choose a password different from your current one.' :
          'Choose a stronger password with more characters, letters, numbers and symbols.', true);
      } else {
        notify(error.status === 429 ? 'Please wait a minute before trying again.' :
          'Could not confirm the change. Check your connection and try signing in before requesting another link.', true);
      }
    } finally {
      save.disabled = false;
    }
  });

  async function start() {
    let mode;
    try {
      mode = readLink();
    } catch {
      notify('Please reopen the link in a regular browser tab.', true);
      return;
    }
    if (!config?.url?.startsWith('https://') || !config.anonKey || window.top !== window.self) {
      clearRecovery();
      notify('Open the link directly on the OpenWave TV site to continue.', true);
      return;
    }
    if (mode !== 'verify') return requestLink(mode === 'invalid' ? expired : '');
    byId('intro').textContent = 'Checking your link…';
    try {
      const user = await auth('user', 'GET', null, access);
      if (!user.id || !user.email || !access) return requestLink(expired);
      accountId = user.id;
      byId('title').textContent = 'Choose a new password';
      byId('intro').textContent = 'Change the OpenWave TV password for ' + user.email + '. Continue only if this is your account.';
      changeForm.hidden = false;
    } catch (error) {
      requestLink(error.status === 401 || error.status === 403 ? expired :
        'Could not verify this link. Check your connection before requesting a new one.');
    }
  }

  window.addEventListener('pagehide', clearRecovery);
  window.addEventListener('pageshow', event => {
    if (event.persisted) requestLink();
  });
  void start();
})();
