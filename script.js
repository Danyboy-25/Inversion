/* ═══════════════════════════════════════════════════════
   PULSO FINANCIERO — script.js
   Lógica principal del juego
   ═══════════════════════════════════════════════════════ */

'use strict';

// ── Audio Context ──────────────────────────────────────
const AudioCtx = window.AudioContext || window.webkitAudioContext;
let audioCtx = null;

function initAudio() {
  if (!audioCtx) {
    try { audioCtx = new AudioCtx(); } catch(e) {}
  }
}

function playTone(freq, type, duration, vol = 0.12, delay = 0) {
  if (!audioCtx) return;
  try {
    const o = audioCtx.createOscillator();
    const g = audioCtx.createGain();
    o.connect(g); g.connect(audioCtx.destination);
    o.type = type;
    o.frequency.value = freq;
    const t = audioCtx.currentTime + delay;
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(vol, t + 0.01);
    g.gain.exponentialRampToValueAtTime(0.001, t + duration);
    o.start(t); o.stop(t + duration + 0.01);
  } catch(e) {}
}

function sfxClick()   { playTone(440, 'sine', 0.08, 0.08); }
function sfxSuccess() {
  playTone(523, 'sine', 0.12, 0.1);
  playTone(659, 'sine', 0.12, 0.1, 0.12);
  playTone(784, 'sine', 0.15, 0.1, 0.24);
}
function sfxLose() {
  playTone(220, 'sawtooth', 0.4, 0.08);
  playTone(174, 'sawtooth', 0.4, 0.08, 0.35);
}
function sfxWarn() { playTone(320, 'triangle', 0.25, 0.08); }
function sfxCoin() {
  playTone(880, 'sine', 0.07, 0.1);
  playTone(1100, 'sine', 0.07, 0.08, 0.08);
}

// ── Pantallas ──────────────────────────────────────────
const SCREENS = {
  menu:     document.getElementById('screen-menu'),
  howto:    document.getElementById('screen-howto'),
  credits:  document.getElementById('screen-credits'),
  intro:    document.getElementById('screen-intro'),
  game:     document.getElementById('screen-game'),
  result:   document.getElementById('screen-result'),
  lose:     document.getElementById('screen-lose'),
  win:      document.getElementById('screen-win'),
};

function showScreen(name) {
  Object.values(SCREENS).forEach(s => s.classList.remove('active'));
  if (SCREENS[name]) SCREENS[name].classList.add('active');
}

// ── Estado del juego ───────────────────────────────────
let G = {};

function resetGame() {
  G = {
    month:      1,
    capital:    10000,
    risk:       20,
    knowledge:  10,
    liquidity:  80,
    history:    [10000],
    log:        [],
    event:      null,
    phase:      'choose', // 'choose' | 'result'
    fraudUsed:  false,
  };
}

