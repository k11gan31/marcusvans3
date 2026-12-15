// ===== 1. ЗВУКОВАЯ СИСТЕМА: РАДИОЭФИР + ОРУДИЯ AC-130 (25mm / 40mm / 105mm) =====
class AC130CommsAndGuns {
  constructor() {
    this.ctx = null;
    this.masterGain = null;
    this.enabled = true;
    this.started = false;
    this.radioTimer = null;
    this.autoFireTimer = null;
  }

  start() {
    if (this.started) {
      this.setEnabled(this.enabled);
      return;
    }

    // Если пользователь положил в репозиторий файл ac130.mp3 — запускаем его параллельно
    const customAudio = document.getElementById("custom-radio-audio");
    if (customAudio) {
      customAudio.volume = 0.45;
      customAudio.play().catch(() => {});
    }

    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    this.ctx = new AudioCtx();
    this.masterGain = this.ctx.createGain();
    this.masterGain.gain.value = this.enabled ? 0.55 : 0;
    this.masterGain.connect(this.ctx.destination);

    // Фоновый радиоэфир (шумоподавитель + шипение эфира)
    this.startRadioStaticBed();

    // Периодические радиопереговоры и фоновая огневая работа AC-130
    this.radioTimer = setInterval(() => {
      if (this.enabled) this.playRadioChatterBurst();
    }, 5200);

    this.autoFireTimer = setInterval(() => {
      if (this.enabled && Math.random() > 0.35) {
        const modes = ["25mm", "40mm", "105mm"];
        const pick = modes[Math.floor(Math.random() * modes.length)];
        this.fireWeapon(pick, true);
      }
    }, 7800);

    setTimeout(() => {
      if (this.enabled) this.playRadioChatterBurst();
    }, 900);

    this.started = true;
  }

  startRadioStaticBed() {
    const bufferSize = this.ctx.sampleRate * 2;
    const buffer = this.ctx.createBuffer(1, bufferSize, this.ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
      data[i] = Math.random() * 2 - 1;
    }

    const noise = this.ctx.createBufferSource();
    noise.buffer = buffer;
    noise.loop = true;

    const filter = this.ctx.createBiquadFilter();
    filter.type = "bandpass";
    filter.frequency.value = 1650;
    filter.Q.value = 2.4;

    const gain = this.ctx.createGain();
    gain.gain.value = 0.018;

    noise.connect(filter);
    filter.connect(gain);
    gain.connect(this.masterGain);
    noise.start();
  }

  // Имитация переговоров по тактической рации (щелчок тангенты + полосовой голос + squelch)
  playRadioChatterBurst() {
    if (!this.ctx || !this.enabled) return;
    const now = this.ctx.currentTime;
    const duration = 1.4 + Math.random() * 1.4;

    // Щелчок открытия канала
    this.playSquelchClick(now);

    // Модулированный "голос" через узкий телефонно-радийный фильтр
    const carrier = this.ctx.createOscillator();
    carrier.type = "sawtooth";
    carrier.frequency.setValueAtTime(145 + Math.random() * 55, now);

    const mod = this.ctx.createOscillator();
    mod.type = "sine";
    mod.frequency.value = 6.5 + Math.random() * 4;

    const modGain = this.ctx.createGain();
    modGain.gain.value = 38;
    mod.connect(modGain);
    modGain.connect(carrier.frequency);

    const bandpass = this.ctx.createBiquadFilter();
    bandpass.type = "bandpass";
    bandpass.frequency.value = 1400;
    bandpass.Q.value = 3.2;

    const voiceGain = this.ctx.createGain();
    voiceGain.gain.setValueAtTime(0.001, now);
    voiceGain.gain.linearRampToValueAtTime(0.055, now + 0.08);
    voiceGain.gain.setValueAtTime(0.045, now + duration - 0.12);
    voiceGain.gain.linearRampToValueAtTime(0.001, now + duration);

    carrier.connect(bandpass);
    bandpass.connect(voiceGain);
    voiceGain.connect(this.masterGain);

    carrier.start(now + 0.05);
    mod.start(now + 0.05);
    carrier.stop(now + duration);
    mod.stop(now + duration);

    // Закрывающий щелчок рации
    this.playSquelchClick(now + duration + 0.02);

    const statusEl = document.getElementById("hud-radio-status");
    if (statusEl) {
      statusEl.textContent = "COM1: 243.0 MHz [RX TRAFFIC]";
      setTimeout(() => {
        if (statusEl) statusEl.textContent = "COM1: 243.0 MHz [ACTIVE]";
      }, duration * 1000);
    }
  }

