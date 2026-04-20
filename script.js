const EPSILON = 'ε';
const samples = ['(a|b)*abb', 'a(b|c)*', '0*1(0|1)*', '(ab|ba)*a'];

const state = {
  regex: '',
  postfix: [],
  nfa: null,
  dfa: null,
  minimizedDfa: null,
  nfaBuildSteps: [],
  dfaBuildSteps: [],
  nfaBuildIndex: -1,
  dfaBuildIndex: -1,
  nfaTimer: null,
  dfaTimer: null,
  simTimer: null,
  simulation: null,
};

const els = {
  regexInput: document.getElementById('regexInput'),
  buildBtn: document.getElementById('buildBtn'),
  minimizeBtn: document.getElementById('minimizeBtn'),
  regexError: document.getElementById('regexError'),
  sampleButtons: document.getElementById('sampleButtons'),
  statsGrid: document.getElementById('statsGrid'),
  nfaGraph: document.getElementById('nfaGraph'),
  dfaGraph: document.getElementById('dfaGraph'),
  minGraph: document.getElementById('minGraph'),
  minimizedSection: document.getElementById('minimizedSection'),
  transitionTable: document.getElementById('transitionTable'),
  subsetTable: document.getElementById('subsetTable'),
  closurePanel: document.getElementById('closurePanel'),
  nfaBuildStatus: document.getElementById('nfaBuildStatus'),
  dfaBuildStatus: document.getElementById('dfaBuildStatus'),
  nfaStartBtn: document.getElementById('nfaStartBtn'),
  nfaNextBtn: document.getElementById('nfaNextBtn'),
  nfaAutoBtn: document.getElementById('nfaAutoBtn'),
  nfaPauseBtn: document.getElementById('nfaPauseBtn'),
  dfaStartBtn: document.getElementById('dfaStartBtn'),
  dfaNextBtn: document.getElementById('dfaNextBtn'),
  dfaAutoBtn: document.getElementById('dfaAutoBtn'),
  dfaPauseBtn: document.getElementById('dfaPauseBtn'),
  stringInput: document.getElementById('stringInput'),
  simulateBtn: document.getElementById('simulateBtn'),
  stepBtn: document.getElementById('stepBtn'),
  simAutoBtn: document.getElementById('simAutoBtn'),
  simPauseBtn: document.getElementById('simPauseBtn'),
  resetBtn: document.getElementById('resetBtn'),
  currentSymbol: document.getElementById('currentSymbol'),
  currentNfaStates: document.getElementById('currentNfaStates'),
  currentDfaState: document.getElementById('currentDfaState'),
  simulationResult: document.getElementById('simulationResult'),
  belongsResult: document.getElementById('belongsResult'),
  traceList: document.getElementById('traceList'),
};

function init() {
  renderSampleButtons();
  bindEvents();
  buildAutomata();
}

function bindEvents() {
  els.buildBtn.addEventListener('click', buildAutomata);
  els.minimizeBtn.addEventListener('click', showMinimizedDfa);
  els.nfaStartBtn.addEventListener('click', () => showNfaBuildStep(0));
  els.nfaNextBtn.addEventListener('click', nextNfaBuildStep);
  els.nfaAutoBtn.addEventListener('click', autoPlayNfaBuild);
  els.nfaPauseBtn.addEventListener('click', pauseNfaBuild);
  els.dfaStartBtn.addEventListener('click', () => showDfaBuildStep(0));
  els.dfaNextBtn.addEventListener('click', nextDfaBuildStep);
  els.dfaAutoBtn.addEventListener('click', autoPlayDfaBuild);
  els.dfaPauseBtn.addEventListener('click', pauseDfaBuild);
  els.simulateBtn.addEventListener('click', startSimulation);
  els.stepBtn.addEventListener('click', nextSimulationStep);
  els.simAutoBtn.addEventListener('click', autoPlaySimulation);
  els.simPauseBtn.addEventListener('click', pauseSimulation);
  els.resetBtn.addEventListener('click', resetSimulation);
  els.regexInput.addEventListener('keydown', (e) => { if (e.key === 'Enter') buildAutomata(); });
}

function renderSampleButtons() {
  els.sampleButtons.innerHTML = '';
  samples.forEach((sample) => {
    const btn = document.createElement('button');
    btn.textContent = sample;
    btn.addEventListener('click', () => {
      els.regexInput.value = sample;
      buildAutomata();
    });
    els.sampleButtons.appendChild(btn);
  });
}

