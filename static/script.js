const form = document.getElementById("chatForm");
const input = document.getElementById("message");
const messages = document.getElementById("messages");
const sendBtn = document.getElementById("sendBtn");
const chips = document.getElementById("chips");
const newChatBtn = document.getElementById("newChat");
const agentCards = document.querySelectorAll(".agent-card");

const headerName = document.getElementById("headerName");
const headerRole = document.getElementById("headerRole");

// Datos de cada asistente
const AGENTS = {
  agente1: {
    name: "Timy",
    img: "/static/timy.svg",
    avatarClass: "timy",
    role: "Asesor de cotizaciones · Área Comercial",
    greeting: "soy <span>Timy</span>",
    intro:
      "Te ayudo con cotizaciones: cursos, fechas, precios en soles, descuentos, formas de pago y logística.",
    welcome:
      "¡Hola! Soy **Timy**, el asesor de cotizaciones de Grupo Herber. Puedo ayudarte con cursos, fechas, precios en soles, descuentos, formas de pago y logística.",
    suggestions: [
      { icon: "💰", text: "¿Cuánto cuesta el curso de MATPEL en preventa?" },
      { icon: "🧮", text: "Cotízame 16 participantes para un curso de febrero" },
      { icon: "🍽️", text: "¿El almuerzo está incluido en la cotización?" },
      { icon: "💳", text: "¿Qué formas de pago aceptan?" }
    ]
  },
  agente2: {
    name: "Kiki",
    img: "/static/kiki.svg",
    avatarClass: "kiki",
    role: "Asistente de Recursos Humanos",
    greeting: "soy <span>Kiki</span>",
    intro:
      "Te oriento sobre permisos, vacaciones, gratificaciones, asistencia, faltas y pagos de la empresa.",
    welcome:
      "¡Hola! Soy **Kiki**, la asistente de Recursos Humanos de Grupo Herber. Puedo orientarte sobre permisos, vacaciones, gratificaciones, asistencia y pagos.",
    suggestions: [
      { icon: "🏖️", text: "¿Cuántos días de vacaciones tengo y puedo dividirlos?" },
      { icon: "📅", text: "¿Cuánto se paga un domingo trabajado?" },
      { icon: "🎁", text: "¿Cuándo se pagan las gratificaciones?" },
      { icon: "📝", text: "¿Cómo justifico una falta?" }
    ]
  }
};

// Cada asistente conserva su propia conversación (memoria + historial en pantalla)
const state = {};
for (const key of Object.keys(AGENTS)) {
  state[key] = { conversationId: null, items: [] };
}
let current = "agente1";
let busy = false;

function now() {
  return new Date().toLocaleTimeString("es-PE", { hour: "2-digit", minute: "2-digit" });
}

function escapeHtml(text) {
  return text.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
}

// Formato mínimo y seguro: negritas y viñetas
function formatReply(text) {
  return escapeHtml(text)
    .replace(/\*\*(.+?)\*\*/g, "<strong>$1</strong>")
    .replace(/^\s*[-*]\s+/gm, "• ");
}

function buildHero() {
  const agent = AGENTS[current];
  const hero = document.createElement("section");
  hero.className = "hero";
  hero.innerHTML =
    '<span class="avatar hero-avatar ' + agent.avatarClass + '"><img src="' + agent.img + '" alt="' + agent.name + '"></span>' +
    "<h2>Hola, " + agent.greeting + "</h2>" +
    "<p>" + agent.intro + "</p>";

  const grid = document.createElement("div");
  grid.className = "cards";
  for (const s of agent.suggestions) {
    const card = document.createElement("button");
    card.type = "button";
    card.className = "card";
    card.innerHTML = '<span class="ico">' + s.icon + "</span><span>" + escapeHtml(s.text) + "</span>";
    card.addEventListener("click", () => sendMessage(s.text));
    grid.appendChild(card);
  }
  hero.appendChild(grid);
  return hero;
}

function buildRow(item) {
  const agent = AGENTS[current];
  const row = document.createElement("div");
  row.className = "row " + item.role;

  if (item.role === "bot") {
    const av = document.createElement("span");
    av.className = "avatar " + agent.avatarClass;
    av.innerHTML = '<img src="' + agent.img + '" alt="' + agent.name + '">';
    row.appendChild(av);
  }

  const wrap = document.createElement("div");
  wrap.className = "bubble-wrap";

  const bubble = document.createElement("div");
  bubble.className = "message " + item.role + (item.error ? " error" : "");

  if (item.pending) {
    bubble.innerHTML = '<div class="typing"><span></span><span></span><span></span></div>';
  } else if (item.role === "bot" && !item.error) {
    bubble.innerHTML = formatReply(item.text);
  } else {
    bubble.textContent = item.text;
  }
  wrap.appendChild(bubble);

  if (!item.pending) {
    const t = document.createElement("span");
    t.className = "time";
    t.textContent = item.time;
    wrap.appendChild(t);
  }

  row.appendChild(wrap);
  return row;
}

