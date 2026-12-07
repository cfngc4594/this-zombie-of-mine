// Authentic "This War of Mine" Torn-Paper & Polaroid Stack UI Controller
import { PERIODS, STATIONS, SCAVENGE_LOCATIONS } from './data.js';
import { SVG_ICONS } from './art.js';

const RES_NAMES = {
  food: '罐头',
  water: '饮水',
  wood: '木板',
  parts: '零件',
  meds: '绷带',
  antibiotics: '抗生素'
};

const RIBBON_SVGS = {
  crate: `<svg viewBox="0 0 24 24" fill="currentColor"><path d="M4.5 9.5L12 13.5l7.5-4V18L12 22l-7.5-4V9.5zm-2-2.2L6.4 4l5.6 3-3.6 2.8-5.9-2.5zm19 0L17.6 4 12 7l3.6 2.8 5.9-2.5z"/></svg>`,
  skip: `<svg viewBox="0 0 24 24" fill="currentColor"><path d="M5 5.5v13l10-6.5-10-6.5zm11.5 0H19v13h-2.5v-13z"/></svg>`,
  journal: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M5 4h11a2 2 0 0 1 2 2v14H7a2 2 0 0 1-2-2V4z"/><path d="M8.5 8.5h6M8.5 12h6M8.5 15.5h4"/></svg>`
};

export class GameUI {
  constructor(engine, renderer, sound) {
    this.engine = engine;
    this.renderer = renderer;
    this.sound = sound;
    this.openStationId = null;
    this._scavDraft = null;
    this._lastLogCount = -1;
    this._lastTranscriptCount = -1;

    this.$ = (id) => document.getElementById(id);
    this._hydrateSVGIcons();
    this._bindEvents();
    this._bindEngineListeners();
  }

  _hydrateSVGIcons() {
    this.$('btn-pause').innerHTML = SVG_ICONS.pause;
    this.$('btn-lights').innerHTML = SVG_ICONS.bulbOn;
    this.$('btn-mute').innerHTML = SVG_ICONS.soundOn;
    this.$('icon-things').innerHTML = RIBBON_SVGS.crate;
    this.$('icon-next-period').innerHTML = RIBBON_SVGS.skip;
    this.$('icon-journal').innerHTML = RIBBON_SVGS.journal;
  }

  _bindEngineListeners() {
    this.engine.listeners.phaseTransition = (phaseDef) => this.showPhaseOverlay(phaseDef);
    this.engine.listeners.choiceModal = (cfg) => this.showChoiceModal(cfg);
    this.engine.listeners.ending = (report) => this.showEndingScreen(report);
    this.engine.listeners.thought = (text, survId) => {
      if (this.renderer && this.renderer.showThought) {
        this.renderer.showThought(text, survId);
      }
    };
    this.engine.listeners.heartbeat = (intensity) => {
      const el = this.$('fx-heartbeat');
      if (!el) return;
      el.style.opacity = intensity > 0 ? String(Math.min(0.9, intensity)) : '0';
      if (intensity > 0) {
        setTimeout(() => {
          if (el) el.style.opacity = '0.16';
        }, 160);
      }
    };
  }