function buildAutomata() {
  pauseNfaBuild();
  pauseDfaBuild();
  els.regexError.textContent = '';
  els.minimizedSection.classList.add('hidden');
  state.minimizedDfa = null;
  resetSimulation();
  const rawRegex = els.regexInput.value.trim();

  try {
    validateRegex(rawRegex);
    const parser = new RegexParser(rawRegex);
    const postfix = parser.toPostfix();
    const thompsonResult = ThompsonBuilder.build(postfix);
    const subsetResult = subsetConstruction(thompsonResult.automaton);

    state.regex = rawRegex;
    state.postfix = postfix;
    state.nfa = thompsonResult.automaton;
    state.nfaBuildSteps = thompsonResult.steps;
    state.dfa = subsetResult.automaton;
    state.dfaBuildSteps = subsetResult.steps;
    state.nfaBuildIndex = -1;
    state.dfaBuildIndex = -1;

    renderStats();
    renderSubsetTable();
    renderClosurePanel();
    renderTransitionTable(state.dfa);
    renderAutomatonGraph(els.nfaGraph, null, {});
    renderAutomatonGraph(els.dfaGraph, null, {});
    els.nfaGraph.innerHTML = '<div class="placeholder">Press Start or Next to watch the ε-NFA being built.</div>';
    els.dfaGraph.innerHTML = '<div class="placeholder">Press Start or Next to watch subset construction build the DFA.</div>';
    els.nfaBuildStatus.textContent = `Postfix form: ${postfix.join(' ')}. Ready to start Thompson construction.`;
    els.dfaBuildStatus.textContent = 'Ready to start subset construction from the ε-closure of the NFA start state.';
  } catch (error) {
    state.regex = '';
    state.postfix = [];
    state.nfa = null;
    state.dfa = null;
    state.nfaBuildSteps = [];
    state.dfaBuildSteps = [];
    els.regexError.textContent = error.message;
    els.statsGrid.innerHTML = '';
    els.subsetTable.querySelector('thead').innerHTML = '';
    els.subsetTable.querySelector('tbody').innerHTML = '';
    els.transitionTable.querySelector('thead').innerHTML = '';
    els.transitionTable.querySelector('tbody').innerHTML = '';
    els.closurePanel.innerHTML = '';
    els.nfaGraph.innerHTML = '<div class="placeholder">Enter a valid regex to build the ε-NFA.</div>';
    els.dfaGraph.innerHTML = '<div class="placeholder">DFA will appear here after successful conversion.</div>';
    els.nfaBuildStatus.textContent = 'Ready.';
    els.dfaBuildStatus.textContent = 'Ready.';
  }
}

function renderStats() {
  const items = [
    ['Regex', state.regex],
    ['Alphabet', [...state.dfa.alphabet].join(', ') || '—'],
    ['ε-NFA States', String(state.nfa.states.size)],
    ['DFA States', String(state.dfa.states.size)],
  ];
  els.statsGrid.innerHTML = items.map(([label, value]) => `
    <div class="mini-card">
      <span>${label}</span>
      <strong>${escapeHtml(value)}</strong>
    </div>`).join('');
}

function showNfaBuildStep(index) {
  if (!state.nfaBuildSteps.length) return;
  state.nfaBuildIndex = clamp(index, 0, state.nfaBuildSteps.length - 1);
  const step = state.nfaBuildSteps[state.nfaBuildIndex];
  els.nfaBuildStatus.textContent = `Step ${state.nfaBuildIndex + 1}/${state.nfaBuildSteps.length}: ${step.description}`;
  renderAutomatonGraph(els.nfaGraph, step.automaton, {
    startState: step.automaton.startState,
    acceptStates: new Set(step.automaton.acceptState !== null ? [step.automaton.acceptState] : []),
    activeStates: new Set(step.highlightStates || []),
    useSetLabels: false,
    titlePrefix: 'q',
  });
}

function nextNfaBuildStep() {
  if (!state.nfaBuildSteps.length) return;
  const nextIndex = state.nfaBuildIndex + 1;
  if (nextIndex < state.nfaBuildSteps.length) showNfaBuildStep(nextIndex);
}

function autoPlayNfaBuild() {
  if (!state.nfaBuildSteps.length) return;
  pauseNfaBuild();
  if (state.nfaBuildIndex >= state.nfaBuildSteps.length - 1) showNfaBuildStep(0);
  state.nfaTimer = setInterval(() => {
    if (state.nfaBuildIndex >= state.nfaBuildSteps.length - 1) {
      pauseNfaBuild();
      return;
    }
    nextNfaBuildStep();
  }, 1100);
}

function pauseNfaBuild() {
  if (state.nfaTimer) clearInterval(state.nfaTimer);
  state.nfaTimer = null;
}

function showDfaBuildStep(index) {
  if (!state.dfaBuildSteps.length) return;
  state.dfaBuildIndex = clamp(index, 0, state.dfaBuildSteps.length - 1);
  const step = state.dfaBuildSteps[state.dfaBuildIndex];
  els.dfaBuildStatus.textContent = `Step ${state.dfaBuildIndex + 1}/${state.dfaBuildSteps.length}: ${step.description}`;
  renderAutomatonGraph(els.dfaGraph, step.automaton, {
    startState: step.automaton.startState,
    acceptStates: step.automaton.acceptStates,
    activeStates: new Set(step.highlightStates || []),
    useSetLabels: true,
    stateLabels: step.automaton.stateLabels,
    titlePrefix: 'D',
  });
}

function nextDfaBuildStep() {
  if (!state.dfaBuildSteps.length) return;
  const nextIndex = state.dfaBuildIndex + 1;
  if (nextIndex < state.dfaBuildSteps.length) showDfaBuildStep(nextIndex);
}

function autoPlayDfaBuild() {
  if (!state.dfaBuildSteps.length) return;
  pauseDfaBuild();
  if (state.dfaBuildIndex >= state.dfaBuildSteps.length - 1) showDfaBuildStep(0);
  state.dfaTimer = setInterval(() => {
    if (state.dfaBuildIndex >= state.dfaBuildSteps.length - 1) {
      pauseDfaBuild();
      return;
    }
    nextDfaBuildStep();
  }, 1200);
}

