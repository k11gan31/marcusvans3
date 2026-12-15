// ===== 1. АУДИОСИСТЕМА ДВИГАТЕЛЕЙ AC-130 (Web Audio API) =====
class AC130AudioEngine {
  constructor() {
    this.ctx = null;
    this.masterGain = null;
    this.enabled = true;
    this.started = false;
  }

  start() {
    if (this.started) {
      this.setEnabled(this.enabled);
      return;
    }
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    this.ctx = new AudioCtx();
    this.masterGain = this.ctx.createGain();
    this.masterGain.gain.value = this.enabled ? 0.24 : 0;
    this.masterGain.connect(this.ctx.destination);

    // Низкочастотный рокот турбовинтовых двигателей C-130
    const freqs = [48, 72, 96, 121];
    freqs.forEach((f, idx) => {
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      const filter = this.ctx.createBiquadFilter();

      osc.type = idx % 2 === 0 ? "sawtooth" : "triangle";
      osc.frequency.value = f;

      filter.type = "lowpass";
      filter.frequency.value = 175;

      gain.gain.value = 0.08 / (idx * 0.6 + 1);

      osc.connect(filter);
      filter.connect(gain);
      gain.connect(this.masterGain);
      osc.start();
    });

    // Лёгкий шум потока воздуха в кабине оператора
    const bufferSize = this.ctx.sampleRate * 2;
    const noiseBuffer = this.ctx.createBuffer(1, bufferSize, this.ctx.sampleRate);
    const output = noiseBuffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
      output[i] = Math.random() * 2 - 1;
    }

    const whiteNoise = this.ctx.createBufferSource();
    whiteNoise.buffer = noiseBuffer;
    whiteNoise.loop = true;

    const bandpass = this.ctx.createBiquadFilter();
    bandpass.type = "bandpass";
    bandpass.frequency.value = 260;
    bandpass.Q.value = 0.7;

    const noiseGain = this.ctx.createGain();
    noiseGain.gain.value = 0.045;

    whiteNoise.connect(bandpass);
    bandpass.connect(noiseGain);
    noiseGain.connect(this.masterGain);
    whiteNoise.start();

    this.started = true;
  }

  setEnabled(val) {
    this.enabled = val;
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setTargetAtTime(
        this.enabled ? 0.24 : 0,
        this.ctx.currentTime,
        0.08
      );
    }
    const btn = document.getElementById("audio-btn");
    if (btn) {
      btn.textContent = `AC-130 AUDIO: ${this.enabled ? "ON" : "OFF"}`;
    }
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

const ac130Audio = new AC130AudioEngine();

// ===== 2. АНИМАЦИЯ ТЕПЛОВИЗОРА AC-130 НА CANVAS =====
const canvas = document.getElementById("flir-canvas");
const ctx = canvas.getContext("2d");

let polarity = "WHOT"; // WHOT или BHOT
let caliberSize = 1; // множитель рамки прицела
let simTime = 0;

const heatTargets = Array.from({ length: 28 }, (_, i) => ({
  x: Math.random(),
  y: Math.random(),
  vx: (Math.random() - 0.5) * 0.00025,
  vy: (Math.random() - 0.5) * 0.00025,
  radius: 2 + Math.random() * 4,
  infected: i % 3 === 0
}));

function resizeCanvas() {
  canvas.width = window.innerWidth;
  canvas.height = window.innerHeight;
}
window.addEventListener("resize", resizeCanvas);
resizeCanvas();

