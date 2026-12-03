'use strict';
const $ = id => document.getElementById(id);
if ($('theme')) $('theme').onclick = () => window.SafeTapTheme?.toggle();
let access = null, session = null, camera = null;
let checking = false, managing = false, busy = false, last = '', lastAt = 0;
let generation = 0, confirmed = false, nfcController = null;
let queue = [], pack = null, totals = null, audioContext = null;
let countsTask = null, countsRequested = false, storageError = '', accessError = '', shellReady = false;
let captureTask = Promise.resolve();
const device = globalThis.SafeTapDevice;
const QUEUE_KEY = 'emergency-queue', PACK_KEY = 'emergency-pack';
const MAX_LEASE = 12 * 60 * 60 * 1000;
function validPack(value) {
  const prepared = Date.parse(value?.preparedAt), expires = Date.parse(value?.expiresAt);
  return Boolean(value?.userId && Number.isFinite(prepared) && Number.isFinite(expires) &&
    prepared <= Date.now() + 60000 && expires > Date.now() && expires - prepared > 0 &&
    expires - prepared <= MAX_LEASE && Array.isArray(value.students));
}
function canCapture() {
  return !storageError && validPack(pack) && access?.userId === pack.userId &&
    Boolean(access?.event && pack.event?.id === access.event.id);
}
async function updateQueue(change) {
  queue = await device.update(QUEUE_KEY, rows => change(rows || []));
  return queue;
}
function savePending() {
  const rejected = queue.filter(row => row.error).length;
  $('pending').textContent = queue.length ? `${queue.length} saved on this device, awaiting upload${rejected ? ` · ${rejected} need attention` : ''}${queue.some(row => row.owner !== access?.userId) ? ' · reconnect with the original registered account to upload its records' : ''}.` : '';
  $('retry').hidden = !queue.length;
  $('clear-pending').hidden = !queue.length;
  $('retry').disabled = busy;
}
const storageReady = (async () => {
  try {
    if (!device) throw Error('Device storage is unavailable.');
    await updateQueue(rows => rows);
    pack = await device.get(PACK_KEY);
    if (validPack(pack)) access = pack;
    const legacyText = window.sessionStorage?.getItem('scanner-pending');
    if (legacyText) {
      const legacy = JSON.parse(legacyText);
      if (legacy) {
        if (!legacy.owner || !legacy.body?.submissionId || !legacy.body.eventId) throw Error('Legacy pending arrival needs administrator reconciliation.');
        await updateQueue(rows => rows.some(row => row.body?.submissionId === legacy.body.submissionId) ? rows : [...rows, legacy]);
      }
      // Remove the old copy only after the durable transaction has committed.
      window.sessionStorage.removeItem('scanner-pending');
    }
  } catch (error) { storageError = error.message || 'Device storage is unavailable.'; }
  savePending();
})();
async function disableAccess() {
  confirmed = false; access = null; pack = null;
  try { await device.set(PACK_KEY, null); } catch (error) { storageError = error.message; }
  await stop();
}
async function credentialHash(method, credential) {
  const normalized = method === 'nfc' ? String(credential).replace(/[:\s-]/g, '').toUpperCase() : String(credential).replace(/^safetap:/, '');
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(normalized));
  return {normalized, hash: Array.from(new Uint8Array(digest), byte => byte.toString(16).padStart(2, '0')).join('')};
}
async function prepareShell() {
  if (!navigator.serviceWorker) return;
  try {
    await navigator.serviceWorker.register('/sw.js');
    await navigator.serviceWorker.ready;
    shellReady = true;
    controls();
  } catch { /* Loaded pages can still capture durably; shell readiness stays explicit. */ }
}
function prepareAudio() {
  try {
    const Audio = window.AudioContext || window.webkitAudioContext;
    if (Audio && !audioContext) audioContext = new Audio();
    audioContext?.resume().catch(() => {});
  } catch {}
}
function feedback(duplicate) {
  if (!$('feedback').checked) return;
  try {
    window.navigator?.vibrate?.(duplicate ? [60, 60, 60] : 120);
    if (!audioContext) return;
    const tone = audioContext.createOscillator(), gain = audioContext.createGain();
    tone.connect(gain); gain.connect(audioContext.destination);
    tone.frequency.value = duplicate ? 440 : 880;
    gain.gain.setValueAtTime(0.08, audioContext.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, audioContext.currentTime + 0.18);
    tone.start(); tone.stop(audioContext.currentTime + 0.2);
  } catch {}
}
function renderCounts() {
  if (!totals || totals.eventId !== access?.event?.id) { $('counts').textContent = 'Counts unavailable'; return; }
  const row = totals.sections.find(r => r.id === $('section-filter').value) || totals;
  $('counts').textContent = `${row.safe} accounted for · ${row.total - row.safe} unaccounted for · ${row.additional} other arrivals`;
}
function refreshCounts() {
  countsRequested = true;
  if (countsTask) return countsTask;
  countsTask = (async () => {
    do {
      countsRequested = false;
      const eventId = access?.event?.id, owner = access?.userId;
      if (!confirmed || !eventId) return;
      try {
        const result = await api('/api/scanner/summary');
        if (!confirmed || owner !== access?.userId || eventId !== access?.event?.id || result.eventId !== eventId) continue;
        totals = result;
        const select = $('section-filter'), previous = select.value;
        const option = (value, label) => { const el = document.createElement('option'); el.value = value; el.textContent = label; return el; };
        select.replaceChildren(option('', 'All sections'), ...totals.sections.map(r => option(r.id, r.label)));
        select.value = totals.sections.some(r => r.id === previous) ? previous : '';
        renderCounts(); $('counts-time').textContent = `Updated ${new Date().toLocaleTimeString()} · updates every 10 seconds`;
      } catch { $('counts-time').textContent = 'Counts may be outdated. Reconnecting…'; }
    } while (countsRequested);
  })().finally(() => { countsTask = null; });
  return countsTask;
}
$('section-filter').onchange = renderCounts;
$('scan-method').onchange = async () => { await stop(); controls(); };
document.addEventListener?.('visibilitychange', () => { if (document.hidden) stop(); });
window.addEventListener?.('online', () => refresh());
window.addEventListener?.('offline', () => { confirmed = false; controls(); });
async function api(path, body, csrf) {
  const response = await fetch(path, {cache: 'no-store', signal: window.AbortSignal?.timeout(15000), ...(body ? {method: 'POST', headers: {'Content-Type': 'application/json', 'X-CSRF-Token': csrf}, body: JSON.stringify(body)} : {})});
  const data = await response.json();
  if (!response.ok) throw Object.assign(new Error(data.error), {status: response.status});
  return data;
}
function controls() {
  const running = Boolean(camera && !camera.cancelled || nfcController);
  $('start').hidden = !canCapture() || running || $('scan-method').value === 'nfc';
  $('start').disabled = checking || managing || Boolean(camera);
  $('start-nfc').hidden = !canCapture() || running || $('scan-method').value !== 'nfc';
  $('start-nfc').disabled = checking || managing;
  $('stop').hidden = !running;
  $('stop').disabled = !running;
  $('reader-status').textContent = !canCapture() ? 'Scanning paused — reconnect to prepare this device' : !access?.event ? 'Waiting for evacuation' : nfcController ? 'NFC reader on' : camera && !camera.cancelled ? (camera.started ? 'Camera on' : 'Starting camera…') : 'Ready to start';
  if (!confirmed) $('counts-time').textContent = 'Counts may be outdated. Reconnecting…';
  if (!access?.event) { totals = null; renderCounts(); }
  savePending();
  if (storageError) $('status').textContent = `Scans cannot be saved: ${storageError} Reload and allow device storage.`;
  else if (accessError) $('status').textContent = accessError;
  else if (!confirmed && canCapture()) $('status').textContent = `Offline · registered to ${access.name}. Scans will upload when connected.`;
  else if (!confirmed) $('status').textContent = 'Reconnect to download current scanner access and student IDs.';
  if (canCapture() && !shellReady) $('reader-status').textContent += ' · keep this page open until offline page preparation completes';
  // Registered guests still need sign-in access for app work during a drill.
  $('setup').hidden = false;
  $('sign-in').hidden = Boolean(session?.user);
  $('register').hidden = !session?.user || access?.userId === session.user.id;
  $('register').disabled = managing || checking;
  $('revoke').hidden = !access;
  $('revoke').disabled = managing || checking;
  $('setup-note').textContent = access
    ? session?.user && access.userId !== session.user.id
      ? `This browser is registered to ${access.name}. Registering it to ${session.user.name} will replace this browser’s scanner access.`
      : session?.user ? 'Registered to your account.' : 'Registered. Sign in to manage access.'
    : session?.user
      ? `Signed in as ${session.user.name}. Register this browser to scan arrivals.`
      : 'Sign in once to register this browser.';
}
async function releaseCamera(current) {
  try { if (current.started) await current.reader.stop(); } catch {}
  try { current.reader?.clear(); } catch {}
  if (camera === current) camera = null;
  controls();
}
async function stop() {
  generation++;
  nfcController?.abort();
  nfcController = null;
  const current = camera;
  if (current) {
    current.cancelled = true;
    // Camera permission can remain pending indefinitely. The start handler
    // releases that stream when permission resolves.
    if (current.started) await (current.closing ||= releaseCamera(current));
  }
  controls();
}
async function refresh() {
  if (checking) return;
  checking = true;
  await storageReady;
  controls();
  try {
    const next = await api('/api/scanner/pack');
    if (!validPack(next)) throw Error('Scanner access pack is invalid or expired.');
    const changed = access?.event?.id !== next.event?.id || access?.userId !== next.userId;
    await device.set(PACK_KEY, next).catch(error => { storageError = error.message; throw error; });
    pack = next; access = next; confirmed = true; accessError = '';
    if (changed) { await stop(); totals = null; renderCounts(); last = ''; lastAt = 0; $('result').textContent = ''; }
    $('status').textContent = `Registered to ${access.name}`;
    $('event').textContent = access.event ? `${access.event.name} · ${access.event.area}` : 'No active evacuation.';
    if (!access.event && (camera || nfcController)) await stop();
  } catch (error) {
    confirmed = false;
    if (error.status === 401 || error.status === 403) {
      await disableAccess(); accessError = error.message; $('status').textContent = error.message; $('event').textContent = '';
    } else if (!canCapture()) await stop();
  }
  try { session = await api('/api/session'); } catch { /* An outage does not revoke cached registration. */ }
  checking = false; controls();
  if (confirmed) { if (access?.event) refreshCounts(); await retryPending(); }
}
async function manage(action) {
  if (managing) return;
  managing = true; controls();
  try {
    if (action === 'revoke' && !confirmed) throw Error('Reconnect before disconnecting this scanner. Saved scans remain on this device.');
    if (action === 'revoke' && access) {
      await stop();
      await api('/api/scanner/disconnect', {}, access.csrf);
      await disableAccess();
      await refresh();
      return;
    }
    session = await api('/api/session');
    if (!session.user) throw Error('Sign in first, then return to Scanner setup.');
    await stop();
    let body = {};
    if (action === 'register') {
      const status = await api('/api/scanner/status');
      if (status.transferNeeded) {
        if (!window.confirm('Registering this browser will disconnect the other registered browser. Continue?')) return;
        body.confirmTransfer = true;
      }
    }
    await api(`/api/scanner/${action}`, body, session.csrf);
    await refresh();
  } catch (error) { $('status').textContent = error.message; }
  finally { managing = false; controls(); }
}
async function retryPending() {
  if (busy || !confirmed || !access) return;
  busy = true; savePending();
  const owner = access.userId;
  try {
    await updateQueue(rows => rows);
    while (confirmed && access?.userId === owner) {
      const item = queue.find(row => row.owner === owner && !row.error);
      if (!item) break;
      let result;
      try {
        result = await api('/api/scanner/checkin', item.body, access.csrf);
      } catch (error) {
        if (error.status === 401 || error.status === 403) {
          await disableAccess();
          $('result').textContent = 'Scanner access expired or was revoked. Saved scans remain on this device.';
          break;
        }
        if (error.status && error.status < 500 && ![408,429].includes(error.status)) {
          await updateQueue(rows => rows.map(row => row.body.submissionId === item.body.submissionId ? {...row, error: error.message} : row));
          $('result').textContent = `Not uploaded: ${error.message}. Saved for administrator reconciliation.`;
          continue;
        }
        confirmed = false;
        $('result').textContent = 'Saved on this device. Upload will retry when connected.';
        break;
      }
      if (!['confirmed', 'duplicate', 'review', 'void'].includes(result.status)) throw Error('Upload was not confirmed. Saved scans remain on this device.');
      await updateQueue(rows => rows.filter(row => row.body.submissionId !== item.body.submissionId));
      const duplicate = result.status === 'duplicate';
      $('result').textContent = `${result.name || item.name || 'Student'}${result.section ? ' · ' + result.section : ''}: ${duplicate ? 'Already recorded' : result.status === 'confirmed' ? 'Arrival recorded' : result.status === 'void' ? 'Arrival was voided by an administrator' : 'Needs administrator review'}`;
      refreshCounts();
    }
  } catch (error) {
    $('result').textContent = error.message || 'Upload was not confirmed. Saved scans remain on this device.';
  } finally { busy = false; controls(); }
}
$('clear-pending').onclick = async () => {
  if (busy) return;
  if (!session?.user || queue.some(row => row.owner !== session.user.id)) {
    $('result').textContent = 'Sign in with the original account to remove its saved scans. Other accounts’ scans will stay on this device.';
    return;
  }
  if (!window.confirm('Remove your saved scanner arrivals from this device? Reconcile every student with an administrator first.')) return;
  try { await updateQueue(rows => rows.filter(row => row.owner !== session.user.id)); savePending(); }
  catch (error) { $('result').textContent = `Records could not be removed: ${error.message}`; }
};
$('retry').onclick = async () => {
  prepareAudio();
  try {
    await updateQueue(rows => rows.map(row => {
      if (row.owner !== access?.userId) return row;
      const {error, ...retry} = row; return retry;
    }));
    await refresh();
  } catch (error) { $('result').textContent = error.message; }
};
function submit(method, credential, eventId, captureGeneration) {
  // Capture time belongs to the tap, even if another storage transaction is busy.
  const capturedAt = new Date().toISOString();
  const task = captureTask.then(async () => {
    await storageReady;
    if (!canCapture() || generation !== captureGeneration || access?.event?.id !== eventId) return;
    const {normalized, hash} = await credentialHash(method, credential);
    if (!canCapture() || generation !== captureGeneration || access?.event?.id !== eventId) return;
    if (`${method}:${normalized}` === last && Date.now() - lastAt < 4000) return;
    const student = pack.students.find(row => row[method === 'nfc' ? 'nfcHash' : 'qrHash'] === hash);
    if (!student) { $('result').textContent = 'ID not found in the downloaded student list. Reconnect to update it.'; return; }
    const item = {owner: access.userId, name: student.name, body: {eventId, method, credential: normalized, studentId: student.id, capturedAt, submissionId: crypto.randomUUID()}};
    try {
      await updateQueue(rows => [...rows, item]);
    } catch (error) {
      storageError = error.message || 'Device storage write failed.';
      $('result').textContent = 'Arrival was not saved. Allow device storage, reload, and scan this student again.';
      await stop(); controls(); return;
    }
    last = `${method}:${normalized}`; lastAt = Date.now();
    $('result').textContent = `${student.name}: Saved on this device · awaiting upload`;
    feedback(false); savePending();
  });
  captureTask = task.catch(error => { $('result').textContent = `Arrival was not saved: ${error.message}`; });
  return task.then(() => retryPending());
}
$('start-nfc').onclick = async () => {
  prepareAudio();
  if (camera && !camera.cancelled || nfcController || checking || managing || !canCapture()) return;
  if (!('NDEFReader' in window)) {
    $('result').textContent = 'NFC unavailable. Use Android Chrome or scan a QR code.';
    return;
  }
  const controller = new AbortController();
  nfcController = controller;
  const eventId = access.event.id, captureGeneration = ++generation;
  controls();
  try {
    const nfc = new NDEFReader();
    nfc.onreading = event => {
      if (controller.signal.aborted || generation !== captureGeneration) return;
      const uid = String(event.serialNumber || '').replace(/[:\s-]/g, '').toUpperCase();
      if (!/^[0-9A-F]{4,40}$/.test(uid) || uid.length % 2) {
        $('result').textContent = 'Card unreadable. Retry or scan the QR code.';
        return;
      }
      return submit('nfc', uid, eventId, captureGeneration);
    };
    nfc.onreadingerror = () => {
      if (!controller.signal.aborted) $('result').textContent = 'Card unreadable. Hold it near the phone and retry.';
    };
    await nfc.scan({signal: controller.signal});
    if (!controller.signal.aborted) $('result').textContent = 'NFC ready. Tap a student card.';
  } catch (error) {
    if (controller.signal.aborted) return;
    controller.abort();
    if (nfcController === controller) nfcController = null;
    $('result').textContent = error.name === 'NotAllowedError' ? 'Allow NFC permission, then try again.' : 'NFC could not start. Check that NFC is enabled, then try again.';
  } finally { controls(); }
};
$('register').onclick = () => manage('register');
$('revoke').onclick = () => manage('revoke');
$('stop').onclick = async () => { await stop(); controls(); };
$('start').onclick = async () => {
  prepareAudio();
  if (camera || nfcController || checking || managing) return;
  const beforeRefresh = generation;
  await refresh();
  if (!canCapture() || camera || nfcController || document.hidden ||
      $('scan-method').value === 'nfc' || managing || generation !== beforeRefresh) return;
  const eventId = access.event.id, captureGeneration = ++generation;
  const current = {reader: null, started: false, cancelled: false, closing: null};
  camera = current; controls();
  try {
    if (typeof Html5Qrcode !== 'function') throw Error('QR scanner software is unavailable. Reload while connected or use NFC.');
    current.reader = new Html5Qrcode('camera');
    await current.reader.start({facingMode: 'environment'}, {fps: 8, qrbox: {width: 220, height: 220}},
      credential => submit('qr', credential, eventId, captureGeneration), () => {});
    current.started = true;
  } catch (error) {
    if (!current.cancelled) $('result').textContent = `Camera could not start: ${error.message || error}`;
  } finally {
    if (!current.started || current.cancelled) await (current.closing ||= releaseCamera(current));
    controls();
  }
};
prepareShell();
refresh();
setInterval(refresh, 10000);