// ── DATOS: Eventos ────────────────────────────────────
const EVENTS = [
  {
    id: 'stable',
    tag: 'NEUTRAL', tagClass: '',
    title: 'Mercado en calma',
    desc: 'No hay noticias relevantes. Los mercados están tranquilos. Es un buen momento para revisar tu estrategia.',
    hint: 'La paciencia también es una decisión.',
  },
  {
    id: 'tech_boom',
    tag: 'OPORTUNIDAD', tagClass: 'opp',
    title: 'Boom tecnológico',
    desc: 'Las acciones de empresas tech han subido un 18% este mes. Los analistas esperan que continúe el rally.',
    hint: 'Las tendencias no duran para siempre.',
    modifier: { techReturn: 1.25 }
  },
  {
    id: 'crisis',
    tag: 'CRISIS', tagClass: 'crisis',
    title: 'Crisis de liquidez',
    desc: 'Los mercados caen. Quienes no tienen efectivo disponible están vendiendo a pérdida para pagar deudas.',
    hint: 'La liquidez es tu escudo. Si no la tienes...',
    modifier: { crisisActive: true }
  },
  {
    id: 'influencer',
    tag: 'ADVERTENCIA', tagClass: 'warn',
    title: '"La próxima gran inversión"',
    desc: 'Un influencer viral recomienda una criptomoneda desconocida. Sus seguidores duplicaron el valor en días.',
    hint: '¿Esto te huele a algo real o a FOMO?',
    modifier: { cryptoTrap: true }
  },
  {
    id: 'fraud',
    tag: 'FRAUDE', tagClass: 'fraud',
    title: 'Oferta demasiado perfecta',
    desc: 'Te contactan con una "inversión exclusiva" que promete 40% mensual. El representante parece muy profesional.',
    hint: 'Si parece demasiado bueno para ser verdad...',
    modifier: { fraudRisk: true }
  },
  {
    id: 'inflation',
    tag: 'CRISIS', tagClass: 'crisis',
    title: 'Inflación dispara precios',
    desc: 'La inflación subió al 8%. El dinero parado pierde poder adquisitivo. Los fondos seguros rinden menos que la inflación.',
    hint: 'Dejar el dinero "seguro" también tiene un costo.',
    modifier: { inflationActive: true }
  },
  {
    id: 'local_growth',
    tag: 'OPORTUNIDAD', tagClass: 'opp',
    title: 'Negocios locales en auge',
    desc: 'La economía local está repuntando. Varios negocios de barrio reportan ganancias récord.',
    hint: 'Lo local puede sorprenderte.',
    modifier: { bizReturn: 1.2 }
  },
  {
    id: 'market_crash',
    tag: 'CRISIS', tagClass: 'crisis',
    title: 'Caída repentina del mercado',
    desc: 'Las bolsas cayeron 12% en un día. Nadie lo vio venir. Los inversores en pánico están vendiendo.',
    hint: 'El pánico es el peor consejero financiero.',
    modifier: { crashActive: true }
  },
  {
    id: 'edu_event',
    tag: 'CONOCIMIENTO', tagClass: 'edu',
    title: 'Seminario de inversiones gratuito',
    desc: 'Un reconocido economista dicta un curso gratuito online sobre gestión de riesgo y portafolios.',
    hint: 'Invertir en conocimiento siempre da retorno.',
    modifier: { eduBonus: true }
  },
  {
    id: 'startup',
    tag: 'OPORTUNIDAD', tagClass: 'opp',
    title: 'Startup busca inversores',
    desc: 'Una startup de salud digital busca capital semilla. Alto riesgo, pero el sector está en auge.',
    hint: 'El riesgo y la oportunidad viajan juntos.',
    modifier: { startupAvail: true }
  },
  {
    id: 'rumor',
    tag: 'ADVERTENCIA', tagClass: 'warn',
    title: 'Rumores en los mercados',
    desc: 'Circulan rumores de una adquisición millonaria. Algunos compran acciones apresuradamente.',
    hint: 'Invertir por rumores es apostar, no invertir.',
  },
  {
    id: 'tax',
    tag: 'NEUTRO', tagClass: '',
    title: 'Declaración fiscal',
    desc: 'Es tiempo de regularizar impuestos. Quienes tienen mejor organización financiera pagan menos.',
    hint: 'El conocimiento financiero reduce costos legales.',
    modifier: { taxCost: true }
  },
];