function render() {
  const s = state[current];
  const started = s.items.length > 1;

  if (started) {
    messages.replaceChildren(...s.items.map(buildRow));
  } else {
    messages.replaceChildren(buildHero());
  }
  messages.scrollTop = messages.scrollHeight;

  // Preguntas sugeridas en una fila, una vez iniciada la conversación
  chips.replaceChildren();
  if (started) {
    for (const q of AGENTS[current].suggestions) {
      const chip = document.createElement("button");
      chip.type = "button";
      chip.className = "chip";
      chip.textContent = q.text;
      chip.addEventListener("click", () => sendMessage(q.text));
      chips.appendChild(chip);
    }
  }
}

function startConversation(key) {
  state[key].conversationId = null;
  state[key].items = [{ role: "bot", text: AGENTS[key].welcome, time: now() }];
}

function selectAgent(key) {
  current = key;
  const a = AGENTS[key];

  headerName.textContent = a.name;
  headerRole.textContent = a.role;
  agentCards.forEach((c) => c.classList.toggle("active", c.dataset.agent === key));

  if (state[key].items.length === 0) startConversation(key);
  render();
  input.focus();
}

async function sendMessage(text) {
  const message = (text || "").trim();
  if (!message || busy) return;

  const key = current;
  const s = state[key];

  s.items.push({ role: "user", text: message, time: now() });
  const pending = { role: "bot", pending: true };
  s.items.push(pending);
  render();

  input.value = "";
  busy = true;
  sendBtn.disabled = true;

  try {
    const response = await fetch("/api/chat", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        agent: key,
        message: message,
        conversation_id: s.conversationId
      })
    });

    const data = await response.json();
    if (!response.ok) throw new Error(data.error || "Error del servidor");

    s.conversationId = data.conversation_id;
    Object.assign(pending, { pending: false, text: data.reply, time: now() });
  } catch (error) {
    Object.assign(pending, { pending: false, error: true, text: error.message, time: now() });
  } finally {
    busy = false;
    sendBtn.disabled = false;
    // Si el usuario cambió de asistente mientras esperaba, solo se actualiza el estado guardado
    if (current === key) render();
    input.focus();
  }
}

agentCards.forEach((card) => {
  card.addEventListener("click", () => selectAgent(card.dataset.agent));
});

newChatBtn.addEventListener("click", () => {
  startConversation(current);
  render();
  input.focus();
});

form.addEventListener("submit", (event) => {
  event.preventDefault();
  sendMessage(input.value);
});

selectAgent("agente1");


// ===== Fondo de estrellas animadas =====
(function () {
  const canvas = document.getElementById("stars");
  if (!canvas) return;
  const ctx = canvas.getContext("2d");
  const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  let w, h, stars = [], shooting = null, nextShot = 0;

  function resize() {
    const dpr = window.devicePixelRatio || 1;
    w = canvas.clientWidth; h = canvas.clientHeight;
    canvas.width = w * dpr; canvas.height = h * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    const count = Math.min(220, Math.floor((w * h) / 9000));
    stars = Array.from({ length: count }, () => ({
      x: Math.random() * w,
      y: Math.random() * h,
      r: Math.random() * 1.4 + 0.3,
      phase: Math.random() * Math.PI * 2,
      speed: Math.random() * 0.02 + 0.005,
      drift: Math.random() * 0.12 + 0.02,
      warm: Math.random() < 0.18
    }));
  }

  function frame(t) {
    ctx.clearRect(0, 0, w, h);
    for (const s of stars) {
      if (!reduce) {
        s.phase += s.speed;
        s.y -= s.drift;
        if (s.y < -2) { s.y = h + 2; s.x = Math.random() * w; }
      }
      const a = 0.35 + 0.65 * Math.abs(Math.sin(s.phase));
      ctx.beginPath();
      ctx.fillStyle = s.warm ? "rgba(255, 241, 168," + a + ")" : "rgba(210, 232, 238," + a + ")";
      ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2);
      ctx.fill();
    }

    // estrella fugaz ocasional
    if (!reduce) {
      if (!shooting && t > nextShot) {
        shooting = { x: Math.random() * w * 0.7, y: Math.random() * h * 0.4, life: 0 };
      }
      if (shooting) {
        shooting.life += 1;
        shooting.x += 9; shooting.y += 4.5;
        const alpha = Math.max(0, 1 - shooting.life / 55);
        const grad = ctx.createLinearGradient(shooting.x, shooting.y, shooting.x - 90, shooting.y - 45);
        grad.addColorStop(0, "rgba(255, 241, 168," + alpha + ")");
        grad.addColorStop(1, "rgba(89, 131, 146, 0)");
        ctx.strokeStyle = grad; ctx.lineWidth = 1.6;
        ctx.beginPath(); ctx.moveTo(shooting.x, shooting.y);
        ctx.lineTo(shooting.x - 90, shooting.y - 45); ctx.stroke();
        if (shooting.life > 55) { shooting = null; nextShot = t + 5000 + Math.random() * 6000; }
      }
      requestAnimationFrame(frame);
    }
  }

  resize();
  window.addEventListener("resize", resize);
  requestAnimationFrame(frame);
})();