  _bindEvents() {
    this.$('btn-start-new').addEventListener('click', () => {
      this.sound.init();
      this.$('title-screen').classList.add('hidden');
      this.$('title-screen').classList.remove('active');
      this.$('game-hud').classList.remove('hidden');
      this.renderer.resize();
      requestAnimationFrame(() => this.renderer.resize());
      this.engine.newGame();
    });

    if (this.engine.hasSave()) {
      this.$('btn-continue').classList.remove('hidden');
    }

    this.$('btn-continue').addEventListener('click', () => {
      this.sound.init();
      if (this.engine.loadSave()) {
        this.$('title-screen').classList.add('hidden');
        this.$('title-screen').classList.remove('active');
        this.$('game-hud').classList.remove('hidden');
        this.renderer.resize();
      }
    });

    this.$('btn-phase-continue').addEventListener('click', () => {
      this.sound.init();
      this.$('phase-overlay').classList.add('hidden');
      if (this.engine.state && !this.engine.state.ended) {
        this.engine.state.paused = false;
        this.renderUI();
      }
    });

    // Top-left ribbons
    this.$('btn-things').addEventListener('click', () => {
      this.sound.init();
      const panel = this.$('things-panel');
      const nowHidden = panel.classList.toggle('hidden');
      this.$('btn-things').classList.toggle('active', !nowHidden);
    });

    this.$('btn-next-period').addEventListener('click', () => {
      this.sound.init();
      this.closePopover();
      this.$('things-panel').classList.add('hidden');
      this.$('btn-things').classList.remove('active');
      this.engine.advancePeriod();
    });

    this.$('btn-open-journal').addEventListener('click', () => {
      this.sound.init();
      this.$('journal-drawer').classList.toggle('hidden');
    });
    this.$('btn-close-journal').addEventListener('click', () => {
      this.$('journal-drawer').classList.add('hidden');
    });

    this.$('btn-neighbor-ribbon').addEventListener('click', () => {
      this.sound.init();
      const s = this.engine.state;
      if (s && s.neighbor.admitted && s.neighbor.status === 'inside') {
        s.uiNeighborOpen = true;
        s.neighbor.unreadAlert = false;
        this.renderUI();
      }
    });

    // Top-right quiet controls
    this.$('btn-pause').addEventListener('click', () => { this.sound.init(); this.engine.togglePause(); });
    this.$('btn-speed').addEventListener('click', () => { this.sound.init(); this.engine.toggleSpeed(); });
    this.$('btn-lights').addEventListener('click', () => { this.sound.init(); this.engine.toggleLights(); });
    this.$('btn-mute').addEventListener('click', () => {
      this.sound.init();
      const muted = this.sound.toggleMute();
      this.$('btn-mute').innerHTML = muted ? SVG_ICONS.soundOff : SVG_ICONS.soundOn;
    });

    document.querySelectorAll('.drawer-tab').forEach((btn) => {
      btn.addEventListener('click', () => {
        const tab = btn.dataset.tab;
        document.querySelectorAll('.drawer-tab').forEach(b => b.classList.toggle('active', b === btn));
        document.querySelectorAll('.drawer-body').forEach(c => {
          c.classList.toggle('hidden', c.id !== `tab-${tab}`);
          c.classList.toggle('active', c.id === `tab-${tab}`);
        });
      });
    });

    // 3D Shelter Canvas Interactions: Drag Pan, Wheel Zoom, Subtle Mouse Parallax, Tap/Click Station
    const canvas = this.$('shelter-canvas');
    let dragState = null;

    canvas.addEventListener('wheel', (e) => {
      if (!this.engine.state || !this.engine.state.started) return;
      e.preventDefault();
      if (this.renderer.zoomBy) this.renderer.zoomBy(e.deltaY);
    }, { passive: false });

    canvas.addEventListener('pointerdown', (e) => {
      if (!this.engine.state || !this.engine.state.started) return;
      this.sound.init();
      dragState = {
        id: e.pointerId,
        startX: e.clientX,
        startY: e.clientY,
        lastX: e.clientX,
        lastT: performance.now(),
        vx: 0,
        moved: 0
      };
      if (canvas.setPointerCapture) {
        try { canvas.setPointerCapture(e.pointerId); } catch {}
      }
    });

    canvas.addEventListener('pointermove', (e) => {
      if (!this.engine.state || !this.engine.state.started) return;
      const rect = canvas.getBoundingClientRect();

      if (e.pointerType !== 'touch' && this.renderer.setMouseParallax) {
        const nx = ((e.clientX - rect.left) / Math.max(1, rect.width)) * 2 - 1;
        const ny = ((e.clientY - rect.top) / Math.max(1, rect.height)) * 2 - 1;
        this.renderer.setMouseParallax(nx, ny);
      }

      if (dragState && dragState.id === e.pointerId) {
        const dx = e.clientX - dragState.lastX;
        const now = performance.now();
        const dtMs = Math.max(8, now - dragState.lastT);
        dragState.moved += Math.abs(dx) + Math.abs(e.clientY - dragState.startY) * 0.15;
        dragState.vx = (dx / dtMs) * 16;
        dragState.lastX = e.clientX;
        dragState.lastT = now;
        if (this.renderer.canPan && dragState.moved > 8) {
          this.closePopover();
          this.renderer.panBy(dx);
          return;
        }
      }
      if (e.pointerType !== 'touch') {
        this.renderer.hoveredStationId = this.renderer.hitTestStation(e.clientX - rect.left, e.clientY - rect.top);
        canvas.style.cursor = this.renderer.hoveredStationId ? 'pointer' : (this.renderer.canPan ? 'grab' : 'default');
      }
    });

    const finishPointer = (e, cancelled = false) => {
      if (!dragState || dragState.id !== e.pointerId) return;
      const st = dragState;
      dragState = null;
      if (cancelled) return;
      if (this.renderer.canPan && st.moved > 10) {
        this.renderer.fling(st.vx);
        return;
      }
      const rect = canvas.getBoundingClientRect();
      const px = e.clientX - rect.left;
      const py = e.clientY - rect.top;
      const hitId = this.renderer.hitTestStation(px, py);
      if (hitId) {
        this.openStationPopover(hitId, px, py);
      } else {
        this.closePopover();
        this.$('things-panel').classList.add('hidden');
        this.$('btn-things').classList.remove('active');
      }
    };

    canvas.addEventListener('pointerup', (e) => finishPointer(e, false));
    canvas.addEventListener('pointercancel', (e) => finishPointer(e, true));

    this.$('popover-close').addEventListener('click', () => this.closePopover());

    // Knock actions
    this.$('peephole-trigger').addEventListener('click', () => { this.sound.init(); this.engine.knockPeek(); });
    this.$('btn-knock-peek').addEventListener('click', () => { this.sound.init(); this.engine.knockPeek(); });
    this.$('btn-knock-lights').addEventListener('click', () => {
      this.sound.init();
      if (this.engine.state?.lightsOn) this.engine.toggleLights();
    });
    this.$('btn-knock-talk').addEventListener('click', () => { this.sound.init(); this.engine.knockTalk(); });
    this.$('btn-knock-open').addEventListener('click', () => { this.sound.init(); this.engine.knockOpen(); });
    this.$('btn-knock-brace').addEventListener('click', () => { this.sound.init(); this.engine.knockBraceDoor(); });

    const holdBtn = this.$('btn-hold-breath');
    const startHold = (e) => {
      e.preventDefault();
      this.sound.init();
      if (holdBtn.setPointerCapture && e.pointerId !== undefined) {
        try { holdBtn.setPointerCapture(e.pointerId); } catch {}
      }
      this.engine.setHoldingBreath(true);
    };
    const endHold = () => {
      this.engine.setHoldingBreath(false);
    };
    holdBtn.addEventListener('pointerdown', startHold);
    holdBtn.addEventListener('pointerup', endHold);
    holdBtn.addEventListener('pointercancel', endHold);
    holdBtn.addEventListener('lostpointercapture', endHold);
    holdBtn.addEventListener('contextmenu', (e) => e.preventDefault());
    holdBtn.addEventListener('mousedown', startHold);
    window.addEventListener('mouseup', endHold);
    window.addEventListener('touchend', endHold);
    window.addEventListener('touchcancel', endHold);

    window.addEventListener('keydown', (e) => {
      const s = this.engine.state;
      if (!s || !s.started || s.ended) return;

      if (s.activeKnock && (e.code === 'Space' || e.code === 'KeyH')) {
        e.preventDefault();
        if (!e.repeat) { this.sound.init(); this.engine.setHoldingBreath(true); }
        return;
      }
      if (e.code === 'Space' && !s.activeKnock && !s.uiNeighborOpen && !s.uiNightOpen) {
        if (this.$('phase-overlay').classList.contains('hidden')) {
          e.preventDefault();
          this.engine.togglePause();
        }
      } else if (e.code === 'Tab' && !s.activeKnock) {
        e.preventDefault();
        const alive = s.survivors.filter(sv => sv.alive);
        if (alive.length > 1) {
          const idx = alive.findIndex(sv => sv.id === s.selectedSurvivorId);
          const next = alive[(idx + 1) % alive.length];
          this.engine.selectSurvivor(next.id);
          this.renderer.focusOnRoomX(next.x);
        }
      } else if (e.code === 'Escape') {
        this.closePopover();
        this.$('things-panel').classList.add('hidden');
        this.$('btn-things').classList.remove('active');
        this.$('journal-drawer').classList.add('hidden');
        if (s.uiNeighborOpen) { s.uiNeighborOpen = false; this.renderUI(); }
      }
    });

    window.addEventListener('keyup', (e) => {
      if (this.engine.state?.activeKnock && (e.code === 'Space' || e.code === 'KeyH')) {
        this.engine.setHoldingBreath(false);
      }
    });

    this.$('btn-neighbor-close').addEventListener('click', () => {
      if (this.engine.state) { this.engine.state.uiNeighborOpen = false; this.renderUI(); }
    });
    this.$('btn-night-close').addEventListener('click', () => {
      if (this.engine.state) {
        this.engine.state.uiNightOpen = false;
        this.engine.state.paused = false;
        this._scavDraft = null;
        this.renderUI();
      }
    });
    this.$('btn-restart-game').addEventListener('click', () => {
      this.sound.init();
      this.$('ending-screen').classList.add('hidden');
      this.closePopover();
      this.engine.newGame();
    });
  }