  playSquelchClick(time) {
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = "square";
    osc.frequency.setValueAtTime(1950, time);
    osc.frequency.exponentialRampToValueAtTime(620, time + 0.035);

    gain.gain.setValueAtTime(0.05, time);
    gain.gain.exponentialRampToValueAtTime(0.001, time + 0.04);

    osc.connect(gain);
    gain.connect(this.masterGain);
    osc.start(time);
    osc.stop(time + 0.045);
  }

  // Звук стрельбы из орудий AC-130 + визуальный разрыв на карте
  fireWeapon(caliber = "25mm", isAmbient = false) {
    if (!this.ctx || !this.enabled) return;
    const now = this.ctx.currentTime;

    if (caliber === "25mm") {
      // Короткая очередь GAU-12 Equalizer (6 выстрелов)
      for (let i = 0; i < 6; i++) {
        const t = now + i * 0.055;
        this.triggerShotBlast(t, 190, 0.09, isAmbient ? 0.07 : 0.14);
        spawnImpactFlash(isAmbient);
      }
    } else if (caliber === "40mm") {
      // Двойной удар 40mm Bofors
      for (let i = 0; i < 2; i++) {
        const t = now + i * 0.28;
        this.triggerShotBlast(t, 110, 0.24, isAmbient ? 0.12 : 0.22);
        spawnImpactFlash(isAmbient, 28);
      }
    } else {
      // Мощный залп 105mm гаубицы
      this.triggerShotBlast(now, 64, 0.65, isAmbient ? 0.18 : 0.34);
      spawnImpactFlash(isAmbient, 55);
    }
  }

  triggerShotBlast(time, freq, duration, volume) {
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = "triangle";
    osc.frequency.setValueAtTime(freq, time);
    osc.frequency.exponentialRampToValueAtTime(24, time + duration);

    gain.gain.setValueAtTime(volume, time);
    gain.gain.exponentialRampToValueAtTime(0.001, time + duration);

    osc.connect(gain);
    gain.connect(this.masterGain);
    osc.start(time);
    osc.stop(time + duration + 0.02);
  }

  setEnabled(val) {
    this.enabled = val;
    const customAudio = document.getElementById("custom-radio-audio");
    if (customAudio) {
      if (val) customAudio.play().catch(() => {});
      else customAudio.pause();
    }
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setTargetAtTime(val ? 0.55 : 0, this.ctx.currentTime, 0.08);
    }
    const btn = document.getElementById("audio-btn");
    if (btn) btn.textContent = `COMMS & GUNS: ${this.enabled ? "ON" : "OFF"}`;
  }

  toggle() {
    if (!this.started) {
      this.enabled = true;
      this.start();
      return;
    }
    this.setEnabled(!this.enabled);
  }
}

const ac130Audio = new AC130CommsAndGuns();

// ===== 2. ЖИВОЙ ПОЛЁТ AC-130 ПО ОРБИТЕ НАД МАНХЭТТЕНОМ (CANVAS FLIR) =====
const canvas = document.getElementById("flir-canvas");
const ctx = canvas.getContext("2d");

let polarity = "WHOT";
let currentCaliber = "25mm";
let caliberScale = 0.9;
let simTime = 0;

// Вспышки разрывов на земле при стрельбе
const explosions = [];
function spawnImpactFlash(isAmbient = false, maxR = 18) {
  const cx = canvas.width * 0.5 + (Math.random() - 0.5) * (isAmbient ? 320 : 60);
  const cy = canvas.height * 0.5 + (Math.random() - 0.5) * (isAmbient ? 220 : 60);
  explosions.push({ x: cx, y: cy, r: 3, maxR, alpha: 1 });
}

// Движущиеся тепловые цели (колонны Чёрного Дозора и группы заражённых)
const heatTargets = Array.from({ length: 34 }, (_, i) => ({
  wx: (Math.random() - 0.5) * 1800,
  wy: (Math.random() - 0.5) * 1800,
  vx: (Math.random() - 0.5) * 0.45,
  vy: (Math.random() - 0.5) * 0.45,
  size: i % 5 === 0 ? 4.8 : 2.6
}));

function resizeCanvas() {
  canvas.width = window.innerWidth;
  canvas.height = window.innerHeight;
}
window.addEventListener("resize", resizeCanvas);
resizeCanvas();

