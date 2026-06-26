"use strict";

/* ================================================================
   JOGO DA GAIOLA — app.js
   Divisão pelo Método das Caixas | 2º, 3º e 4º anos
   ================================================================ */

// ────────────────────────────────────────────────────────────────
// CONFIGURAÇÃO DOS NÍVEIS
// ────────────────────────────────────────────────────────────────

const LEVELS = {
  easy: {
    label: "Fácil",
    generate() {
      const divisor = pick([2, 3]);
      let dividend = rand(2, 39);
      while (dividend % divisor !== 0) dividend = rand(2, 39);
      return { dividend, divisor, isDecimal: false };
    },
  },
  medium: {
    label: "Médio",
    generate() {
      const divisor = pick([2, 3, 4, 5]);
      const dividend = rand(12, 99);
      return { dividend, divisor, isDecimal: false };
    },
  },
  hard: {
    label: "Difícil",
    generate() {
      const divisor = pick([2, 3, 4, 5]);
      let dividend = rand(100, 999);
      while (dividend % divisor === 0) dividend = rand(100, 999);
      return { dividend, divisor, isDecimal: false };
    },
  },
  challenge: {
    label: "Desafio",
    generate() {
      const divisor = pick([2, 4, 5]);
      let dividend = rand(11, 199);
      while (dividend % divisor === 0) dividend = rand(11, 199);
      return { dividend, divisor, isDecimal: true };
    },
  },
};

const LEVEL_NAMES = ["easy", "medium", "hard", "challenge"];

const DIGIT_LABELS = {
  1: ["Unidades"],
  2: ["Dezenas", "Unidades"],
  3: ["Centenas", "Dezenas", "Unidades"],
};

const ERROR_MSGS = [
  "Hmm, não é esse! Tenta de novo! 💪",
  "Quase lá! Pensa mais um pouquinho! 🤔",
  "Você consegue! Mais uma tentativa! 🌟",
  'Precisando de ajuda? Clica em "Ver Resposta"! 💡',
];

const SUCCESS_POOL = [
  { emoji: "🏆", title: "Incrível!", sub: "Você dominou a gaiola!" },
  { emoji: "🌟", title: "Parabéns!", sub: "Continue assim!" },
  { emoji: "🚀", title: "Brilhante!", sub: "Você é um mestre!" },
  { emoji: "🎉", title: "Arrasou!", sub: "Que divisão linda!" },
  { emoji: "🦸", title: "Super-herói!", sub: "Divisão resolvida!" },
];

// ────────────────────────────────────────────────────────────────
// ESTADO GLOBAL
// ────────────────────────────────────────────────────────────────

const state = {
  mode: null, // 'student' | 'teacher'
  level: null, // key ou 'teacher'
  question: null, // objeto da questão atual

  stepIdx: 0, // índice da caixa inteira atual
  decIdx: 0, // índice da caixa decimal atual
  isDecPhase: false,
  inputType: "quotient", // 'quotient' | 'remainder'

  buffer: "",
  errors: 0,

  session: { correct: 0, total: 0 },
  solved: false,
};

// ────────────────────────────────────────────────────────────────
// UTILITÁRIOS
// ────────────────────────────────────────────────────────────────

function rand(min, max) {
  return Math.floor(Math.random() * (max - min + 1)) + min;
}
function pick(arr) {
  return arr[Math.floor(Math.random() * arr.length)];
}
function el(id) {
  return document.getElementById(id);
}
function sleep(ms) {
  return new Promise((r) => setTimeout(r, ms));
}

function showScreen(id) {
  document
    .querySelectorAll(".screen")
    .forEach((s) => s.classList.remove("active"));
  const t = el(id);
  if (t) t.classList.add("active");
  window.scrollTo(0, 0);
}

// ────────────────────────────────────────────────────────────────
// PERSISTÊNCIA DE PONTUAÇÃO
// ────────────────────────────────────────────────────────────────

const SCORE_KEY = "gaiola_v1_scores";

function loadScores() {
  try {
    const d = JSON.parse(localStorage.getItem(SCORE_KEY));
    if (d && typeof d === "object") return d;
  } catch {
    /* ignore */
  }
  return LEVEL_NAMES.reduce((acc, l) => {
    acc[l] = { c: 0, t: 0 };
    return acc;
  }, {});
}

function saveScores(scores) {
  try {
    localStorage.setItem(SCORE_KEY, JSON.stringify(scores));
  } catch {
    /* ignore */
  }
}

function recordScore(level, correct) {
  if (!LEVEL_NAMES.includes(level)) return;
  const scores = loadScores();
  scores[level].t++;
  if (correct) scores[level].c++;
  saveScores(scores);
}

function scoreColor(pct) {
  const hue = Math.round(pct * 1.2);
  return `hsl(${hue},78%,55%)`;
}