function drawFlirScene() {
  simTime += 1 / 60;
  const w = canvas.width;
  const h = canvas.height;

  // Цветовая палитра тепловизора
  const isWhiteHot = polarity === "WHOT";
  const baseBg = isWhiteHot ? "#15181a" : "#cfd5d8";
  const blockFill = isWhiteHot ? "#262b2f" : "#9aa3a8";
  const roadStroke = isWhiteHot ? "#474f54" : "#eef2f4";
  const heatColor = isWhiteHot ? "rgba(255,255,255,0.82)" : "rgba(15,18,20,0.82)";
  const reticleColor = isWhiteHot ? "rgba(255,255,255,0.82)" : "rgba(10,12,14,0.82)";

  ctx.fillStyle = baseBg;
  ctx.fillRect(0, 0, w, h);

  // Кварталы города под лёгким наклоном
  ctx.save();
  ctx.translate(w * 0.52, h * 0.52);
  ctx.rotate(-0.18);

  const cellW = 130;
  const cellH = 95;
  for (let gx = -w; gx < w; gx += cellW) {
    for (let gy = -h; gy < h; gy += cellH) {
      ctx.fillStyle = blockFill;
      ctx.fillRect(gx + 10, gy + 10, cellW - 20, cellH - 20);

      ctx.strokeStyle = roadStroke;
      ctx.lineWidth = 1.2;
      ctx.strokeRect(gx + 10, gy + 10, cellW - 20, cellH - 20);
    }
  }
  ctx.restore();

  // Тепловые сигнатуры на улицах и крышах
  for (const t of heatTargets) {
    t.x += t.vx;
    t.y += t.vy;
    if (t.x < 0.05 || t.x > 0.95) t.vx *= -1;
    if (t.y < 0.05 || t.y > 0.95) t.vy *= -1;

    const px = t.x * w;
    const py = t.y * h;
    ctx.beginPath();
    ctx.arc(px, py, t.radius + Math.sin(simTime * 4 + px) * 0.6, 0, Math.PI * 2);
    ctx.fillStyle = heatColor;
    ctx.fill();
  }

  // Прицельная марка и скобы захвата AC-130
  const cx = w * 0.5;
  const cy = h * 0.5;
  const boxHalf = 42 * caliberSize;
  const bracket = 115 * caliberSize;

  ctx.strokeStyle = reticleColor;
  ctx.lineWidth = 1.4;

  // Центральная рамка
  ctx.strokeRect(cx - boxHalf, cy - boxHalf, boxHalf * 2, boxHalf * 2);

  // Перекрестие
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

  // Угловые скобы сенсора
  ctx.beginPath();
  // верх-лево
  ctx.moveTo(cx - bracket, cy - bracket + 24);
  ctx.lineTo(cx - bracket, cy - bracket);
  ctx.lineTo(cx - bracket + 24, cy - bracket);
  // верх-право
  ctx.moveTo(cx + bracket - 24, cy - bracket);
  ctx.lineTo(cx + bracket, cy - bracket);
  ctx.lineTo(cx + bracket, cy - bracket + 24);
  // низ-лево
  ctx.moveTo(cx - bracket, cy + bracket - 24);
  ctx.lineTo(cx - bracket, cy + bracket);
  ctx.lineTo(cx - bracket + 24, cy + bracket);
  // низ-право
  ctx.moveTo(cx + bracket - 24, cy + bracket);
  ctx.lineTo(cx + bracket, cy + bracket);
  ctx.lineTo(cx + bracket, cy + bracket - 24);
  ctx.stroke();

  // Обновление таймера HUD
  const secTotal = Math.floor(simTime);
  const mins = String(Math.floor(secTotal / 60)).padStart(2, "0");
  const secs = String(secTotal % 60).padStart(2, "0");
  const timerEl = document.getElementById("hud-timer");
  if (timerEl) timerEl.textContent = `${mins}:${secs}`;

  requestAnimationFrame(drawFlirScene);
}
drawFlirScene();

