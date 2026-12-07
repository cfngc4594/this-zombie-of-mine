// Ultra-Minimal Human-Crafted Indie UI Controller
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
  }

  _bindEngineListeners() {
    this.engine.listeners.phaseTransition = (phaseDef) => this.showPhaseOverlay(phaseDef);
    this.engine.listeners.choiceModal = (cfg) => this.showChoiceModal(cfg);
    this.engine.listeners.ending = (report) => this.showEndingScreen(report);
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

    this.$('btn-pause').addEventListener('click', () => { this.sound.init(); this.engine.togglePause(); });
    this.$('btn-speed').addEventListener('click', () => { this.sound.init(); this.engine.toggleSpeed(); });
    this.$('btn-lights').addEventListener('click', () => { this.sound.init(); this.engine.toggleLights(); });
    this.$('btn-mute').addEventListener('click', () => {
      this.sound.init();
      const muted = this.sound.toggleMute();
      this.$('btn-mute').innerHTML = muted ? SVG_ICONS.soundOff : SVG_ICONS.soundOn;
    });

    this.$('btn-open-journal').addEventListener('click', () => {
      this.sound.init();
      this.$('journal-drawer').classList.toggle('hidden');
    });
    this.$('btn-close-journal').addEventListener('click', () => {
      this.$('journal-drawer').classList.add('hidden');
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

    this.$('btn-next-period').addEventListener('click', () => {
      this.sound.init();
      this.closePopover();
      this.engine.advancePeriod();
    });

    const canvas = this.$('shelter-canvas');
    let dragState = null;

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
      if (hitId) this.openStationPopover(hitId, px, py);
      else this.closePopover();
    };

    canvas.addEventListener('pointerup', (e) => finishPointer(e, false));
    canvas.addEventListener('pointercancel', (e) => finishPointer(e, true));

    this.$('popover-close').addEventListener('click', () => this.closePopover());

    // Knock actions (peephole itself is directly clickable too!)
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
    // Fallback for synthetic mouse/touch events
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
          this.engine.selectSurvivor(alive[(idx + 1) % alive.length].id);
        }
      } else if (e.code === 'Escape') {
        this.closePopover();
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
    const bottomSafe = window.innerWidth <= 640 ? 112 : 72;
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

  // Return AT MOST 1 urgent word ONLY when something is wrong (silence when healthy!)
  _getUrgentStatus(sv) {
    if (!sv.alive) return { text: '已逝', urgent: true };
    if (sv.hp < 50) return { text: '重伤', urgent: true };
    if (sv.sanity < 32) return { text: '崩溃', urgent: true };
    if (sv.hunger < 28) return { text: '饥饿', urgent: true };
    if (sv.hp < 75) return { text: '轻伤', urgent: true };
    if (sv.sanity < 52) return { text: '惊恐', urgent: true };
    if (sv.stamina < 30) return { text: '疲惫', urgent: false };
    if (sv.hunger < 52) return { text: '微饥', urgent: false };
    return null;
  }

  _getPortraitSrc(key, opts = {}) {
    if (key === 'chen') return './assets/portrait_chen.jpg';
    if (key === 'su') return './assets/portrait_su.jpg';
    return opts.warm ? './assets/portrait_zhou_warm.jpg' : './assets/portrait_zhou_sick.jpg';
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
    this.$('hud-day').textContent = `第 ${s.day} 天`;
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

    // TOP-RIGHT PORTRAIT STACK (Zero clutter!)
    const stackEl = this.$('survivor-cards');
    stackEl.innerHTML = '';
    for (const sv of s.survivors) {
      const row = document.createElement('div');
      row.className = `twom-portrait-row survivor-card ${s.selectedSurvivorId === sv.id ? 'selected' : ''} ${sv.alive ? '' : 'dead'}`;
      const status = this._getUrgentStatus(sv);

      row.innerHTML = `
        <div class="portrait-meta">
          <div class="portrait-name">${sv.name}</div>
          ${status ? `<div class="portrait-alert ${status.urgent ? '' : 'soft'}">${status.text}</div>` : ''}
        </div>
        <div class="portrait-frame"><img src="${this._getPortraitSrc(sv.id)}" alt="${sv.name}" /></div>
      `;
      row.addEventListener('click', () => {
        this.engine.selectSurvivor(sv.id);
        this.renderer.focusOnRoomX(sv.x);
      });
      stackEl.appendChild(row);
    }

    const nb = s.neighbor;
    if (nb.admitted && nb.status === 'inside') {
      const zRow = document.createElement('div');
      zRow.className = 'twom-portrait-row neighbor-row';
      zRow.id = 'portrait-neighbor';
      zRow.innerHTML = `
        <div class="portrait-meta">
          <div class="portrait-name">老周</div>
          <div class="portrait-alert ${nb.fever >= 39 || nb.locked ? '' : 'soft'}">${nb.locked ? '已反锁' : `${nb.fever.toFixed(1)}°C`}</div>
        </div>
        <div class="portrait-frame ${nb.locked ? 'locked' : ''}"><img src="${this._getPortraitSrc('zhou', { warm: nb.status === 'cured' })}" alt="老周" /></div>
      `;
      zRow.addEventListener('click', () => {
        s.uiNeighborOpen = true;
        nb.unreadAlert = false;
        this.renderUI();
      });
      stackEl.appendChild(zRow);
    }

    this.$('next-period-label').textContent = s.periodIndex === 3 ? '入夜' : '下一时段';

    // Single crisp whisper line + full journal drawer
    if (this._lastLogCount !== s.logs.length) {
      this._lastLogCount = s.logs.length;
      const latest = s.logs[0];
      this.$('whisper-feed').innerHTML = latest
        ? `<div class="whisper-line ${latest.tone}">${latest.text}</div>`
        : '';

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