function renderLevelScores() {
  const scores = loadScores();
  LEVEL_NAMES.forEach((level) => {
    const d = scores[level];
    const pct = d.t > 0 ? Math.round((d.c / d.t) * 100) : 0;
    const fill = el(`fill-${level}`);
    const stars = el(`stars-${level}`);
    const label = el(`label-${level}`);
    if (!fill || !stars || !label) return;
    fill.style.width = d.t > 0 ? `${pct}%` : "0%";
    fill.style.backgroundColor = scoreColor(pct);
    if (d.t === 0) {
      stars.textContent = "☆☆☆";
      label.textContent = "Sem dados";
    } else {
      stars.textContent = pct >= 80 ? "⭐⭐⭐" : pct >= 50 ? "⭐⭐☆" : "⭐☆☆";
      label.textContent = `${d.c} de ${d.t} certas`;
    }
  });
}

// ────────────────────────────────────────────────────────────────
// MATEMÁTICA DA DIVISÃO
// ────────────────────────────────────────────────────────────────

function buildQuestion(dividend, divisor, isDecimal) {
  const digits = String(dividend).split("").map(Number);
  const steps = [];
  let carry = 0;

  for (const digit of digits) {
    const value = carry * 10 + digit;
    const quotient = Math.floor(value / divisor);
    const remainder = value % divisor;
    steps.push({ digit, carry, value, quotient, remainder });
    carry = remainder;
  }

  const decSteps = [];
  if (isDecimal) {
    let r = carry;
    for (let i = 0; i < 2 && r > 0; i++) {
      const value = r * 10;
      const quotient = Math.floor(value / divisor);
      const remainder = value % divisor;
      decSteps.push({ value, quotient, remainder });
      r = remainder;
    }
  }

  // Resultado final em texto
  const intPart = parseInt(steps.map((s) => s.quotient).join(""), 10);
  const lastRem = steps[steps.length - 1].remainder;
  let result;
  if (isDecimal && decSteps.length > 0) {
    result = `${intPart},${decSteps.map((s) => s.quotient).join("")}`;
  } else if (!isDecimal && lastRem > 0) {
    result = `${intPart} resto ${lastRem}`;
  } else {
    result = `${intPart}`;
  }

  return { dividend, divisor, digits, steps, decSteps, isDecimal, result };
}

function generateQuestion(level) {
  const { dividend, divisor, isDecimal } = LEVELS[level].generate();
  return buildQuestion(dividend, divisor, isDecimal);
}

// ────────────────────────────────────────────────────────────────
// NAVEGAÇÃO ENTRE TELAS
// ────────────────────────────────────────────────────────────────

function showHome() {
  showScreen("screen-home");
}
function showLevelSelect() {
  renderLevelScores();
  showScreen("screen-level");
}
function showCustomInput() {
  el("custom-error").style.display = "none";
  showScreen("screen-custom");
}
function exitGame() {
  clearOverlay();
  state.mode === "custom" ? showHome() : showLevelSelect();
}

// ────────────────────────────────────────────────────────────────
// INÍCIO DO JOGO
// ────────────────────────────────────────────────────────────────

function startGame(level) {
  state.mode = "student";
  state.level = level;
  state.session = { correct: 0, total: 0 };
  el("game-badge").textContent = LEVELS[level].label;
  state.question = generateQuestion(level);
  renderGame();
  showScreen("screen-game");
}

function startCustomGame() {
  const dividend = parseInt(el("c-dividend").value);
  const divisor = parseInt(el("c-divisor").value);
  const isDecimal =
    document.querySelector('input[name="c-type"]:checked').value === "decimal";
  const errEl = el("custom-error");
  errEl.style.display = "none";

  if (!dividend || dividend < 1 || dividend > 999) {
    errEl.textContent = "⚠️ O dividendo deve ser de 1 a 999.";
    errEl.style.display = "block";
    return;
  }
  if (!divisor || divisor < 2 || divisor > 9) {
    errEl.textContent = "⚠️ O divisor deve ser de 2 a 9.";
    errEl.style.display = "block";
    return;
  }
  if (isDecimal) {
    // Verifica dízima: simula 2 passos decimais
    let r = dividend % divisor;
    for (let i = 0; i < 2; i++) r = (r * 10) % divisor;
    if (r !== 0) {
      errEl.textContent =
        '⚠️ Essa divisão gera uma dízima periódica (infinita). Escolha outros números ou o modo "Inteiro".';
      errEl.style.display = "block";
      return;
    }
  }

  state.mode = "custom";
  state.level = "custom";
  state.session = { correct: 0, total: 0 };
  el("game-badge").textContent = "✏️ Personalizada";
  state.question = buildQuestion(dividend, divisor, isDecimal);
  renderGame();
  showScreen("screen-game");
}