  showPhaseOverlay(phaseDef) {
    document.body.classList.remove('phase-pre', 'phase-mid', 'phase-post');
    document.body.classList.add(`phase-${phaseDef.id}`);
    this.$('phase-day-label').textContent = phaseDef.dayLabel || `第 ${this.engine.state?.day || 1} 天`;
    this.$('phase-title').textContent = phaseDef.title;
    this.$('phase-text').textContent = phaseDef.text;
    this.$('phase-overlay').classList.remove('hidden');
  }

  showChoiceModal(cfg) {
    const wasPaused = this.engine.state ? this.engine.state.paused : false;
    if (this.engine.state) this.engine.state.paused = true;
    this.$('choice-title').textContent = cfg.title;
    this.$('choice-body').textContent = cfg.body;
    const wrap = this.$('choice-buttons');
    wrap.innerHTML = '';
    for (const ch of cfg.choices) {
      const b = document.createElement('button');
      b.className = 'chalk-btn primary';
      b.textContent = ch.label;
      b.addEventListener('click', () => {
        this.$('choice-modal').classList.add('hidden');
        if (this.engine.state && !this.engine.state.ended) this.engine.state.paused = wasPaused;
        ch.action();
      });
      wrap.appendChild(b);
    }
    this.$('choice-modal').classList.remove('hidden');
  }