// ── DATOS: Decisiones ─────────────────────────────────
function getDecisions(event, knowledge) {
  const k = knowledge; // 0–100

  const decisions = [
    {
      id: 'safe',
      name: 'Fondo Seguro',
      detail: 'Bajo riesgo. Rendimiento modesto pero estable.',
      type: 'safe',
      badges: [
        { text: '+2–5%', cls: 'badge-return' },
        { text: 'Riesgo ↓', cls: 'badge-risk' },
      ],
      apply(g) {
        let gain = rand(0.02, 0.05);
        if (event.modifier?.inflationActive) gain -= 0.03;
        if (event.modifier?.crisisActive) gain += 0.01; // safe durante crisis
        const amount = Math.round(g.capital * gain);
        const sign = amount >= 0 ? '+' : '';
        g.capital += amount;
        g.risk = clamp(g.risk - 5, 0, 100);
        g.liquidity = clamp(g.liquidity + 3, 0, 100);
        return {
          title: 'Fondo Seguro',
          amount: sign + '$' + Math.abs(amount).toLocaleString(),
          amountClass: amount >= 0 ? 'pos' : 'neg',
          desc: amount >= 0
            ? 'Tu dinero creció de forma estable. Sin emociones, sin sorpresas.'
            : 'La inflación superó el rendimiento. Tu dinero vale menos en términos reales.',
          logText: 'Fondo Seguro',
          logVal: sign + '$' + Math.abs(amount).toLocaleString(),
          logType: amount >= 0 ? 'gain' : 'lose',
        };
      }
    },
    {
      id: 'tech',
      name: 'Acciones Tech',
      detail: 'Mayor potencial, mayor volatilidad.',
      type: 'tech',
      badges: [
        { text: '-10%/+20%', cls: 'badge-return' },
        { text: 'Riesgo ↑', cls: 'badge-risk' },
      ],
      apply(g) {
        let min = -0.10, max = 0.20;
        if (event.modifier?.techReturn) { min *= 0.5; max *= event.modifier.techReturn; }
        if (event.modifier?.crashActive) { min = -0.25; max = -0.05; }
        if (event.modifier?.cryptoTrap) { min = -0.08; max = 0.15; }
        if (k >= 40) max += 0.05; // más conocimiento, mejor timing
        const gain = rand(min, max);
        const amount = Math.round(g.capital * gain);
        const sign = amount >= 0 ? '+' : '';
        g.capital += amount;
        g.risk = clamp(g.risk + 8, 0, 100);
        g.liquidity = clamp(g.liquidity - 5, 0, 100);
        return {
          title: 'Acciones Tech',
          amount: sign + '$' + Math.abs(amount).toLocaleString(),
          amountClass: amount >= 0 ? 'pos' : 'neg',
          desc: amount >= 0
            ? 'Las tech subieron. Tu lectura del mercado fue correcta.'
            : 'La volatilidad te afectó. Los mercados no perdonan las prisas.',
          logText: 'Acciones Tech',
          logVal: sign + '$' + Math.abs(amount).toLocaleString(),
          logType: amount >= 0 ? 'gain' : 'lose',
        };
      }
    },
    {
      id: 'biz',
      name: 'Negocio Local',
      detail: 'Inversión comunitaria. Retorno gradual.',
      type: 'biz',
      badges: [
        { text: '+3–12%', cls: 'badge-return' },
        { text: 'Liquidez ↓', cls: 'badge-risk' },
      ],
      apply(g) {
        let gain = rand(0.03, 0.12);
        if (event.modifier?.bizReturn) gain *= event.modifier.bizReturn;
        if (event.modifier?.crisisActive) gain -= 0.06;
        const amount = Math.round(g.capital * gain);
        const sign = amount >= 0 ? '+' : '';
        g.capital += amount;
        g.risk = clamp(g.risk + 3, 0, 100);
        g.liquidity = clamp(g.liquidity - 10, 0, 100);
        return {
          title: 'Negocio Local',
          amount: sign + '$' + Math.abs(amount).toLocaleString(),
          amountClass: amount >= 0 ? 'pos' : 'neg',
          desc: amount >= 0
            ? 'El negocio tuvo buen mes. La economía local está respondiendo.'
            : 'El negocio sufrió la crisis. La liquidez local se contrajo.',
          logText: 'Negocio Local',
          logVal: sign + '$' + Math.abs(amount).toLocaleString(),
          logType: amount >= 0 ? 'gain' : 'lose',
        };
      }
    },
    {
      id: 'edu',
      name: 'Educación Financiera',
      detail: 'No genera dinero hoy. Mejora decisiones futuras.',
      type: 'edu',
      badges: [
        { text: 'Conocimiento +15', cls: 'badge-info' },
        { text: 'Sin retorno', cls: 'badge-risk' },
      ],
      apply(g) {
        let bonus = 15;
        if (event.modifier?.eduBonus) bonus = 25;
        g.knowledge = clamp(g.knowledge + bonus, 0, 100);
        g.risk = clamp(g.risk - 3, 0, 100);
        return {
          title: 'Educación Financiera',
          amount: `+${bonus} conocimiento`,
          amountClass: 'neu',
          desc: 'Invertiste en ti mismo. No ves resultados hoy, pero estás tomando mejores decisiones.',
          logText: 'Educación',
          logVal: `+${bonus} XP`,
          logType: 'info',
        };
      }
    },
    {
      id: 'hold',
      name: 'Mantener Liquidez',
      detail: 'No inviertes. Guardas el efectivo.',
      type: 'hold',
      badges: [
        { text: '0%', cls: 'badge-return' },
        { text: 'Liquidez ↑↑', cls: 'badge-info' },
      ],
      apply(g) {
        g.liquidity = clamp(g.liquidity + 15, 0, 100);
        g.risk = clamp(g.risk - 2, 0, 100);
        return {
          title: 'Mantener Liquidez',
          amount: '$0',
          amountClass: 'neu',
          desc: 'No creciste, pero tampoco perdiste. Tu liquidez aumentó. A veces esperar es la mejor decisión.',
          logText: 'Guardó efectivo',
          logVal: '—',
          logType: 'info',
        };
      }
    },
  ];

  // Decisión extra si hay evento de fraude y conocimiento bajo
  if (event.modifier?.fraudRisk && !G.fraudUsed) {
    decisions.push({
      id: 'fraud_trap',
      name: '"Inversión Exclusiva"',
      detail: k >= 50
        ? '⚠ Tu conocimiento detecta señales de alerta.'
        : 'Promete 40% mensual. Parece muy profesional.',
      type: 'biz',
      badges: [
        { text: '¿+40%?', cls: 'badge-return' },
        { text: '⚠ RIESGO ALTO', cls: 'badge-risk' },
      ],
      apply(g) {
        G.fraudUsed = true;
        if (k >= 50) {
          // Evitó el fraude gracias al conocimiento
          return {
            title: 'Fraude Detectado',
            amount: '$0 perdido',
            amountClass: 'pos',
            desc: 'Tu educación financiera te protegió. Reconociste las señales: garantías irreales, urgencia artificial, sin respaldo regulatorio.',
            logText: 'Fraude evitado',
            logVal: '✓ Protegido',
            logType: 'info',
          };
        } else {
          // Cae en el fraude
          const loss = Math.round(g.capital * 0.4);
          g.capital -= loss;
          g.risk = clamp(g.risk + 30, 0, 100);
          g.liquidity = clamp(g.liquidity - 25, 0, 100);
          return {
            title: '¡Fraude!',
            amount: '-$' + loss.toLocaleString(),
            amountClass: 'neg',
            desc: 'Era una estafa piramidal. Perdiste el 40% de tu capital. Sin conocimiento, el dinero se va fácil.',
            logText: 'Caíste en fraude',
            logVal: '-$' + loss.toLocaleString(),
            logType: 'lose',
            forceCheck: true,
          };
        }
      }
    });
  }

  // Startup si está disponible
  if (event.modifier?.startupAvail) {
    decisions.push({
      id: 'startup',
      name: 'Invertir en Startup',
      detail: 'Alto riesgo. Potencial extraordinario.',
      type: 'tech',
      badges: [
        { text: '-15%/+35%', cls: 'badge-return' },
        { text: 'Riesgo ↑↑', cls: 'badge-risk' },
      ],
      apply(g) {
        const roll = Math.random();
        let amount, desc;
        if (roll < 0.35) {
          amount = Math.round(g.capital * rand(0.20, 0.35));
          g.capital += amount;
          desc = 'La startup despegó. Fuiste de los primeros en creer. Esto no suele pasar, pero cuando pasa...';
        } else if (roll < 0.65) {
          amount = Math.round(g.capital * rand(0.05, 0.15)) * -1;
          g.capital += amount;
          desc = 'La startup está en etapas tempranas. Tu inversión perdió valor por ahora.';
        } else {
          amount = Math.round(g.capital * rand(0.10, 0.15)) * -1;
          g.capital += amount;
          desc = 'La startup cerró. Perdiste esta inversión. El ecosistema startup es implacable.';
        }
        g.risk = clamp(g.risk + 15, 0, 100);
        g.liquidity = clamp(g.liquidity - 15, 0, 100);
        const sign = amount >= 0 ? '+' : '';
        return {
          title: 'Startup',
          amount: sign + '$' + Math.abs(amount).toLocaleString(),
          amountClass: amount >= 0 ? 'pos' : 'neg',
          desc,
          logText: 'Startup',
          logVal: sign + '$' + Math.abs(amount).toLocaleString(),
          logType: amount >= 0 ? 'gain' : 'lose',
        };
      }
    });
  }

  return decisions;
}