function pauseDfaBuild() {
  if (state.dfaTimer) clearInterval(state.dfaTimer);
  state.dfaTimer = null;
}

function renderSubsetTable() {
  const thead = els.subsetTable.querySelector('thead');
  const tbody = els.subsetTable.querySelector('tbody');
  const alphabet = [...state.dfa.alphabet];
  thead.innerHTML = `<tr><th>DFA State</th><th>NFA Set</th>${alphabet.map((sym) => `<th>on ${sym}</th>`).join('')}</tr>`;
  tbody.innerHTML = state.dfa.discoveryOrder.map((sid) => {
    const setLabel = formatDfaLabel(state.dfa.stateLabels[sid]);
    const cells = alphabet.map((sym) => {
      const target = state.dfa.transitions[sid]?.[sym];
      return `<td>${target != null ? formatDfaLabel(state.dfa.stateLabels[target]) : '—'}</td>`;
    }).join('');
    return `<tr><td>D${sid}${state.dfa.acceptStates.has(sid) ? ' ✓' : ''}</td><td>${setLabel}</td>${cells}</tr>`;
  }).join('');
}

function renderClosurePanel() {
  const closureEntries = [];
  const pushEntry = (label, setValue, note) => {
    closureEntries.push(`<div class="closure-item"><strong>${escapeHtml(label)}</strong><span>${escapeHtml(formatSet(setValue))}</span><span>${escapeHtml(note)}</span></div>`);
  };

  pushEntry('ε-closure(start)', state.dfa.stateLabels[state.dfa.startState], 'This becomes the first DFA state.');
  [...state.nfa.states].slice(0, 8).forEach((nfaState) => {
    const closure = epsilonClosure(new Set([nfaState]), state.nfa.transitions);
    pushEntry(`ε-closure(q${nfaState})`, [...closure], 'Reachable using only ε-transitions.');
  });

  els.closurePanel.innerHTML = closureEntries.join('');
}

function renderTransitionTable(dfa) {
  const thead = els.transitionTable.querySelector('thead');
  const tbody = els.transitionTable.querySelector('tbody');
  const alphabet = [...dfa.alphabet];
  thead.innerHTML = `<tr><th>State</th>${alphabet.map((sym) => `<th>${sym}</th>`).join('')}</tr>`;
  tbody.innerHTML = [...dfa.states].map((sid) => {
    const label = formatDfaLabel(dfa.stateLabels[sid]);
    return `<tr><td>D${sid} = ${label}${dfa.acceptStates.has(sid) ? ' ✓' : ''}</td>${alphabet.map((sym) => `<td>${dfa.transitions[sid]?.[sym] != null ? `D${dfa.transitions[sid][sym]}` : '—'}</td>`).join('')}</tr>`;
  }).join('');
}

function showMinimizedDfa() {
  if (!state.dfa) return;
  state.minimizedDfa = minimizeDfa(state.dfa);
  els.minimizedSection.classList.remove('hidden');
  renderAutomatonGraph(els.minGraph, state.minimizedDfa, {
    startState: state.minimizedDfa.startState,
    acceptStates: state.minimizedDfa.acceptStates,
    activeStates: new Set(),
    useSetLabels: false,
    titlePrefix: 'M',
  });
}

function normalizeInputString(rawValue) {
  const trimmed = rawValue.trim();
  if (trimmed === 'ε' || trimmed.toLowerCase() === 'epsilon' || trimmed === 'λ' || trimmed.toLowerCase() === 'lambda') {
    return '';
  }
  return trimmed;
}

function startSimulation() {
  if (!state.nfa || !state.dfa) return;
  pauseNfaBuild();
  pauseDfaBuild();
  pauseSimulation();

  const input = normalizeInputString(els.stringInput.value);
  const startClosure = epsilonClosure(new Set([state.nfa.startState]), state.nfa.transitions);
  state.simulation = {
    input,
    index: 0,
    currentNfaStates: startClosure,
    currentDfaState: state.dfa.startState,
    finished: false,
    accepted: false,
    rejectedByMissingSymbol: false,
    history: [{
      symbol: input.length ? 'Start' : 'ε',
      nfaStates: [...startClosure],
      dfaState: state.dfa.startState,
      note: input.length ? 'Started from ε-closure of the NFA start state.' : 'Checking the empty string from the ε-closure of the NFA start state.',
    }],
  };
  updateSimulationUI();
  highlightSimulationGraphs();
  if (!input.length) {
    finishSimulation();
  }
}