// ===== 3. ДАННЫЕ РАЗДЕЛОВ (ОТ ТРЕТЬЕГО ЛИЦА В СТИЛЕ «ЧЁРНОГО ДОЗОРА») =====
const timelineData = [
  {
    id: "era-1",
    short: "1970-е–1980-е",
    title: "1970-е–1980-е · ДЕТСТВО И ВЫБОР ПУТИ",
    text: "Маркус Вэнс вырос в рабочей семье в небольшом промышленно-портовом городке США в конце 1970-х — 1980-х годах, вдали от столичного шума. Быт строился на честном труде, взаимной выручке и жёстком правиле: сказал — сделай. В ранние годы субъект не стремился к лидерству и не искал власти над сверстниками, однако последовательно держался рядом с теми, кому приходилось тяжелее, много времени проводил с техникой и на улице, рано выработав самодостаточность и выдержку. После окончания школы поступил на армейскую службу, выбрав понятный уставной порядок, работу плечом к плечу и конкретные боевые задачи вместо кабинетной карьеры и борьбы за командные должности."
  },
  {
    id: "era-2",
    short: "75-Й ПОЛК",
    title: "75-Й ПОЛК РЕЙНДЖЕРОВ · НОЧНОЙ РЕЙД И БЛОКИРОВАНИЕ",
    text: "Пройдя отбор в 75-й полк рейнджеров, Вэнс зарекомендовал себя как дисциплинированный боец огневого звена для действий в плотной городской застройке, удержания секторов и штурма. В ходе ночного рейда с блокированием прилегающих кварталов у узлового объекта под плотным стрелковым и гранатомётным огнём удерживал правый сектор входа в проулок, подавлял огневые точки из штурмовой винтовки с подствольным гранатомётом и дымовыми боеприпасами, а после ранения напарника прикрыл его отход и держал позицию до подхода резерва."
  },
  {
    id: "era-3",
    short: "DELTA (12+ ЛЕТ)",
    title: "1-Й SFOD-D («ДЕЛЬТА») · ЗАЧИСТКА И УСТОЙЧИВОСТЬ ПОД ОГНЁМ",
    text: "После перевода в 1-й оперативный отряд спецназа («Дельта») отработал свыше двенадцати лет в боевых командировках, включая кампании в Ираке и Афганистане. При скрытом выдвижении и зачистке двухэтажного здания в плотной застройке группа попала под засаду и подрыв самодельного взрывного устройства на подходе. Получив контузию и мелкие осколочные ранения, Вэнс сохранил управляемость, выровнял огонь звена по окнам второго этажа, выстрелами из подствольного гранатомёта отсёк подкрепление со двора и помог вывести группу в точку эвакуации. К командным должностям по-прежнему не стремился."
  },
  {
    id: "era-4",
    short: "2008 · МАНХЭТТЕН",
    title: "2008 · УТЕЧКА «ЧЁРНОГО СВЕТА» И КАРАНТИННЫЙ МАНХЭТТЕН",
    text: "После утечки вируса «Чёрный Свет», разработанного в закрытых лабораториях корпорации GENTEK под видом биомедицинских исследований, Манхэттен превратился в эпицентр биологической вспышки. Переполнение больниц и появление мутировавших носителей вывели из строя обычные службы и показали неэффективность стандартной армейской тактики. Власти изолировали остров, перекрыв мосты и транспортные пути. Вэнс вошёл в события на раннем этапе реагирования и на практике зафиксировал пределы обычных методов сдерживания."
  },
  {
    id: "era-5",
    short: "ДЕНЬ 10 · ГРИФОН",
    title: "ДЕНЬ 10 (68% ЗАРАЖЕНИЯ) · «ЧЁРНЫЙ ДОЗОР» И ГРУППА «ГРИФОН»",
    text: "По итогам анализа рапортов о выживании в начавшемся хаосе и боевой выучке куратор «Чёрного Дозора» (структура под командованием генерала Питера Рэнделла и капитана Роберта Кросса) зачислил Вэнса в резерв под жёстким режимом секретности вокруг проектов GENTEK — без командных полномочий, на позицию линейного бойца огневого звена. На 10-й день, при 68% заражённого населения Манхэттена, включён в Оперативную группу «Грифон» для задач по перехвату «цели Зевс». При этом сохраняет лояльность к гражданскому населению США и при первой возможности содействует выводу мирных жителей из опасных секторов, несмотря на трения с жёсткими оперативными директивами."
  }
];

const weaponNodes = {
  carbine: {
    title: "ШТУРМОВАЯ ВИНТОВКА (БАЗОВЫЙ КОМПЛЕКС)",
    text: "Используется для плотного прицельного и подавляющего огня в городской застройке, при удержании узких проходов и выравнивании сектора звена при срыве первоначального плана."
  },
  ubgl: {
    title: "ПОДСТВОЛЬНЫЙ ГРАНАТОМЁТ",
    text: "Ключевой инструмент в эпизодах 75-го полка и «Дельты»: подавление огневых точек противника, отсечение подкреплений со стороны дворов и прикрытие отхода раненых."
  },
  smoke: {
    title: "ДЫМОВЫЕ БОЕПРИПАСЫ И СРЕДСТВА ПРИКРЫТИЯ",
    text: "Применяются для постановки завес при удержании секторов, эвакуации раненых бойцов и выводе гражданских лиц из зон активного контакта."
  },
  role: {
    title: "СТАТУС В ОГНЕВОМ ЗВЕНЕ («ГРИФОН»)",
    text: "Назначен линейным бойцом без командных амбиций. Кураторами отмечается хладнокровие после взрывных воздействий и способность удерживать периметр до подхода резерва."
  }
};