// ────────────────────────────────────────────────────────────────
// RENDERIZAÇÃO DO JOGO
// ────────────────────────────────────────────────────────────────

function renderGame() {
  const q = state.question;
  Object.assign(state, {
    stepIdx: 0,
    decIdx: 0,
    isDecPhase: false,
    inputType: "quotient",
    buffer: "",
    errors: 0,
    solved: false,
  });

  el("eq-dividend").textContent = q.dividend;
  el("eq-divisor").textContent = q.divisor;
  el("eq-result").textContent = "?";
  el("g-div-val").textContent = q.divisor;
  el("q-hint").textContent = "Preencha as caixas da gaiola!";
  el("chip-val").textContent = state.session.correct;
  el("btn-hint").style.display = "none";
  el("btn-next").style.display = "none";
  setFeedback("", "");
  updateSessionBar();

  // Barra de aproveitamento: oculta no modo professor
  el("session-bar").style.visibility =
    state.mode === "teacher" ? "hidden" : "visible";

  buildGaiola(q);
  activateCage(0, false);
}

// ──────────────────────────────────────────────────────────────
// GAIOLA – Layout Tradicional (substitui buildCages + makeCage)
// ──────────────────────────────────────────────────────────────

function buildGaiola(q) {
  const gDividend = el("g-dividend");
  const gQuotientRow = el("g-quotient-row");
  const gSteps = el("g-steps");
  const gDecSteps = el("g-dec-steps");
  const gDecLabel = el("g-dec-label");

  gDividend.innerHTML = "";
  gQuotientRow.innerHTML = "";
  gSteps.innerHTML = "";
  gDecSteps.innerHTML = "";
  if (gDecLabel) {
    gDecLabel.style.display = "none";
  }
  if (gDecSteps) {
    gDecSteps.style.display = "none";
  }

  // Dígitos do dividendo
  q.digits.forEach((d, i) => {
    const s = document.createElement("span");
    s.className = "g-dd";
    s.id = `g-dd-${i}`;
    s.textContent = d;
    gDividend.appendChild(s);
  });

  // Inputs do quociente (parte inteira) → ficam no lado direito da gaiola
  q.steps.forEach((_, i) => {
    gQuotientRow.appendChild(makeQInput(`q-${i}`, i, false));
  });

  // Vírgula + inputs decimais (ocultos até entrar na fase decimal)
  if (q.isDecimal && q.decSteps.length > 0) {
    const comma = document.createElement("span");
    comma.className = "g-dec-comma-q";
    comma.id = "g-dec-comma-q";
    comma.textContent = ",";
    gQuotientRow.appendChild(comma);

    q.decSteps.forEach((_, i) => {
      const inp = makeQInput(`q-dec-${i}`, i, true);
      inp.style.display = "none";
      gQuotientRow.appendChild(inp);
    });
  }

  // Passos inteiros (cascata de subtrações à esquerda)
  q.steps.forEach((step, i) => gSteps.appendChild(makeStep(step, i, false)));

  // Passos decimais (ocultos)
  if (q.isDecimal && q.decSteps.length > 0) {
    q.decSteps.forEach((step, i) =>
      gDecSteps.appendChild(makeStep(step, i, true)),
    );
  }
}

function makeQInput(id, index, isDecimal) {
  const inp = document.createElement("div");
  inp.className = "cage-input g-qi";
  inp.id = id;
  inp.textContent = "?";
  inp.setAttribute("role", "button");
  inp.onclick = () => onInputClick("quotient", index, isDecimal);
  return inp;
}