function nextSimulationStep() {
  if (!state.simulation || state.simulation.finished) return;
  const sim = state.simulation;
  if (sim.index >= sim.input.length) {
    finishSimulation();
    return;
  }

  const symbol = sim.input[sim.index];
  const symbolInAlphabet = state.dfa.alphabet.has(symbol);
  const moved = symbolInAlphabet ? move(sim.currentNfaStates, symbol, state.nfa.transitions) : new Set();
  const nextNfaStates = symbolInAlphabet ? epsilonClosure(moved, state.nfa.transitions) : new Set();
  const nextDfaState = symbolInAlphabet ? (state.dfa.transitions[sim.currentDfaState]?.[symbol] ?? null) : null;

  sim.currentNfaStates = nextNfaStates;
  sim.currentDfaState = nextDfaState;
  if (!symbolInAlphabet || nextDfaState == null) {
    sim.rejectedByMissingSymbol = true;
  }
  sim.history.push({
    symbol,
    nfaStates: [...nextNfaStates],
    dfaState: nextDfaState,
    note: !symbolInAlphabet
      ? `Symbol '${symbol}' is not in the selected regex alphabet, so the string is rejected.`
      : nextDfaState == null
        ? `There is no valid transition on '${symbol}', so the string moves to a dead state and is rejected.`
        : `Read '${symbol}', then took ε-closure of the reached NFA states.`,
  });
  sim.index += 1;

  if (sim.rejectedByMissingSymbol || sim.index >= sim.input.length) finishSimulation();
  else {
    updateSimulationUI();
    highlightSimulationGraphs();
  }
}

function finishSimulation() {
  const sim = state.simulation;
  if (!sim) return;
  pauseSimulation();
  sim.finished = true;
  sim.accepted = !sim.rejectedByMissingSymbol && state.dfa.acceptStates.has(sim.currentDfaState);
  sim.history.push({
    symbol: 'End',
    nfaStates: [...sim.currentNfaStates],
    dfaState: sim.currentDfaState,
    note: sim.accepted
      ? `The string belongs to the selected regular expression '${state.regex}'.`
      : `The string does not belong to the selected regular expression '${state.regex}'.`,
  });
  updateSimulationUI();
  highlightSimulationGraphs();
}

function autoPlaySimulation() {
  if (!state.nfa || !state.dfa) return;
  if (!state.simulation) startSimulation();
  if (!state.simulation || state.simulation.finished) return;
  pauseSimulation();
  state.simTimer = window.setInterval(() => {
    if (!state.simulation || state.simulation.finished) {
      pauseSimulation();
      return;
    }
    nextSimulationStep();
    if (!state.simulation || state.simulation.finished) pauseSimulation();
  }, 700);
}

function pauseSimulation() {
  if (state.simTimer) {
    window.clearInterval(state.simTimer);
    state.simTimer = null;
  }
}

function resetSimulation() {
  pauseSimulation();
  state.simulation = null;
  els.currentSymbol.textContent = '—';
  els.currentNfaStates.textContent = '—';
  els.currentDfaState.textContent = '—';
  els.simulationResult.textContent = 'Idle';
  els.belongsResult.textContent = '—';
  els.belongsResult.className = 'result-neutral';
  els.traceList.innerHTML = '';
  if (state.nfaBuildIndex >= 0) showNfaBuildStep(state.nfaBuildIndex);
  if (state.dfaBuildIndex >= 0) showDfaBuildStep(state.dfaBuildIndex);
}

function updateSimulationUI() {
  const sim = state.simulation;
  if (!sim) return;
  const currentSymbol = sim.index < sim.input.length ? sim.input[sim.index] : 'End';
  els.currentSymbol.textContent = currentSymbol;
  els.currentNfaStates.textContent = formatSet([...sim.currentNfaStates]);
  els.currentDfaState.textContent = sim.currentDfaState != null ? `D${sim.currentDfaState}` : 'Dead';
  els.simulationResult.textContent = sim.finished
    ? (sim.accepted ? 'Accepted — belongs to regex' : 'Rejected — does not belong')
    : 'Running';
  if (!sim.finished) {
    els.belongsResult.textContent = 'Checking...';
    els.belongsResult.className = 'result-neutral';
  } else {
    els.belongsResult.textContent = sim.accepted ? 'Yes' : 'No';
    els.belongsResult.className = sim.accepted ? 'result-yes' : 'result-no';
  }
  els.traceList.innerHTML = sim.history.map((step) => `<li><strong>${escapeHtml(step.symbol)}</strong> → NFA ${escapeHtml(formatSet(step.nfaStates))} | DFA ${step.dfaState != null ? `D${step.dfaState}` : 'Dead'}<br><span>${escapeHtml(step.note)}</span></li>`).join('');
}

function highlightSimulationGraphs() {
  const sim = state.simulation;
  renderAutomatonGraph(els.nfaGraph, state.nfa, {
    startState: state.nfa.startState,
    acceptStates: new Set([state.nfa.acceptState]),
    activeStates: sim ? sim.currentNfaStates : new Set(),
    useSetLabels: false,
    titlePrefix: 'q',
  });
  renderAutomatonGraph(els.dfaGraph, state.dfa, {
    startState: state.dfa.startState,
    acceptStates: state.dfa.acceptStates,
    activeStates: sim && sim.currentDfaState != null ? new Set([sim.currentDfaState]) : new Set(),
    useSetLabels: true,
    stateLabels: state.dfa.stateLabels,
    titlePrefix: 'D',
  });
}