// ── Utilidades ─────────────────────────────────────────
function rand(min, max) { return Math.random() * (max - min) + min; }
function clamp(v, lo, hi) { return Math.max(lo, Math.min(hi, v)); }
function fmt(n) { return '$' + Math.round(n).toLocaleString(); }

function pickEvent() {
  // Pesos: evitar repetición inmediata, mezclar variedad
  const pool = [...EVENTS];
  return pool[Math.floor(Math.random() * pool.length)];
}

// ── Perfil financiero ──────────────────────────────────
function getProfile(g) {
  const gain = g.capital - 10000;
  const rPct = gain / 10000;

  if (g.risk >= 70 && rPct > 0.1)
    return { name: 'Apostador Disfrazado', color: 'var(--red-soft)', bg: 'rgba(192,90,90,0.15)' };
  if (g.knowledge >= 60 && rPct > 0.05)
    return { name: 'Visionario Paciente', color: 'var(--gold)', bg: 'rgba(200,168,75,0.12)' };
  if (g.risk <= 30 && rPct < 0.05)
    return { name: 'Ahorrador Temeroso', color: 'var(--blue)', bg: 'rgba(74,144,184,0.12)' };
  if (rPct > 0.15)
    return { name: 'Inversionista Impulsivo', color: 'var(--red-soft)', bg: 'rgba(192,90,90,0.12)' };
  return { name: 'Estratega Equilibrado', color: 'var(--green)', bg: 'rgba(90,173,122,0.12)' };
}

