(() => {
  'use strict';

  const byId = id => document.getElementById(id);
  const buttons = byId('choices');
  const board = byId('board');
  const feedback = byId('feedback');
  const letters = 'ABCDE';
  const gameNamespace = /\/centro(?:\/index\.html|\/)?$/.test(location.pathname) ? 'pentasuma.centro' : 'pentasuma';
  const saveKey = gameNamespace + '.game.v1';
  const progressPrefix = gameNamespace + '.progress.v1.';
  const soundKey = 'pentasuma.sound.v1';
  const openingGroups = [
    [1, 13, 4, 3, 11], [5, 10, 8, 13, 4], [3, 5, 11, 4, 9],
    [4, 7, 14, 11, 2], [8, 6, 4, 10, 1]
  ];

  function read(key) {
    try { return localStorage.getItem(key); } catch { return null; }
  }

  function write(key, value) {
    try { localStorage.setItem(key, value); return true; } catch { return false; }
  }

  function initialState(seed = 'demo') {
    return { seed, active: 0, solved: Array(5).fill(false), won: false };
  }

  function restore(marker) {
    try {
      const data = JSON.parse(marker);
      if (!data || (data.seed !== 'demo' && !Number.isSafeInteger(data.seed))) return initialState();
      if (!Array.isArray(data.solved) || data.solved.length !== 5 || !data.solved.every(v => typeof v === 'boolean')) return initialState();
      if (!Number.isInteger(data.active) || data.active < 0 || data.active >= 5 || typeof data.won !== 'boolean') return initialState();
      const incomplete = data.solved.indexOf(false);
      const active = incomplete >= 0 && data.solved[data.active] ? incomplete : data.active;
      const won = data.won && incomplete === -1;
      return { seed: data.seed, solved: data.solved, active, won };
    } catch { return initialState(); }
  }

  function puzzleFor(seed) {
    if (seed !== 'demo') return SumaEngine.createPuzzle(seed);
    return { groups: openingGroups, final: openingGroups.map(group => SumaEngine.solveGroup(group).answer) };
  }

  let boardMarker = read(saveKey);
  let state = restore(boardMarker);
  let puzzle = puzzleFor(state.seed);
  let hint = null;
  let wrong = null;
  let justSolved = null;
  let soundOn = read(soundKey) === 'on';
  let audioContext;

  function phase() {
    if (state.won) return 'won';
    return state.solved.every(Boolean) ? 'final' : 'play';
  }

  // Only an explicit new game changes the current board. Independent answers
  // have separate records so simultaneous solves never overwrite each other.
  function progressKey(seed, field) { return progressPrefix + seed + '.' + field; }

  function readProgress(resumeActive) {
    if (resumeActive) {
      const active = read(progressKey(state.seed, 'active'));
      if (active !== null && /^[0-4]$/.test(active)) state.active = Number(active);
    }
    for (let i = 0; i < state.solved.length; i++) {
      if (read(progressKey(state.seed, i)) === '1') state.solved[i] = true;
    }
    const next = state.solved.indexOf(false);
    if (next !== -1 && state.solved[state.active]) state.active = next;
    if (next === -1 && read(progressKey(state.seed, 'won')) === '1') state.won = true;
  }

  function synchronize() {
    const marker = read(saveKey);
    const replaced = boardMarker !== marker;
    const count = state.solved.filter(Boolean).length;
    const wasWon = state.won;
    if (replaced) {
      boardMarker = marker;
      state = restore(marker);
      puzzle = puzzleFor(state.seed);
      if (byId('reset-dialog').open) byId('reset-dialog').close();
    }
    readProgress(replaced);
    if (replaced || wasWon !== state.won || count !== state.solved.filter(Boolean).length) {
      clearMarks();
      notify();
      render();
    }
    return replaced;
  }

  function forgetProgress(seed) {
    try {
      for (const field of [0, 1, 2, 3, 4, 'active', 'partner', 'won']) {
        localStorage.removeItem(progressKey(seed, field));
      }
    } catch { /* Storage can be unavailable in private browsing. */ }
  }

  function notify(message = '', tone = '') {
    feedback.textContent = message;
    feedback.dataset.tone = tone;
  }

  function clearMarks() { hint = null; wrong = null; justSolved = null; }

  function setIcon(element, name) {
    element.querySelector('use').setAttribute('href', '#i-' + name);
  }

  function updateSoundButton() {
    const button = byId('sound');
    const label = soundOn ? 'Silenciar sonido' : 'Activar sonido';
    button.setAttribute('aria-label', label);
    button.setAttribute('aria-pressed', String(soundOn));
    button.title = label;
    setIcon(button, soundOn ? 'sound' : 'mute');
  }

  function chime(kind) {
    if (!soundOn) return;
    try {
      const Audio = window.AudioContext || window.webkitAudioContext;
      if (!Audio) return;
      if (!audioContext) audioContext = new Audio();
      if (audioContext.state === 'suspended') audioContext.resume().catch(() => {});
      const tones = kind === 'win' ? [523, 659, 784] : kind === 'wrong' ? [196] : [523, 659];
      tones.forEach((frequency, index) => {
        const oscillator = audioContext.createOscillator();
        const volume = audioContext.createGain();
        const start = audioContext.currentTime + 0.02 + index * 0.09;
        oscillator.frequency.value = frequency;
        volume.gain.setValueAtTime(0.001, start);
        volume.gain.exponentialRampToValueAtTime(0.065, start + 0.015);
        volume.gain.exponentialRampToValueAtTime(0.001, start + 0.19);
        oscillator.connect(volume);
        volume.connect(audioContext.destination);
        oscillator.start(start);
        oscillator.stop(start + 0.20);
        oscillator.onended = () => { oscillator.disconnect(); volume.disconnect(); };
      });
    } catch { /* Sound is supplemental to the visual feedback. */ }
  }

  function equation(solution) {
    return solution.pair.join(' + ') + ' = ' + solution.answer;
  }

  function selectGroup(index) {
    if (synchronize()) return;
    if (phase() !== 'play' || state.solved[index] || index === state.active) return;
    state.active = index;
    clearMarks();
    notify('Busca la suma del grupo ' + letters[index] + '.');
    write(progressKey(state.seed, 'active'), String(index));
    render();
  }

  function pick(groupIndex, index) {
    if (synchronize()) return;
    const stage = phase();
    const isCenter = groupIndex === -1;
    if (stage === 'won' || (stage === 'final') !== isCenter || (!isCenter && state.solved[groupIndex])) return;
    const values = isCenter ? puzzle.final : puzzle.groups[groupIndex];
    const solution = SumaEngine.solveGroup(values);
    const moveFocus = buttons.contains(document.activeElement) || board.contains(document.activeElement);
    if (!isCenter && state.active !== groupIndex) {
      clearMarks();
      state.active = groupIndex;
      write(progressKey(state.seed, 'active'), String(groupIndex));
    }
    justSolved = null;
    if (values[index] !== solution.answer) {
      wrong = { group: groupIndex, index };
      notify('El ' + values[index] + ' no es la suma. Prueba con otro número.', 'wrong');
      chime('wrong');
    } else {
      clearMarks();
      if (isCenter) {
        state.won = true;
        write(progressKey(state.seed, 'won'), '1');
        notify('¡Correcto! ' + equation(solution) + '. Has completado la flor.');
        chime('win');
      } else {
        state.solved[groupIndex] = true;
        write(progressKey(state.seed, groupIndex), '1');
        justSolved = groupIndex;
        const next = state.solved.indexOf(false);
        if (next !== -1) state.active = next;
        notify(next === -1
          ? equation(solution) + '. Ahora toca en el centro el número que es la suma de otros dos.'
          : '¡Bien! ' + equation(solution) + '. El ' + solution.answer + ' pasa al centro. Sigue con el grupo ' + letters[next] + '.');
        chime('correct');
      }
    }
    render();
    if (state.won && moveFocus) byId('win-next').focus({ preventScroll: true });
  }

  function showHint() {
    if (synchronize()) return;
    const stage = phase();
    if (stage === 'won') return;
    const group = stage === 'final' ? puzzle.final : puzzle.groups[state.active];
    hint = SumaEngine.solveGroup(group).pair[0];
    wrong = null;
    justSolved = null;
    notify('El ' + hint + ' es uno de los sumandos. ¿Qué otro número puedes sumarle?', 'hint');
    render();
  }

  function makeTrack() {
    for (let i = 0; i < 5; i++) {
      const item = document.createElement('li');
      item.dataset.index = String(i);
      const button = document.createElement('button');
      button.type = 'button';
      const badge = document.createElement('span');
      badge.className = 'key';
      badge.setAttribute('aria-hidden', 'true');
      badge.textContent = letters[i];
      const name = document.createElement('strong');
      name.textContent = 'Grupo ' + letters[i];
      const status = document.createElement('span');
      status.className = 'status';
      button.append(badge, name, status);
      button.addEventListener('click', () => {
        selectGroup(i);
        if (state.active === i && board.getBoundingClientRect().bottom <= 0) {
          board.parentElement.scrollIntoView({ block: 'start' });
        }
      });
      item.append(button);
      byId('track').append(item);
    }
    for (let i = 0; i < 5; i++) {
      const button = document.createElement('button');
      button.type = 'button';
      button.className = 'choice';
      button.addEventListener('click', () => pick(phase() === 'final' ? -1 : state.active, i));
      buttons.append(button);
    }
  }

  function render() {
    const stage = phase();
    const isPlay = stage === 'play';
    const completed = state.solved.filter(Boolean).length;
    const finalSolution = SumaEngine.solveGroup(puzzle.final);
    document.body.dataset.phase = stage;
    byId('solved-count').textContent = completed;
    byId('current-group').textContent = isPlay ? 'Grupo ' + letters[state.active] : state.won ? 'Flor completa' : 'Centro de la flor';
    byId('tip').hidden = state.won;
    byId('tip').disabled = hint !== null;
    byId('answer-tray').hidden = state.won;
    byId('win-tray').hidden = !state.won;
    byId('win-equation').textContent = state.won ? equation(finalSolution) : '';
    const values = isPlay ? puzzle.groups[state.active] : puzzle.final;
    Array.from(buttons.children).forEach((button, index) => {
      button.textContent = values[index];
      button.classList.toggle('is-hint', hint === values[index]);
      button.classList.toggle('is-wrong', wrong?.group === (isPlay ? state.active : -1) && wrong.index === index);
    });
    document.querySelectorAll('.meter i').forEach((segment, i) => segment.classList.toggle('full', i < completed));
    Array.from(byId('track').children).forEach((item, i) => {
      const solved = state.solved[i];
      const current = isPlay && i === state.active;
      item.className = solved ? 'solved' : current ? 'current' : '';
      item.querySelector('button').disabled = solved;
      item.querySelector('button').setAttribute('aria-current', current ? 'step' : 'false');
      item.querySelector('.status').textContent = solved ? equation(SumaEngine.solveGroup(puzzle.groups[i])) : current ? 'En juego' : 'Pendiente';
    });
    const finalTrack = byId('final-track');
    finalTrack.classList.toggle('active', !isPlay);
    setIcon(finalTrack, isPlay ? 'lock' : state.won ? 'check' : 'flag');
    byId('final-caption').textContent = isPlay ? 'Cada pétalo aporta un número' : state.won ? equation(finalSolution) : 'Elige la suma';
    SumaBoard.draw(board, {
      groups: puzzle.groups, final: puzzle.final, solved: state.solved, active: state.active,
      phase: stage, onPick: pick, onGroup: selectGroup, hint, wrong, justSolved,
      winningNumber: finalSolution.answer,
      finalSolution
    });
  }

  function newGame() {
    if (synchronize()) return;
    const array = new Uint32Array(2);
    window.crypto.getRandomValues(array);
    let seed = array[0] * 0x100000 + (array[1] >>> 12);
    if (seed === state.seed) seed++;
    const oldSeed = state.seed;
    state = initialState(seed);
    puzzle = puzzleFor(seed);
    clearMarks();
    notify();
    const marker = JSON.stringify(state);
    if (write(saveKey, marker)) {
      boardMarker = marker;
      forgetProgress(oldSeed);
    }
    render();
  }

  byId('sound').addEventListener('click', () => {
    soundOn = !soundOn;
    write(soundKey, soundOn ? 'on' : 'off');
    updateSoundButton();
    if (soundOn) chime('correct');
  });
  byId('help').addEventListener('click', () => byId('help-dialog').showModal());
  byId('tip').addEventListener('click', showHint);
  byId('new-game').addEventListener('click', () => {
    if (synchronize()) return;
    if (!state.won && state.solved.some(Boolean)) byId('reset-dialog').showModal();
    else newGame();
  });
  byId('confirm-reset').addEventListener('click', () => {
    byId('reset-dialog').close();
    newGame();
  });
  byId('win-next').addEventListener('click', () => {
    newGame();
    buttons.firstElementChild.focus({ preventScroll: true });
  });
  document.querySelectorAll('dialog').forEach(dialog => {
    dialog.querySelectorAll('.dialog-x, .dialog-close').forEach(button => button.addEventListener('click', () => dialog.close()));
    dialog.addEventListener('click', event => { if (event.target === dialog) dialog.close(); });
  });
  window.addEventListener('storage', event => {
    if (event.key === soundKey || event.key === null) {
      soundOn = read(soundKey) === 'on';
      updateSoundButton();
    }
    if (event.key === saveKey || event.key === null || event.key?.startsWith(progressPrefix)) synchronize();
  });
  window.addEventListener('pageshow', synchronize);
  readProgress(true);
  makeTrack();
  updateSoundButton();
  render();
})();