function renderAutomatonGraph(container, automaton, options = {}) {
  if (!automaton) {
    container.innerHTML = '<div class="placeholder">No automaton available.</div>';
    return;
  }

  const states = [...automaton.states];
  if (!states.length) {
    container.innerHTML = '<div class="placeholder">No states to display yet.</div>';
    return;
  }

  const acceptStates = options.acceptStates || new Set();
  const activeStates = options.activeStates || new Set();
  const positions = computeGraphLayout(automaton, options.startState);
  const edgeAccumulator = [];
  for (const [from, transMap] of Object.entries(automaton.transitions || {})) {
    for (const [symbol, targets] of Object.entries(transMap || {})) {
      const targetList = Array.isArray(targets) ? targets : [targets];
      targetList.forEach((to) => edgeAccumulator.push({ from: Number(from), to: Number(to), symbol }));
    }
  }

  const pairGroups = new Map();
  edgeAccumulator.forEach((edge) => {
    const key = edge.from <= edge.to ? `${edge.from}-${edge.to}` : `${edge.to}-${edge.from}`;
    if (!pairGroups.has(key)) pairGroups.set(key, []);
    pairGroups.get(key).push(edge);
  });
  pairGroups.forEach((edges) => {
    edges.forEach((edge, idx) => {
      edge.offsetIndex = idx;
      edge.groupSize = edges.length;
      edge.hasReverse = edges.some((other) => other !== edge && other.from === edge.to && other.to === edge.from);
    });
  });

  const xs = Object.values(positions).map((p) => p.x);
  const ys = Object.values(positions).map((p) => p.y);
  const width = Math.max(980, Math.max(...xs) + 180);
  const height = Math.max(520, Math.max(...ys) + 180);
  const svg = [`<svg width="${width}" height="${height}" viewBox="0 0 ${width} ${height}" xmlns="http://www.w3.org/2000/svg">`];
  svg.push(`<defs>
    <marker id="arrowhead" markerWidth="10" markerHeight="8" refX="8.5" refY="4" orient="auto">
      <path d="M0,0 L10,4 L0,8 z" fill="#8aa2d2" />
    </marker>
  </defs>`);

  const startPos = positions[options.startState];
  if (startPos) {
    svg.push(`<line x1="${startPos.x - 78}" y1="${startPos.y}" x2="${startPos.x - 34}" y2="${startPos.y}" stroke="#8aa2d2" stroke-width="2.5" marker-end="url(#arrowhead)"/>`);
  }

  edgeAccumulator.forEach((edge) => {
    const fromPos = positions[edge.from];
    const toPos = positions[edge.to];
    if (!fromPos || !toPos) return;

    if (edge.from === edge.to) {
      const loopTop = fromPos.y - 58;
      svg.push(`<path d="M ${fromPos.x - 18} ${fromPos.y - 22} C ${fromPos.x - 62} ${loopTop - 18}, ${fromPos.x + 62} ${loopTop - 18}, ${fromPos.x + 18} ${fromPos.y - 22}" fill="none" stroke="#9cb2db" stroke-width="2.3" marker-end="url(#arrowhead)"/>`);
      appendEdgeLabel(svg, fromPos.x, loopTop - 26 - edge.offsetIndex * 16, edge.symbol);
      return;
    }

    const dx = toPos.x - fromPos.x;
    const dy = toPos.y - fromPos.y;
    const angle = Math.atan2(dy, dx);
    const radius = 28;
    const startX = fromPos.x + Math.cos(angle) * radius;
    const startY = fromPos.y + Math.sin(angle) * radius;
    const endX = toPos.x - Math.cos(angle) * radius;
    const endY = toPos.y - Math.sin(angle) * radius;

    let curvature = 0;
    if (edge.hasReverse) curvature = edge.from < edge.to ? -34 : 34;
    if (edge.groupSize > 1) curvature += (edge.offsetIndex - (edge.groupSize - 1) / 2) * 18;
    if (Math.abs(dx) < 90) curvature += edge.from < edge.to ? 24 : -24;

    const midX = (startX + endX) / 2;
    const midY = (startY + endY) / 2;
    const nx = -dy / (Math.hypot(dx, dy) || 1);
    const ny = dx / (Math.hypot(dx, dy) || 1);
    const cx = midX + nx * curvature;
    const cy = midY + ny * curvature;
    svg.push(`<path d="M ${startX} ${startY} Q ${cx} ${cy} ${endX} ${endY}" fill="none" stroke="#9cb2db" stroke-width="2.15" marker-end="url(#arrowhead)"/>`);
    appendEdgeLabel(svg, midX + nx * (curvature + 18), midY + ny * (curvature + 18), edge.symbol);
  });

  states.forEach((sid) => {
    const pos = positions[sid];
    const isAccept = acceptStates.has(sid);
    const isActive = activeStates.has(sid);
    const fill = isActive ? '#dce9ff' : '#ffffff';
    const stroke = isActive ? '#2f6fed' : '#8ea4cc';
    svg.push(`<circle cx="${pos.x}" cy="${pos.y}" r="28" fill="${fill}" stroke="${stroke}" stroke-width="3"/>`);
    if (isAccept) svg.push(`<circle cx="${pos.x}" cy="${pos.y}" r="21" fill="none" stroke="${stroke}" stroke-width="2"/>`);
    const mainLabel = options.useSetLabels ? `${options.titlePrefix || 'D'}${sid}` : `${options.titlePrefix || 'q'}${sid}`;
    svg.push(`<text x="${pos.x}" y="${pos.y + 4}" text-anchor="middle" class="node-title">${escapeHtml(mainLabel)}</text>`);
    if (options.useSetLabels) {
      const sub = formatDfaLabel(options.stateLabels[sid]);
      appendNodeSubtitle(svg, pos.x, pos.y + 48, splitSetLabel(sub));
    }
  });

  svg.push('</svg>');
  container.innerHTML = svg.join('');
}