function drawFlirOrbit() {
  simTime += 1 / 60;
  const w = canvas.width;
  const h = canvas.height;

  const isWhiteHot = polarity === "WHOT";
  const baseBg = isWhiteHot ? "#121517" : "#cfd5d8";
  const waterFill = isWhiteHot ? "#090b0c" : "#eef2f4";
  const blockFill = isWhiteHot ? "#23282c" : "#9aa3a8";
  const roadStroke = isWhiteHot ? "#464e54" : "#f7f9fa";
  const heatColor = isWhiteHot ? "rgba(255,255,255,0.88)" : "rgba(12,14,16,0.88)";
  const reticleColor = isWhiteHot ? "rgba(255,255,255,0.82)" : "rgba(10,12,14,0.82)";

  ctx.fillStyle = baseBg;
  ctx.fillRect(0, 0, w, h);

  // Параметры пилонного разворота (орбитального полёта) AC-130 над островом
  const orbitAngle = simTime * 0.085;
  const driftX = Math.cos(simTime * 0.14) * 260;
  const driftY = Math.sin(simTime * 0.11) * 220;

  ctx.save();
  ctx.translate(w * 0.5, h * 0.5);
  ctx.rotate(orbitAngle);
  ctx.translate(driftX, driftY);

  // Река Гудзон / Ист-Ривер вдоль периметра Манхэттена (как на первом референсе)
  ctx.fillStyle = waterFill;
  ctx.fillRect(-1400, -1400, 2800, 460);

  // Береговая линия с тепловыми огнями постов карантина
  ctx.strokeStyle = roadStroke;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(-1400, -940);
  ctx.lineTo(1400, -940);
  ctx.stroke();

  // Кварталы Манхэттена
  const cellW = 128;
  const cellH = 88;
  for (let gx = -1200; gx < 1200; gx += cellW) {
    for (let gy = -920; gy < 1100; gy += cellH) {
      ctx.fillStyle = blockFill;
      ctx.fillRect(gx + 9, gy + 9, cellW - 18, cellH - 18);

      ctx.strokeStyle = roadStroke;
      ctx.lineWidth = 1.1;
      ctx.strokeRect(gx + 9, gy + 9, cellW - 18, cellH - 18);
    }
  }

  // Тепловые сигнатуры транспорта и пехоты в кварталах
  for (const t of heatTargets) {
    t.wx += t.vx;
    t.wy += t.vy;
    if (t.wx < -1100 || t.wx > 1100) t.vx *= -1;
    if (t.wy < -900 || t.wy > 1000) t.vy *= -1;

    ctx.beginPath();
    ctx.arc(t.wx, t.wy, t.size, 0, Math.PI * 2);
    ctx.fillStyle = heatColor;
    ctx.fill();
  }

  ctx.restore();

  // Вспышки разрывов от огня AC-130
  for (let i = explosions.length - 1; i >= 0; i--) {
    const ex = explosions[i];
    ex.r += (ex.maxR - ex.r) * 0.22;
    ex.alpha -= 0.035;
    if (ex.alpha <= 0) {
      explosions.splice(i, 1);
      continue;
    }
    ctx.beginPath();
    ctx.arc(ex.x, ex.y, ex.r, 0, Math.PI * 2);
    ctx.fillStyle = isWhiteHot
      ? `rgba(255,255,255,${ex.alpha})`
      : `rgba(10,10,10,${ex.alpha})`;
    ctx.fill();
  }

  // Прицельный комплекс AC-130 по центру экрана
  const cx = w * 0.5;
  const cy = h * 0.5;
  const boxHalf = 42 * caliberScale;
  const bracket = 115 * caliberScale;

  ctx.strokeStyle = reticleColor;
  ctx.lineWidth = 1.4;
  ctx.strokeRect(cx - boxHalf, cy - boxHalf, boxHalf * 2, boxHalf * 2);

  ctx.beginPath();
  ctx.moveTo(cx - boxHalf - 34, cy);
  ctx.lineTo(cx - boxHalf, cy);
  ctx.moveTo(cx + boxHalf, cy);
  ctx.lineTo(cx + boxHalf + 34, cy);
  ctx.moveTo(cx, cy - boxHalf - 34);
  ctx.lineTo(cx, cy - boxHalf);
  ctx.moveTo(cx, cy + boxHalf);
  ctx.lineTo(cx, cy + boxHalf + 34);
  ctx.stroke();

  ctx.beginPath();
  ctx.moveTo(cx - bracket, cy - bracket + 24);
  ctx.lineTo(cx - bracket, cy - bracket);
  ctx.lineTo(cx - bracket + 24, cy - bracket);
  ctx.moveTo(cx + bracket - 24, cy - bracket);
  ctx.lineTo(cx + bracket, cy - bracket);
  ctx.lineTo(cx + bracket, cy - bracket + 24);
  ctx.moveTo(cx - bracket, cy + bracket - 24);
  ctx.lineTo(cx - bracket, cy + bracket);
  ctx.lineTo(cx - bracket + 24, cy + bracket);
  ctx.moveTo(cx + bracket - 24, cy + bracket);
  ctx.lineTo(cx + bracket, cy + bracket);
  ctx.lineTo(cx + bracket, cy + bracket - 24);
  ctx.stroke();

  // Живое обновление курса HDG и таймера полёта
  const heading = Math.floor(((orbitAngle * 180) / Math.PI) % 360 + 360) % 360;
  const hdgEl = document.getElementById("hud-hdg");
  if (hdgEl) hdgEl.textContent = `HDG ${String(heading).padStart(3, "0")}   SPD 210`;

  const secTotal = Math.floor(simTime);
  const mins = String(Math.floor(secTotal / 60)).padStart(2, "0");
  const secs = String(secTotal % 60).padStart(2, "0");
  const timerEl = document.getElementById("hud-timer");
  if (timerEl) timerEl.textContent = `${mins}:${secs}`;

  requestAnimationFrame(drawFlirOrbit);
}
drawFlirOrbit();

