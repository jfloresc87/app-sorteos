(function () {
  const $ = (id) => document.getElementById(id);
  const COLORS = ['#ff3d5a', '#ff9f1c', '#ffd23f', '#2ee6a6', '#27c4ff', '#7c5cff', '#ff4fd8', '#4dff6a'];
  const cv = $('pecera'), ctx = cv.getContext('2d');
  const W = cv.width, H = cv.height, CX = W / 2, CY = 215, R = 190, BR = 21;

  let balls = [], mix = 0.25, raf = null, total = 0, queue = [], done = 0, waterResults = [], prizeResults = [], busy = false, auto = false, autoRun = 0, running = false;

  // Aleatorio criptográfico
  const rnd = (n) => {
    const a = new Uint32Array(1), lim = Math.floor(4294967296 / n) * n;
    do { crypto.getRandomValues(a); } while (a[0] >= lim);
    return a[0] % n;
  };
  const pick = (count, max) => {
    const used = new Set(), out = [];
    while (out.length < count) { const v = rnd(max) + 1; if (!used.has(v)) { used.add(v); out.push(v); } }
    return out;
  };
  const colorOf = (n) => COLORS[n % COLORS.length];
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

  function initBalls() {
    balls = [];
    for (let i = 0; i < 30; i++) {
      const a = Math.random() * 6.28, d = Math.random() * (R - 60);
      balls.push({ x: CX + Math.cos(a) * d, y: CY + Math.sin(a) * d, vx: Math.random() * 4 - 2, vy: Math.random() * 4 - 2, c: COLORS[i % COLORS.length], n: 1 + rnd(Math.max(total, 2)) });
    }
  }

  function step() {
    for (const b of balls) {
      b.vy += 0.28;
      if (mix > 0.3 || b.y > CY + 60) {
        b.vy -= Math.random() * 1.1 * mix * (b.y > CY ? 1.2 : 0.2);
        b.vx += (Math.random() - 0.5) * 1.6 * mix;
      }
      b.vx *= 0.995; b.vy *= 0.995;
      b.x += b.vx; b.y += b.vy;
      const dx = b.x - CX, dy = b.y - CY, d = Math.hypot(dx, dy), lim = R - BR;
      if (d > lim) {
        const nx = dx / d, ny = dy / d, dot = b.vx * nx + b.vy * ny;
        b.vx -= 1.85 * dot * nx; b.vy -= 1.85 * dot * ny;
        b.x = CX + nx * lim; b.y = CY + ny * lim;
      }
    }
    for (let i = 0; i < balls.length; i++) for (let j = i + 1; j < balls.length; j++) {
      const a = balls[i], b = balls[j], dx = b.x - a.x, dy = b.y - a.y, d = Math.hypot(dx, dy) || 1;
      if (d < BR * 2) {
        const nx = dx / d, ny = dy / d, ov = (BR * 2 - d) / 2;
        a.x -= nx * ov; a.y -= ny * ov; b.x += nx * ov; b.y += ny * ov;
        const p = (a.vx - b.vx) * nx + (a.vy - b.vy) * ny;
        a.vx -= p * nx; a.vy -= p * ny; b.vx += p * nx; b.vy += p * ny;
      }
    }
  }

  function ball(x, y, r, c, label) {
    const g = ctx.createRadialGradient(x - r * 0.35, y - r * 0.4, r * 0.1, x, y, r);
    g.addColorStop(0, '#fff'); g.addColorStop(0.25, c); g.addColorStop(1, '#00000066');
    ctx.fillStyle = c; ctx.beginPath(); ctx.arc(x, y, r, 0, 6.29); ctx.fill();
    ctx.fillStyle = g; ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,.92)'; ctx.beginPath(); ctx.arc(x, y, r * 0.56, 0, 6.29); ctx.fill();
    ctx.fillStyle = '#2a1260'; ctx.font = '700 ' + (label.length > 3 ? 11 : 13) + 'px Fredoka, sans-serif';
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(label, x, y + 1);
  }

  function draw() {
    ctx.clearRect(0, 0, W, H);
    // base
    const bg = ctx.createLinearGradient(0, 400, 0, 460);
    bg.addColorStop(0, '#ffd23f'); bg.addColorStop(1, '#c77800');
    ctx.fillStyle = bg; ctx.beginPath(); ctx.roundRect(CX - 110, 396, 220, 50, 16); ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,.35)'; ctx.fillRect(CX - 96, 402, 192, 4);
    // interior del vidrio
    const gl = ctx.createRadialGradient(CX - 60, CY - 80, 20, CX, CY, R);
    gl.addColorStop(0, 'rgba(255,255,255,.22)'); gl.addColorStop(1, 'rgba(120,200,255,.12)');
    ctx.fillStyle = gl; ctx.beginPath(); ctx.arc(CX, CY, R, 0, 6.29); ctx.fill();
    for (const b of balls) ball(b.x, b.y, BR, b.c, String(b.n));
    // vidrio y reflejos
    ctx.lineWidth = 6; ctx.strokeStyle = 'rgba(255,255,255,.55)'; ctx.beginPath(); ctx.arc(CX, CY, R, 0, 6.29); ctx.stroke();
    ctx.lineWidth = 8; ctx.strokeStyle = 'rgba(255,255,255,.7)'; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.arc(CX, CY, R - 16, Math.PI * 1.08, Math.PI * 1.38); ctx.stroke();
    ctx.lineWidth = 4; ctx.beginPath(); ctx.arc(CX, CY, R - 16, Math.PI * 1.45, Math.PI * 1.5); ctx.stroke();
    // cuello
    ctx.fillStyle = 'rgba(255,255,255,.25)'; ctx.fillRect(CX - 36, CY + R - 4, 72, 14);
  }

  function loop() {
    step(); step(); draw();
    mix += ((running ? 2.6 : 0.3) - mix) * 0.06;
    raf = requestAnimationFrame(loop);
  }

  function ordinal(n) {
    if (n === 1) return '1er';
    if (n === 2) return '2do';
    if (n === 3) return '3er';
    return n + '°';
  }

  function nombrePuesto(i, cfg) {
    return i < cfg.agua ? ordinal(i + 1) + ' número al agua' : (cfg.prizes - i + cfg.agua) + '° premio';
  }

  async function cuentaRegresiva(seconds, nextIndex, cfg, run) {
    for (let remaining = seconds; remaining > 0; remaining--) {
      if (!auto || run !== autoRun) return false;
      const label = nombrePuesto(nextIndex, cfg);
      if (nextIndex === cfg.agua) {
        $('estado').textContent = '¡Ahora se vienen los números premiados!! · Siguiente ganador: ' + label + ' en ' + remaining + ' segundos';
      } else if (nextIndex < cfg.agua) {
        $('estado').textContent = 'Siguiente ' + label + ' en ' + remaining + ' segundos';
      } else {
        $('estado').textContent = 'Siguiente ganador: ' + label + ' en ' + remaining + ' segundos';
      }
      await sleep(1000);
    }
    return auto && run === autoRun;
  }

  function mostrarResultadosFinales() {
    const ganadores = prizeResults.slice().sort((a, b) => a.place - b.place);
    const listaGanadores = $('lista-ganadores');
    listaGanadores.innerHTML = '';
    for (const ganador of ganadores) {
      const li = document.createElement('li');
      li.className = 'ganador-final';
      const lugar = document.createElement('span');
      lugar.textContent = ordinal(ganador.place) + ' lugar';
      const numero = document.createElement('strong');
      numero.textContent = ganador.number;
      li.append(lugar, numero);
      listaGanadores.appendChild(li);
    }

    const listaAgua = $('lista-agua-final');
    listaAgua.innerHTML = '';
    for (const resultado of waterResults) {
      const li = document.createElement('li');
      const etiqueta = document.createElement('span');
      etiqueta.textContent = ordinal(resultado.order) + ' número al agua';
      const numero = document.createElement('strong');
      numero.textContent = resultado.number;
      li.append(etiqueta, numero);
      listaAgua.appendChild(li);
    }

    $('resultados-en-vivo').hidden = true;
    $('titulo-agua-final').hidden = waterResults.length === 0;
    listaAgua.hidden = waterResults.length === 0;
    $('resultados-finales').hidden = false;
    return ganadores;
  }

  async function sacar(run = autoRun) {
    if (busy || done >= queue.length) return;
    busy = true; $('sacar').disabled = true; $('auto').disabled = true;
    const cfg = queue.cfg, i = done, num = queue[i];
    const label = nombrePuesto(i, cfg), esAgua = i < cfg.agua;
    $('estado').textContent = auto && cfg.agua === 0 && i === 0
      ? '¡Ahora se vienen los números premiados!! · Mezclando las bolas…'
      : 'Mezclando las bolas…';
    running = true;
    const t = setInterval(() => balls.forEach((b) => { if (Math.random() < 0.3) b.n = 1 + rnd(Math.max(total, 2)); }), 120);
    await sleep(2600);
    clearInterval(t); running = false;
    const c = colorOf(num), rv = $('reveal');
    rv.innerHTML = '<div class="big" style="background:radial-gradient(circle at 35% 30%,#fff 0,' + c + ' 38%,#00000055 120%),' + c + '"><div><small>' + label + '</small><strong>' + num + '</strong></div></div>';
    rv.classList.remove('show'); void rv.offsetWidth; rv.classList.add('show');
    $('estado').textContent = '¡Salió el número ' + num + '!';
    if (window.confetti) confetti({ particleCount: esAgua ? 60 : i === queue.length - 1 ? 250 : 130, spread: 80, origin: { y: 0.55 }, colors: COLORS });
    await sleep(1900);
    const li = document.createElement('li');
    li.className = 'chip' + (esAgua ? ' agua' : '');
    li.innerHTML = '<b style="background:' + c + '">' + num + '</b><span>' + label + '</span>';
    $('lista').appendChild(li); li.scrollIntoView({ block: 'nearest' });
    if (esAgua) waterResults.push({ order: i + 1, number: num });
    else prizeResults.push({ place: cfg.prizes - (i - cfg.agua), number: num });
    done++; busy = false;
    if (cfg.agua > 0 && done === cfg.agua) $('lista').innerHTML = '';
    if (done >= queue.length) return fin();
    $('sacar').disabled = $('auto').disabled = false;
    if (auto && run === autoRun) {
      const seconds = done < cfg.agua ? 15 : 30;
      if (await cuentaRegresiva(seconds, done, cfg, run)) await sacar(run);
    } else {
      const label = nombrePuesto(done, cfg);
      $('estado').textContent = done < cfg.agua ? 'Siguiente ' + label : 'Siguiente ganador: ' + label;
    }
  }

  function fin() {
    auto = false;
    autoRun++;
    const ganadores = mostrarResultadosFinales();
    const ganador = ganadores[0].number;
    $('estado').textContent = '🎉 ¡Sorteo finalizado! Felicidades al ganador/a del 1.er premio: número ' + ganador + '. ¡Muchas felicitaciones!';
    $('sacar').hidden = $('auto').hidden = true; $('copiar').hidden = false;
    const end = Date.now() + 2500;
    (function f() {
      if (!window.confetti) return;
      confetti({ particleCount: 6, angle: 60, spread: 60, origin: { x: 0 }, colors: COLORS });
      confetti({ particleCount: 6, angle: 120, spread: 60, origin: { x: 1 }, colors: COLORS });
      if (Date.now() < end) requestAnimationFrame(f);
    })();
  }

  function abrir(cfg) {
    total = cfg.total; queue = pick(cfg.prizes + cfg.agua, cfg.total); queue.cfg = cfg;
    done = 0; waterResults = []; prizeResults = []; busy = false; auto = false; autoRun++; running = false;
    $('titulo').textContent = cfg.name; $('lista').innerHTML = ''; $('reveal').classList.remove('show');
    $('resultados-en-vivo').hidden = false; $('resultados-finales').hidden = true;
    $('sacar').hidden = $('auto').hidden = false; $('sacar').disabled = $('auto').disabled = false; $('copiar').hidden = true;
    $('estado').textContent = 'Todo listo. Premios: ' + cfg.prizes + ' · Al agua: ' + cfg.agua + ' · Números: 1 al ' + cfg.total;
    initBalls();
    $('modal').classList.add('open'); $('modal').setAttribute('aria-hidden', 'false');
    cancelAnimationFrame(raf); loop();
  }

  function cerrar() {
    auto = false; autoRun++; $('modal').classList.remove('open'); $('modal').setAttribute('aria-hidden', 'true');
    cancelAnimationFrame(raf);
  }

  $('form').addEventListener('submit', (e) => {
    e.preventDefault();
    const cfg = { name: $('nombre').value.trim() || 'Gran Sorteo', total: +$('total').value, prizes: +$('premios').value, agua: +$('agua').value };
    const err = $('error');
    if (!(cfg.total >= 2) || !(cfg.prizes >= 1) || cfg.agua < 0) err.textContent = 'Revisa los datos: ingresa al menos 2 números y 1 premio.';
    else if (cfg.prizes + cfg.agua > cfg.total) err.textContent = 'Premios + números al agua (' + (cfg.prizes + cfg.agua) + ') no pueden superar los números vendidos (' + cfg.total + ').';
    else { err.textContent = ''; abrir(cfg); }
  });
  $('sacar').onclick = () => { auto = false; autoRun++; sacar(autoRun); };
  $('auto').onclick = () => {
    if (auto) return;
    auto = true; autoRun++; sacar(autoRun);
  };
  $('cerrar').onclick = cerrar;
  $('modal').addEventListener('click', (e) => { if (e.target.id === 'modal') cerrar(); });
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape') cerrar(); });
  $('copiar').onclick = () => {
    const cfg = queue.cfg;
    const ganadores = prizeResults.slice().sort((a, b) => a.place - b.place);
    const lineasGanadores = ganadores.map((ganador) => ordinal(ganador.place) + ' lugar: ' + ganador.number);
    const lineasAgua = waterResults.map((resultado) => ordinal(resultado.order) + ' número al agua: ' + resultado.number);
    const txt = [cfg.name, '', 'Números ganadores', ...lineasGanadores, '', 'Números al agua', ...(lineasAgua.length ? lineasAgua : ['Ninguno'])].join('\n');
    navigator.clipboard.writeText(txt).then(() => { $('copiar').textContent = '¡Copiado!'; setTimeout(() => ($('copiar').textContent = 'Copiar resultados'), 1800); });
  };
})();