// ── Canvas Background (Menú) ───────────────────────────
function initBgCanvas() {
  const canvas = document.getElementById('bg-canvas');
  const ctx = canvas.getContext('2d');
  let w, h, lines;

  function resize() {
    w = canvas.width  = canvas.offsetWidth;
    h = canvas.height = canvas.offsetHeight;
    buildLines();
  }

  function buildLines() {
    lines = [];
    const count = Math.floor(w / 80);
    for (let i = 0; i < count; i++) {
      const pts = [];
      const steps = 20;
      for (let j = 0; j < steps; j++) {
        pts.push({ x: (j / (steps-1)) * w, y: h * 0.5 + rand(-h*0.2, h*0.2) });
      }
      lines.push({
        pts,
        alpha: rand(0.02, 0.06),
        speed: rand(0.2, 0.6),
        offset: rand(0, Math.PI * 2),
        color: Math.random() > 0.5 ? '#4a90b8' : '#c8a84b',
      });
    }
  }

  let t = 0;
  function draw() {
    ctx.clearRect(0, 0, w, h);
    t += 0.005;
    lines.forEach(line => {
      ctx.beginPath();
      ctx.strokeStyle = line.color;
      ctx.lineWidth = 1;
      ctx.globalAlpha = line.alpha + Math.sin(t * line.speed + line.offset) * 0.015;
      line.pts.forEach((pt, i) => {
        const y = pt.y + Math.sin(t * line.speed + i * 0.5 + line.offset) * 12;
        if (i === 0) ctx.moveTo(pt.x, y);
        else ctx.lineTo(pt.x, y);
      });
      ctx.stroke();
    });
    ctx.globalAlpha = 1;
    requestAnimationFrame(draw);
  }

  window.addEventListener('resize', resize);
  resize();
  draw();
}

// ── Mini Chart ─────────────────────────────────────────
function drawChart() {
  const canvas = document.getElementById('mini-chart');
  if (!canvas) return;
  const ctx = canvas.getContext('2d');
  const dpr = window.devicePixelRatio || 1;
  const W = canvas.offsetWidth;
  const H = 64;
  canvas.width = W * dpr;
  canvas.height = H * dpr;
  ctx.scale(dpr, dpr);

  const data = G.history;
  if (data.length < 2) return;

  const min = Math.min(...data) * 0.98;
  const max = Math.max(...data) * 1.02;
  const range = max - min || 1;

  const toX = i => (i / (data.length - 1)) * W;
  const toY = v => H - ((v - min) / range) * (H - 8) - 4;

  // Gradient fill
  const grad = ctx.createLinearGradient(0, 0, 0, H);
  const lastVal = data[data.length - 1];
  const baseColor = lastVal >= 10000 ? '90,173,122' : '192,90,90';
  grad.addColorStop(0, `rgba(${baseColor},0.3)`);
  grad.addColorStop(1, `rgba(${baseColor},0)`);

  ctx.beginPath();
  data.forEach((v, i) => {
    const x = toX(i), y = toY(v);
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  });
  ctx.lineTo(toX(data.length - 1), H);
  ctx.lineTo(0, H);
  ctx.closePath();
  ctx.fillStyle = grad;
  ctx.fill();

  // Line
  ctx.beginPath();
  data.forEach((v, i) => {
    const x = toX(i), y = toY(v);
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  });
  ctx.strokeStyle = lastVal >= 10000 ? 'var(--green)' : 'var(--red-soft)';

  // Fallback for CSS var in canvas
  ctx.strokeStyle = lastVal >= 10000 ? '#5aad7a' : '#c05a5a';
  ctx.lineWidth = 2;
  ctx.stroke();

  // Last point dot
  const lx = toX(data.length - 1);
  const ly = toY(lastVal);
  ctx.beginPath();
  ctx.arc(lx, ly, 3, 0, Math.PI * 2);
  ctx.fillStyle = lastVal >= 10000 ? '#5aad7a' : '#c05a5a';
  ctx.fill();

  // Baseline $10k
  if (10000 >= min && 10000 <= max) {
    const by = toY(10000);
    ctx.beginPath();
    ctx.setLineDash([3, 4]);
    ctx.moveTo(0, by); ctx.lineTo(W, by);
    ctx.strokeStyle = 'rgba(200,168,75,0.3)';
    ctx.lineWidth = 1;
    ctx.stroke();
    ctx.setLineDash([]);
  }
}