  showEndingScreen(report) {
    this.$('ending-title').textContent = report.title;
    this.$('ending-epilogue').textContent = report.epilogue;
    this.$('ending-truth-box').innerHTML = `<strong>${report.truthTitle}</strong><br />${report.truthReveal.replace(/\n/g, '<br />')}`;
    this.$('ending-meta').textContent = `第 ${report.stats.days} 天 · 屏息躲过 ${report.stats.knocksHidden} 次敲门 · ${report.stats.neighborOutcome}`;
    this.$('ending-screen').classList.remove('hidden');
  }

  openStationPopover(stationId, px, py) {
    const s = this.engine.state;
    if (!s || s.activeKnock || s.ended) return;
    const st = STATIONS.find(x => x.id === stationId);
    if (!st) return;

    this.openStationId = stationId;
    const pop = this.$('station-popover');
    this.$('popover-title').textContent = st.name;

    const actionsWrap = this.$('popover-actions');
    actionsWrap.innerHTML = '';

    for (const act of st.actions) {
      if (act.phaseOnly && !act.phaseOnly.includes(s.phase)) continue;
      if (act.requiresNeighbor && (!s.neighbor.admitted || s.neighbor.status !== 'inside')) continue;
      if (act.forbidsNeighbor && (s.neighbor.admitted || s.loftSearched)) continue;

      const btn = document.createElement('button');
      btn.className = 'action-btn';

      let disabled = !this.engine.canAfford(act.cost);
      if (act.id === 'rummage_storage' && s.storageSearchesLeft <= 0) disabled = true;
      if (act.id === 'board_window' && s.windowBoarded) disabled = true;
      if (act.id === 'seal_door' && s.doorSealed) disabled = true;
      btn.disabled = disabled;

      const costStr = Object.entries(act.cost || {}).map(([k, v]) => `${RES_NAMES[k]}×${v}`).join(' ');
      const loudMark = act.noise >= 30 ? '响' : '';
      const rightMeta = [costStr, loudMark].filter(Boolean).join(' · ');

      btn.innerHTML = `
        <span>${act.label}</span>
        ${rightMeta ? `<span class="action-sub ${loudMark ? 'loud' : ''}">${rightMeta}</span>` : ''}
      `;

      btn.addEventListener('click', () => {
        this.sound.init();
        this.engine.startStationAction(stationId, act.id);
        this.closePopover();
      });
      actionsWrap.appendChild(btn);
    }

    if (actionsWrap.children.length === 0) {
      this.closePopover();
      return;
    }

    pop.classList.remove('hidden');
    const popRect = pop.getBoundingClientRect();
    const bottomSafe = window.innerWidth <= 640 ? 104 : 122;
    const left = Math.min(Math.max(12, px + 14), Math.max(12, window.innerWidth - popRect.width - 12));
    const top = Math.min(Math.max(76, py - 24), Math.max(76, window.innerHeight - popRect.height - bottomSafe));
    pop.style.left = `${left}px`;
    pop.style.top = `${top}px`;
  }