// ===== 3. ДАННЫЕ РАЗДЕЛОВ =====
const timelineData = [
  {
    short: "1970-е–1980-е",
    title: "01. ПРОИСХОЖДЕНИЕ И ВЫБОР ПУТИ (КОНЕЦ 1970-х — 1980-е)",
    text: "Маркус Вэнс вырос в рабочей семье в небольшом промышленно-портовом городке США в конце 1970-х — 1980-х годах, вдали от столичного шума. Дома держались на честном труде, взаимной выручке и простом правиле: сказал — сделай. С ранних лет субъект не стремился быть заводилой и не искал власти над другими, но всегда держался рядом с теми, кому приходилось туже, много возился с техникой и проводил время на улице, привыкая рано рассчитывать на себя и сохранять самообладание. После школы армия привлекла его понятным порядком, работой плечом к плечу с товарищами и конкретными задачами — без офисной суеты и борьбы за командные кресла."
  },
  {
    short: "75-Й ПОЛК",
    title: "02. 75-Й ПОЛК РЕЙНДЖЕРОВ · БОЕВАЯ ВЫУЧКА",
    text: "Пройдя отбор в 75-й полк рейнджеров, Вэнс специализировался на действиях в плотной городской застройке, разведке, штурме зданий и удержании секторов. К командным должностям не стремился: его сильная сторона — чёткое исполнение сложных задач в составе огневого звена, прикрытие напарников и сохранение холодного рассудка, когда план ломается в первые секунды боя.",
    episode: {
      label: "ЗАФИКСИРОВАННЫЙ ЭПИЗОД // 75-Й ПОЛК РЕЙНДЖЕРОВ",
      detail:
        "Во время ночного рейда и блокирования прилегающих кварталов у узлового объекта под плотным стрелковым и гранатомётным огнём удерживал правый сектор входа в проулок, подавлял огневые точки из штурмовой винтовки с подствольным гранатомётом и дымовыми боеприпасами, а после ранения напарника прикрыл его отход и держал позицию до подхода резерва."
    }
  },
  {
    short: "DELTA (12+ ЛЕТ)",
    title: "03. 1-Й ОПЕРАТИВНЫЙ ОТРЯД СПЕЦНАЗА «ДЕЛЬТА» (12+ ЛЕТ)",
    text: "После отбора в 1-й SFOD-D («Дельта») отработал свыше двенадцати лет в боевых командировках, включая кампании в Ираке и Афганистане. В сложных тактических условиях подтвердил репутацию надёжного линейного бойца огневого звена, способного удерживать управление огнём при дезорганизации группы.",
    episode: {
      label: "ЗАФИКСИРОВАННЫЙ ЭПИЗОД // 1-Й SFOD-D («ДЕЛЬТА»)",
      detail:
        "При скрытом выдвижении и зачистке двухэтажного строения в плотной городской застройке группа столкнулась с засадой и детонацией самодельного устройства на подходе. Получив контузию и мелкие осколочные попадания, Вэнс не поддался дезориентации, выровнял огонь звена по окнам второго этажа, выстрелами из подствольного гранатомёта отсёк подкрепление со стороны двора и помог обеспечить выход группы в точку эвакуации."
    }
  },
  {
    short: "2008 · МАНХЭТТЕН",
    title: "04. 2008 ГОД: УТЕЧКА «ЧЁРНОГО СВЕТА» И КАРАНТИННЫЙ МАНХЭТТЕН",
    text: "Когда в 2008 году произошла утечка вируса «Чёрный Свет», созданного в закрытых лабораториях корпорации GENTEK под прикрытием биомедицинских исследований, Манхэттен стремительно превратился в эпицентр биологической катастрофы. Обычные службы не справлялись, больницы переполнялись, а мутировавшие заражённые начали представлять смертельную угрозу даже для вооружённых сил. Власти перекрыли мосты и транспортные пути, сделав Манхэттен жёстко контролируемой карантинной зоной. Маркус оказался втянут в события на раннем этапе реагирования и на практике убедился, что стандартная армейская тактика против мутировавших носителей даёт сбой."
  },
  {
    short: "ДЕНЬ 10 · ГРИФОН",
    title: "05. ВЕРБОВКА В «ЧЁРНЫЙ ДОЗОР» И ОПЕРАТИВНАЯ ГРУППА «ГРИФОН» (ДЕНЬ 10, 68%)",
    text: "Засекреченное спецподразделение армии США «Чёрный Дозор» (под командованием генерала Питера Рэнделла и капитана Роберта Кросса) начало отбор опытных бойцов из спецподразделений. Офицер-куратор «Чёрного Дозора», проанализировав отчёты Вэнса о выживании в условиях начавшегося хаоса и его боевую выучку, принял решение взять Маркуса в состав резервов под жёсткий режим секретности вокруг разработок GENTEK — но без командных полномочий, как надёжного линейного бойца огневого звена. На 10-й день заражения, когда инфицированными оказались уже 68% населения Манхэттена, Вэнс вошёл в Оперативную группу «Грифон» для участия в перехвате «цели Зевс». При этом он не питает вражды к мирным жителям США и при любой возможности старается помогать выводить гражданских из опасных зон, даже если это создаёт трения с более жёсткими установками отдельных операций."
  }
];

