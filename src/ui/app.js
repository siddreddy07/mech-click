'use strict';
(() => {
  const { mech, MechEngine: engine } = window;
  const $ = (sel) => document.querySelector(sel);
  const all = (sel) => [...document.querySelectorAll(sel)];
  let state = null;

  const FORMAT = {
    volume: (v) => `${Math.round(v * 100)}%`,
    room: (v) => (v === 0 ? 'Off' : `${Math.round(v * 100)}%`),
    pitch: (v) => (v === 0 ? 'Normal' : `${v > 0 ? '+' : ''}${v}`),
    tone: (v) => (Math.abs(v) < 0.03 ? 'Natural' : `${v < 0 ? 'Warm' : 'Bright'} ${Math.round(Math.abs(v) * 100)}`),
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
      const title = document.createElement('h3');
      title.textContent = type;
      const grid = document.createElement('div');
      grid.className = 'grid';
      for (const s of state.sounds.filter((x) => x.type === type)) {
        const button = document.createElement('button');
        button.dataset.value = s.id;
        const stem = document.createElement('i');
        stem.style.backgroundColor = s.color;
        button.append(stem, s.name);
        button.addEventListener('click', () => {
          change({ sound: s.id });
          render(state);
          previewAt = 0;
          preview();
        });
        grid.append(button);
      }
      $('#sounds').append(title, grid);
    }
  }

  function renderUpdate() {
    const { state: kind, version, percent, failed } = state.update;
    const mac = state.platform === 'darwin';
    // A small notice, shown only while there is a newer version.
    $('#update').hidden = !version;
    if (version) {
      let text = `Update ${version} available`;
      if (kind === 'downloading') text = `Downloading ${version}… ${percent}%`;
      else if (kind === 'checking') text = 'Checking for the newest version…';
      else if (failed) text = `Couldn't update. ${version} is still available`;
      $('#updateText').textContent = text;
      $('#updateNow').textContent = mac ? 'Download' : 'Update';
      $('#updateNow').hidden = kind !== 'available';
    }
    $('#version').textContent = state.version;
    $('#updateState').textContent = {
      checking: 'checking for updates…',
      current: 'up to date',
      available: 'update available',
      downloading: 'downloading an update',
      error: 'could not check for updates',
    }[kind] || 'checked once a day';
    $('#check').hidden = Boolean(version) || kind === 'checking';
  }

  function render(next) {
    state = next;
    const { settings, status } = state;
    document.body.classList.toggle('mac', state.platform === 'darwin');
    $('#hotkey').textContent = state.hotkey;
    $('#face').src = `../../assets/icon-${settings.enabled ? 'on' : 'off'}.png`;
    $('#power').setAttribute('aria-pressed', settings.enabled);
    $('#powerText').textContent = settings.enabled ? 'Awake and clicking' : 'Sleeping (sound off)';
    $('#permission').hidden = !status.needsPermission;
    $('#failure').hidden = status.hook !== 'failed';
    $('#failureText').textContent = status.error;
    for (const input of all('input[data-key]')) {
      const value = settings[input.dataset.key];
      if (input.type === 'checkbox') input.checked = value;
      else input.value = value;
    }
    for (const out of all('output[data-for]')) {
      out.textContent = FORMAT[out.dataset.for](settings[out.dataset.for]);
    }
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
  $('#updateNow').addEventListener('click', () => mech.update());
  $('#check').addEventListener('click', () => mech.update());
  $('#quit').addEventListener('click', () => mech.quit());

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
  mech.onState(render);
  mech.get().then((s) => {
    state = s;
    buildSounds();
    render(s);
  });
})();