  closePopover() {
    this.openStationId = null;
    this.$('station-popover').classList.add('hidden');
  }

  _updateAnalogClock(periodIndex) {
    const angles = [
      { h: 240, m: 0 },
      { h: 75, m: 180 },
      { h: 217, m: 90 },
      { h: 350, m: 240 }
    ][periodIndex] || { h: 0, m: 0 };
    const setHand = (id, deg, len) => {
      const el = this.$(id);
      if (!el) return;
      const rad = ((deg - 90) * Math.PI) / 180;
      el.setAttribute('x2', (18 + Math.cos(rad) * len).toFixed(1));
      el.setAttribute('y2', (18 + Math.sin(rad) * len).toFixed(1));
    };
    setHand('clock-hand-hour', angles.h, 7);
    setHand('clock-hand-min', angles.m, 10.5);
  }

  // Up to 2 crisp amber/red condition tags ONLY when troubled (exact Bruno style in Ref Image 2!)
  _getConditionTags(sv) {
    if (!sv.alive) return [{ text: '已逝', critical: true }];
    const tags = [];
    if (sv.hp < 48) tags.push({ text: '重伤', critical: true });
    else if (sv.hp < 75) tags.push({ text: '轻伤', critical: false });

    if (sv.sanity < 32) tags.push({ text: '精神崩溃', critical: true });
    else if (sv.sanity < 52) tags.push({ text: '极度恐慌', critical: false });

    if (sv.hunger < 28) tags.push({ text: '饥肠辘辘', critical: true });
    else if (sv.hunger < 52) tags.push({ text: '饥饿', critical: false });

    if (sv.stamina < 30) tags.push({ text: '疲惫不堪', critical: false });
    return tags.slice(0, 2);
  }

  _getPortraitSrc(key, opts = {}) {
    if (key === 'chen') return './assets/portrait_chen.jpg';
    if (key === 'su') return './assets/portrait_su.jpg';
    return opts.warm ? './assets/portrait_zhou_warm.jpg' : './assets/portrait_zhou_sick.jpg';
  }

  _renderPolaroidStack(s) {
    const stackEl = this.$('survivor-cards');
    stackEl.innerHTML = '';

    // Order: active survivor in front; remaining survivors & admitted Old Zhou peeking behind!
    const items = [];
    const activeSv = s.survivors.find(sv => sv.id === s.selectedSurvivorId) || s.survivors[0];
    if (activeSv) {
      items.push({
        kind: 'survivor',
        id: activeSv.id,
        name: activeSv.name,
        role: activeSv.role || '',
        img: this._getPortraitSrc(activeSv.id),
        tags: this._getConditionTags(activeSv),
        dead: !activeSv.alive,
        locked: false,
        sv: activeSv
      });
    }

    for (const sv of s.survivors) {
      if (activeSv && sv.id === activeSv.id) continue;
      items.push({
        kind: 'survivor',
        id: sv.id,
        name: sv.name,
        role: sv.role || '',
        img: this._getPortraitSrc(sv.id),
        tags: this._getConditionTags(sv),
        dead: !sv.alive,
        locked: false,
        sv
      });
    }

    const nb = s.neighbor;
    if (nb.admitted && nb.status === 'inside') {
      const nbTags = [];
      if (nb.locked) nbTags.push({ text: '已反锁', critical: true });
      nbTags.push({ text: `高烧 ${nb.fever.toFixed(1)}°C`, critical: nb.fever >= 39.0 });
      items.push({
        kind: 'neighbor',
        id: 'zhou',
        name: '老周',
        role: '201 邻居',
        img: this._getPortraitSrc('zhou', { warm: nb.status === 'cured' }),
        tags: nbTags.slice(0, 2),
        dead: false,
        locked: nb.locked
      });
    }

    // Render back-to-front so front active Polaroid cleanly overlaps peeking cards!
    const slots = ['front', 'peek-1', 'peek-2'];
    for (let i = items.length - 1; i >= 0; i--) {
      const item = items[i];
      const slotClass = slots[Math.min(i, slots.length - 1)];
      const wrap = document.createElement('div');
      wrap.className = `polaroid-wrap ${slotClass} survivor-card ${i === 0 ? 'selected' : ''} ${item.dead ? 'dead' : ''} ${item.locked ? 'locked' : ''} ${item.kind === 'neighbor' ? 'neighbor-row' : ''}`;
      if (item.kind === 'neighbor') wrap.id = 'portrait-neighbor';

      const tagsHtml = item.tags.length
        ? `<div class="polaroid-tags">${item.tags.map(t => `<span class="polaroid-tag ${t.critical ? 'critical' : ''}">${t.text}</span>`).join('')}</div>`
        : '';

      wrap.innerHTML = `
        <div class="polaroid-card">
          <div class="polaroid-inner">
            <img class="polaroid-photo" src="${item.img}" alt="${item.name}" />
            <div class="polaroid-vignette"></div>
            <div class="polaroid-meta">
              <div class="polaroid-name">${item.name}</div>
              <div class="polaroid-role">${item.role}</div>
              ${tagsHtml}
            </div>
            <span class="polaroid-bio">${item.kind === 'neighbor' ? '观察' : '档案'}</span>
          </div>
        </div>
      `;

      wrap.addEventListener('click', () => {
        this.sound.init();
        if (item.kind === 'neighbor') {
          s.uiNeighborOpen = true;
          nb.unreadAlert = false;
          this.renderUI();
        } else {
          this.engine.selectSurvivor(item.id);
          if (item.sv) this.renderer.focusOnRoomX(item.sv.x);
        }
      });

      stackEl.appendChild(wrap);
    }
  }