// 6 узлов снаряжения и вооружения в стиле второго референса
const gearNodes = [
  {
    id: "01",
    side: "right",
    code: "OPTIC // HELMET HUD",
    title: "ТАКТИЧЕСКИЙ ШЛЕМ И СВЯЗЬ ЗВЕНА",
    text: "Защитный шлем с активными наушниками и каналом прямой связи с бортами поддержки и штабом «Чёрного Дозора». Позволяет сохранять координацию в условиях плотного городского боя и помех."
  },
  {
    id: "02",
    side: "left",
    code: "ARMOR // PLATE CARRIER",
    title: "БРОНЕЖИЛЕТ И РАЗГРУЗКА ОГНЕВОГО ЗВЕНА",
    text: "Модульная бронесистема с противоосколочной защитой, проверенная при подрывах СВУ в городской застройке. Компоновка подсумков рассчитана на быструю перезарядку и боекомплект 40-мм выстрелов."
  },
  {
    id: "03",
    side: "right",
    code: "PRIMARY // M4 + M203",
    title: "ШТУРМОВАЯ ВИНТОВКА С ПОДСТВОЛЬНЫМ ГРАНАТОМЁТОМ",
    text: "Основной комплекс оперативника (см. схему ниже). Применялся при удержании правого сектора в 75-м полку рейнджеров и при подавлении огневых точек на втором этаже в операциях «Дельты»."
  },
  {
    id: "04",
    side: "left",
    code: "ORDNANCE // 40MM & SMOKE",
    title: "40-ММ ГРАНАТЫ И ДЫМОВЫЕ БОЕПРИПАСЫ",
    text: "Осколочно-фугасные выстрелы для отсечения подкреплений со стороны дворов и дымовые гранаты для прикрытия эвакуации раненых напарников и вывода гражданских из опасных зон."
  },
  {
    id: "05",
    side: "right",
    code: "BIO-PROTOCOL // GENTEK",
    title: "КОМПЛЕКТ ХИМ/БИОЗАЩИТЫ КАРАНТИННОГО ПЕРИМЕТРА",
    text: "Фильтрующий респиратор, герметичные перчатки и индикаторы контакта с биомассой штамма «Чёрный Свет» для работы в зонах с 68% заражения на 10-й день вспышки."
  },
  {
    id: "06",
    side: "left",
    code: "ROLE // GRIFFIN TF",
    title: "СПЕЦИАЛИЗАЦИЯ: ШТУРМ И УДЕРЖАНИЕ СЕКТОРОВ",
    text: "Линейный боец без командных полномочий. Включён в Оперативную группу «Грифон» для перехвата «цели Зевс» и стабилизации рубежей при срыве стандартной армейской тактики."
  }
];

let activeSection = "dossier";
let activeTimelineIndex = 0;
let showFullDossier = false;
let activeGearId = "01";
const inspectedGearSet = new Set(["01"]);

