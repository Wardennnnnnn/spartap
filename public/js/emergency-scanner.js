'use strict';
const $ = id => document.getElementById(id);
if ($('theme')) $('theme').onclick = () => window.SafeTapTheme?.toggle();
let access = null, session = null, camera = null;
let checking = false, managing = false, busy = false, last = '', lastAt = 0;
let generation = 0, confirmed = false, nfcController = null;
let pendingArrival = null, totals = null, audioContext = null;
let countsTask = null, countsRequested = false, rescanNeeded = false;
try { pendingArrival = JSON.parse(window.sessionStorage?.getItem('scanner-pending') || 'null'); } catch {}
function savePending() {
  try {
    if (pendingArrival) window.sessionStorage?.setItem('scanner-pending', JSON.stringify(pendingArrival));
    else window.sessionStorage?.removeItem('scanner-pending');
  } catch {}
  $('pending').textContent = pendingArrival ? 'Pending arrival — not yet confirmed. Keep this page open and retry when connected.' : '';
  $('retry').hidden = !pendingArrival;
  $('clear-pending').hidden = !pendingArrival;
  $('retry').disabled = busy || !confirmed;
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
  $('counts').textContent = `${row.safe} accounted for · ${row.total - row.safe} not yet accounted for · ${row.additional} additional arrivals`;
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
        renderCounts(); $('counts-time').textContent = `Updated ${new Date().toLocaleTimeString()} · refreshes every 10 seconds`;
      } catch { $('counts-time').textContent = 'Counts may be outdated. Reconnecting…'; }
    } while (countsRequested);
  })().finally(() => { countsTask = null; });
  return countsTask;
}
$('section-filter').onchange = renderCounts;
$('scan-method').onchange = async () => { await stop(); controls(); };
window.addEventListener?.('beforeunload', event => { if (pendingArrival) { event.preventDefault(); event.returnValue = ''; } });
document.addEventListener?.('visibilitychange', () => { if (document.hidden) stop(); });
window.addEventListener?.('online', () => refresh());
async function api(path, body, csrf) {
  const response = await fetch(path, {cache: 'no-store', signal: window.AbortSignal?.timeout(15000), ...(body ? {method: 'POST', headers: {'Content-Type': 'application/json', 'X-CSRF-Token': csrf}, body: JSON.stringify(body)} : {})});
  const data = await response.json();
  if (!response.ok) throw Object.assign(new Error(data.error), {status: response.status});
  return data;
}
function controls() {
  const running = Boolean(camera && !camera.cancelled || nfcController);
  $('start').hidden = !access?.event || !confirmed || running || $('scan-method').value === 'nfc';
  $('start').disabled = checking || managing || Boolean(camera);
  $('start-nfc').hidden = !access?.event || !confirmed || running || $('scan-method').value !== 'nfc';
  $('start-nfc').disabled = checking || managing;
  $('stop').hidden = !running;
  $('stop').disabled = !running;
  $('reader-status').textContent = !confirmed ? 'Disconnected — scanning paused' : !access?.event ? 'Waiting for evacuation' : nfcController ? 'NFC reader on' : camera && !camera.cancelled ? (camera.started ? 'Camera on' : 'Starting camera…') : 'Ready to start';
  if (!confirmed) $('counts-time').textContent = 'Counts may be outdated. Reconnecting…';
  if (!access?.event) { totals = null; renderCounts(); }
  savePending();
  // Registered guests still need sign-in access for app work during a drill.
  $('setup').hidden = false;
  $('sign-in').hidden = Boolean(session?.user);
  $('register').hidden = !session?.user || access?.userId === session.user.id;
  $('register').disabled = managing || checking;
  $('revoke').hidden = !session?.user || access?.userId !== session.user.id;
  $('revoke').disabled = managing || checking;
  $('setup-note').textContent = access
    ? session?.user && access.userId !== session.user.id
      ? `This browser is registered to ${access.name}. Registering it to ${session.user.name} will replace this browser’s scanner access.`
      : session?.user ? 'Registered to your account. Revoke this scanner if you no longer want this browser to record arrivals.' : 'This browser is registered. Sign in to manage its registration.'
    : session?.user
      ? `Signed in as ${session.user.name}. Register this browser once before using it as an emergency scanner.`
      : 'Sign in once to register this browser. Registered browsers can scan without signing in during an active evacuation.';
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
  checking = true; controls();
  try {
    // Scanner access remains independent of the normal account login session.
    const next = await api('/api/scanner');
    const changed = access?.event?.id !== next.event?.id || access?.userId !== next.userId;
    access = next; confirmed = true;
    if (changed) { await stop(); totals = null; renderCounts(); last = ''; lastAt = 0; $('result').textContent = ''; }
    $('status').textContent = `Registered to ${access.name}`;
    $('event').textContent = access.event ? `${access.event.name} · ${access.event.area}` : 'No active evacuation. Scanning becomes available when an event starts.';
    if (!access.event && camera) await stop();
  } catch (error) {
    confirmed = false;
    if (error.status === 401 || error.status === 403) {
      access = null; await stop(); $('status').textContent = error.message; $('event').textContent = '';
    } else {
      await stop();
      $('status').textContent = 'Cannot verify scanner status. Reconnect to continue; you do not need to register again.';
    }
  }
  try { session = await api('/api/session'); } catch { /* A network failure does not revoke registration. */ }
  checking = false; controls();
  if (confirmed && access?.event) refreshCounts();
}
async function manage(action) {
  if (managing) return;
  managing = true; controls();
  try {
    session = await api('/api/session');
    if (!session.user) throw Error('Sign in first, then return to Scanner setup.');
    await stop();
    await api(`/api/scanner/${action}`, {}, session.csrf);
    await refresh();
  } catch (error) { $('status').textContent = error.message; }
  finally { managing = false; controls(); }
}
async function retryPending() {
  if (!pendingArrival || busy || !confirmed) return;
  if (pendingArrival.owner !== access?.userId || pendingArrival.body.eventId !== access?.event?.id) {
    $('result').textContent = 'Pending arrival belongs to another registration or ended event. Ask an administrator to verify attendance.';
    return;
  }
  busy = true; savePending();
  const item = pendingArrival;
  $('result').textContent = 'Saving arrival…';
  try {
    const result = await api('/api/scanner/checkin', item.body, access.csrf);
    pendingArrival = null;
    last = `${item.body.method}:${item.body.credential}`; lastAt = Date.now();
    const duplicate = result.status === 'duplicate';
    $('result').textContent = `${result.name}${result.section ? ' · ' + result.section : ''}: ${duplicate ? 'Already recorded' : result.status === 'confirmed' ? 'Arrival recorded' : 'Needs administrator review'}`;
    if (result.status === 'confirmed' || duplicate) feedback(duplicate);
    refreshCounts();
  } catch (error) {
    if (error.status && error.status < 500 && ![401,403,408,429].includes(error.status)) {
      pendingArrival = null;
      $('result').textContent = `Not recorded: ${error.message}`;
    } else $('result').textContent = `Pending — not confirmed: ${error.message}. Retry when connected.`;
  } finally {
    busy = false; savePending();
    if (rescanNeeded) { $('result').textContent += ' Scan the next student again.'; rescanNeeded = false; }
  }
}
$('clear-pending').onclick = () => {
  if (busy || !window.confirm('Clear this pending scan? Verify the student’s attendance with an administrator first.')) return;
  pendingArrival = null; savePending();
};
$('retry').onclick = () => { prepareAudio(); return retryPending(); };
async function submit(method, credential, eventId, captureGeneration) {
  if (!confirmed || generation !== captureGeneration || access?.event?.id !== eventId || `${method}:${credential}` === last && Date.now() - lastAt < 4000) return;
  if (busy) {
    if (pendingArrival?.body.method !== method || pendingArrival.body.credential !== credential) {
      rescanNeeded = true;
      $('result').textContent = 'Saving the previous arrival. Scan this student again after confirmation.';
    }
    return;
  }
  if (pendingArrival) { $('result').textContent = 'Retry the pending arrival before scanning another student.'; return; }
  pendingArrival = {owner: access.userId, body: {eventId, method, credential, submissionId: crypto.randomUUID()}};
  savePending();
  await retryPending();
}
$('start-nfc').onclick = async () => {
  prepareAudio();
  if (camera && !camera.cancelled || nfcController || checking || managing || !confirmed || !access?.event) return;
  if (!('NDEFReader' in window)) {
    $('result').textContent = 'NFC is unavailable in this browser. Use Android Chrome with NFC enabled, or scan a QR code.';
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
        $('result').textContent = 'Could not read the card ID. Try again or scan its QR code.';
        return;
      }
      return submit('nfc', uid, eventId, captureGeneration);
    };
    nfc.onreadingerror = () => {
      if (!controller.signal.aborted) $('result').textContent = 'Could not read the card. Hold it near the phone and try again.';
    };
    await nfc.scan({signal: controller.signal});
    if (!controller.signal.aborted) $('result').textContent = 'NFC reader is on. Tap a student card.';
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
  if (!access?.event || !confirmed || camera || nfcController || document.hidden ||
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
refresh();
setInterval(refresh, 10000);