  renderUI() {
    const s = this.engine.state;
    if (!s || !s.started) return;

    document.body.classList.remove('phase-pre', 'phase-mid', 'phase-post');
    document.body.classList.add(`phase-${s.phase}`);

    const alive = s.survivors.filter(sv => sv.alive);
    const avgSanity = alive.length ? alive.reduce((a, b) => a + b.sanity, 0) / alive.length : 0;
    document.body.classList.toggle('sanity-low', avgSanity < 35);
    this.$('fx-sanity').style.opacity = avgSanity < 40 ? String(((40 - avgSanity) / 40) * 0.42) : '0';

    const period = PERIODS[s.periodIndex] || PERIODS[0];
    this.$('hud-day-num').textContent = String(s.day);
    this.$('hud-time-label').textContent = period.clock;
    this._updateAnalogClock(s.periodIndex);

    this.$('btn-pause').innerHTML = s.paused ? SVG_ICONS.play : SVG_ICONS.pause;
    this.$('btn-pause').classList.toggle('active', s.paused);
    this.$('btn-speed').textContent = `${s.speed}x`;
    this.$('btn-speed').classList.toggle('active', s.speed > 1);

    const lightBtn = this.$('btn-lights');
    lightBtn.innerHTML = s.powerOn && s.lightsOn ? SVG_ICONS.bulbOn : SVG_ICONS.bulbOff;
    lightBtn.classList.toggle('active', s.powerOn && s.lightsOn);

    const noiseVal = Math.round(s.noise);
    this.$('hud-noise-val').textContent = String(noiseVal);
    this.$('noise-panel').classList.toggle('alert', noiseVal >= 55);

    for (const key of ['food', 'water', 'wood', 'parts', 'meds', 'antibiotics']) {
      const el = this.$(`res-${key}`);
      if (el) el.textContent = String(s.resources[key] || 0);
    }

    // Accent rust-orange ribbon when Old Zhou is inside
    const nb = s.neighbor;
    const nbRibbon = this.$('btn-neighbor-ribbon');
    const nbInside = nb.admitted && nb.status === 'inside';
    nbRibbon.classList.toggle('hidden', !nbInside);
    nbRibbon.classList.toggle('unread', Boolean(nbInside && nb.unreadAlert));
    if (nbInside) {
      this.$('neighbor-ribbon-text').textContent = nb.locked ? '老周 · 已锁' : `老周 · ${nb.fever.toFixed(1)}°C`;
    }

    this.$('next-period-label').textContent = s.periodIndex === 3 ? '入夜' : '结束时段';

    // Bottom-Right Torn-White-Bordered B&W Polaroid Stack
    this._renderPolaroidStack(s);

    // Journal drawer log sync
    if (this._lastLogCount !== s.logs.length) {
      this._lastLogCount = s.logs.length;
      this.$('event-log').innerHTML = s.logs
        .map((l) => `<div class="log-entry ${l.tone}"><div class="log-meta">第 ${l.day} 天 · ${l.period}</div><div>${l.text}</div></div>`)
        .join('');
    }

    this.$('radio-current').textContent = s.radioText;
    this.$('clue-list').innerHTML = s.clues.map((c) => `<li>${c}</li>`).join('');

    this._renderKnockModal(s);
    this._renderNeighborModal(s);
    this._renderNightModal(s);
  }