let activeSection = "dossier";
let activeTimelineIndex = 0;
let activeWeaponKey = "carbine";

function renderContent() {
  const panel = document.getElementById("content-panel");

  if (activeSection === "dossier") {
    const currentEra = timelineData[activeTimelineIndex];
    panel.innerHTML = `
      <div class="section-header">
        <h2>ЛИЧНОЕ ДЕЛО · ОПЕРАТИВНИК ВЭНС, М.</h2>
        <span class="section-code">CLEARANCE: BLACKWATCH-EYES-ONLY</span>
      </div>
      <div class="dossier-block">
        <div class="episode-card">
          <div class="episode-title">ВЫБРАННЫЙ ЭТАП ХРОНОЛОГИИ: ${currentEra.title}</div>
          <p>${currentEra.text}</p>
        </div>

        <h3>01. Происхождение и раннее формирование (конец 1970-х — 1980-е)</h3>
        <p>
          Выходец из рабочей семьи небольшого промышленно-портового города США. Воспитан
          в среде, где ценились честный труд, взаимная выручка и буквальное выполнение
          данного слова. Не стремился к руководящим ролям, но стабильно поддерживал тех,
          кому приходилось труднее, много работал с техникой и приобрёл практическую
          самостоятельность. Армию выбрал как систему чётких задач и товарищества без
          штабной суеты.
        </p>

        <h3>02. Спецназ армии США: 75-й полк рейнджеров и «Дельта» (12+ лет)</h3>
        <p>
          Более двенадцати лет боевого опыта, включая Ирак и Афганистан. Профиль — ближний
          бой в плотной застройке, разведка, штурм зданий, удержание рубежей. В 75-м полку
          рейнджеров во время ночного рейда удержал правый сектор входа в проулок под
          огнём стрелкового оружия и гранатомётов, применив подствольный гранатомёт и дым,
          после чего прикрыл эвакуацию раненого напарника до подхода резерва. В составе
          1-го SFOD-D («Дельта») при зачистке двухэтажного здания пережил подрыв СВУ и
          засаду, не утратил контроля над ситуацией, организовал огонь звена по второму
          этажу и отсёк подкрепление со двора.
        </p>

        <h3>03. Карантин Манхэттена (2008) и «Чёрный Дозор»</h3>
        <p>
          После утечки вируса «Чёрный Свет» из закрытых лабораторий GENTEK и изоляции
          Манхэттена столкнулся с несостоятельностью стандартной армейской тактики против
          мутировавших заражённых. Отобран куратором «Чёрного Дозора» (структура Рэнделла и
          Кросса) в резерв на условиях строгой секретности вокруг разработок GENTEK.
          На 10-й день, при 68% заражения, вошёл в Оперативную группу «Грифон» (задачи по
          «цели Зевс»). Сохраняет содействие эвакуации мирных жителей США, несмотря на
          расхождения с жёсткими установками отдельных операций.
        </p>
      </div>
    `;
  } else if (activeSection === "weapons") {
    const spec = weaponNodes[activeWeaponKey];
    panel.innerHTML = `
      <div class="section-header">
        <h2>ВООРУЖЕНИЕ И ТАКТИЧЕСКИЙ КОМПЛЕКТ</h2>
        <span class="section-code">UNIT: M4-M203 / BLACKWATCH</span>
      </div>
      <div class="weapon-layout">
        <div>
          <div class="weapon-img-box">
            <img src="m4-m203.png" alt="Штурмовая винтовка с подствольным гранатомётом" />
          </div>
          <div class="node-buttons">
            <button class="node-btn ${activeWeaponKey === "carbine" ? "active" : ""}" data-wnode="carbine">ВИНТОВКА</button>
            <button class="node-btn ${activeWeaponKey === "ubgl" ? "active" : ""}" data-wnode="ubgl">ГРАНАТОМЁТ</button>
            <button class="node-btn ${activeWeaponKey === "smoke" ? "active" : ""}" data-wnode="smoke">ДЫМ / ПРИКРЫТИЕ</button>
            <button class="node-btn ${activeWeaponKey === "role" ? "active" : ""}" data-wnode="role">РОЛЬ В ЗВЕНЕ</button>
          </div>
        </div>
        <div class="spec-box">
          <div class="med-label">ХАРАКТЕРИСТИКА УЗЛА И ПРИМЕНЕНИЯ</div>
          <h4>${spec.title}</h4>
          <p>${spec.text}</p>
        </div>
      </div>
    `;

    panel.querySelectorAll(".node-btn").forEach((btn) => {
      btn.addEventListener("click", () => {
        activeWeaponKey = btn.dataset.wnode;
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
            Зафиксированы последствия подрыва СВУ при зачистке двухэтажного здания в
            составе «Дельты». Потеря ориентации в бою не отмечена; боеспособность
            сохранена в полном объёме.
          </p>
        </div>
        <div class="med-card">
          <div class="med-label">БИОУГРОЗА «ЧЁРНЫЙ СВЕТ»</div>
          <div class="med-value">ПОД УСИЛЕННЫМ МОНИТОРИНГОМ</div>
          <p>
            Работа в карантинном Манхэттене (день 10, 68% заражения) и участие в группе
            «Грифон» по «цели Зевс» требуют регулярного контроля на предмет контакта со
            штаммами GENTEK.
          </p>
        </div>
        <div class="med-card">
          <div class="med-label">КОМАНДНАЯ СОВМЕСТИМОСТЬ</div>
          <div class="med-value">ЛИНЕЙНЫЙ БОЕЦ БЕЗ КОМАНДНЫХ АМБИЦИЙ</div>
          <p>
            Не стремится к командным постам; оптимален в составе огневого звена при
            удержании секторов, прикрытии отхода и работе в плотной городской застройке.
          </p>
        </div>
        <div class="med-card">
          <div class="med-label">ОТНОШЕНИЕ К ГРАЖДАНСКИМ</div>
          <div class="med-value">СОДЕЙСТВИЕ ЭВАКУАЦИИ МИРНЫХ ЖИТЕЛЕЙ</div>
          <p>
            Не проявляет вражды к гражданскому населению США; при наличии возможности
            помогает выводить мирных жителей из опасных зон, несмотря на жёсткость
            отдельных приказов.
          </p>
        </div>
      </div>
    `;
  } else if (activeSection === "photos") {
    const photos = [
      {
        src: "imgphoto1.jpg",
        caption: "АРХИВНОЕ ФОТО 01 · Полевые командировки и отработка действий в застройке."
      },
      {
        src: "imgphoto2.jpg.jpg",
        caption: "АРХИВНОЕ ФОТО 02 · Оперативная подготовка и работа в составе звена."
      },
      {
        src: "imgphoto3.jpg",
        caption: "АРХИВНОЕ ФОТО 03 · Материалы службы в карантинном периметре."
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

// ===== 4. ТАЙМЛАЙН И НАВИГАЦИЯ =====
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

document.querySelectorAll(".caliber-btn").forEach((btn) => {
  btn.addEventListener("click", () => {
    document.querySelectorAll(".caliber-btn").forEach((b) => b.classList.remove("active"));
    btn.classList.add("active");
    const cal = btn.dataset.cal;
    caliberSize = cal === "25 mm" ? 0.85 : cal === "40 mm" ? 1.05 : 1.3;
  });
});

document.getElementById("lightbox-close").addEventListener("click", () => {
  document.getElementById("lightbox").classList.add("hidden");
});

document.getElementById("lightbox").addEventListener("click", (e) => {
  if (e.target.id === "lightbox") {
    e.currentTarget.classList.add("hidden");
  }
});

// Инициализация
renderTimeline();
renderContent();