function makeStep(step, index, isDecimal) {
  const DIGIT_W = 38; // mesma largura de .g-dd
  const prefix = isDecimal ? "dec-" : "";
  const div = document.createElement("div");
  div.className = "g-step locked";
  div.id = `cage-${prefix}${index}`; // mantém o ID original!

  // Largura do passo: cresce 1 coluna por dígito percorrido
  // inteiro: (index+1) colunas; decimal: 2 colunas (valor sempre 2 dígitos, ex: 10, 30)
  div.style.width = isDecimal
    ? `${DIGIT_W * 2}px`
    : `${DIGIT_W * (index + 1)}px`;

  // Valor parcial (carry + dígito) — ocupa 100% da largura do passo
  const sv = document.createElement("div");
  sv.className = "g-sv";
  sv.id = `cageval-${prefix}${index}`;

  if (isDecimal) {
    // Caixa decimal: mostra o valor completo (ex: 10, 30)
    const num = document.createElement("span");
    num.className = "g-digit-v";
    num.textContent = step.value;
    sv.appendChild(num);
  } else {
    // Carry (fica oculto até a animação revelar)
    const carryEl = document.createElement("span");
    carryEl.className = "g-carry";
    carryEl.id = `carry-${index}`;
    sv.appendChild(carryEl);
    // Dígito principal do dividendo
    const digitEl = document.createElement("span");
    digitEl.className = "g-digit-v"; // width:38px, text-align:center
    digitEl.textContent = step.digit;
    sv.appendChild(digitEl);
  }
  div.appendChild(sv);

  // Linha de subtração: − [produto] (oculta até quociente ser preenchido)
  const subEl = document.createElement("div");
  subEl.className = "g-sub";
  subEl.id = `g-sub-${prefix}${index}`;
  const minus = document.createElement("span");
  minus.className = "g-minus";
  minus.textContent = "−";
  const prod = document.createElement("span");
  prod.className = "g-prod";
  prod.id = `g-prod-${prefix}${index}`;
  prod.textContent = "?";
  subEl.appendChild(minus);
  subEl.appendChild(prod);
  div.appendChild(subEl);

  // Traço horizontal (100% da largura do passo)
  const line = document.createElement("div");
  line.className = "g-sline";
  div.appendChild(line);

  // Input do resto (1 dígito, alinhado à direita pelo align-items:flex-end do passo)
  const remInp = document.createElement("div");
  remInp.className = "cage-input g-ri";
  remInp.id = `r-${prefix}${index}`;
  remInp.textContent = "?";
  remInp.setAttribute("role", "button");
  remInp.onclick = () => onInputClick("remainder", index, isDecimal);
  div.appendChild(remInp);

  // Elemento para exibir a explicação pedagógica ao lado do passo
  const expEl = document.createElement("div");
  expEl.className = "g-step-exp";
  expEl.id = `exp-${prefix}${index}`;
  div.appendChild(expEl);

  return div;
}

function showStepExp(idx, isDecimal, msg) {
  const prefix = isDecimal ? "dec-" : "";
  const expEl = el(`exp-${prefix}${idx}`);
  if (!expEl) return;
  if (msg) {
    expEl.innerHTML = msg;
    expEl.classList.add("visible");
  } else {
    expEl.classList.remove("visible");
  }
}

// ────────────────────────────────────────────────────────────────
// ATIVAÇÃO DAS CAIXAS
// ────────────────────────────────────────────────────────────────

function activateCage(idx, isDecimal) {
  const prefix = isDecimal ? "dec-" : "";
  const stepDiv = el(`cage-${prefix}${idx}`);
  if (!stepDiv) return;

  stepDiv.classList.remove("locked");
  stepDiv.classList.add("cage-active");

  state.isDecPhase = isDecimal;
  state.stepIdx = isDecimal ? state.stepIdx : idx;
  state.decIdx = isDecimal ? idx : 0;
  state.inputType = "quotient";
  state.buffer = "";
  state.errors = 0;

  // Mostra carry no valor do passo (caixas inteiras não-primeiras)
  if (!isDecimal && idx > 0) {
    const carry = state.question.steps[idx].carry;
    const carryEl = el(`carry-${idx}`);
    if (carryEl && carry > 0) {
      carryEl.textContent = carry;
      carryEl.style.display = "inline";
    }
  }

  setActiveInput("quotient", idx, isDecimal);

  // Mensagem pedagógica baseada no passo atual
  const step = isDecimal ? state.question.decSteps[idx] : state.question.steps[idx];
  const val = step.value;
  const div = state.question.divisor;
  if (isDecimal) {
    if (idx === 0) {
      showStepExp(idx, isDecimal, `Colocamos a vírgula no resultado e um <b>0</b> no resto para continuar a conta!<br><br>Quantas vezes o <b>${div}</b> cabe em <b>${val}</b>?`);
    } else {
      showStepExp(idx, isDecimal, `Ainda tem resto! Colocamos mais um <b>0</b>.<br><br>Quantas vezes o <b>${div}</b> cabe em <b>${val}</b>?`);
    }
  } else {
    showStepExp(idx, isDecimal, `Quantas vezes é possível dividir <b>${val}</b> por <b>${div}</b>?`);
  }
}

function setActiveInput(type, idx, isDecimal) {
  document
    .querySelectorAll(".cage-input.is-active")
    .forEach((e) => e.classList.remove("is-active"));
  const prefix = isDecimal ? "dec-" : "";
  const t = type === "quotient" ? "q" : "r";
  const inp = el(`${t}-${prefix}${idx}`);
  if (!inp) return;
  inp.classList.add("is-active");
  inp.textContent = state.buffer || "_";
}