// ── INTRO narrativa ────────────────────────────────────
const INTRO_SLIDES = [
  {
    svg: `<svg viewBox="0 0 80 80" fill="none" xmlns="http://www.w3.org/2000/svg">
      <circle cx="40" cy="40" r="30" fill="none" stroke="#c8a84b" stroke-width="1.5" opacity="0.4"/>
      <text x="40" y="52" text-anchor="middle" font-size="32" fill="#c8a84b" font-family="serif">$</text>
    </svg>`,
    text: 'Recibiste tus primeros ahorros importantes.',
    sub: 'Diez mil dólares. No es poco. No es suficiente para vivir de ello.\nPero es suficiente para empezar.',
  },
  {
    svg: `<svg viewBox="0 0 80 80" fill="none" xmlns="http://www.w3.org/2000/svg">
      <circle cx="28" cy="36" r="10" fill="none" stroke="#4a90b8" stroke-width="1.5"/>
      <circle cx="52" cy="36" r="10" fill="none" stroke="#5aad7a" stroke-width="1.5"/>
      <line x1="14" y1="58" x2="66" y2="58" stroke="rgba(255,255,255,0.1)" stroke-width="1"/>
      <line x1="28" y1="46" x2="28" y2="56" stroke="#4a90b8" stroke-width="1.5" stroke-linecap="round"/>
      <line x1="52" y1="46" x2="52" y2="56" stroke="#5aad7a" stroke-width="1.5" stroke-linecap="round"/>
      <path d="M36 28 Q40 22 44 28" stroke="#c8a84b" stroke-width="1.5" fill="none" stroke-linecap="round"/>
    </svg>`,
    text: 'Todos tienen una opinión sobre cómo invertir.',
    sub: 'Tu tío dice que compres dólares.\nTu amigo jura por las criptomonedas.\nEl banco quiere venderte su fondo.',
  },
  {
    svg: `<svg viewBox="0 0 80 80" fill="none" xmlns="http://www.w3.org/2000/svg">
      <line x1="14" y1="60" x2="66" y2="60" stroke="rgba(255,255,255,0.15)" stroke-width="1"/>
      <polyline points="14,60 28,42 40,50 56,28 66,34" stroke="#c8a84b" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" fill="none"/>
      <circle cx="56" cy="28" r="4" fill="#c8a84b" opacity="0.5"/>
      <circle cx="56" cy="28" r="2" fill="#c8a84b"/>
    </svg>`,
    text: 'Invertir inteligentemente no es seguir a la multitud.',
    sub: 'Es entender el riesgo. Controlar tus emociones.\nY tomar decisiones con cabeza fría.',
  },
  {
    svg: `<svg viewBox="0 0 80 80" fill="none" xmlns="http://www.w3.org/2000/svg">
      <rect x="18" y="24" width="44" height="36" rx="4" fill="none" stroke="#5aad7a" stroke-width="1.5"/>
      <line x1="18" y1="34" x2="62" y2="34" stroke="rgba(255,255,255,0.1)" stroke-width="1"/>
      <rect x="24" y="38" width="8" height="14" rx="2" fill="#5aad7a" opacity="0.3"/>
      <rect x="36" y="30" width="8" height="22" rx="2" fill="#5aad7a" opacity="0.6"/>
      <rect x="48" y="34" width="8" height="18" rx="2" fill="#5aad7a" opacity="0.9"/>
      <text x="40" y="76" text-anchor="middle" font-size="8" fill="rgba(255,255,255,0.4)" font-family="monospace">12 MESES</text>
    </svg>`,
    text: 'Tienes 12 meses para hacer crecer tu dinero\nsin perder el control.',
    sub: 'Cada decisión importa. Cada mes trae nuevos retos.\n¿Estás listo?',
    isLast: true,
  },
];

let introIdx = 0;

function renderIntroSlide(idx, animate = true) {
  const card = document.getElementById('intro-card');
  const slide = INTRO_SLIDES[idx];
  const nextBtn = document.getElementById('btn-next');

  const content = `
    <div class="intro-illustration">${slide.svg}</div>
    <div class="intro-text">${slide.text.replace(/\n/g, '<br>')}</div>
    <div class="intro-subtext">${slide.sub.replace(/\n/g, '<br>')}</div>
  `;

  if (animate) {
    card.classList.add('fade-out');
    setTimeout(() => {
      card.innerHTML = content;
      card.classList.remove('fade-out');
    }, 350);
  } else {
    card.innerHTML = content;
  }

  nextBtn.textContent = slide.isLast ? 'COMENZAR ▶' : 'SIGUIENTE →';

  // Dots
  const dotsEl = document.getElementById('intro-dots');
  dotsEl.innerHTML = INTRO_SLIDES.map((_, i) =>
    `<div class="intro-dot ${i === idx ? 'active' : ''}"></div>`
  ).join('');
}

// ── Render juego ───────────────────────────────────────
function renderGame() {
  // Header
  document.getElementById('hdr-month').textContent = `Mes ${G.month} / 12`;
  const capEl = document.getElementById('hdr-capital');
  capEl.textContent = fmt(G.capital);
  capEl.className = 'hdr-capital' + (G.capital > 10000 ? ' up' : G.capital < 10000 ? ' down' : '');

  // Stats
  setBar('bar-risk',  'val-risk',  G.risk);
  setBar('bar-know',  'val-know',  G.knowledge);
  setBar('bar-liq',   'val-liq',   G.liquidity);

  // Evento
  const ev = G.event;
  const evTag = document.getElementById('event-tag');
  const evTitle = document.getElementById('event-title');
  const evDesc = document.getElementById('event-desc');
  const evHint = document.getElementById('event-hint');
  const panel = document.getElementById('event-panel');

  evTag.textContent = ev.tag;
  evTag.className = 'event-tag ' + (ev.tagClass || '');
  evTitle.textContent = ev.title;
  evDesc.textContent = ev.desc;
  evHint.textContent = ev.hint || '';

  panel.classList.remove('loaded');
  requestAnimationFrame(() => panel.classList.add('loaded'));

  // Decisiones
  const decs = getDecisions(ev, G.knowledge);
  const grid = document.getElementById('decisions-grid');
  grid.innerHTML = '';
  decs.forEach(dec => {
    const btn = document.createElement('button');
    btn.className = `btn-decision type-${dec.type}`;
    btn.innerHTML = `
      <div class="dec-name">${dec.name}</div>
      <div class="dec-detail">${dec.detail}</div>
      <div class="dec-meta">
        ${dec.badges.map(b => `<span class="dec-badge ${b.cls}">${b.text}</span>`).join('')}
      </div>
    `;
    btn.addEventListener('click', () => onDecide(dec));
    grid.appendChild(btn);
  });

  // Chart
  drawChart();

  // Shake si riesgo alto
  if (G.risk >= 75) {
    panel.classList.add('shake');
    setTimeout(() => panel.classList.remove('shake'), 500);
    sfxWarn();
  }
}