function appendEdgeLabel(svg, x, y, symbol) {
  const text = escapeHtml(symbol);
  const w = Math.max(24, String(symbol).length * 8 + 14);
  svg.push(`<rect x="${x - w / 2}" y="${y - 12}" width="${w}" height="18" rx="9" class="edge-label-bg"/>`);
  svg.push(`<text x="${x}" y="${y + 1}" text-anchor="middle" class="edge-label">${text}</text>`);
}

function computeGraphLayout(automaton, startState) {
  const states = [...automaton.states].sort((a,b)=>a-b);
  const levels = {};
  const outgoing = automaton.transitions || {};
  const initial = startState != null ? startState : states[0];
  const queue = [initial];
  levels[initial] = 0;
  while (queue.length) {
    const current = queue.shift();
    const maps = outgoing[current] || {};
    Object.values(maps).flat().forEach((target) => {
      if (levels[target] == null) {
        levels[target] = levels[current] + 1;
        queue.push(target);
      }
    });
  }
  states.forEach((sid, index) => { if (levels[sid] == null) levels[sid] = Math.floor(index / 3); });
  const grouped = {};
  states.forEach((sid) => {
    const level = levels[sid];
    grouped[level] = grouped[level] || [];
    grouped[level].push(sid);
  });
  const positions = {};
  const sortedLevels = Object.keys(grouped).map(Number).sort((a,b)=>a-b);
  const levelWidth = 210;
  const rowGap = 122;
  sortedLevels.forEach((level) => {
    const bucket = grouped[level].sort((a,b)=>a-b);
    bucket.forEach((sid, idx) => {
      positions[sid] = {
        x: 110 + level * levelWidth,
        y: 88 + idx * rowGap + (level % 2) * 18,
      };
    });
  });
  return positions;
}

function splitSetLabel(label) {
  const raw = String(label);
  if (raw.length <= 20) return [raw];
  const inner = raw.startsWith('{') && raw.endsWith('}') ? raw.slice(1, -1) : raw;
  const parts = inner.split(',').map((p) => p.trim()).filter(Boolean);
  if (parts.length <= 1) return [raw];
  const lines = [];
  let current = '';
  parts.forEach((part) => {
    const next = current ? `${current}, ${part}` : part;
    if (next.length > 16 && current) {
      lines.push(current);
      current = part;
    } else {
      current = next;
    }
  });
  if (current) lines.push(current);
  if (lines.length === 1) return [`{${lines[0]}}`];
  lines[0] = `{${lines[0]}`;
  lines[lines.length - 1] = `${lines[lines.length - 1]}}`;
  if (lines.length > 3) {
    return [lines[0], lines[1], lines.slice(2).join(', ').replace(/\}$/, '') + ', …}'];
  }
  return lines;
}

function appendNodeSubtitle(svg, x, y, lines) {
  const cleanLines = (Array.isArray(lines) ? lines : [String(lines)]).slice(0, 3);
  const width = Math.max(90, ...cleanLines.map((line) => Math.min(190, line.length * 7.1 + 20)));
  const height = cleanLines.length * 16 + 12;
  const top = y - 12;
  svg.push(`<rect x="${x - width / 2}" y="${top}" width="${width}" height="${height}" rx="10" class="node-subtitle-bg"/>`);
  svg.push(`<text x="${x}" y="${y}" text-anchor="middle" class="node-subtitle">${cleanLines.map((line, idx) => `<tspan x="${x}" dy="${idx === 0 ? 0 : 14}">${escapeHtml(line)}</tspan>`).join('')}</text>`);
}

function validateRegex(regex) {
  if (!regex) throw new Error('Regex cannot be empty.');
  if (!/^[a-zA-Z0-9|*()\s]+$/.test(regex)) throw new Error('Only symbols, parentheses, |, and * are supported.');
  let balance = 0;
  const clean = regex.replace(/\s+/g, '');
  for (let i = 0; i < clean.length; i++) {
    const ch = clean[i];
    const prev = clean[i - 1];
    const next = clean[i + 1];
    if (ch === '(') balance++;
    if (ch === ')') balance--;
    if (balance < 0) throw new Error('Parentheses are unbalanced.');
    if (ch === '|' && (!prev || !next || prev === '|' || next === '|' || prev === '(' || next === ')')) throw new Error('Invalid placement of union operator.');
    if (ch === '*' && (!prev || prev === '|' || prev === '(')) throw new Error('Invalid placement of Kleene star.');
    if (ch === '(' && next === ')') throw new Error('Empty parentheses are not allowed.');
  }
  if (balance !== 0) throw new Error('Parentheses are unbalanced.');
}