function renderContent() {
  const panel = document.getElementById("content-panel");

  if (activeSection === "dossier") {
    if (!showFullDossier) {
      const stage = timelineData[activeTimelineIndex];
      panel.innerHTML = `
        <div class="section-header">
          <h2>ЛИЧНОЕ ДЕЛО · ОПЕРАТИВНИК ВЭНС, М.</h2>
          <span class="section-code">ЭТАП ${activeTimelineIndex + 1} ИЗ ${timelineData.length}</span>
        </div>

        <div class="dossier-stage-card">
          <div class="episode-title">${stage.title}</div>
          <p>${stage.text}</p>
          ${
            stage.episode
              ? `<div class="sub-episode">
                  <strong>${stage.episode.label}</strong>
                  <p style="margin-bottom:0">${stage.episode.detail}</p>
                </div>`
              : ""
          }
        </div>

        <div class="dossier-nav-row">
          <div>
            <button class="mini-btn" id="prev-era-btn">← ПРЕД. ЭТАП</button>
            <button class="mini-btn" id="next-era-btn">СЛЕД. ЭТАП →</button>
          </div>
          <button class="mini-btn" id="toggle-full-btn">ОТКРЫТЬ ВСЁ ДОСЬЕ СПИСКОМ</button>
        </div>
      `;

      document.getElementById("prev-era-btn").addEventListener("click", () => {
        activeTimelineIndex =
          (activeTimelineIndex - 1 + timelineData.length) % timelineData.length;
        renderTimeline();
        renderContent();
      });

      document.getElementById("next-era-btn").addEventListener("click", () => {
        activeTimelineIndex = (activeTimelineIndex + 1) % timelineData.length;
        renderTimeline();
        renderContent();
      });

      document.getElementById("toggle-full-btn").addEventListener("click", () => {
        showFullDossier = true;
        renderContent();
      });
    } else {
      panel.innerHTML = `
        <div class="section-header">
          <h2>ПОЛНОЕ ЛИЧНОЕ ДЕЛО · ОПЕРАТИВНИК ВЭНС, М.</h2>
          <button class="mini-btn" id="back-stage-btn">ВЕРНУТЬСЯ К ПОШАГОВОМУ ВИДУ</button>
        </div>
        ${timelineData
          .map(
            (item) => `
          <div class="dossier-stage-card" style="margin-bottom:14px;">
            <div class="episode-title">${item.title}</div>
            <p>${item.text}</p>
            ${
              item.episode
                ? `<div class="sub-episode">
                    <strong>${item.episode.label}</strong>
                    <p style="margin-bottom:0">${item.episode.detail}</p>
                  </div>`
                : ""
            }
          </div>
        `
          )
          .join("")}
      `;

      document.getElementById("back-stage-btn").addEventListener("click", () => {
        showFullDossier = false;
        renderContent();
      });
    }
  } else if (activeSection === "weapons") {
    const selectedGear = gearNodes.find((g) => g.id === activeGearId) || gearNodes[0];
    const leftNodes = gearNodes.filter((g) => g.side === "left");
    const rightNodes = gearNodes.filter((g) => g.side === "right");

    panel.innerHTML = `
      <div class="gear-schematic-wrap">
        <div class="gear-topbar">
          <span>ИНТЕРАКТИВНАЯ СХЕМА СНАРЯЖЕНИЯ // BLACKWATCH</span>
          <span>УЗЛЫ: 0${inspectedGearSet.size}/0${gearNodes.length}</span>
        </div>

        <div class="schematic-board">
          <div class="gear-col">
            ${leftNodes
              .map(
                (n) => `
              <button class="gear-node left ${n.id === activeGearId ? "active" : ""}" data-gid="${n.id}">
                ${n.id}
              </button>
            `
              )
              .join("")}
          </div>

          <div class="gear-center-visual">
            <!-- Векторный тактический контур бойца в стиле 2-го референса -->
            <svg class="operative-wireframe" viewBox="0 0 220 300" fill="none" xmlns="http://www.w3.org/2000/svg">
              <circle cx="110" cy="145" r="96" stroke="rgba(255,255,255,0.08)" stroke-dasharray="3 3"/>
              <!-- Шлем -->
              <path d="M86 44 C86 24, 134 24, 134 44 L137 64 L83 64 Z" stroke="#e9f2f7" stroke-width="2" fill="rgba(12,18,22,0.85)"/>
              <path d="M90 48 H130 V57 H90 Z" stroke="#57c7e8" stroke-width="1.6"/>
              <!-- Торс и бронежилет -->
              <path d="M64 78 L90 70 H130 L156 78 L166 156 L146 164 L142 184 H78 L74 164 L54 156 Z" stroke="#e9f2f7" stroke-width="2" fill="rgba(12,18,22,0.85)"/>
              <rect x="90" y="84" width="40" height="54" stroke="#57c7e8" stroke-width="1.5"/>
              <line x1="90" y1="102" x2="130" y2="102" stroke="#e9f2f7" stroke-width="1.2"/>
              <line x1="90" y1="120" x2="130" y2="120" stroke="#e9f2f7" stroke-width="1.2"/>
              <!-- Пояс и ноги -->
              <rect x="78" y="184" width="64" height="14" stroke="#e9f2f7" stroke-width="1.8"/>
              <path d="M78 198 L72 286 H98 L106 226 H114 L122 286 H148 L142 198 Z" stroke="#e9f2f7" stroke-width="2" fill="rgba(12,18,22,0.85)"/>
              <!-- Наколенники -->
              <rect x="75" y="236" width="22" height="16" stroke="#57c7e8" stroke-width="1.4"/>
              <rect x="123" y="236" width="22" height="16" stroke="#57c7e8" stroke-width="1.4"/>
            </svg>

            <div class="rifle-overlay-card">
              <img src="m4-m203.png" alt="M4 с подствольным гранатомётом M203" />
              <span>ОСНОВНОЕ ОРУЖИЕ // M4 + M203 (40MM)</span>
            </div>
          </div>

          <div class="gear-col">
            ${rightNodes
              .map(
                (n) => `
              <button class="gear-node right ${n.id === activeGearId ? "active" : ""}" data-gid="${n.id}">
                ${n.id}
              </button>
            `
              )
              .join("")}
          </div>
        </div>

        <div class="gear-detail-panel">
          <div class="gear-detail-head">
            <span>УЗЕЛ [${selectedGear.id}] // ${selectedGear.code}</span>
            <span>STATUS: VERIFIED</span>
          </div>
          <h4>${selectedGear.title}</h4>
          <p>${selectedGear.text}</p>
        </div>
      </div>
    `;

    panel.querySelectorAll(".gear-node").forEach((btn) => {
      btn.addEventListener("click", () => {
        activeGearId = btn.dataset.gid;
        inspectedGearSet.add(activeGearId);
        renderContent();
      });
    });
  } else if (activeSection === "medical") {
    panel.innerHTML = `
      <div class="section-header">
        <h2>МЕДИЦИНСКАЯ КАРТА И ПСИХОПРОФИЛЬ</h2>
        <span class="section-code">MED-LOG // DX-1118 SCREENING</span>
      </div>
      <div class="med-grid">
        <div class="med-card">
          <div class="med-label">ТРАВМАТИЧЕСКИЙ АНАМНЕЗ</div>
          <div class="med-value">КОНТУЗИЯ + МЕЛКИЕ ОСКОЛОЧНЫЕ</div>
          <p>
            Получены при скрытом выдвижении и зачистке двухэтажного строения в составе
            «Дельты» после детонации самодельного устройства. Дезориентации не возникло;
            сохранил управление огнём звена до эвакуации.
          </p>
        </div>
        <div class="med-card">
          <div class="med-label">БИОУГРОЗА «ЧЁРНЫЙ СВЕТ»</div>
          <div class="med-value">КАРАНТИННЫЙ КОНТРОЛЬ (ДЕНЬ 10)</div>
          <p>
            Действует в зоне с 68% заражения населения Манхэттена в составе Оперативной
            группы «Грифон» (перехват «цели Зевс»). Проходит регулярный биконтроль GENTEK.
          </p>
        </div>
        <div class="med-card">
          <div class="med-label">КОМАНДНАЯ СОВМЕСТИМОСТЬ</div>
          <div class="med-value">ЛИНЕЙНЫЙ БОЕЦ ОГНЕВОГО ЗВЕНА</div>
          <p>
            К командным креслам не стремится. Максимально эффективен при удержании
            секторов, штурме зданий и прикрытии отхода товарищей.
          </p>
        </div>
        <div class="med-card">
          <div class="med-label">ПОВЕДЕНЧЕСКАЯ ОТМЕТКА КУРАТОРА</div>
          <div class="med-value">ЗАЩИТА ГРАЖДАНСКОГО НАСЕЛЕНИЯ</div>
          <p>
            Не испытывает вражды к мирным жителям США и при первой возможности помогает
            выводить гражданских из опасных зон, даже при трениях с жёсткими установками
            отдельных операций.
          </p>
        </div>
      </div>
    `;
  } else if (activeSection === "photos") {
    const photos = [
      {
        src: "imgphoto1.jpg",
        caption: "АРХИВНОЕ ФОТО 01 · Боевые командировки и отработка действий в плотной городской застройке."
      },
      {
        src: "imgphoto2.jpg.jpg",
        caption: "АРХИВНОЕ ФОТО 02 · Работа в составе огневого звена при удержании секторов."
      },
      {
        src: "imgphoto3.jpg",
        caption: "АРХИВНОЕ ФОТО 03 · Оперативные материалы из карантинной зоны Манхэттена."
      }
    ];

    panel.innerHTML = `
      <div class="section-header">
        <h2>ПРИКРЕПЛЁННЫЕ ФОТОГРАФИИ СО СЛУЖБЫ</h2>
        <span class="section-code">REPO-ATTACHMENTS // 3 FILES</span>
      </div>
      <div class="photo-grid">
        ${photos
          .map(
            (p) => `
          <div class="photo-card" data-src="${p.src}" data-cap="${p.caption}">
            <img src="${p.src}" alt="${p.caption}" />
            <div class="photo-caption">${p.caption}</div>
          </div>
        `
          )
          .join("")}
      </div>
    `;

    const lb = document.getElementById("lightbox");
    const lbImg = document.getElementById("lightbox-img");
    const lbCap = document.getElementById("lightbox-caption");

    panel.querySelectorAll(".photo-card").forEach((card) => {
      card.addEventListener("click", () => {
        lbImg.src = card.dataset.src;
        lbCap.textContent = card.dataset.cap;
        lb.classList.remove("hidden");
      });
    });
  }
}