  renderFastTick() {
    const s = this.engine.state;
    if (!s || !s.started) return;

    this.$('hud-noise-val').textContent = String(Math.round(s.noise));

    if (s.activeKnock) {
      const k = s.activeKnock;
      this.$('knock-suspicion-bar').style.width = `${Math.round(k.suspicion)}%`;
      this.$('breath-oxygen-bar').style.width = `${Math.round(s.breathOxygen)}%`;

      const holdBtn = this.$('btn-hold-breath');
      holdBtn.classList.toggle('active', s.isHoldingBreath);

      const isTouch = window.matchMedia && window.matchMedia('(pointer: coarse)').matches;
      const label = this.$('hold-breath-label');
      if (s.breathGaspCooldown > 0) label.textContent = '呛咳……';
      else if (s.isHoldingBreath) label.textContent = s.breathOxygen < 26 ? '快喘不过气……' : '屏息中……';
      else label.textContent = isTouch ? '按住屏息' : '按住屏息（Space）';

      const showBrace = ['zombie', 'mimic', 'hostile_human'].includes(k.threatLevel) && k.suspicion >= 60 && !k.braceUsed;
      this.$('btn-knock-brace').classList.toggle('hidden', !showBrace);
    }
  }

  _renderKnockModal(s) {
    const modal = this.$('knock-modal');
    const k = s.activeKnock;
    if (!k) {
      modal.classList.add('hidden');
      this._lastTranscriptCount = -1;
      return;
    }
    this.closePopover();
    modal.classList.remove('hidden');

    const lightExposed = s.lightsOn && s.powerOn && !s.windowBoarded;
    this.$('knock-light-warn').classList.toggle('hidden', !lightExposed);
    this.$('peephole-veil').classList.toggle('hidden', k.peeked);

    if (this._lastTranscriptCount !== k.transcript.length) {
      this._lastTranscriptCount = k.transcript.length;
      const tr = this.$('knock-transcript');
      tr.innerHTML = k.transcript.map(line => `<div class="knock-line ${line.kind}">${line.text}</div>`).join('');
      tr.scrollTop = tr.scrollHeight;
    }

    this.$('btn-knock-peek').classList.toggle('hidden', k.peeked);
    this.$('btn-knock-talk').disabled = k.talked;
    this.$('btn-knock-lights').classList.toggle('hidden', !s.lightsOn || !s.powerOn);
    this.$('knock-open-text').textContent = k.threatLevel === 'neighbor_arrival' ? '让他进来' : '开门';
  }

  _renderNeighborModal(s) {
    const modal = this.$('neighbor-modal');
    const nb = s.neighbor;
    if (!s.uiNeighborOpen || !nb.admitted || nb.status !== 'inside') {
      modal.classList.add('hidden');
      return;
    }
    modal.classList.remove('hidden');

    this.$('nb-status-line').textContent = `${nb.fever.toFixed(1)}°C · ${nb.locked ? '已反锁' : '未锁'}`;
    this.$('nb-quote').textContent =
      nb.paranoia >= 55
        ? '“别隔着门缝盯着我了……我真不是怪物。”'
        : nb.fever >= 39.2
          ? '“咳咳……好冷啊小陈……我胳膊越来越麻……”'
          : '“小陈，真是楼道碎玻璃划的，退烧我就帮你们守夜。”';

    const inspWrap = this.$('nb-inspect-actions');
    const inspDefs = [
      { id: 'wound', label: '看伤口', done: nb.inspected.wound },
      { id: 'pupils', label: '照瞳孔', done: nb.inspected.pupils },
      { id: 'temp', label: '摸脉搏', done: nb.inspected.temp },
      { id: 'night', label: '夜里偷看', done: nb.inspected.night },
      { id: 'question', label: '追问', done: nb.inspected.question }
    ];
    inspWrap.innerHTML = '';
    for (const item of inspDefs) {
      const b = document.createElement('button');
      b.className = 'chalk-btn sm';
      b.textContent = item.done ? `${item.label} ✓` : item.label;
      b.addEventListener('click', () => this.engine.inspectNeighbor(item.id));
      inspWrap.appendChild(b);
    }

    const decWrap = this.$('nb-decision-actions');
    decWrap.innerHTML = '';
    const decDefs = [
      { id: 'give_antibiotics', cls: 'primary', label: `给抗生素 (${s.resources.antibiotics})`, disabled: s.resources.antibiotics <= 0 || nb.antibioticsGiven },
      { id: 'give_meds', cls: '', label: `换绷带 (${s.resources.meds})`, disabled: s.resources.meds <= 0 },
      { id: 'comfort', cls: '', label: '聊聊', disabled: false },
      { id: 'toggle_lock', cls: 'alert', label: nb.locked ? '开锁' : '反锁门', disabled: false },
      { id: 'exile', cls: 'alert', label: '赶出去', disabled: false },
      { id: 'eliminate', cls: 'alert', label: '动手', disabled: false }
    ];
    for (const d of decDefs) {
      const b = document.createElement('button');
      b.className = `chalk-btn sm ${d.cls}`;
      b.textContent = d.label;
      b.disabled = d.disabled;
      b.addEventListener('click', () => this.engine.neighborDecision(d.id));
      decWrap.appendChild(b);
    }

    this.$('nb-notes-list').innerHTML = nb.notes
      .map((n) => {
        const text = typeof n === 'string' ? n : n.text;
        const unc = typeof n === 'object' && n.uncertain;
        return `<li class="${unc ? 'uncertain' : ''}">${text}</li>`;
      })
      .join('');
  }