// ===== Mascota: gatito blanco pixelado (solo decoración) =====
(function () {
  const canvas = document.getElementById("cat");
  const zone = document.getElementById("catZone");
  const bubble = document.getElementById("catBubble");
  if (!canvas || !zone) return;
  const ctx = canvas.getContext("2d");
  const COLORS = { W: "#ffffff", G: "#c9d8de", E: "#1b2a30", P: "#f5a3b5" };
  const SCALE = 3, CAT_W = 26 * SCALE;

  function drawCat(opts) {
    const grid = Array.from({ length: 15 }, () => Array(26).fill(null));
    const px = (x, y, c) => { if (x >= 0 && x < 26 && y >= 0 && y < 15) grid[y][x] = c; };
    const rect = (x, y, w, h, c) => { for (let i = 0; i < h; i++) for (let k = 0; k < w; k++) px(x + k, y + i, c); };

    // cola
    const tail = opts.tail
      ? [[3, 8], [3, 7], [2, 7], [2, 6], [1, 6], [1, 5], [0, 5], [0, 4], [0, 3]]
      : [[3, 8], [3, 7], [2, 7], [2, 6], [2, 5], [1, 5], [1, 4], [1, 3], [2, 3]];
    tail.forEach(([x, y]) => px(x, y, "W"));

    // cuerpo
    rect(4, 6, 15, 6, "W");
    [[4, 6], [4, 11], [18, 11]].forEach(([x, y]) => px(x, y, null));
    rect(7, 6, 8, 1, "G");        // sombra del lomo
    rect(6, 11, 10, 1, "G");      // panza

    // patas
    const legs = [[16, opts.legs[0]], [13, opts.legs[1]], [6, opts.legs[2]], [4, opts.legs[3]]];
    legs.forEach(([x, h]) => { rect(x, 12, 2, h, "W"); px(x, 11 + h, "G"); px(x + 1, 11 + h, "G"); });

    // cabeza
    rect(17, 2, 8, 6, "W");
    px(17, 0, "W"); px(17, 1, "W"); px(18, 1, "P");
    px(24, 0, "W"); px(24, 1, "W"); px(23, 1, "P");
    px(18, 1, "P");

    // cara
    if (opts.eyesOpen) {
      px(19, 4, "E"); px(19, 5, "E"); px(22, 4, "E"); px(22, 5, "E");
    } else {
      px(19, 5, "E"); px(22, 5, "E");
    }
    px(20, 6, "P"); px(21, 6, "P");
    px(16, 6, "G"); px(25, 6, "G");   // bigotes

    ctx.clearRect(0, 0, 26, 15);
    for (let y = 0; y < 15; y++) for (let x = 0; x < 26; x++) {
      if (grid[y][x]) { ctx.fillStyle = COLORS[grid[y][x]]; ctx.fillRect(x, y, 1, 1); }
    }
  }

  // Estado del gatito
  let x = 10, dir = 1, mode = "idle", modeUntil = 0, tick = 0, blinkUntil = 0;

  function chooseMode(now) {
    const r = Math.random();
    if (r < 0.5) { mode = "walk"; modeUntil = now + 2500 + Math.random() * 3000; if (Math.random() < 0.4) dir *= -1; }
    else if (r < 0.85) { mode = "idle"; modeUntil = now + 2000 + Math.random() * 2500; }
    else { mode = "sleep"; modeUntil = now + 3500 + Math.random() * 2500; }
  }

  setInterval(() => {
    const now = performance.now();
    const maxX = Math.max(0, zone.clientWidth - CAT_W - 6);
    tick++;

    if (now > modeUntil) chooseMode(now);
    if (now > blinkUntil + 3000) blinkUntil = now + 160;   // parpadeo cada ~3 s

    if (mode === "walk") {
      x += dir * 1.6;
      if (x <= 0) { x = 0; dir = 1; }
      if (x >= maxX) { x = maxX; dir = -1; }
    }

    const phase = Math.floor(tick / 3) % 2;
    const legs = mode === "walk" ? (phase ? [2, 3, 3, 2] : [3, 2, 2, 3]) : [3, 3, 3, 3];
    const blinking = now < blinkUntil;
    drawCat({
      legs: legs,
      tail: Math.floor(tick / (mode === "walk" ? 4 : 8)) % 2 === 0,
      eyesOpen: mode !== "sleep" && !blinking
    });

    canvas.style.transform = "translateX(" + x + "px)" + (dir < 0 ? " scaleX(-1)" : "");
    canvas.style.transformOrigin = "left center";
    if (dir < 0) canvas.style.transform = "translateX(" + (x + CAT_W) + "px) scaleX(-1)";
    bubble.style.left = Math.min(Math.max(x, 0), maxX) + "px";
  }, 80);

  zone.addEventListener("click", () => {
    bubble.textContent = ["¡Miau!", "¡Prrr! ♥", "¡Miau miau!"][Math.floor(Math.random() * 3)];
    bubble.classList.add("show");
    mode = "idle"; modeUntil = performance.now() + 2200;
    setTimeout(() => bubble.classList.remove("show"), 1500);
  });
})();