// ===== 4. ТАЙМЛАЙН И УПРАВЛЕНИЕ =====
function renderTimeline() {
  const track = document.getElementById("timeline-track");
  const activeLabel = document.getElementById("timeline-active-label");
  activeLabel.textContent = timelineData[activeTimelineIndex].title;

  track.innerHTML = timelineData
    .map(
      (item, idx) => `
      <button class="tl-node ${idx === activeTimelineIndex ? "active" : ""}" data-idx="${idx}">
        ${item.short}
      </button>
    `
    )
    .join("");

  track.querySelectorAll(".tl-node").forEach((btn) => {
    btn.addEventListener("click", () => {
      activeTimelineIndex = Number(btn.dataset.idx);
      showFullDossier = false;
      activeSection = "dossier";
      syncNavButtons();
      renderTimeline();
      renderContent();
    });
  });
}

function syncNavButtons() {
  document.querySelectorAll(".nav-btn").forEach((btn) => {
    btn.classList.toggle("active", btn.dataset.section === activeSection);
  });
}

document.querySelectorAll(".nav-btn").forEach((btn) => {
  btn.addEventListener("click", () => {
    activeSection = btn.dataset.section;
    syncNavButtons();
    renderContent();
  });
});

document.getElementById("enter-btn").addEventListener("click", () => {
  ac130Audio.start();
  document.getElementById("boot-overlay").classList.add("hidden");
});