function onInputClick(type, idx, isDecimal) {
  if (state.solved) return;
  const curIdx = state.isDecPhase ? state.decIdx : state.stepIdx;
  if (isDecimal !== state.isDecPhase || idx !== curIdx) return;
  if (type === "remainder" && state.inputType === "quotient") return;
  state.inputType = type;
  state.buffer = "";
  setActiveInput(type, idx, isDecimal);
  
  const step = isDecimal ? state.question.decSteps[idx] : state.question.steps[idx];
  const val = step.value;
  const div = state.question.divisor;
  if (type === "quotient") {
    if (isDecimal) {
      if (idx === 0) {
        showStepExp(idx, isDecimal, `Colocamos a vírgula no resultado e um <b>0</b> no resto!<br><br>Quantas vezes o <b>${div}</b> cabe em <b>${val}</b>?`);
      } else {
        showStepExp(idx, isDecimal, `Acrescentamos mais um <b>0</b> ao resto!<br><br>Quantas vezes o <b>${div}</b> cabe em <b>${val}</b>?`);
      }
    } else {
      showStepExp(idx, isDecimal, `Quantas vezes é possível dividir <b>${val}</b> por <b>${div}</b>?`);
    }
  } else {
    const prod = step.quotient * div;
    showStepExp(idx, isDecimal, `O <b>${prod}</b> é o resultado de <b>${step.quotient} × ${div}</b>.<br><br>Quanto sobra se tirarmos <b>${prod}</b> de <b>${val}</b>?`);
  }
}

// ────────────────────────────────────────────────────────────────
// TECLADO VIRTUAL
// ────────────────────────────────────────────────────────────────

function pressKey(key) {
  if (state.solved) return;
  const prefix = state.isDecPhase ? "dec-" : "";
  const idx = state.isDecPhase ? state.decIdx : state.stepIdx;
  const t = state.inputType === "quotient" ? "q" : "r";
  const inp = el(`${t}-${prefix}${idx}`);
  if (!inp) return;

  if (key === "del") {
    state.buffer = "";
    inp.textContent = "_";
    inp.classList.remove("is-filled", "is-wrong");
  } else {
    state.buffer = key; // sempre 1 dígito
    inp.textContent = key;
    inp.classList.remove("is-wrong");
    inp.classList.add("is-filled");
  }
}

function confirmInput() {
  if (state.solved) return;
  if (state.buffer === "") {
    setFeedback("Digite um número primeiro! 🔢", "msg-err");
    return;
  }
  validateInput();
}

// ────────────────────────────────────────────────────────────────
// VALIDAÇÃO
// ────────────────────────────────────────────────────────────────

function validateInput() {
  const entered = parseInt(state.buffer);
  const idx = state.isDecPhase ? state.decIdx : state.stepIdx;
  const step = state.isDecPhase
    ? state.question.decSteps[idx]
    : state.question.steps[idx];
  const expected =
    state.inputType === "quotient" ? step.quotient : step.remainder;

  if (entered === expected) {
    onCorrect(idx);
  } else {
    onWrong(idx);
  }
}

function onCorrect(idx) {
  const isDecimal = state.isDecPhase;
  const prefix = isDecimal ? "dec-" : "";
  const t = state.inputType === "quotient" ? "q" : "r";
  const inp = el(`${t}-${prefix}${idx}`);
  if (inp) {
    inp.classList.remove("is-active", "is-filled", "is-wrong");
    inp.classList.add("is-correct");
  }

  state.errors = 0;
  state.buffer = "";

  if (state.inputType === "quotient") {
    // Mostra o produto (quociente × divisor) no passo — exatamente como o professor escreve
    const step = isDecimal
      ? state.question.decSteps[idx]
      : state.question.steps[idx];
    const product = step.quotient * state.question.divisor;
    const subEl = el(`g-sub-${prefix}${idx}`);
    const prodEl = el(`g-prod-${prefix}${idx}`);
    if (prodEl) prodEl.textContent = product;
    if (subEl) subEl.classList.add("visible");

    // Explicação pedagógica da subtração
    const msg = `O <b>${product}</b> é o resultado de <b>${step.quotient} × ${state.question.divisor}</b>.<br><br>Quanto sobra se subtrairmos <b>${product}</b> de <b>${step.value}</b>?`;
    showStepExp(idx, isDecimal, msg);
    
    state.inputType = "remainder";
    setActiveInput("remainder", idx, isDecimal);
  } else {
    completeCage(idx, isDecimal);
  }
}

function onWrong(idx) {
  const isDecimal = state.isDecPhase;
  const prefix = isDecimal ? "dec-" : "";
  const t = state.inputType === "quotient" ? "q" : "r";
  const inp = el(`${t}-${prefix}${idx}`);

  if (inp) {
    inp.classList.remove("is-filled");
    inp.classList.add("is-wrong");
    setTimeout(() => {
      if (inp) {
        inp.classList.remove("is-wrong");
        inp.textContent = "_";
      }
    }, 500);
  }

  state.errors++;
  state.buffer = "";

  const msgIdx = Math.min(state.errors - 1, ERROR_MSGS.length - 1);
  setFeedback(ERROR_MSGS[msgIdx], "msg-err");

  if (state.errors >= 3) el("btn-hint").style.display = "inline-flex";
}