class RegexParser {
  constructor(regex) { this.regex = regex.replace(/\s+/g, ''); }
  isSymbol(ch) { return /^[a-zA-Z0-9]$/.test(ch); }
  addConcatOperators() {
    let result = '';
    for (let i = 0; i < this.regex.length; i++) {
      const c1 = this.regex[i];
      const c2 = this.regex[i + 1];
      result += c1;
      if (!c2) continue;
      if ((this.isSymbol(c1) || c1 === ')' || c1 === '*') && (this.isSymbol(c2) || c2 === '(')) result += '.';
    }
    return result;
  }
  precedence(op) { return op === '*' ? 3 : op === '.' ? 2 : op === '|' ? 1 : 0; }
  toPostfix() {
    const formatted = this.addConcatOperators();
    const output = [];
    const stack = [];
    for (const token of formatted) {
      if (this.isSymbol(token)) output.push(token);
      else if (token === '(') stack.push(token);
      else if (token === ')') {
        while (stack.length && stack[stack.length - 1] !== '(') output.push(stack.pop());
        if (!stack.length) throw new Error('Mismatched parentheses in regex.');
        stack.pop();
      } else {
        while (stack.length && this.precedence(stack[stack.length - 1]) >= this.precedence(token) && token !== '*') output.push(stack.pop());
        stack.push(token);
      }
    }
    while (stack.length) {
      const top = stack.pop();
      if (top === '(') throw new Error('Mismatched parentheses in regex.');
      output.push(top);
    }
    return output;
  }
}

class ThompsonBuilder {
  static build(postfix) {
    let stateCounter = 0;
    const stack = [];
    const transitions = {};
    const states = new Set();
    const steps = [];

    const createState = () => {
      const id = stateCounter++;
      states.add(id);
      transitions[id] = transitions[id] || {};
      return id;
    };
    const addTransition = (from, symbol, to) => {
      transitions[from] = transitions[from] || {};
      transitions[from][symbol] = transitions[from][symbol] || [];
      if (!transitions[from][symbol].includes(to)) transitions[from][symbol].push(to);
    };
    const pushStep = (description, highlightStates = []) => {
      const top = stack[stack.length - 1] || null;
      steps.push({
        description,
        highlightStates,
        automaton: snapshotNfa({ states, transitions, startState: top ? top.start : null, acceptState: top ? top.accept : null }),
      });
    };

    postfix.forEach((token) => {
      if (/^[a-zA-Z0-9]$/.test(token)) {
        const start = createState();
        const accept = createState();
        addTransition(start, token, accept);
        stack.push({ start, accept });
        pushStep(`Create a basic fragment for symbol '${token}' with q${start} → q${accept}.`, [start, accept]);
      } else if (token === '.') {
        const b = stack.pop();
        const a = stack.pop();
        if (!a || !b) throw new Error('Malformed regex: concatenation error.');
        addTransition(a.accept, EPSILON, b.start);
        stack.push({ start: a.start, accept: b.accept });
        pushStep(`Concatenate the top two fragments by connecting q${a.accept} to q${b.start} with ε.`, [a.accept, b.start]);
      } else if (token === '|') {
        const b = stack.pop();
        const a = stack.pop();
        if (!a || !b) throw new Error('Malformed regex: union error.');
        const start = createState();
        const accept = createState();
        addTransition(start, EPSILON, a.start);
        addTransition(start, EPSILON, b.start);
        addTransition(a.accept, EPSILON, accept);
        addTransition(b.accept, EPSILON, accept);
        stack.push({ start, accept });
        pushStep(`Apply union: add new start q${start} and new accept q${accept}, then branch with ε-transitions.`, [start, accept, a.start, b.start]);
      } else if (token === '*') {
        const a = stack.pop();
        if (!a) throw new Error('Malformed regex: star error.');
        const start = createState();
        const accept = createState();
        addTransition(start, EPSILON, a.start);
        addTransition(start, EPSILON, accept);
        addTransition(a.accept, EPSILON, a.start);
        addTransition(a.accept, EPSILON, accept);
        stack.push({ start, accept });
        pushStep(`Apply Kleene star: add looping ε-paths around the fragment.`, [start, accept, a.start, a.accept]);
      }
    });

    if (stack.length !== 1) throw new Error('Malformed regex: incomplete construction.');
    const final = stack.pop();
    const automaton = snapshotNfa({ states, transitions, startState: final.start, acceptState: final.accept });
    steps.push({ description: `Final ε-NFA ready with start q${final.start} and accept q${final.accept}.`, highlightStates: [final.start, final.accept], automaton });
    return { automaton, steps };
  }
}

function subsetConstruction(nfa) {
  const alphabet = getAlphabet(nfa.transitions);
  const stateLabels = {};
  const transitions = {};
  const states = new Set();
  const acceptStates = new Set();
  const discoveryOrder = [];
  const steps = [];
  let nextId = 0;

  const startClosure = epsilonClosure(new Set([nfa.startState]), nfa.transitions);
  const setToKey = (set) => [...set].sort((a,b)=>a-b).join(',');
  const queue = [];
  const map = new Map();

  const addState = (set) => {
    const key = setToKey(set);
    if (map.has(key)) return map.get(key);
    const id = nextId++;
    map.set(key, id);
    stateLabels[id] = [...set].sort((a,b)=>a-b);
    states.add(id);
    discoveryOrder.push(id);
    if ([...set].includes(nfa.acceptState)) acceptStates.add(id);
    queue.push(id);
    return id;
  };

  const startState = addState(startClosure);
  steps.push({
    description: `Start with ε-closure(q${nfa.startState}) = ${formatSet([...startClosure])}, which becomes D${startState}.`,
    highlightStates: [startState],
    automaton: snapshotDfa({ states, transitions, startState, acceptStates, alphabet, stateLabels, discoveryOrder }),
  });

  while (queue.length) {
    const currentId = queue.shift();
    const currentSet = new Set(stateLabels[currentId]);
    transitions[currentId] = transitions[currentId] || {};

    for (const symbol of alphabet) {
      const moved = move(currentSet, symbol, nfa.transitions);
      const closure = epsilonClosure(moved, nfa.transitions);
      if (!closure.size) continue;
      const targetId = addState(closure);
      transitions[currentId][symbol] = targetId;
      steps.push({
        description: `From D${currentId} = ${formatSet([...currentSet])}, on '${symbol}' move to ${formatSet([...moved])}, then ε-close to ${formatSet([...closure])} = D${targetId}.`,
        highlightStates: [currentId, targetId],
        automaton: snapshotDfa({ states, transitions, startState, acceptStates, alphabet, stateLabels, discoveryOrder }),
      });
    }
  }

  const automaton = snapshotDfa({ states, transitions, startState, acceptStates, alphabet, stateLabels, discoveryOrder });
  steps.push({ description: 'Final DFA ready after all reachable subset states were processed.', highlightStates: [startState], automaton });
  return { automaton, steps };
}

