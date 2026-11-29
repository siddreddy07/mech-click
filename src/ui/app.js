'use strict';
(() => {
  const { mech, MechEngine: engine } = window;
  const $ = (sel) => document.querySelector(sel);
  const all = (sel) => [...document.querySelectorAll(sel)];
  let state = null;
  let page = 'switches';
  let notes = null; // { releases, offline } once loaded
  let notesFor = ''; // the update version the notes were loaded for

  const FORMAT = {
    volume: (v) => `${Math.round(v * 100)}%`,
    room: (v) => (v === 0 ? 'Off' : `${Math.round(v * 100)}%`),
    pitch: (v) => (v === 0 ? 'Normal' : `${v > 0 ? '+' : ''}${v}`),
    tone: (v) => (Math.abs(v) < 0.03 ? 'Natural' : `${v < 0 ? 'Warm' : 'Bright'} ${Math.round(Math.abs(v) * 100)}`),
  };

  const element = (tag, text, className) => {
    const node = document.createElement(tag);
    if (text) node.textContent = text;
    if (className) node.className = className;
    return node;
  };

  function change(patch) {
    // Apply locally first so a preview uses the new value straight away.
    state.settings = { ...state.settings, ...patch };
    engine.apply(state.settings);
    mech.set(patch);
  }

  let previewAt = 0;
  async function preview() {
    if (performance.now() - previewAt < 90) return;
    previewAt = performance.now();
    await engine.load(state.settings.sound);
    const key = { pan: 0, sample: 'GENERIC_R2', key: 33 };
    engine.play({ type: 'down', ...key });
    if (state.settings.keyUp) setTimeout(() => engine.play({ type: 'up', ...key }), 110);
  }

  async function previewMouse() {
    await engine.load('mouse');
    engine.play({ device: 'mouse', type: 'down' });
    setTimeout(() => engine.play({ device: 'mouse', type: 'up' }), 110);
  }

  function buildSounds() {
    for (const type of ['Linear', 'Tactile', 'Clicky']) {
      const grid = element('div', '', 'grid');
      const group = state.sounds.filter((x) => x.type === type);
      grid.style.setProperty('--rows', Math.ceil(group.length / 3));
      for (const s of group) {
        const button = element('button');
        button.dataset.value = s.id;
        // Each button carries the colour of its switch.
        button.style.setProperty('--switch', s.color);
        button.append(element('i'), s.name);
        button.addEventListener('click', () => {
          change({ sound: s.id });
          render(state);
          previewAt = 0;
          preview();
        });
        grid.append(button);
      }
      $('#sounds').append(element('h3', type), grid);
    }
  }

  /* ---------- updates ---------- */

  // Everything about an update shows in one card, where the button was pressed.
  function renderUpdate() {
    const { state: kind, version, percent, failed, opened } = state.update;
    const mac = state.platform === 'darwin';
    let title = `Mech Click ${state.version}`;
    let text = 'Checks once a day when you are online.';
    let button = 'Check for updates';

    if (kind === 'checking') {
      title = 'Looking for a newer version…';
      text = 'This only takes a moment.';
      button = '';
    } else if (kind === 'downloading') {
      title = `Downloading ${version}`;
      text = `${percent}%`;
      button = '';
    } else if (kind === 'installing') {
      title = `Installing ${version}`;
      text = 'Mech Click closes now and reopens by itself.';
      button = '';
    } else if (version && opened) {
      title = 'Your download has started';
      text = `Version ${version}. To finish:`;
      button = 'Download again';
    } else if (version) {
      title = `Version ${version} is ready`;
      text = failed ? 'That did not work. Check your connection and try again.'
        : `You have ${state.version}. Nothing downloads until you choose.`;
      button = 'Update now';
    } else if (kind === 'current') {
      title = 'You are up to date';
      text = `Version ${state.version} is the newest one.`;
      button = 'Check again';
    } else if (kind === 'error') {
      title = 'Could not check for updates';
      text = 'Are you online?';
      button = 'Try again';
    }
    if (!state.canUpdate) text = 'Updates work in the installed app.';

    $('#updateTitle').textContent = title;
    $('#updateText').textContent = text;
    $('#check').textContent = button;
    $('#check').hidden = !button;
    $('#check').disabled = !state.canUpdate;
    $('#progress').hidden = kind !== 'downloading' && kind !== 'installing';
    // Without a value the bar shows that something is happening.
    if (kind === 'downloading') $('#progress').value = percent;
    else $('#progress').removeAttribute('value');
    $('#macSteps').hidden = !(mac && opened);
    $('.update').classList.toggle('busy', ['checking', 'downloading', 'installing'].includes(kind));
    $('#dot').hidden = !version;
    $('#welcome').hidden = !state.updatedFrom;
    $('#welcome').textContent = `Updated to ${state.version}. See what's new below.`;

    // A newly found version brings new notes.
    if (version && version !== notesFor && page === 'updates') loadNotes(true);
  }

  const releaseDate = (release) => {
    const date = new Date(release.date);
    return Number.isNaN(date.getTime()) ? ''
      : date.toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' });
  };

  // The notes of one version, in a small window on top of the page.
  function openRelease(release) {
    $('#releaseTitle').textContent = `Version ${release.version}`;
    $('#releaseDate').textContent = releaseDate(release);
    let body = element('p', 'No notes for this version.', 'note');
    if (release.notes.length) {
      body = element('ul');
      body.append(...release.notes.map((line) => element('li', line)));
    }
    $('#releaseBody').replaceChildren(body);
    $('#release').showModal();
    $('#releaseBody').scrollTop = 0;
  }

  function renderNotes() {
    const list = $('#notes');
    list.replaceChildren();
    for (const release of notes.releases) {
      const item = element('button', '', 'release');
      item.append(element('span', `Version ${release.version}`));
      if (release.version === state.version) item.append(element('em', 'Installed'));
      if (release.version === state.update.version) item.append(element('em', 'New', 'new'));
      item.append(element('time', releaseDate(release)));
      item.addEventListener('click', () => openRelease(release));
      list.append(item);
    }
    let message = '';
    if (!notes.releases.length) message = notes.offline ? 'Could not load the notes. Are you online?' : 'No releases yet.';
    else if (notes.offline) message = 'Offline: showing the notes saved earlier.';
    $('#notesState').textContent = message;
    $('#notesState').hidden = !message;
    $('#notesRetry').hidden = !notes.offline;
  }

  let loadingNotes = false;
  async function loadNotes(force = false) {
    if (loadingNotes || !state) return;
    loadingNotes = true;
    notesFor = state.update.version;
    if (!notes) {
      $('#notesState').textContent = 'Loading…';
      $('#notesState').hidden = false;
    }
    try {
      notes = await mech.changelog(force);
      renderNotes();
    } finally {
      loadingNotes = false;
    }
  }

  function show(next) {
    $('#release').close();
    page = next;
    document.body.dataset.page = next;
    for (const tab of all('nav button')) tab.setAttribute('aria-selected', tab.dataset.page === next);
    for (const panel of all('.page')) panel.hidden = panel.id !== `page-${next}`;
    $('main').scrollTop = 0;
    if (next === 'updates') loadNotes();
  }

  /* ---------- state ---------- */

  function render(next) {
    state = next;
    const { settings, status, media } = state;
    const quiet = settings.enabled && settings.quietWhileMedia && media.playing;
    document.body.classList.toggle('mac', state.platform === 'darwin');
    document.body.classList.toggle('asleep', !settings.enabled);
    document.body.classList.toggle('quiet', quiet);
    $('#hotkey').textContent = state.hotkey;
    $('#coffee').hidden = !state.support;
    $('#support').disabled = state.support === 'preview';
    if (state.support === 'preview') $('#supportText').textContent = 'Preview only: add your link to switch it on.';
    $('#power').setAttribute('aria-pressed', settings.enabled);
    let status_ = 'Awake and clicking';
    if (!settings.enabled) status_ = 'Sleeping (sound off)';
    else if (quiet) status_ = 'Quiet: other audio is playing';
    if ($('#powerText').textContent !== status_) $('#powerText').textContent = status_;
    const sound = state.sounds.find((s) => s.id === settings.sound);
    $('#soundName').textContent = sound ? sound.name : '';
    $('#permission').hidden = !status.needsPermission;
    $('#failure').hidden = status.hook !== 'failed';
    $('#failureText').textContent = status.error;
    for (const input of all('input[data-key]')) {
      const value = settings[input.dataset.key];
      if (input.type === 'checkbox') input.checked = value;
      else {
        input.value = value;
        // The filled part of the track is painted from this.
        input.style.setProperty('--fill', (value - input.min) / (input.max - input.min));
      }
    }
    for (const out of all('output[data-for]')) {
      out.textContent = FORMAT[out.dataset.for](settings[out.dataset.for]);
    }
    let quietHelp = 'Turn key sounds off while another app plays sound, and back on when it stops';
    if (settings.quietWhileMedia && !media.supported) {
      quietHelp = state.platform === 'darwin'
        ? 'Not available here: it needs macOS 14.2 or newer'
        : 'Not available: this computer does not report what is playing';
    }
    $('#quietHelp').textContent = quietHelp;
    for (const b of all('#sounds button')) b.setAttribute('aria-pressed', b.dataset.value === settings.sound);
    renderUpdate();
    engine.apply(settings);
  }

  for (const input of all('input[data-key]')) {
    input.addEventListener('input', () => {
      const value = input.type === 'checkbox' ? input.checked : Number(input.value);
      change({ [input.dataset.key]: value });
      render(state);
      if (input.type === 'range') preview();
      if (input.dataset.key === 'mouse' && value) previewMouse();
    });
  }
  for (const tab of all('nav button')) tab.addEventListener('click', () => show(tab.dataset.page));
  $('#power').addEventListener('click', () => {
    change({ enabled: !state.settings.enabled });
    render(state);
    preview();
  });
  $('#reset').addEventListener('click', () => {
    change({ volume: 0.7, pitch: 0, tone: 0, room: 0 });
    render(state);
    preview();
  });
  $('#openPermission').addEventListener('click', () => mech.openPermission());
  $('#check').addEventListener('click', () => mech.update());
  $('#notesRetry').addEventListener('click', () => loadNotes(true));
  $('#support').addEventListener('click', () => mech.support());
  $('#releaseClose').addEventListener('click', () => $('#release').close());
  // A click outside the sheet closes it; Esc does too.
  $('#release').addEventListener('click', (e) => {
    if (e.target === e.currentTarget) e.currentTarget.close();
  });
  $('#quit').addEventListener('click', () => mech.quit());
  $('#uninstall').addEventListener('click', () => mech.uninstall());

  let pressTimer;
  mech.onInput((event) => {
    engine.play(event);
    if (event.type === 'down' && event.device !== 'mouse') {
      $('#power').classList.add('pressed');
      clearTimeout(pressTimer);
      pressTimer = setTimeout(() => $('#power').classList.remove('pressed'), 90);
    }
  });
  window.addEventListener('online', () => mech.online());
  show(page);

  // Messages can arrive before the first state does.
  let ready = false;
  let wantedPage = '';
  mech.onState((s) => { if (ready) render(s); });
  mech.onNavigate((next) => {
    if (ready) show(next);
    else wantedPage = next;
  });
  mech.get().then((s) => {
    state = s;
    buildSounds();
    render(s);
    ready = true;
    show(wantedPage || page);
  });
})();