function setBar(barId, valId, value) {
  document.getElementById(barId).style.width = clamp(value, 0, 100) + '%';
  document.getElementById(valId).textContent = Math.round(value) + '%';
}

// ── Decisión ───────────────────────────────────────────
function onDecide(dec) {
  initAudio();
  sfxClick();
  if (G.phase !== 'choose') return;
  G.phase = 'result';

  const prevCapital = G.capital;
  const result = dec.apply(G);

  // Guardar historial
  G.history.push(G.capital);

  // Log
  addLog(result.logText, result.logVal, result.logType);

  // Mostrar resultado
  showResult(result, prevCapital);

  // Verificar condiciones de derrota
  if (result.forceCheck || checkLose()) return;
}

function showResult(result, prevCapital) {
  const card = document.getElementById('result-card');

  document.getElementById('result-month').textContent = `MES ${G.month} DE 12`;
  document.getElementById('result-title').textContent = result.title;

  const amtEl = document.getElementById('result-amount');
  amtEl.textContent = result.amount;
  amtEl.className = 'result-amount ' + result.amountClass;

  document.getElementById('result-desc').textContent = result.desc;

  // Stats del resultado
  const statsEl = document.getElementById('result-stats');
  statsEl.innerHTML = `
    <div class="rs-item"><div class="rs-label">CAPITAL</div><div class="rs-val">${fmt(G.capital)}</div></div>
    <div class="rs-item"><div class="rs-label">RIESGO</div><div class="rs-val">${Math.round(G.risk)}%</div></div>
    <div class="rs-item"><div class="rs-label">LIQUIDEZ</div><div class="rs-val">${Math.round(G.liquidity)}%</div></div>
  `;

  showScreen('result');

  if (result.amountClass === 'pos') sfxCoin();
  else if (result.amountClass === 'neg') sfxWarn();
}

function addLog(text, val, type) {
  G.log.unshift({ text, val, type, month: G.month });
  const list = document.getElementById('log-list');
  if (!list) return;

  const item = document.createElement('div');
  item.className = `log-item ${type}`;
  item.innerHTML = `
    <div class="log-dot"></div>
    <div class="log-body">Mes ${G.month} · ${text}</div>
    <div class="log-val">${val}</div>
  `;
  list.insertBefore(item, list.firstChild);

  // Limitar a 8 entradas visibles
  while (list.children.length > 8) list.removeChild(list.lastChild);
}

// ── Check condiciones ──────────────────────────────────
function checkLose() {
  let reason = null;

  if (G.capital <= 0) {
    reason = 'Tu capital llegó a cero. Sin dinero, no hay vuelta atrás.';
  } else if (G.risk >= 100) {
    reason = 'El riesgo acumulado fue demasiado alto. Perdiste el control de tu cartera.';
  } else if (G.liquidity <= 0) {
    const ev = G.event;
    if (ev.modifier?.crisisActive || ev.modifier?.crashActive) {
      reason = 'Te quedaste sin liquidez durante una crisis. No pudiste responder.';
    }
  } else if (G.capital < 1000 && G.month >= 8) {
    reason = 'Las pérdidas acumuladas fueron irreversibles. Tu capital es insuficiente para continuar.';
  }

  if (reason) {
    setTimeout(() => showLose(reason), 400);
    return true;
  }
  return false;
}

function showLose(reason) {
  sfxLose();
  document.getElementById('lose-reason').textContent = reason;

  const statsEl = document.getElementById('lose-stats');
  statsEl.innerHTML = `
    <div class="es-item"><div class="es-label">Capital Final</div><div class="es-val">${fmt(G.capital)}</div></div>
    <div class="es-item"><div class="es-label">Mes</div><div class="es-val">${G.month} / 12</div></div>
    <div class="es-item"><div class="es-label">Riesgo</div><div class="es-val">${Math.round(G.risk)}%</div></div>
  `;

  const profile = getProfile(G);
  const profEl = document.getElementById('lose-profile');
  profEl.textContent = profile.name;
  profEl.style.color = profile.color;
  profEl.style.background = profile.bg;

  showScreen('lose');
}