document.getElementById("audio-btn").addEventListener("click", () => {
  ac130Audio.toggle();
});

document.getElementById("polarity-btn").addEventListener("click", (e) => {
  polarity = polarity === "WHOT" ? "BHOT" : "WHOT";
  e.target.textContent = `FLIR: ${polarity}`;
  document.getElementById("hud-mode").textContent = polarity;
  document.getElementById("hud-pol").textContent = polarity;
});

document.querySelectorAll(".caliber-btn[data-cal]").forEach((btn) => {
  btn.addEventListener("click", () => {
    document
      .querySelectorAll(".caliber-btn[data-cal]")
      .forEach((b) => b.classList.remove("active"));
    btn.classList.add("active");
    currentCaliber = btn.dataset.cal;
    caliberScale =
      currentCaliber === "25mm" ? 0.85 : currentCaliber === "40mm" ? 1.05 : 1.3;
    document.getElementById("hud-weapon-status").textContent =
      `L1514 RDY // ${currentCaliber}`;
  });
});

document.getElementById("fire-btn").addEventListener("click", () => {
  ac130Audio.fireWeapon(currentCaliber, false);
});

window.addEventListener("keydown", (e) => {
  if (e.code === "Space" && document.activeElement.tagName !== "BUTTON") {
    e.preventDefault();
    ac130Audio.fireWeapon(currentCaliber, false);
  }
});

document.getElementById("lightbox-close").addEventListener("click", () => {
  document.getElementById("lightbox").classList.add("hidden");
});

document.getElementById("lightbox").addEventListener("click", (e) => {
  if (e.target.id === "lightbox") e.currentTarget.classList.add("hidden");
});

// Старт
renderTimeline();
renderContent();
