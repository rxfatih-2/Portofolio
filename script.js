/* ============================================================
   Portofolio M. Rizki Akbar
   - Gerbang video (WELCOME) -> latar video penuh
   - Backsound: menyala saat Lewati atau gerakan pertama
   Daftar proyek ada di index.html (section #proyek).
   ============================================================ */
(() => {
  'use strict';

  const CONFIG = {
    bgWide: 'assets/video/bg-wide.mp4',
    bgTall: 'assets/video/bg-tall.mp4',
    bgPosterWide: 'assets/img/bg-wide-poster.jpg',
    bgPosterTall: 'assets/img/bg-tall-poster.jpg',
  };

  const $ = (s, el = document) => el.querySelector(s);
  const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const saveData = !!(navigator.connection && navigator.connection.saveData);

  const store = {
    get(k) { try { return sessionStorage.getItem(k); } catch { return null; } },
    set(k, v) { try { sessionStorage.setItem(k, v); } catch { /* diabaikan */ } },
  };

  /* ---------------- Latar video ---------------- */
  const bg = $('#bg');
  let bgMode = '';

  function setupBackground() {
    const mode = innerWidth >= innerHeight ? 'wide' : 'tall';
    if (mode === bgMode) return;
    bgMode = mode;
    bg.poster = mode === 'wide' ? CONFIG.bgPosterWide : CONFIG.bgPosterTall;
    if (reduceMotion || saveData) return;           // cukup poster
    bg.src = mode === 'wide' ? CONFIG.bgWide : CONFIG.bgTall;
    bg.load();
    if (!document.body.classList.contains('is-gated')) playBackground();
  }
  function playBackground() {
    if (reduceMotion || saveData) return;
    const p = bg.play();
    if (p && p.catch) p.catch(() => {});
  }
  let resizeTimer;
  addEventListener('resize', () => {
    clearTimeout(resizeTimer);
    resizeTimer = setTimeout(setupBackground, 200);
  });
  setupBackground();

  /* ---------------- Backsound ---------------- */
  const bgm = $('#bgm');
  const musicBtn = $('#music-toggle');
  const musicText = $('.music-text', musicBtn);
  const MAX_VOL = 0.55;
  let musicWanted = store.get('musicOff') !== '1';   // pengunjung belum mematikannya
  let musicStarted = false;
  let fadeTimer;
  bgm.volume = 0;

  function fadeTo(target, ms, done) {
    clearInterval(fadeTimer);
    const from = bgm.volume, t0 = performance.now();
    fadeTimer = setInterval(() => {
      const k = Math.min(1, (performance.now() - t0) / ms);
      bgm.volume = Math.max(0, Math.min(1, from + (target - from) * k));
      if (k >= 1) { clearInterval(fadeTimer); if (done) done(); }
    }, 40);
  }
  function paintMusic() {
    const on = musicStarted && !bgm.paused;
    musicBtn.setAttribute('aria-pressed', String(on));
    musicBtn.setAttribute('aria-label', on ? 'Matikan musik' : 'Nyalakan musik');
    musicText.textContent = on ? 'Musik nyala' : 'Musik mati';
  }
  async function startMusic() {
    if (!musicWanted) return true;                    // sudah dimatikan pengunjung: jangan paksa
    if (musicStarted && !bgm.paused) return true;
    try {
      await bgm.play();
      musicStarted = true;
      fadeTo(MAX_VOL, 1800);
      paintMusic();
      return true;
    } catch { return false; }                         // diblokir browser: tunggu gerakan berikutnya
  }
  function stopMusic() {
    fadeTo(0, 400, () => { bgm.pause(); paintMusic(); });
  }

  // Gerakan pertama pengunjung setelah gerbang (scroll, roda mouse, sentuh, klik, tombol)
  const ARM_EVENTS = ['wheel', 'scroll', 'touchstart', 'touchend', 'pointerdown', 'keydown', 'click'];
  let armed = false;
  async function onFirstMove(e) {
    if (e && e.target && musicBtn.contains(e.target)) return;   // tombol musik mengurus dirinya sendiri
    if (await startMusic()) disarmMusic();
  }
  function armMusic() {
    if (armed || !musicWanted) return;
    armed = true;
    ARM_EVENTS.forEach((e) => addEventListener(e, onFirstMove, { passive: true, capture: true }));
  }
  function disarmMusic() {
    armed = false;
    ARM_EVENTS.forEach((e) => removeEventListener(e, onFirstMove, { capture: true }));
  }

  musicBtn.addEventListener('click', (e) => {
    e.stopPropagation();
    if (musicStarted && !bgm.paused) {
      musicWanted = false;
      store.set('musicOff', '1');
      stopMusic();
    } else {
      musicWanted = true;
      store.set('musicOff', '');
      startMusic();
    }
  });
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) { if (musicStarted && !bgm.paused) bgm.pause(); }
    else if (musicStarted && musicWanted) bgm.play().catch(() => {});
  });

  /* ---------------- Gerbang ---------------- */
  const gate = $('#gate');
  const gateVideo = $('#gate-video');
  const skipBtn = $('#gate-skip');
  const playBtn = $('#gate-play');
  let gateClosed = false;
  let stallTimer;

  function openSite() {
    document.body.classList.remove('is-gated');
    document.body.classList.add('is-in');
    playBackground();
  }

  function closeGate(byUser) {
    if (gateClosed) return;
    gateClosed = true;
    clearTimeout(stallTimer);
    disarmGateTouch();
    ghost.pause();
    store.set('gateSeen', '1');
    gateVideo.pause();
    gate.classList.add('is-leaving');
    openSite();
    musicBtn.hidden = false;
    // Lewati = ketukan/klik sungguhan, jadi musik boleh langsung menyala.
    // Kalau gerbang selesai sendiri, musik menunggu gerakan pertama (scroll dsb).
    if (byUser === true) startMusic().then((ok) => { if (!ok) armMusic(); });
    else armMusic();
    setTimeout(() => { gate.hidden = true; }, 1000);
  }

  function showGate() {
    gateClosed = false;
    disarmMusic();
    if (musicStarted && !bgm.paused) { clearInterval(fadeTimer); bgm.pause(); bgm.currentTime = 0; }
    musicStarted = false;
    musicBtn.hidden = true;
    paintMusic();
    store.set('gateSeen', '');
    gate.hidden = false;
    gate.classList.remove('is-leaving');
    document.body.classList.add('is-gated');
    document.body.classList.remove('is-in');
    scrollTo(0, 0);
    startGate();
  }

  // Video gerbang selalu diam (autoplay tanpa suara selalu diizinkan browser).
  // Musik (backsound) baru menyala saat pengunjung menyentuh/klik gerbang atau menekan Lewati.
  const GATE_EVENTS = ['pointerdown', 'mousedown', 'touchend', 'keydown', 'click'];
  async function onGateTouch() {
    if (await startMusic()) disarmGateTouch();
  }
  function armGateTouch() {
    if (!musicWanted) return;
    GATE_EVENTS.forEach((ev) => gate.addEventListener(ev, onGateTouch, { capture: true }));
  }
  function disarmGateTouch() {
    GATE_EVENTS.forEach((ev) => gate.removeEventListener(ev, onGateTouch, { capture: true }));
  }

  // Layar tegak (HP): salinan video yang diburamkan mengisi latar, video asli tampil utuh di tengah
  const portrait = matchMedia('(max-aspect-ratio: 1 / 1)');
  const ghost = gateVideo.cloneNode(true);
  ghost.removeAttribute('id');
  ghost.className = 'gate-ghost';
  ghost.muted = true;
  ghost.setAttribute('aria-hidden', 'true');
  ghost.tabIndex = -1;
  gate.insertBefore(ghost, gateVideo);

  function startGate() {
    gateVideo.currentTime = 0;
    gateVideo.muted = true;
    disarmGateTouch();
    if (reduceMotion) {                               // tanpa autoplay, masuk lewat tombol
      playBtn.textContent = 'Masuk';
      playBtn.hidden = false;
      playBtn.focus();
      return;
    }
    armGateTouch();
    gateVideo.play().catch(() => { playBtn.hidden = false; });
    if (portrait.matches) { ghost.currentTime = 0; ghost.play().catch(() => {}); }
    // jika 3 detik tidak ada kemajuan (jaringan lambat / diblokir), tawarkan tombol
    clearTimeout(stallTimer);
    stallTimer = setTimeout(() => {
      if (!gateClosed && gateVideo.currentTime < 0.1) playBtn.hidden = false;
    }, 3000);
  }

  skipBtn.addEventListener('click', () => closeGate(true));
  playBtn.addEventListener('click', () => {
    if (reduceMotion) { closeGate(true); return; }
    playBtn.hidden = true;
    gateVideo.play().catch(() => closeGate(true));
  });
  gateVideo.addEventListener('ended', () => closeGate());
  gateVideo.addEventListener('error', () => closeGate());
  gateVideo.addEventListener('playing', () => { playBtn.hidden = true; });
  addEventListener('keydown', (e) => { if (e.key === 'Escape' && !gateClosed) closeGate(true); });

  const forced = new URLSearchParams(location.search).has('gate');
  if (store.get('gateSeen') === '1' && !forced) {
    gateClosed = true;
    gate.hidden = true;
    openSite();
    musicBtn.hidden = false;
    armMusic();
  } else {
    startGate();
  }
  $('#replay-gate').addEventListener('click', showGate);
  $('#year').textContent = new Date().getFullYear();

})();