function minimizeDfa(dfa) {
  const alphabet = [...dfa.alphabet];
  let partitions = [new Set(dfa.acceptStates), new Set([...dfa.states].filter((s) => !dfa.acceptStates.has(s)))].filter((s) => s.size);
  let changed = true;
  while (changed) {
    changed = false;
    const nextPartitions = [];
    for (const group of partitions) {
      const buckets = new Map();
      for (const stateId of group) {
        const signature = alphabet.map((sym) => {
          const target = dfa.transitions[stateId]?.[sym];
          return partitions.findIndex((part) => target != null && part.has(target));
        }).join('|');
        if (!buckets.has(signature)) buckets.set(signature, new Set());
        buckets.get(signature).add(stateId);
      }
      nextPartitions.push(...buckets.values());
      if (buckets.size > 1) changed = true;
    }
    partitions = nextPartitions;
  }

  const stateMap = new Map();
  partitions.forEach((group, idx) => group.forEach((sid) => stateMap.set(sid, idx)));
  const transitions = {};
  const states = new Set(partitions.map((_, idx) => idx));
  const acceptStates = new Set();
  partitions.forEach((group, idx) => {
    const rep = [...group][0];
    transitions[idx] = {};
    alphabet.forEach((sym) => {
      const target = dfa.transitions[rep]?.[sym];
      if (target != null) transitions[idx][sym] = stateMap.get(target);
    });
    if ([...group].some((sid) => dfa.acceptStates.has(sid))) acceptStates.add(idx);
  });
  return {
    states,
    transitions,
    startState: stateMap.get(dfa.startState),
    acceptStates,
    alphabet: new Set(alphabet),
    stateLabels: Object.fromEntries(partitions.map((group, idx) => [idx, `(${[...group].map((sid) => 'D' + sid).join(', ')})`])),
    discoveryOrder: [...states],
  };
}

function epsilonClosure(initialSet, transitions) {
  const closure = new Set(initialSet);
  const stack = [...initialSet];
  while (stack.length) {
    const stateId = stack.pop();
    const epsilonTargets = transitions[stateId]?.[EPSILON] || [];
    epsilonTargets.forEach((target) => {
      if (!closure.has(target)) {
        closure.add(target);
        stack.push(target);
      }
    });
  }
  return closure;
}

function move(stateSet, symbol, transitions) {
  const result = new Set();
  stateSet.forEach((sid) => {
    const targets = transitions[sid]?.[symbol] || [];
    targets.forEach((target) => result.add(target));
  });
  return result;
}

function getAlphabet(transitions) {
  const alphabet = new Set();
  Object.values(transitions).forEach((map) => {
    Object.keys(map).forEach((sym) => { if (sym !== EPSILON) alphabet.add(sym); });
  });
  return alphabet;
}

function snapshotNfa({ states, transitions, startState, acceptState }) {
  const snapTransitions = {};
  [...states].forEach((sid) => {
    snapTransitions[sid] = {};
    const map = transitions[sid] || {};
    Object.entries(map).forEach(([sym, targets]) => { snapTransitions[sid][sym] = [...targets]; });
  });
  return { states: new Set(states), transitions: snapTransitions, startState, acceptState };
}

function snapshotDfa({ states, transitions, startState, acceptStates, alphabet, stateLabels, discoveryOrder }) {
  const snapTransitions = {};
  [...states].forEach((sid) => {
    snapTransitions[sid] = { ...(transitions[sid] || {}) };
  });
  return {
    states: new Set(states),
    transitions: snapTransitions,
    startState,
    acceptStates: new Set(acceptStates),
    alphabet: new Set(alphabet),
    stateLabels: JSON.parse(JSON.stringify(stateLabels)),
    discoveryOrder: [...discoveryOrder],
  };
}

function formatDfaLabel(label) {
  if (label == null) return '∅';
  if (Array.isArray(label)) return formatSet(label);
  return String(label);
}

function formatSet(items) {
  return `{${[...items].join(', ')}}`;
}

function escapeHtml(value) {
  return String(value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function clamp(value, min, max) { return Math.max(min, Math.min(max, value)); }

init();