// ────────────────────────────────────────────────────────────────
// FLUXO DE CAIXAS
// ────────────────────────────────────────────────────────────────

async function completeCage(idx, isDecimal) {
  const prefix = isDecimal ? "dec-" : "";
  const cage = el(`cage-${prefix}${idx}`);
  if (cage) {
    cage.classList.remove("cage-active");
    cage.classList.add("cage-done");
  }
  document
    .querySelectorAll(".cage-input.is-active")
    .forEach((e) => e.classList.remove("is-active"));

  const q = state.question;
  const nextIdx = idx + 1;
  const currentStep = isDecimal ? q.decSteps[idx] : q.steps[idx];
  const remainder = currentStep.remainder;

  if (!isDecimal && nextIdx < q.steps.length) {
    // → Próxima caixa inteira
    if (remainder > 0) {
      showStepExp(idx, false, `Sobrou <b>${remainder}</b>.<br>O resto vai se juntar ao próximo número que vamos baixar!`);
      await animateRemainder(
        `r-${idx}`,
        `cage-${nextIdx}`,
        remainder,
        `carry-${nextIdx}`,
      );
      showStepExp(idx, false, `Sobrou <b>${remainder}</b>.<br>O resto se juntou ao próximo número!<br><br><button class="btn btn-primary" onclick="resolveStep()" style="font-size:14px; padding:6px 12px; margin-top:4px;">Continuar ➡</button>`);
      await waitForStep();
    } else {
      showStepExp(idx, false, `Resto zero!<br>Vamos baixar o próximo número para continuar.<br><br><button class="btn btn-primary" onclick="resolveStep()" style="font-size:14px; padding:6px 12px; margin-top:4px;">Continuar ➡</button>`);
      await waitForStep();
    }
    showStepExp(idx, false, ""); // Limpa a dica antiga
    state.stepIdx = nextIdx;
    activateCage(nextIdx, false);
    setFeedback("", "");
  } else if (
    !isDecimal &&
    q.isDecimal &&
    q.decSteps.length > 0 &&
    remainder > 0
  ) {
    // → Fase decimal
    setFeedback("", "");
    // Mostra seção decimal
    const decLabel = el("g-dec-label");
    if (decLabel) decLabel.style.display = "block";
    const decStepsEl = el("g-dec-steps");
    if (decStepsEl) decStepsEl.style.display = "flex";
    // Mostra vírgula e inputs decimais no lado direito da gaiola
    const comma = el("g-dec-comma-q");
    if (comma) comma.style.display = "inline";
    document
      .querySelectorAll('[id^="q-dec-"]')
      .forEach((e) => (e.style.display = "flex"));

    await animateRemainder(`r-${idx}`, "cage-dec-0", remainder, null);
    
    const dec0 = el("cage-dec-0");
    if (dec0) dec0.classList.remove("locked");
    
    showStepExp(0, true, `Sobrou <b>${remainder}</b>!<br>Adicionamos a vírgula para dividir em decimais!<br><br><button class="btn btn-primary" onclick="resolveStep()" style="font-size:14px; padding:6px 12px; margin-top:4px;">Continuar ➡</button>`);
    await waitForStep();
    showStepExp(0, true, "");
    
    state.isDecPhase = true;
    state.decIdx = 0;
    activateCage(0, true);
    setFeedback("", "");
  } else if (isDecimal && nextIdx < q.decSteps.length) {
    // → Próximo passo decimal
    showStepExp(idx, true, `A conta continua!<br>Descemos mais um zero para o resto.<br><br><button class="btn btn-primary" onclick="resolveStep()" style="font-size:14px; padding:6px 12px; margin-top:4px;">Continuar ➡</button>`);
    await waitForStep();
    showStepExp(idx, true, "");
    
    state.decIdx = nextIdx;
    activateCage(nextIdx, true);
    setFeedback("", "");
  } else {
    finishQuestion();
  }
}

// ────────────────────────────────────────────────────────────────
// FINALIZAÇÃO E SUCESSO
// ────────────────────────────────────────────────────────────────

function finishQuestion() {
  state.solved = true;
  el("eq-result").textContent = state.question.result;
  el("q-hint").textContent = "";
  el("btn-hint").style.display = "none";

  if (state.mode !== "custom") {
    state.session.correct++;
    state.session.total++;
    el("chip-val").textContent = state.session.correct;
    recordScore(state.level, true);
    updateSessionBar();
  }

  setTimeout(showSuccessOverlay, 350);
}