  _renderNightModal(s) {
    const modal = this.$('night-modal');
    if (!s.uiNightOpen) {
      modal.classList.add('hidden');
      return;
    }
    modal.classList.remove('hidden');

    const body = this.$('night-modal-body');

    if (this._scavDraft && this._scavDraft.loc) {
      const { loc, survivorId } = this._scavDraft;
      const surv = s.survivors.find(sv => sv.id === survivorId) || s.survivors[0];
      const step = loc.storySteps[0];
      body.innerHTML = `
        <div class="scav-intro">${step.text}</div>
        <div class="choice-buttons" id="scav-step-choices"></div>
      `;
      const wrap = this.$('scav-step-choices');
      for (const ch of step.choices) {
        const b = document.createElement('button');
        b.className = 'chalk-btn primary';
        b.textContent = ch.label;
        b.addEventListener('click', () => {
          const riskMod = surv.id === 'chen' ? 0.72 : 1.0;
          const hit = Math.random() < ch.noiseRisk * riskMod;
          const injured = hit ? (12 + Math.floor(Math.random() * 14)) : 0;
          const lootStr = Object.entries(ch.bonus).map(([k, v]) => `${RES_NAMES[k]}+${v}`).join(' ');
          const log = `${surv.name}去了${loc.name}：${ch.result}（${lootStr}${injured ? `，负伤` : ''}）`;
          this._scavDraft = null;
          this.engine.completeNightPhase({ survivorId: surv.id, loot: ch.bonus, sanity: ch.sanity, injured, log });
        });
        wrap.appendChild(b);
      }
      return;
    }

    const alive = s.survivors.filter(sv => sv.alive);
    const selectedId = (this._scavDraft && this._scavDraft.survivorId) || alive[0]?.id || 'chen';

    body.innerHTML = `
      <div style="display:flex; gap:8px; align-items:center; flex-wrap:wrap;">
        ${alive.map((sv) => `<button class="chalk-btn sm ${sv.id === selectedId ? 'primary' : ''}" data-pick-surv="${sv.id}">${sv.name}</button>`).join('')}
        <button id="btn-night-stay" class="chalk-btn sm" style="margin-left:auto">留在家过夜</button>
      </div>
      <div class="scav-locations" id="scav-loc-grid"></div>
    `;

    body.querySelectorAll('[data-pick-surv]').forEach((btn) => {
      btn.addEventListener('click', () => {
        this._scavDraft = { survivorId: btn.dataset.pickSurv, loc: null };
        this._renderNightModal(s);
      });
    });

    this.$('btn-night-stay').addEventListener('click', () => {
      this._scavDraft = null;
      this.engine.completeNightPhase(null);
    });

    const grid = this.$('scav-loc-grid');
    for (const loc of SCAVENGE_LOCATIONS) {
      const card = document.createElement('div');
      card.className = 'scav-loc-card';
      card.innerHTML = `
        <h4>${loc.name}</h4>
        <p>${loc.desc}</p>
        <button class="chalk-btn sm">潜入</button>
      `;
      card.querySelector('button').addEventListener('click', () => {
        this._scavDraft = { survivorId: selectedId, loc };
        this._renderNightModal(s);
      });
      grid.appendChild(card);
    }
  }
}