function showWin() {
  sfxSuccess();
  const profile = getProfile(G);
  const gain = G.capital - 10000;
  const gainPct = ((gain / 10000) * 100).toFixed(1);
  const sign = gain >= 0 ? '+' : '';

  document.getElementById('win-stats').innerHTML = `
    <div class="es-item"><div class="es-label">Capital Final</div><div class="es-val">${fmt(G.capital)}</div></div>
    <div class="es-item"><div class="es-label">Rendimiento</div><div class="es-val">${sign}${gainPct}%</div></div>
    <div class="es-item"><div class="es-label">Conocimiento</div><div class="es-val">${Math.round(G.knowledge)}%</div></div>
    <div class="es-item"><div class="es-label">Riesgo Final</div><div class="es-val">${Math.round(G.risk)}%</div></div>
  `;

  const profEl = document.getElementById('win-profile');
  profEl.textContent = profile.name;
  profEl.style.color = profile.color;
  profEl.style.background = profile.bg;

  showScreen('win');
}

// ── Avanzar mes ────────────────────────────────────────
function nextMonth() {
  G.month++;

  if (G.month > 12) {
    showWin();
    return;
  }

  G.phase = 'choose';
  G.event = pickEvent();
  renderGame();
  showScreen('game');
}

// ── EVENTOS: Botones ───────────────────────────────────
function bindEvents() {
  // Menú
  document.getElementById('btn-play').addEventListener('click', () => {
    initAudio(); sfxClick();
    introIdx = 0;
    renderIntroSlide(0, false);
    showScreen('intro');
  });
  document.getElementById('btn-how').addEventListener('click', () => {
    initAudio(); sfxClick();
    showScreen('howto');
  });
  document.getElementById('btn-credits').addEventListener('click', () => {
    initAudio(); sfxClick();
    showScreen('credits');
  });

  // Modales
  document.getElementById('btn-howto-close').addEventListener('click', () => {
    sfxClick(); showScreen('menu');
  });
  document.getElementById('btn-credits-close').addEventListener('click', () => {
    sfxClick(); showScreen('menu');
  });

  // Intro
  document.getElementById('btn-next').addEventListener('click', () => {
    sfxClick();
    if (introIdx < INTRO_SLIDES.length - 1) {
      introIdx++;
      renderIntroSlide(introIdx);
    } else {
      // Iniciar juego
      resetGame();
      G.event = pickEvent();
      renderGame();
      showScreen('game');
      // Render log vacío
      document.getElementById('log-list').innerHTML = '';
    }
  });
  document.getElementById('btn-skip').addEventListener('click', () => {
    sfxClick();
    resetGame();
    G.event = pickEvent();
    renderGame();
    showScreen('game');
    document.getElementById('log-list').innerHTML = '';
  });

  // Resultado → continuar
  document.getElementById('btn-continue').addEventListener('click', () => {
    sfxClick();
    nextMonth();
  });

  // Derrota
  document.getElementById('btn-retry').addEventListener('click', () => {
    sfxClick();
    resetGame();
    introIdx = 0;
    renderIntroSlide(0, false);
    showScreen('intro');
  });
  document.getElementById('btn-lose-menu').addEventListener('click', () => {
    sfxClick(); showScreen('menu');
  });

  // Victoria
  document.getElementById('btn-play-again').addEventListener('click', () => {
    sfxClick();
    resetGame();
    introIdx = 0;
    renderIntroSlide(0, false);
    showScreen('intro');
  });
  document.getElementById('btn-win-menu').addEventListener('click', () => {
    sfxClick(); showScreen('menu');
  });

  // Pausa
  document.getElementById('btn-pause').addEventListener('click', () => {
    sfxClick();
    document.getElementById('pause-overlay').classList.remove('hidden');
  });
  document.getElementById('btn-resume').addEventListener('click', () => {
    sfxClick();
    document.getElementById('pause-overlay').classList.add('hidden');
  });
  document.getElementById('btn-quit').addEventListener('click', () => {
    sfxClick();
    document.getElementById('pause-overlay').classList.add('hidden');
    showScreen('menu');
  });

  // Resize → redraw chart
  window.addEventListener('resize', () => {
    if (SCREENS.game.classList.contains('active')) drawChart();
  });
}

// ── INIT ───────────────────────────────────────────────
function init() {
  initBgCanvas();
  bindEvents();
  showScreen('menu');
}

document.addEventListener('DOMContentLoaded', init);