function showSuccessOverlay() {
  showConfetti();
  const isCustom = state.mode === "custom";
  const s = state.session;

  const overlay = document.createElement("div");
  overlay.className = "success-overlay";
  overlay.id = "success-overlay";
  overlay.innerHTML = `
        <div class="success-card">
            <button class="btn-close-modal" onclick="closeSuccessOverlay()" title="Fechar e ver a conta">✖</button>
            <span class="success-emoji">🎉</span>
            <h2 class="success-title">Muito bem!</h2>
            <p class="success-sub">Você completou a conta.</p>
            <div class="success-result">
                ${state.question.dividend} ÷ ${state.question.divisor} = ${state.question.result}
            </div>
            ${!isCustom ? `<p class="success-session">${s.correct} acerto${s.correct !== 1 ? "s" : ""} nesta sessão! 🌟</p>` : ""}
            <button class="btn btn-next" style="width:100%;margin-top:4px" onclick="nextQuestion()">
                ${isCustom ? "🔄 Nova Conta" : "➡ Próxima Conta"}
            </button>
        </div>
    `;

  el("overlay-layer").appendChild(overlay);
}

function nextQuestion() {
  clearOverlay();
  if (state.mode === "custom") {
    showCustomInput();
  } else {
    startGame(state.level);
  }
}

function clearOverlay() {
  const layer = el("overlay-layer");
  if (layer) layer.innerHTML = "";
}

function closeSuccessOverlay() {
  clearOverlay();
  // Mostra o botão "Próxima" na área de feedback ao fundo
  const btnNext = el("btn-next");
  if (btnNext) {
    btnNext.style.display = "inline-flex";
    btnNext.textContent = state.mode === "custom" ? "🔄 Nova Conta" : "Próxima ➡";
  }
}

// ────────────────────────────────────────────────────────────────
// MOSTRAR RESPOSTA
// ────────────────────────────────────────────────────────────────

function showAnswer() {
  state.solved = true;
  const q = state.question;

  q.steps.forEach((step, i) => {
    fillInput(`q-${i}`, step.quotient);
    fillInput(`r-${i}`, step.remainder);
    markDone(`cage-${i}`);
    // Mostra produto na cascata
    const subEl = el(`g-sub-${i}`);
    const prodEl = el(`g-prod-${i}`);
    if (prodEl) prodEl.textContent = step.quotient * q.divisor;
    if (subEl) subEl.classList.add("visible");
    // Mostra carry
    if (i > 0 && step.carry > 0) {
      const c = el(`carry-${i}`);
      if (c) {
        c.textContent = step.carry;
        c.style.display = "inline";
      }
    }
  });

  if (q.isDecimal && q.decSteps.length > 0) {
    const decLabel = el("g-dec-label");
    if (decLabel) decLabel.style.display = "block";
    const decStepsEl = el("g-dec-steps");
    if (decStepsEl) decStepsEl.style.display = "flex";
    const comma = el("g-dec-comma-q");
    if (comma) comma.style.display = "inline";
    q.decSteps.forEach((step, i) => {
      const qi = el(`q-dec-${i}`);
      if (qi) qi.style.display = "flex";
      fillInput(`q-dec-${i}`, step.quotient);
      fillInput(`r-dec-${i}`, step.remainder);
      markDone(`cage-dec-${i}`);
      const subEl = el(`g-sub-dec-${i}`);
      const prodEl = el(`g-prod-dec-${i}`);
      if (prodEl) prodEl.textContent = step.quotient * q.divisor;
      if (subEl) subEl.classList.add("visible");
    });
  }

  el("eq-result").textContent = q.result;
  el("btn-hint").style.display = "none";
  document
    .querySelectorAll(".cage-input.is-active")
    .forEach((e) => e.classList.remove("is-active"));

  if (state.mode !== "teacher") {
    state.session.total++;
    recordScore(state.level, false);
    updateSessionBar();
  }

  setFeedback("Não desista! Veja a resposta e tente na próxima! 💪", "msg-err");
  setTimeout(() => {
    el("btn-next").style.display = "inline-flex";
  }, 600);
}

function fillInput(id, value) {
  const e = el(id);
  if (!e) return;
  e.textContent = value;
  e.className = "cage-input is-correct";
}

function markDone(id) {
  const e = el(id);
  if (!e) return;
  e.classList.remove("locked", "cage-active");
  e.classList.add("cage-done");
}

// ────────────────────────────────────────────────────────────────
// ANIMAÇÃO DO RESTO
// ────────────────────────────────────────────────────────────────

