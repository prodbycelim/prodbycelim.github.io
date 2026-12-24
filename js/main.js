(() => {
  "use strict";
  const $ = (s) => document.querySelector(s);
  const wait = (ms) => new Promise((r) => setTimeout(r, ms));
  const calm = matchMedia("(prefers-reduced-motion: reduce)").matches;

  const body = document.body, tv = $("#tv"), wall = $("#wall"), world = $("#world"), sign = $("#sign");
  const signStage = $("#sign-stage"), game = $("#game"), set = $(".set"), screen = $("#screen"), film = $("#film");
  const badge = $("#badge"), flyer = $("#flyer"), boot = $("#boot"), seek = $("#seek"), snow = $("#snow");
  const loading = $("#loading"), cont = $("#continue"), contact = $("#contact"), playLabel = $("#k-play b");

  const SITE = document.title;   /* the site name lives in one place: <title> in index.html */
  const PROJECTS = window.PROJECTS, CONTACT = window.CONTACT;
  const ALL = [...PROJECTS, CONTACT.sticker];
  const art = (p) => `assets/img/${p.sticker}.webp`;

  /* Phones get lighter copies of the films, from assets/video/phone (same file names). */
  const PHONE = Math.min(window.screen.width, window.screen.height) < 600;

  /* The wall cuts from its last title card (60.7s) to the same card at 3.7s,
     so it never reaches the switch-off at the end of the original video.
     The vertical cut does the same inside its title glitch (60.6s to 3.53s). */
  const loopIn = () => (wall.currentSrc.includes("tv-wall-phone") ? 3.54 : 3.7);

  let busy = true, current = null, countdown = 0, lastPlayed = 0;

  /* ---------- sound ---------- */
  const ac = new (window.AudioContext || window.webkitAudioContext)();
  const bus = ac.createGain(); bus.gain.value = 0.8; bus.connect(ac.destination);
  const buffers = {};
  const soundsReady = Promise.all(Object.entries(window.SFX).map(async ([k, uri]) => {
    const raw = atob(uri.split(",")[1]), bytes = new Uint8Array(raw.length);
    for (let i = 0; i < raw.length; i++) bytes[i] = raw.charCodeAt(i);
    buffers[k] = await ac.decodeAudioData(bytes.buffer);
  })).catch((e) => console.warn("sounds unavailable", e));
  const sfx = (name, gain = 1, rate = 1) => {
    if (!buffers[name] || ac.state !== "running") return;
    const s = ac.createBufferSource(), g = ac.createGain();
    s.buffer = buffers[name]; s.playbackRate.value = rate; g.gain.value = gain;
    s.connect(g).connect(bus); s.start();
  };
  let muted = false;
  const setMuted = (m) => {
    muted = m; film.muted = m; music.muted = m; bus.gain.value = m ? 0 : 0.8;
    $("#mute").textContent = m ? "SOUND OFF" : "SOUND ON"; $("#mute").setAttribute("aria-pressed", m);
  };
  $("#mute").onclick = () => { setMuted(!muted); sfx("tick", 0.6); };

  /* ---------- music: comes in once the TV is on, holds its place only while a film plays ---------- */
  const music = new Audio(), fader = ac.createGain();
  music.loop = true; music.preload = "none"; fader.gain.value = 0;
  if (window.MUSIC && MUSIC.file) music.src = `assets/audio/${MUSIC.file}`;
  /* Through Web Audio so it fades on iPhones too. From file:// browsers silence that route, so there the element fades itself. */
  const routed = location.protocol !== "file:";
  if (routed) ac.createMediaElementSource(music).connect(fader).connect(bus); else music.volume = 0;
  let wanted = false, cue = 0, fading = 0;
  function fade(to, ms) {
    if (routed) return fader.gain.setTargetAtTime(to, ac.currentTime, ms / 4000);
    const from = music.volume, t0 = performance.now();
    clearInterval(fading);
    fading = setInterval(() => {
      const f = Math.min(1, (performance.now() - t0) / ms);
      music.volume = from + (to * 0.8 - from) * f; if (f === 1) clearInterval(fading);
    }, 30);
  }
  function playMusic() {
    if (!wanted || document.hidden) return;
    if (ac.state !== "running") ac.resume().catch(() => {});
    music.play().then(() => { if (wanted) fade(MUSIC.volume, 700); }).catch(() => {});
  }
  function musicOn() { wanted = true; clearTimeout(cue); playMusic(); }
  function musicOff() { wanted = false; clearTimeout(cue); fade(0, 380); cue = setTimeout(() => music.pause(), 400); }
  music.onplay = () => { if (!wanted) music.pause(); };   /* a keyboard media key must not start it over a film */

  /* ---------- stickers: same builder for the big sign and the level map ---------- */
  /* The small sticker stuck onto a bigger one. */
  function extra(p) {
    const e = new Image(); e.className = "extra"; e.src = art(p.extra); e.alt = ""; e.draggable = false;
    for (const k of ["x", "y", "w", "r"]) e.style.setProperty("--e" + k, p.extra[k]);
    return e;
  }
  /* Puts a project's sticker art (and its small extra, if any) into an empty box. */
  function wear(box, p) {
    const i = new Image(); i.src = art(p); i.alt = ""; i.draggable = false;
    box.replaceChildren(i, ...(p.extra ? [extra(p)] : []));
  }
  function makeSticker(p, onPick) {
    const b = document.createElement("button");
    b.type = "button"; b.className = "sticker"; b.dataset.id = p.id; b.setAttribute("aria-label", p.name);
    for (const k of ["x", "y", "w", "r"]) b.style.setProperty("--" + k, p[k]);
    const src = new URL(art(p), document.baseURI).href;
    /* Browsers refuse masks from file://, so the foil shine only shows on a real server. */
    if (location.protocol !== "file:") b.style.setProperty("--m", `url("${src}")`);
    else b.classList.add("matte");
    b.innerHTML = `<img src="${src}" alt="" draggable="false"><i class="foil"></i>`;
    if (p.float) b.classList.add("float");
    if (p.extra) b.append(extra(p));
    b.onclick = () => onPick(p, b);
    return b;
  }
  for (const p of ALL) {
    const b = makeSticker(p, (q, el) => enter(q, el));
    b.classList.add("waiting");
    b.onpointerenter = () => { if (!busy) sfx("hover", 0.5, 0.9 + Math.random() * 0.25); };
    b.onpointermove = (e) => { const r = b.getBoundingClientRect(); b.style.setProperty("--fx", 100 - ((e.clientX - r.left) / r.width) * 100); };
    sign.append(b);
  }
  const map = $("#map");
  map.innerHTML = '<img class="plate" src="assets/img/sign.webp" alt="" draggable="false">';
  for (const p of ALL) map.append(makeSticker(p, (q) => load(q)));

  $("#links").innerHTML = "";
  if (CONTACT.links.length) {
    for (const l of CONTACT.links) {
      const a = document.createElement("a"); a.href = l.href; a.append(l.label);
      if (l.handle) { const h = document.createElement("span"); h.textContent = l.handle; a.append(" ", h); }
      if (/^http/.test(l.href)) { a.target = "_blank"; a.rel = "noopener"; }
      /* Not everyone has a mail app set up, so the address is copied too. */
      if (/^mailto:/.test(l.href)) a.addEventListener("click", () => {
        if (navigator.clipboard) navigator.clipboard.writeText(l.href.slice(7).split("?")[0]).then(() => { $("#help").textContent = "EMAIL COPIED"; }, () => {});
      });
      $("#links").append(a);
    }
  } else $("#links").innerHTML = '<p class="note">No contact links yet. Add them in js/projects.js.</p>';

  /* ---------- the sign leans toward the pointer ---------- */
  let tx = 0, ty = 0, cx = 0, cy = 0, leaning = false;
  function lean() {
    cx += (tx - cx) * 0.09; cy += (ty - cy) * 0.09;
    sign.style.setProperty("--ry", cx.toFixed(3) + "deg"); sign.style.setProperty("--rx", cy.toFixed(3) + "deg");
    if (Math.abs(tx - cx) + Math.abs(ty - cy) > 0.02) requestAnimationFrame(lean); else leaning = false;
  }
  if (!calm) addEventListener("pointermove", (e) => {
    if (body.dataset.view !== "sign" || e.pointerType === "touch") return;
    tx = (e.clientX / innerWidth - 0.5) * 15; ty = (0.5 - e.clientY / innerHeight) * 8;
    if (!leaning) { leaning = true; requestAnimationFrame(lean); }
  });

  /* ---------- TV wall ---------- */
  wall.addEventListener("ended", () => { wall.currentTime = loopIn(); wall.play(); });
  /* Phone turned on its side (or back): load the other cut and pick up at the same moment. */
  matchMedia("(max-aspect-ratio: 1/1)").addEventListener("change", () => {
    const at = wall.currentTime;
    wall.load();
    tv.classList.add("still");
    if (tv.classList.contains("live")) wall.play().catch(() => {});   /* phones load nothing until play() */
    wall.addEventListener("loadedmetadata", () => {
      if (body.dataset.view === "boot") return;
      wall.currentTime = at;
      if (tv.classList.contains("live")) wall.play().catch(() => {});
    }, { once: true });
  });
  function wallOn() {
    tv.classList.remove("off"); tv.classList.add("live"); body.classList.remove("dark");
    wall.currentTime = 0;               /* the switch-on is the first half second of the video itself */
    wall.play().catch(() => {});
    clearTimeout(stillCue);
    stillCue = setTimeout(() => { if (wall.readyState < 3 || wall.paused) tv.classList.add("still"); }, 500);
    sfx("tv_on");
  }
  let stillCue = 0;
  wall.addEventListener("playing", () => { clearTimeout(stillCue); tv.classList.remove("still"); });
  async function wallOff() {
    sfx("tv_off"); tv.classList.add("off"); body.classList.add("dark");
    await wait(calm ? 20 : 430);
    clearTimeout(stillCue); tv.classList.remove("live"); wall.pause();
  }

  /* ---------- camera ---------- */
  const depth = () => game.offsetTop;
  function crane(down) {
    const from = down ? 0 : -depth(), to = down ? -depth() : 0;
    world.style.transform = `translateY(${to}px)`;
    if (calm) return Promise.resolve();
    sfx("crane", 0.9, down ? 1 : 1.15);
    return world.animate([{ transform: `translateY(${from}px)` }, { transform: `translateY(${to}px)` }],
      { duration: down ? 1500 : 1150, easing: "cubic-bezier(.62,.02,.18,1)" }).finished;
  }
  addEventListener("resize", () => { if (body.dataset.view === "game") world.style.transform = `translateY(${-depth()}px)`; });

  function view(name) {
    body.dataset.view = name;
    signStage.inert = name !== "sign"; game.inert = name !== "game";
  }

  /* ---------- boot ---------- */
  async function start() {
    if (body.dataset.view !== "boot" || start.done) return;
    start.done = true;
    /* Phones only load and play a video that was started inside the tap itself. So the wall starts here,
       hidden behind the title, and is wound back to the beginning when the TV switches on. */
    const begun = wall.play().catch(() => {});   /* also settles at once when the phone refuses (Low Power Mode) */
    /* The same goes for the film's sound: allowed here once, it stays allowed, so a swipe down can start it too
       (iPhones do not count a swipe as a tap). */
    film.load(); film.play().catch(() => {}); film.pause();
    music.play().catch(() => {}); music.pause();   /* Safari: must be touched inside the click to be allowed later */
    try { await Promise.race([ac.resume(), wait(600)]); } catch {}
    await soundsReady;
    /* Slow connection: hold here so the switch-on sound lands with the picture. */
    if (wall.readyState < 3) {
      boot.querySelector("span").textContent = "LOADING";
      new Image().src = `assets/img/wall${matchMedia("(max-aspect-ratio: 1/1)").matches ? "-phone" : ""}.webp`;
      await Promise.race([begun, wait(3000)]);
    }
    boot.style.display = "none";
    wallOn(); cue = setTimeout(musicOn, 950);
    world.style.visibility = "hidden"; view("sign");
    await wait(calm ? 100 : 950);
    world.style.visibility = "";
    if (!calm) {
      const h = innerHeight;
      await world.animate([
        { transform: `translateY(${h}px)`, easing: "cubic-bezier(.2,.8,.3,1)" },
        { transform: "translateY(-14px)", offset: 0.62, easing: "ease-in-out" },
        { transform: "translateY(5px)", offset: 0.82, easing: "ease-in-out" },
        { transform: "none" }], { duration: 760 }).finished;
    }
    await stickAll();
    busy = false;
    const p = byHash(); if (p) enter(p, stickerOf(p), false);
  }
  async function stickAll() {
    const els = [...sign.querySelectorAll(".sticker")];
    for (let i = 0; i < els.length; i++) {
      els[i].classList.remove("waiting");
      if (calm) continue;
      els[i].classList.add("slap");
      setTimeout(() => {
        sfx("slap" + (i % 3), 0.95, 0.92 + (i % 4) * 0.06);
        sign.animate([{ translate: "0 0" }, { translate: `${i % 2 ? 3 : -3}px 3px` }, { translate: "0 0" }], { duration: 110 });
      }, 150);
      await wait(105);
    }
    if (calm) return;
    await wait(200);
    els.forEach((e) => e.classList.remove("slap"));
  }
  boot.onclick = start;

  /* ---------- routes ---------- */
  const byHash = () => ALL.find((p) => "#" + p.id === location.hash);
  const stickerOf = (p) => sign.querySelector(`[data-id="${p.id}"]`);
  addEventListener("popstate", () => {
    if (busy) return;
    const p = byHash();
    if (p && body.dataset.view === "sign") enter(p, stickerOf(p), false);
    else if (p && current !== p) load(p, false);
    else if (!p && body.dataset.view === "game") exit(false);
  });

  /* The sticker's way from the sign to its place on the TV. */
  function trip(el, p) {
    const img = el.querySelector("img"), spin = p.spin || 0, tilt = p.r;
    const w0 = img.offsetWidth, h0 = img.offsetHeight, r0 = img.getBoundingClientRect(), mid = [r0.left + r0.width / 2, r0.top + r0.height / 2];
    wear(flyer, p); flyer.style.width = w0 + "px"; flyer.hidden = false;
    const at = (x, y, s, r) => `translate(${x}px,${y}px) rotate(${r}deg) scale(${s}) translate(${-w0 / 2}px,${-h0 / 2}px)`;
    const css = getComputedStyle(badge), t = css.translate.split(" ").map(parseFloat), bw = badge.offsetWidth, bh = bw * (h0 / w0);
    const x1 = set.offsetLeft - set.offsetWidth / 2 + badge.offsetLeft + bw * (0.5 + t[0] / 100), y1 = set.offsetTop + badge.offsetTop + bh * (0.5 + t[1] / 100);
    const s1 = bw / w0, r1 = parseFloat(css.rotate) || 0, up = at(mid[0], mid[1] - 10, 1.18, tilt * 0.3);
    flyer.style.transform = at(x1, y1, s1, r1);
    return {
      lift() { if (!calm) flyer.animate([{ transform: at(...mid, 1, tilt) }, { transform: up }], { duration: 260, easing: "ease-out", fill: "forwards" }); },
      ride() {
        if (calm) return null;
        const fall = flyer.animate([
          { transform: up },
          { transform: at(x1, y1, s1 * 1.35, r1 + 6), offset: 0.9, easing: "ease-in" },
          { transform: at(x1, y1, s1, r1) }], { duration: 1620, easing: "cubic-bezier(.6,0,.2,1)" });
        /* The spin is added on top of the fall (so it must start after it) and turns evenly the whole way down. */
        if (spin) {
          const about = (d) => `translate(${w0 / 2}px,${h0 / 2}px) rotate(${d}deg) translate(${-w0 / 2}px,${-h0 / 2}px)`;
          flyer.animate([{ transform: about(0) }, { transform: about(spin * 360) }], { duration: 1540, easing: "cubic-bezier(.35,0,.75,1)", composite: "add" });
        }
        return fall.finished;
      },
      land() { flyer.getAnimations().forEach((a) => a.cancel()); badge.classList.add("stuck"); flyer.hidden = true; }
    };
  }

  /* ---------- sign -> game ---------- */
  async function enter(p, el, push = true) {
    if (busy) return;
    busy = true;
    if (push) history.pushState(null, "", "#" + p.id);
    sfx("select", 0.8);
    dress(p); badge.classList.remove("stuck");
    /* Safari only allows sound later if play() was called once inside the click itself. */
    if (p.film) { queue(p); film.play().catch(() => {}); film.pause(); }

    /* Lift the sticker off the sign; it rides along and lands on the game TV. */
    const t = trip(el, p);
    el.classList.add("gone");
    const off = wallOff();
    t.lift();
    await wait(calm ? 20 : 330);
    await Promise.all([off, crane(true), t.ride()]);
    t.land(); sfx("slap1", 1);
    view("game"); el.classList.remove("gone");
    busy = false;                       /* not after play(): EXIT has to work while a slow film loads */
    play(p);
    $("#tap").focus({ preventScroll: true, focusVisible: false });
  }

  /* ---------- game -> sign ---------- */
  async function exit(push = true) {
    if (busy) return;
    busy = true; stopCount(); document.title = SITE;
    const back = current && stickerOf(current); current = null;
    if (push) history.pushState(null, "", location.pathname + location.search);
    sfx("tv_off", 0.9); musicOn();
    askTap(false); film.pause(); screen.classList.remove("on"); screen.classList.add("off"); set.classList.remove("lit");
    [loading, cont, contact].forEach((e) => (e.hidden = true));
    await wait(calm ? 20 : 380);
    screen.classList.remove("off");
    await crane(false);
    view("sign"); wallOn();
    busy = false;
    if (back) back.focus({ preventScroll: true, focusVisible: false });
  }

  /* ---------- player ---------- */
  function dress(p) {
    current = p;
    const i = PROJECTS.indexOf(p), isContact = i < 0;
    if (!isContact) lastPlayed = i;
    body.classList.toggle("contact", isContact);
    $("#level").textContent = isContact ? "2 PLAYERS" : "LEVEL " + (PROJECTS.length - i);   /* counts down: the biggest project has the highest number */
    document.title = `${p.name} | ${SITE}`;
    wear(badge, p); badge.style.setProperty("--bw", Math.max(0.19, Math.min(0.32, p.w / 125)));
    badge.style.setProperty("--br", (p.r > 0 ? -5 : p.r) + "deg");
    badge.classList.toggle("compact", p.w < 32);   /* tall and square ones hang further off the corner, clear of the film */
    set.style.setProperty("--poster", isContact ? "linear-gradient(#e2c66b, #a06a2f 40%, #5e3a1e 75%, #7d4c22)" : `url("${new URL(`assets/img/poster-${p.film}.jpg`, document.baseURI).href}")`);
    const n = PROJECTS[(isContact ? 0 : i + 1) % PROJECTS.length];
    $("#next img").src = art(n);
    map.querySelectorAll(".sticker").forEach((b) => b.setAttribute("aria-current", b.dataset.id === p.id));
    seek.value = 0; seek.style.setProperty("--p", "0%"); $("#clock").textContent = "0:00 / 0:00";
  }
  function queue(p) {
    askTap(false);
    const full = `assets/video/${p.film}.mp4`;
    film.dataset.full = PHONE ? full : "";   /* what onerror falls back to when a film has no phone copy yet */
    film.src = PHONE ? full.replace("video/", "video/phone/") : full;
    film.preload = "auto"; film.load(); film.muted = muted;
  }

  async function play(p) {
    [loading, cont, contact].forEach((e) => (e.hidden = true));
    if (!screen.classList.contains("on")) { sfx("tv_on", 0.6, 1.25); screen.classList.add("on"); }
    set.classList.add("lit");
    if (!p.film) { snowBurst(260); await wait(200); if (current === p) { lobby(); contact.hidden = false; streaks(); } return; }
    snowBurst(320); sfx("static", 0.7);
    if (film.readyState >= 3) musicOff();   /* fade under the static so the film starts clean; a slow film keeps the song until it plays */
    await wait(calm ? 20 : 240);
    if (current !== p) return;          /* left or changed channel during the static */
    if (film.readyState < 3) loading.hidden = false;
    try { await film.play(); } catch (e) { if (e.name === "NotAllowedError" && current === p) askTap(true); }
  }
  /* Last resort when the phone still refuses sound: run the picture silently and let the next tap bring the sound in.
     The visitor's own SOUND ON / OFF choice is left alone. */
  let refused = false;
  function askTap(on) {
    if (on === refused) return;
    refused = on;
    if (!on) return setMuted(muted);
    film.muted = true; $("#mute").textContent = "TAP FOR SOUND";
    film.play().catch((e) => { if (refused && e.name === "NotAllowedError") { loading.firstElementChild.textContent = "TAP TO PLAY"; loading.hidden = false; } });
  }
  addEventListener("click", (e) => {
    if (!refused) return;
    askTap(false);
    if (!cont.hidden || !e.target.closest("#tap, #loading, #mute, #k-play")) return;
    e.stopPropagation(); film.play().catch(() => {});
  }, true);
  function load(p, push = true) {
    if (busy || p === current) return;
    stopCount(); film.pause();
    if (push) history.replaceState(null, "", "#" + p.id);
    sfx("select", 0.6);
    dress(p); if (p.film) queue(p); else { film.removeAttribute("src"); film.load(); musicOn(); }
    if (!calm) badge.animate([{ scale: 2, opacity: 0 }, { scale: 1, opacity: 1 }], { duration: 170, easing: "ease-in" }).finished.then(() => sfx("slap2", 0.9));
    play(p);
  }
  const step = (d) => { const i = PROJECTS.indexOf(current); load(PROJECTS[i < 0 ? (d > 0 ? 0 : PROJECTS.length - 1) : (i + d + PROJECTS.length) % PROJECTS.length]); };
  const toggle = () => {
    if (busy || !current || !current.film) return;
    if (!cont.hidden) return replay();
    sfx("tick", 0.6); film.paused ? film.play() : film.pause();
  };
  const replay = () => { stopCount(); cont.hidden = true; film.currentTime = 0; film.play(); };

  film.onplaying = () => { if (!film.paused) musicOff(); loading.hidden = true; playLabel.textContent = "PAUSE"; };
  film.onwaiting = () => { if (body.dataset.view === "game") loading.hidden = false; };
  film.onpause = () => { playLabel.textContent = "PLAY"; };
  film.onerror = () => {
    const full = film.dataset.full;
    if (full && film.getAttribute("src")) { film.dataset.full = ""; film.src = full; if (set.classList.contains("lit")) film.play().catch(() => {}); return; }
    if (film.getAttribute("src")) { loading.hidden = false; loading.firstElementChild.textContent = "FILM NOT FOUND"; } };
  film.onloadstart = () => { loading.firstElementChild.textContent = "LOADING"; };
  const mmss = (s) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, "0")}`;
  /* Fill whole blocks only (one block + gap = 15px), like a health bar. */
  const fill = (f) => { const n = Math.floor(seek.clientWidth / 15); seek.style.setProperty("--p", f > 0.99 ? "100%" : Math.ceil(f * n) * 15 - 2 + "px"); };
  film.ontimeupdate = film.onloadedmetadata = () => {
    if (!film.duration || seek.matches(":active")) return;
    const f = film.currentTime / film.duration;
    seek.value = f * 1000; fill(f);
    $("#clock").textContent = `${mmss(film.currentTime)} / ${mmss(film.duration)}`;
  };
  seek.oninput = () => {
    if (!film.duration) return;
    if (!cont.hidden) { stopCount(); cont.hidden = true; }
    film.currentTime = Math.min((seek.value / 1000) * film.duration, film.duration - 0.05);
    fill(seek.value / 1000);
  };

  /* CONTINUE? 9, 8, 7... Let it run out and it is game over: back up to the sign. */
  function stopCount() { clearInterval(countdown); countdown = 0; }
  film.onended = () => {
    if (body.dataset.view !== "game" || busy) return;
    let n = 9; $("#count").textContent = n; cont.hidden = false; sfx("start", 0.6); musicOn();
    stopCount();
    countdown = setInterval(() => {
      if (document.hidden) return;
      n -= 1;
      if (n < 0) { stopCount(); exit(); return; }
      $("#count").textContent = n; sfx("tick", 0.8, 1 - (9 - n) * 0.03);
    }, 1000);
  };

  /* ---------- static between channels ---------- */
  const sctx = snow.getContext("2d"), frame = sctx.createImageData(200, 150);
  function snowBurst(ms) {
    const end = performance.now() + (calm ? 60 : ms); snow.classList.add("live");
    (function draw(now) {
      const px = new Uint32Array(frame.data.buffer);
      for (let i = 0; i < px.length; i++) { const v = (Math.random() * 235) | 0; px[i] = 0xff000000 | (v << 16) | (v << 8) | v; }
      sctx.putImageData(frame, 0, 0);
      if (performance.now() < end) requestAnimationFrame(draw); else snow.classList.remove("live");
    })();
  }

  /* ---------- the lines behind REACH OUT ---------- */
  /* The picture is the same colour all the way across, so one column of pixels is enough. Each frame picks which row of the
     picture lands where: it rolls upwards for ever (mirrored, so there is no seam) while two slow waves stretch and squeeze it. */
  const lines = $("#streaks"), lctx = lines.getContext("2d"), rows = lines.height, column = lctx.createImageData(1, rows);
  const ink = Uint8Array.from(atob(window.STREAKS), (c) => c.charCodeAt(0)), last = ink.length / 3 - 1, TAU = Math.PI * 2;
  let rolling = false;
  function streaks() {
    if (rolling) return;
    rolling = true;
    let t0 = 0;                          /* starts on the picture as it is, then sets off */
    requestAnimationFrame(function draw(now) {
      if (contact.hidden) { rolling = false; return; }
      t0 = t0 || now;
      const t = calm ? 0 : (now - t0) / 1000, wave = Math.min(1, t / 2);
      for (let i = 0; i < rows; i++) {
        const y = i / (rows - 1);
        let u = y * (1 - 0.2 * wave) + t * 0.075 + wave * (0.055 * Math.sin(TAU * (y * 1.1 + t * 0.09)) + 0.02 * Math.sin(TAU * (y * 2.7 - t * 0.16)));
        u = ((u % 2) + 2) % 2; if (u > 1) u = 2 - u;
        const at = u * last, a = Math.min(at | 0, last - 1), f = at - a;
        for (let c = 0; c < 3; c++) column.data[i * 4 + c] = ink[a * 3 + c] * (1 - f) + ink[a * 3 + 3 + c] * f;
        column.data[i * 4 + 3] = 255;
      }
      lctx.putImageData(column, 0, 0);
      if (calm) rolling = false; else requestAnimationFrame(draw);
    });
  }

  /* ---------- REACH OUT: a match waiting for player 2 ---------- */
  const say = (mode, you, state, help) => { $("#mode").textContent = mode; $("#you").textContent = you; $("#state").textContent = state; $("#help").textContent = help; };
  let joined = false, visit = 0;
  $("#me").textContent = CONTACT.player || "CELIM";
  function lobby() {                       /* every visit starts with the second pad free */
    joined = false; visit += 1; contact.className = "osd";
    say("WANNA COLLAB?", "???", "OPEN", "GRAB A CONTROLLER AND LET'S ROLL");
  }
  async function joinIn(byKey) {
    if (joined || busy || contact.hidden) return;
    joined = true;
    const me = visit, left = () => me !== visit || contact.hidden;
    contact.classList.add("joining"); sfx("start", 0.6);
    await wait(calm ? 20 : 260); if (left()) return;
    contact.classList.add("ready"); sfx("slap2", 0.9);
    say("WANNA COLLAB?", "YOU", "READY", "");
    if (!calm) {
      await wait(420); if (left()) return;
      contact.classList.add("kicking"); sfx("whistle", 0.4); sfx("crowd", 0.75);
      await wait(620); if (left()) return;
      sfx("kick", 0.9);
      await wait(620); if (left()) return;
      contact.classList.remove("kicking");
    }
    contact.classList.add("in"); sfx("select", 0.6);
    say("SELECT STADIUM", "YOU", "READY", "PICK ONE AND LET'S PLAY");
    const first = $("#links a"); if (first) first.focus({ preventScroll: true, focusVisible: !!byKey });
  }
  contact.onclick = (e) => { if (!e.target.closest("a")) joinIn(e.detail === 0); };

  /* ---------- controls ---------- */
  $("#tap").onclick = toggle; $("#k-play").onclick = toggle;
  $("#next").onclick = $("#k-next").onclick = $("#c-next").onclick = () => step(1);
  $("#k-prev").onclick = () => step(-1);
  $("#k-exit").onclick = () => { sfx("back", 0.6); exit(); };
  $("#c-replay").onclick = replay;
  const full = () => { document.fullscreenElement ? document.exitFullscreen() : (screen.requestFullscreen ? screen.requestFullscreen() : film.webkitEnterFullscreen && film.webkitEnterFullscreen()); };
  $("#k-full").onclick = full;

  /* On the sign, the arrow keys walk from sticker to sticker like a menu cursor. */
  function walk(dx, dy) {
    const els = [...sign.querySelectorAll(".sticker")], cur = els.includes(document.activeElement) ? document.activeElement : null;
    if (!cur) { els[0].focus(); sfx("hover", 0.6); return; }
    const pos = (e) => [parseFloat(e.style.getPropertyValue("--x")), parseFloat(e.style.getPropertyValue("--y"))];
    const [x, y] = pos(cur); let best = null, score = 1e9;
    for (const e of els) {
      if (e === cur) continue;
      const [ex, ey] = pos(e), along = (ex - x) * dx + (ey - y) * dy, across = Math.abs((ex - x) * dy) + Math.abs((ey - y) * dx);
      if (along > 2 && along + across * 1.6 < score) { score = along + across * 1.6; best = e; }
    }
    if (best) { best.focus(); sfx("hover", 0.6); }
  }
  addEventListener("keydown", (e) => {
    if (e.metaKey || e.ctrlKey || e.altKey) return;
    const v = body.dataset.view, k = e.key;
    if (v === "boot") { if (k !== "Tab") { e.preventDefault(); start(); } return; }
    if (k === "m" || k === "M") return setMuted(!muted);
    if (busy) return;
    if (v === "sign") {
      const d = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[k];
      if (d) { e.preventDefault(); walk(...d); }
      return;
    }
    const onButton = document.activeElement && document.activeElement.matches("button:not(#tap), a");
    if (k === "Escape" && !document.fullscreenElement) { sfx("back", 0.6); exit(); }
    else if ((k === " " || k === "Enter") && !contact.hidden && !onButton) { e.preventDefault(); joinIn(true); }
    else if (k === " " && !onButton) { e.preventDefault(); toggle(); }
    else if (k === "Enter" && !cont.hidden && !onButton) { e.preventDefault(); step(1); }
    else if (k === "ArrowRight" && document.activeElement !== seek) step(1);
    else if (k === "ArrowLeft" && document.activeElement !== seek) step(-1);
    else if (k === "f" || k === "F") full();
  });

  /* Scroll or swipe works too: down goes to the last level played, up comes back. */
  let push = 0, still = 0;
  const nudge = (d) => {
    if (busy || body.dataset.view === "boot") return;
    if (d > 0 && body.dataset.view === "sign") { const p = PROJECTS[lastPlayed]; enter(p, stickerOf(p)); }
    if (d < 0 && body.dataset.view === "game") exit();
  };
  addEventListener("wheel", (e) => {
    clearTimeout(still); still = setTimeout(() => (push = 0), 180);
    if (busy) { push = 0; return; }
    push += e.deltaY; if (Math.abs(push) > 160) { nudge(push); push = 0; }
  }, { passive: true });
  let y0 = null;
  addEventListener("touchstart", (e) => { y0 = e.target === seek ? null : e.touches[0].clientY; }, { passive: true });
  addEventListener("touchend", (e) => { if (y0 === null) return; const d = y0 - e.changedTouches[0].clientY; if (Math.abs(d) > 90) nudge(d); }, { passive: true });

  document.addEventListener("visibilitychange", () => {
    if (document.hidden) music.pause(); else playMusic();
    if (body.dataset.view === "sign" && !document.hidden && !busy) wall.play().catch(() => {});
  });

  /* If this browser already lets the site make sound, skip PRESS START and just switch on. */
  if (ac.state === "running") {
    boot.classList.add("auto");
    const go = () => setTimeout(start, 500);
    wall.readyState >= 3 ? go() : wall.addEventListener("canplay", go, { once: true });
  }
})();