async function animateRemainder(fromInputId, toCageId, value, carryId) {
  const fromEl = el(fromInputId);
  const toEl = el(toCageId);
  if (!fromEl || !toEl) {
    await sleep(400);
    return;
  }

  const fromRect = fromEl.getBoundingClientRect();
  const toRect = toEl.getBoundingClientRect();

  const floater = document.createElement("div");
  floater.className = "rem-floater";
  floater.textContent = value;
  floater.style.left = `${fromRect.left + fromRect.width / 2 - 22}px`;
  floater.style.top = `${fromRect.top + fromRect.height / 2 - 22}px`;
  document.body.appendChild(floater);

  await sleep(30); // permite render inicial

  const tx = toRect.left + toRect.width / 2 - 22;
  const ty = toRect.top + 8;

  floater.style.transition = [
    "left .65s cubic-bezier(.25,.46,.45,.94)",
    "top .65s cubic-bezier(.25,.46,.45,.94)",
    "transform .65s",
    "opacity .65s",
  ].join(",");
  floater.style.left = `${tx}px`;
  floater.style.top = `${ty}px`;
  floater.style.transform = "scale(1.25)";

  await sleep(500);
  floater.style.opacity = "0";
  floater.style.transform = "scale(0.5)";
  await sleep(250);
  floater.remove();

  // Revela carry na caixa de destino
  if (carryId) {
    const c = el(carryId);
    if (c && value > 0) {
      c.textContent = value;
      c.style.display = "inline";
    }
  }
}

// ────────────────────────────────────────────────────────────────
// CONFETTI
// ────────────────────────────────────────────────────────────────

function showConfetti() {
  const colors = [
    "#FFD700",
    "#FF6B6B",
    "#6BCB77",
    "#4D96FF",
    "#C77DFF",
    "#FF9F1C",
  ];
  const layer = el("confetti-layer");
  for (let i = 0; i < 55; i++) {
    const p = document.createElement("div");
    p.className = "confetti-piece";
    const size = rand(6, 12);
    p.style.cssText = [
      `left:${Math.random() * 100}%`,
      `width:${size}px`,
      `height:${size}px`,
      `background:${pick(colors)}`,
      `border-radius:${Math.random() > 0.5 ? "50%" : "3px"}`,
      `animation-delay:${(Math.random() * 1.2).toFixed(2)}s`,
      `animation-duration:${(Math.random() * 2 + 2).toFixed(2)}s`,
    ].join(";");
    layer.appendChild(p);
    setTimeout(() => p.remove(), 4500);
  }
}

// ────────────────────────────────────────────────────────────────
// FEEDBACK E DICAS
// ────────────────────────────────────────────────────────────────

function setFeedback(msg, cls) {
  const fb = el("feedback-msg");
  fb.innerHTML = msg;
  fb.className = cls ? `feedback-msg ${cls}` : "feedback-msg";
}

let resolveStepFunc = null;
function waitForStep() {
  return new Promise(resolve => {
    resolveStepFunc = resolve;
  });
}
function resolveStep() {
  if (resolveStepFunc) {
    resolveStepFunc();
    resolveStepFunc = null;
  }
}

// ────────────────────────────────────────────────────────────────
// BARRA DE APROVEITAMENTO DA SESSÃO
// ────────────────────────────────────────────────────────────────

function updateSessionBar() {
  const { correct, total } = state.session;
  const pct = total > 0 ? (correct / total) * 100 : 0;
  const fill = el("session-fill");
  if (!fill) return;
  fill.style.width = `${pct}%`;
  fill.style.backgroundColor = scoreColor(pct);
}

// ────────────────────────────────────────────────────────────────
// FUNDO ESTRELADO
// ────────────────────────────────────────────────────────────────

function buildStarfield() {
  const container = el("starfield");
  for (let i = 0; i < 90; i++) {
    const s = document.createElement("div");
    s.className = "star";
    const size = Math.random() * 2.5 + 0.5;
    s.style.cssText = [
      `width:${size}px`,
      `height:${size}px`,
      `left:${Math.random() * 100}%`,
      `top:${Math.random() * 100}%`,
      `--op:${(Math.random() * 0.6 + 0.1).toFixed(2)}`,
      `--d:${(Math.random() * 4 + 2).toFixed(1)}s`,
      `--dl:${(Math.random() * 5).toFixed(1)}s`,
    ].join(";");
    container.appendChild(s);
  }
}

// ────────────────────────────────────────────────────────────────
// SUPORTE AO TECLADO FÍSICO
// ────────────────────────────────────────────────────────────────

function initPhysicalKeyboard() {
  document.addEventListener("keydown", (e) => {
    if (/^[0-9]$/.test(e.key)) pressKey(e.key);
    else if (e.key === "Backspace") pressKey("del");
    else if (e.key === "Enter") confirmInput();
  });
}

// ────────────────────────────────────────────────────────────────
// INICIALIZAÇÃO
// ────────────────────────────────────────────────────────────────

function init() {
  buildStarfield();
  initPhysicalKeyboard();
  showScreen("screen-home");
}

init();
