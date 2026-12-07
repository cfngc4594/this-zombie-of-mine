// Core Simulation Engine: 3-Phase Arc, Real-Time Noise Ecology, Door Knocks & Hold-Breath, Old Zhou Suspicion, Scavenging & Endings
import {
  PERIODS,
  PHASES,
  RADIO_BROADCASTS,
  INITIAL_SURVIVORS,
  STATIONS,
  KNOCK_EVENTS,
  NEIGHBOR_TRUTHS,
  UNRELIABLE_HALLUCINATIONS,
  SCAVENGE_LOCATIONS
} from './data.js';

const SAVE_KEY = 'this_zombie_of_mine_save_v1';

function clamp(v, min, max) {
  return Math.max(min, Math.min(max, v));
}

function deepClone(obj) {
  return JSON.parse(JSON.stringify(obj));
}

export class GameEngine {
  constructor(sound, onChange) {
    this.sound = sound;
    this.onChange = onChange || (() => {});
    this.state = null;
    this.listeners = {
      phaseTransition: null,
      choiceModal: null,
      ending: null,
      heartbeat: null,
      thought: null
    };
    this._hbAccum = 0;
    this._periodElapsed = 0;
    this._scheduledKnockDone = {};
  }

  hasSave() {
    try {
      return Boolean(localStorage.getItem(SAVE_KEY));
    } catch {
      return false;
    }
  }

  save() {
    if (!this.state || this.state.ended) return;
    try {
      const payload = {
        state: this.state,
        scheduledKnockDone: this._scheduledKnockDone
      };
      localStorage.setItem(SAVE_KEY, JSON.stringify(payload));
    } catch {
      // ignore quota errors
    }
  }

  loadSave() {
    try {
      const raw = localStorage.getItem(SAVE_KEY);
      if (!raw) return false;
      const parsed = JSON.parse(raw);
      this.state = parsed.state;
      this._scheduledKnockDone = parsed.scheduledKnockDone || {};
      this.state.paused = false;
      this.state.isHoldingBreath = false;
      this.sound.setPhase(this.state.phase);
      this.onChange();
      return true;
    } catch {
      return false;
    }
  }

  newGame(forcedTruth = null) {
    const truthPool = ['sepsis_innocent', 'latent_infected', 'sepsis_innocent', 'latent_infected', 'trauma_unstable'];
    const truthId = forcedTruth && NEIGHBOR_TRUTHS[forcedTruth]
      ? forcedTruth
      : truthPool[Math.floor(Math.random() * truthPool.length)];

    this._scheduledKnockDone = {};
    this._periodElapsed = 0;
    this._hbAccum = 0;

    this.state = {
      started: true,
      ended: false,
      paused: true, // paused during initial phase card
      speed: 1,
      day: 1,
      periodIndex: 1, // Start on Day 1 Afternoon warm golden sun!
      phase: 'pre',

      lightsOn: true,
      powerOn: true,
      barricade: 100,
      doorSealed: false,
      windowBoarded: false,
      cabinetChopped: false,
      storageSearchesLeft: 3,
      loftSearched: false,
      radioListenedDay: 0,
      zhouKnownFromPre: false,

      noise: 7,
      noiseRipples: [],
      stairwellThreat: 0,
      streetZombies: [],

      resources: {
        food: 4,
        water: 5,
        wood: 4,
        parts: 3,
        meds: 2,
        antibiotics: 1
      },

      survivors: deepClone(INITIAL_SURVIVORS),
      selectedSurvivorId: 'chen',

      neighbor: {
        admitted: false,
        rejected: false,
        status: 'none', // 'none' | 'inside' | 'cured' | 'exiled' | 'eliminated' | 'turned_dead'
        truthId,
        health: 66,
        fever: 38.6,
        suspicion: 26, // Player's subjective suspicion meter
        paranoia: 12,  // Mutual fear / hostility meter
        locked: false,
        antibioticsGiven: false,
        inspected: {
          wound: false,
          pupils: false,
          temp: false,
          night: false,
          question: false
        },
        notes: [],
        unreadAlert: false,
        climaxTriggered: false
      },

      activeKnock: null,
      isHoldingBreath: false,
      breathOxygen: 100,
      breathGaspCooldown: 0,
      heartBPM: 74,

      uiNeighborOpen: false,
      uiNightOpen: false,

      logs: [],
      clues: [],
      radioText: '点击客厅里的旧收音机，调频收听今日广播。',

      stats: {
        knocksFaced: 0,
        knocksHidden: 0,
        peakNoise: 7,
        scavengesDone: 0,
        neighborOutcome: '未相遇'
      }
    };

    this.addLog('午后的暖阳斜照进 301 室。窗台上的绿萝青翠发亮，厨房茶壶轻轻冒着白气。', 'warm');
    this.sound.setPhase('pre');
    this.save();
    this.onChange();

    if (this.listeners.phaseTransition) {
      this.listeners.phaseTransition(PHASES.pre);
    }
  }

  addLog(text, tone = 'normal', survivorId = null) {
    if (!this.state) return;
    const p = PERIODS[this.state.periodIndex] || PERIODS[0];
    this.state.logs.unshift({
      day: this.state.day,
      period: p.label,
      text,
      tone
    });
    if (this.state.logs.length > 60) this.state.logs.pop();
    if (this.listeners.thought) {
      this.listeners.thought(text, survivorId || this.state.selectedSurvivorId);
    }
  }

  addClue(text) {
    if (!this.state) return;
    if (!this.state.clues.includes(text)) {
      this.state.clues.unshift(text);
    }
  }

  emitNoise(amount, floor = 1, rx = 0.5, label = null) {
    const s = this.state;
    if (!s) return;
    const phaseMult = PHASES[s.phase].noiseMultiplier;
    const sealMult = s.doorSealed ? 0.8 : 1.0;
    const effective = Math.round(amount * phaseMult * sealMult);
    s.noise = clamp(s.noise + effective, 0, 100);
    s.stats.peakNoise = Math.max(s.stats.peakNoise, s.noise);

    s.noiseRipples.push({
      floor,
      rx,
      intensity: Math.max(8, effective),
      age: 0,
      maxAge: 1.65
    });

    // Alert nearby street zombies
    if (s.noise >= 26 && s.phase !== 'pre') {
      for (const z of s.streetZombies) {
        z.alerted = true;
        z.alertTimer = 14;
      }
    }

    // High noise attracts zombies into stairwell or triggers aggressive knocking!
    if (s.noise >= 58 && s.phase !== 'pre') {
      s.stairwellThreat = clamp(s.stairwellThreat + 1, 0, 4);
      if (label) {
        this.addLog(`${label}发出的剧烈声响（${s.noise} dB）在空旷楼道里回荡，楼下传来了急促的拖行与嘶吼！`, 'danger');
      }
      if (s.noise >= 74 && !s.activeKnock) {
        this.triggerKnock(s.phase === 'post' ? 'post_stalker' : 'mid_walker');
      }
    }
  }

  selectSurvivor(id) {
    if (!this.state) return;
    const found = this.state.survivors.find(s => s.id === id && s.alive);
    if (found) {
      this.state.selectedSurvivorId = id;
      this.onChange();
    }
  }

  togglePause() {
    if (!this.state || this.state.ended) return;
    this.state.paused = !this.state.paused;
    this.onChange();
  }

  toggleSpeed() {
    if (!this.state) return;
    this.state.speed = this.state.speed === 1 ? 2 : 1;
    this.onChange();
  }

  toggleLights() {
    if (!this.state) return;
    if (!this.state.powerOn) {
      this.addLog('整栋楼早已停电，按下开关只发出一声空洞的“咔哒”声。', 'eerie');
      this.sound.playSFX('lightSwitch');
      this.onChange();
      return;
    }
    this.state.lightsOn = !this.state.lightsOn;
    this.sound.playSFX('lightSwitch');
    this.addLog(
      this.state.lightsOn
        ? '你打开了室内顶灯。微弱的灯光驱散了压抑感，却也可能透过门缝和窗帘暴露行踪。'
        : '你关掉了全屋照明。301 室沉入令人安心又令人发毛的漆黑。',
      this.state.lightsOn ? 'normal' : 'eerie'
    );
    this.onChange();
  }

  canAfford(cost = {}) {
    const res = this.state.resources;
    for (const [k, v] of Object.entries(cost)) {
      if ((res[k] || 0) < v) return false;
    }
    return true;
  }

  spend(cost = {}) {
    for (const [k, v] of Object.entries(cost)) {
      this.state.resources[k] = Math.max(0, (this.state.resources[k] || 0) - v);
    }
  }

  startStationAction(stationId, actionId) {
    const s = this.state;
    if (!s || s.ended || s.activeKnock) return false;

    const station = STATIONS.find(st => st.id === stationId);
    if (!station) return false;
    const action = station.actions.find(a => a.id === actionId);
    if (!action) return false;

    // Instant UI actions
    if (actionId === 'inspect_neighbor') {
      if (!s.neighbor.admitted || s.neighbor.status !== 'inside') return false;
      s.uiNeighborOpen = true;
      s.neighbor.unreadAlert = false;
      this.sound.playSFX('creak');
      this.onChange();
      return true;
    }
    if (actionId === 'toggle_lights') {
      this.toggleLights();
      return true;
    }

    if (action.phaseOnly && !action.phaseOnly.includes(s.phase)) return false;
    if (actionId === 'rummage_storage' && s.storageSearchesLeft <= 0) {
      this.addLog('玄关杂物柜已经被翻了个底朝天，只剩空纸箱。');
      this.onChange();
      return false;
    }
    if (actionId === 'search_loft_meds' && s.loftSearched) {
      this.addLog('北侧书架和旧药箱已经清理过了。');
      this.onChange();
      return false;
    }
    if (actionId === 'board_window' && s.windowBoarded) {
      this.addLog('临街窗户已经钉满木板封死。');
      this.onChange();
      return false;
    }
    if (actionId === 'seal_door' && s.doorSealed) {
      this.addLog('防盗门门缝已经塞紧防漏音胶条。');
      this.onChange();
      return false;
    }

    if (!this.canAfford(action.cost)) {
      this.addLog('物资不足，无法执行该操作。');
      this.onChange();
      return false;
    }

    let surv = s.survivors.find(sv => sv.id === s.selectedSurvivorId && sv.alive) || s.survivors.find(sv => sv.alive);
    if (!surv) return false;
    if (surv.task) {
      const idleOther = s.survivors.find(sv => sv.alive && !sv.task);
      if (idleOther) {
        surv = idleOther;
      } else {
        this.addLog('所有幸存者都正在忙碌中，请等待当前行动完成。');
        this.onChange();
        return false;
      }
    }

    this.spend(action.cost);
    surv.targetFloor = station.floor;
    surv.targetX = station.rx;
    surv.task = {
      stationId,
      actionId,
      label: action.label,
      duration: action.duration,
      elapsed: 0,
      noise: action.noise,
      sfx: action.sfx,
      floor: station.floor,
      rx: station.rx,
      startedSound: false
    };
    if (s.paused) s.paused = false;
    this.sound.playSFX('click');
    this.onChange();
    return true;
  }

  _completeTask(surv, task) {
    const s = this.state;
    const isChen = surv.id === 'chen';
    const isSu = surv.id === 'su';
    const noiseAmt = isChen ? Math.round(task.noise * 0.85) : task.noise;
    this.emitNoise(noiseAmt, task.floor, task.rx, task.label);

    switch (task.actionId) {
      case 'barricade': {
        const gain = isChen ? 34 : 26;
        s.barricade = clamp(s.barricade + gain, 0, 100);
        surv.stamina = clamp(surv.stamina - 12, 0, 100);
        this.addLog(`${surv.name}把厚木板钉死在防盗门内侧，耐久提升至 ${s.barricade}%。`, 'normal');
        break;
      }
      case 'seal_door': {
        s.doorSealed = true;
        this.addLog(`${surv.name}用旧布条与胶带封严了防盗门门缝，室内声响与灯光外泄显著减少。`, 'normal');
        break;
      }
      case 'listen_door': {
        const msg = s.stairwellThreat === 0
          ? '楼道里暂时只有风声，听不到靠近三楼的脚步。'
          : `门板后隐约传来 ${s.stairwellThreat} 处沉重的摩擦与低沉喘息——有东西就在楼梯附近徘徊！`;
        this.addLog(`${surv.name}屏气将耳朵贴在冰凉的铁门上：${msg}`, s.stairwellThreat > 0 ? 'danger' : 'eerie');
        break;
      }
      case 'rummage_storage': {
        s.storageSearchesLeft -= 1;
        const finds = [
          { food: 1, parts: 2, text: '翻出一盒备用午餐肉和两卷防水胶带零件。' },
          { wood: 2, meds: 1, text: '从纸箱底找出两块装修余料木板和一包医用纱布。' },
          { food: 1, water: 2, text: '在鞋柜深处找到两瓶未开封矿泉水和压缩饼干。' }
        ];
        const pick = finds[s.storageSearchesLeft % finds.length];
        for (const [k, v] of Object.entries(pick)) {
          if (k !== 'text') s.resources[k] = (s.resources[k] || 0) + v;
        }
        this.addLog(`${surv.name}整理了玄关杂物柜，${pick.text}`, 'warm');
        break;
      }
      case 'brew_tea': {
        for (const sv of s.survivors) {
          if (sv.alive) sv.sanity = clamp(sv.sanity + 14, 0, 100);
        }
        this.addLog('滚水冲开茉莉花叶，暖香在客厅散开。你们并肩坐在沙发上聊着周末去郊外野餐的计划——这一刻真希望能永远停住。', 'warm');
        break;
      }
      case 'cook_meal': {
        const bonus = isSu ? 40 : 34;
        for (const sv of s.survivors) {
          if (sv.alive) {
            sv.hunger = clamp(sv.hunger + bonus, 0, 100);
            sv.sanity = clamp(sv.sanity + 10, 0, 100);
          }
        }
        this.addLog(`${surv.name}煮了一锅热腾腾的杂烩汤，温热的食物让紧绷的神经稍稍缓和。`, 'warm');
        break;
      }
      case 'eat_cold': {
        for (const sv of s.survivors) {
          if (sv.alive) {
            sv.hunger = clamp(sv.hunger + 24, 0, 100);
            sv.sanity = clamp(sv.sanity - 2, 0, 100);
          }
        }
        this.addLog('你们蹲在厨房阴影里，无声地用勺子刮完冰凉的罐头。几乎没有发出一点声响。', 'normal');
        break;
      }
      case 'listen_radio': {
        const msg = RADIO_BROADCASTS[s.day] || RADIO_BROADCASTS[9];
        s.radioText = msg;
        s.radioListenedDay = s.day;
        this.addLog(`收音机沙沙作响：${msg}`, s.phase === 'pre' ? 'warm' : 'eerie');
        if (s.day === 4) {
          this.addClue('FM 94.6 疾控鉴别：败血症会高热淤紫但四肢温热、脉搏快；潜伏感染者额头烫但手腕冰冷、脉搏<50且瞳孔对光迟钝。');
        } else if (s.day === 7) {
          this.addClue('西郊机场应急频段：第 9 天破晓将派装甲车队沿安宁大道撤离幸存者！');
        }
        break;
      }
      case 'craft_meds': {
        s.resources.meds += 1;
        this.addLog(`${surv.name}将干净纱布消毒卷好，制成 1 份应急绷带。`, 'normal');
        break;
      }
      case 'chop_furniture': {
        s.cabinetChopped = true;
        s.resources.wood += 2;
        s.resources.parts += 1;
        surv.stamina = clamp(surv.stamina - 16, 0, 100);
        this.addLog(`${surv.name}劈开旧木柜拆出木板与五金件。剧烈的撞击声震得窗户嗡嗡作响！`, 'danger', surv.id);
        break;
      }
      case 'craft_decoy': {
        const removed = Math.min(2, s.streetZombies.length);
        s.streetZombies.splice(0, removed);
        s.stairwellThreat = Math.max(0, s.stairwellThreat - 1);
        this.addLog(`${surv.name}从窗缝将定时发声铁罐甩向对面街角，刺耳响声立刻引走了附近的徘徊丧尸！`, 'normal');
        break;
      }
      case 'water_plant': {
        for (const sv of s.survivors) {
          if (sv.alive) sv.sanity = clamp(sv.sanity + 10, 0, 100);
        }
        this.addLog('水珠顺着翠绿的叶片滴落，楼下传来孩童追逐的笑声。谁会相信明天这里将变成修罗场？', 'warm');
        break;
      }
      case 'board_window': {
        s.windowBoarded = true;
        this.addLog(`${surv.name}用厚木板封死了临街窗户。光线暗了许多，但至少外面的东西再也看不见屋里的影子。`, 'normal');
        break;
      }
      case 'peek_window': {
        if (s.phase === 'pre') {
          this.addLog('街上行色匆匆，超市门口排起了抢购米面的长队，远处隐约驶过两辆警车。', 'normal');
        } else if (s.phase === 'mid') {
          surv.sanity = clamp(surv.sanity - 5, 0, 100);
          this.addLog(`暴雨倾盆。路灯下有 ${s.streetZombies.length} 道扭曲的身影正在漫无目的地晃荡，其中一道突然歪头望向三楼方向！`, 'danger');
        } else {
          surv.sanity = clamp(surv.sanity - 7, 0, 100);
          this.addLog('整条安宁里死寂如坟墓。路灯早已熄灭，雾气里有几个静止不动的人影，不知已经站在楼下盯着窗口多久了。', 'eerie');
        }
        break;
      }
      case 'rest': {
        surv.stamina = clamp(surv.stamina + 34, 0, 100);
        surv.sanity = clamp(surv.sanity + 12, 0, 100);
        surv.hp = clamp(surv.hp + 6, 0, 100);
        this.addLog(`${surv.name}在主卧和衣眯了一会儿，紧绷的太阳穴稍微松弛。`, 'normal');
        break;
      }
      case 'heal_self': {
        const heal = isSu ? 42 : 32;
        surv.hp = clamp(surv.hp + heal, 0, 100);
        surv.sanity = clamp(surv.sanity + 6, 0, 100);
        this.addLog(`${surv.name}仔细清创包扎，状态稳住了不少。`, 'warm');
        break;
      }
      case 'search_loft_meds': {
        s.loftSearched = true;
        s.resources.meds += 1;
        s.resources.parts += 1;
        this.addLog(`${surv.name}清理北侧隔间时找到一盒常备医用绷带和一卷电工胶带。`, 'warm');
        break;
      }
      case 'collect_water': {
        s.resources.water += 2;
        this.addLog(`${surv.name}过滤收集了 2 份洁净饮水。`, 'normal');
        break;
      }
      case 'watch_skyline': {
        if (s.phase === 'pre') {
          surv.sanity = clamp(surv.sanity + 6, 0, 100);
          this.addLog('夕阳把远方的写字楼玻璃染成蜂蜜色。这座城市看起来如此庞大而牢不可破。', 'warm');
        } else if (s.phase === 'mid') {
          surv.sanity = clamp(surv.sanity - 6, 0, 100);
          this.addLog('跨江大桥方向升起三道浓黑烟柱，整片夜空被映成病态的橘红。', 'danger');
        } else {
          surv.sanity = clamp(surv.sanity - 5, 0, 100);
          this.addLog('浓灰的冷雾吞没了半座城市，连火光都已燃尽。天际线一片死灰，仿佛世界只剩下这一栋 4 号楼。', 'eerie');
        }
        break;
      }
    }
    this.save();
  }

  // Trigger a Door Knock Event
  triggerKnock(eventId) {
    const s = this.state;
    if (!s || s.ended || s.activeKnock) return false;
    const template = KNOCK_EVENTS[eventId];
    if (!template) return false;

    s.activeKnock = {
      ...deepClone(template),
      peeked: false,
      talked: false,
      suspicion: template.initialSuspicion,
      transcript: deepClone(template.initialLines),
      resolved: false,
      braceUsed: false
    };
    s.isHoldingBreath = false;
    s.breathOxygen = 100;
    s.breathGaspCooldown = 0;
    s.heartBPM = 78;
    s.stats.knocksFaced += 1;

    this.sound.playKnock(template.knockStyle);
    this.emitNoise(10, 0, 0.1, null);
    this.onChange();
    return true;
  }

  knockPeek() {
    const s = this.state;
    const k = s?.activeKnock;
    if (!k || k.peeked) return;
    k.peeked = true;
    this.sound.playSFX('creak');
    this.emitNoise(6, 0, 0.12, null);
    k.suspicion = clamp(k.suspicion + 7, 0, 100);

    // Low sanity unreliable whisper only! (You see the peephole photo directly — no redundant text dump!)
    const active = s.survivors.find(sv => sv.id === s.selectedSurvivorId) || s.survivors[0];
    if (active && active.sanity < 38 && k.threatLevel !== 'friendly') {
      k.transcript.push({ kind: 'inner', text: '有那么半秒，你觉得猫眼外那张脸长得像自己。' });
    }
    this.onChange();
  }

  knockTalk() {
    const s = this.state;
    const k = s?.activeKnock;
    if (!k || k.talked) return;
    k.talked = true;
    this.emitNoise(16, 0, 0.12, null);
    k.transcript.push({ kind: 'inner', text: '你压低声音隔着铁门试探了一句：“……外面是谁？”' });
    k.transcript.push({ kind: 'outside', text: k.talkResponse });

    if (['zombie', 'mimic', 'hostile_human'].includes(k.threatLevel)) {
      k.suspicion = clamp(k.suspicion + 34, 0, 100);
      this.sound.playKnock('slam');
    } else {
      k.suspicion = clamp(k.suspicion + 15, 0, 100);
    }
    this.onChange();
  }

  setHoldingBreath(holding) {
    const s = this.state;
    if (!s || !s.activeKnock) {
      if (s) s.isHoldingBreath = false;
      return;
    }
    if (holding && s.breathGaspCooldown > 0) return;
    s.isHoldingBreath = Boolean(holding);
    this.onChange();
  }

  knockBraceDoor() {
    const s = this.state;
    const k = s?.activeKnock;
    if (!k || k.braceUsed) return;
    k.braceUsed = true;
    k.suspicion = clamp(k.suspicion - 28, 12, 95);
    this.sound.playKnock('slam');
    for (const sv of s.survivors) {
      if (sv.alive) sv.stamina = clamp(sv.stamina - 16, 0, 100);
    }
    k.transcript.push({ kind: 'inner', text: '你用肩膀死死顶住震颤的防盗门！门栓发出刺耳的金属呻吟，但暂时稳住了！' });
    this.onChange();
  }

  knockOpen() {
    const s = this.state;
    const k = s?.activeKnock;
    if (!k) return;
    this.sound.playSFX('creak');
    const out = k.openOutcome;
    this._applyKnockOutcome(out, 'open');
  }

  _applyKnockOutcome(outcome, mode) {
    const s = this.state;
    const eff = outcome.effects || {};
    if (eff.food) s.resources.food = Math.max(0, s.resources.food + eff.food);
    if (eff.water) s.resources.water = Math.max(0, s.resources.water + eff.water);
    if (eff.wood) s.resources.wood = Math.max(0, s.resources.wood + eff.wood);
    if (eff.parts) s.resources.parts = Math.max(0, s.resources.parts + eff.parts);
    if (eff.meds) s.resources.meds = Math.max(0, s.resources.meds + eff.meds);
    if (eff.antibiotics) s.resources.antibiotics = Math.max(0, s.resources.antibiotics + eff.antibiotics);

    if (eff.shareAid) {
      if (s.resources.meds > 0) s.resources.meds -= 1;
      else if (s.resources.water > 0) s.resources.water -= 1;
    }

    if (eff.tradeOffer) {
      if (s.resources.wood >= 2) {
        s.resources.wood -= 2;
        s.resources.antibiotics += 1;
        s.resources.food += 1;
      } else if (s.resources.parts >= 2) {
        s.resources.parts -= 2;
        s.resources.antibiotics += 1;
        s.resources.food += 1;
      } else {
        this.addLog('行商看你身上建材不够，耸了耸肩送你一瓶清水便离开了。', 'normal');
        s.resources.water += 1;
      }
    }

    if (eff.sanityAll) {
      for (const sv of s.survivors) {
        if (sv.alive) sv.sanity = clamp(sv.sanity + eff.sanityAll, 0, 100);
      }
    }
    if (eff.hpChen) {
      const chen = s.survivors.find(sv => sv.id === 'chen');
      if (chen && chen.alive) chen.hp = clamp(chen.hp + eff.hpChen, 0, 100);
    }
    if (eff.hpSu) {
      const su = s.survivors.find(sv => sv.id === 'su');
      if (su && su.alive) su.hp = clamp(su.hp + eff.hpSu, 0, 100);
    }
    if (eff.barricade) {
      s.barricade = clamp(s.barricade + eff.barricade, 0, 100);
    }
    if (eff.noise) {
      this.emitNoise(eff.noise, 0, 0.14, null);
    }
    if (eff.threatDelta) {
      s.stairwellThreat = Math.max(0, s.stairwellThreat + eff.threatDelta);
    }
    if (eff.markZhouKnown) {
      s.zhouKnownFromPre = true;
    }
    if (eff.addClue) {
      this.addClue(eff.addClue);
    }
    if (eff.admitNeighbor) {
      s.neighbor.admitted = true;
      s.neighbor.status = 'inside';
      s.neighbor.unreadAlert = true;
      s.neighbor.notes.push('第 3 天收留了手臂流血的 201 邻居老周。他坚称是躲避疯子时被碎玻璃划伤。');
      s.stats.neighborOutcome = '已收留观察中';
    }
    if (eff.rejectNeighbor) {
      s.neighbor.rejected = true;
      s.neighbor.status = 'rejected';
      s.stats.neighborOutcome = '拒之门外';
    }

    if (mode === 'hide') {
      s.stats.knocksHidden += 1;
    }

    this.addLog(outcome.log, outcome.tone || 'normal');
    s.activeKnock = null;
    s.isHoldingBreath = false;
    s.breathOxygen = 100;
    s.heartBPM = 74;

    this._checkVitalConditions();
    this.save();
    this.onChange();
  }

  // --- OLD ZHOU (INJURED NEIGHBOR) INSPECTION & MORAL CHOICES ---
  inspectNeighbor(kind) {
    const s = this.state;
    const nb = s?.neighbor;
    if (!nb || !nb.admitted || nb.status !== 'inside') return;

    const truth = NEIGHBOR_TRUTHS[nb.truthId];
    const active = s.survivors.find(sv => sv.id === s.selectedSurvivorId && sv.alive) || s.survivors[0];
    const isNurse = active.id === 'su';
    const isLowSanity = active.sanity < 40 && !isNurse;

    let note = '';
    if (kind === 'wound') {
      nb.inspected.wound = true;
      note = isNurse ? truth.woundClueNurse : truth.woundClueNormal;
      nb.paranoia = clamp(nb.paranoia + (isNurse ? 6 : 12), 0, 100);
      nb.suspicion = clamp(nb.suspicion + (truth.isInfected ? 22 : isNurse ? -16 : 12), 0, 100);
    } else if (kind === 'pupils') {
      nb.inspected.pupils = true;
      note = isNurse ? truth.pupilClueNurse : truth.pupilClueNormal;
      nb.paranoia = clamp(nb.paranoia + (isNurse ? 8 : 14), 0, 100);
      nb.suspicion = clamp(nb.suspicion + (truth.isInfected ? 24 : isNurse ? -18 : 8), 0, 100);
    } else if (kind === 'temp') {
      nb.inspected.temp = true;
      note = isNurse ? truth.tempClueNurse : truth.tempClueNormal;
      nb.paranoia = clamp(nb.paranoia + 5, 0, 100);
      nb.suspicion = clamp(nb.suspicion + (truth.isInfected ? 26 : isNurse ? -20 : 6), 0, 100);
    } else if (kind === 'night') {
      nb.inspected.night = true;
      note = truth.nightClue;
      nb.suspicion = clamp(nb.suspicion + (truth.isInfected ? 25 : -14), 0, 100);
      if (nb.truthId === 'trauma_unstable') nb.paranoia = clamp(nb.paranoia + 14, 0, 100);
    } else if (kind === 'question') {
      nb.inspected.question = true;
      note = nb.paranoia >= 45 ? truth.questionHighParanoia : truth.questionLowParanoia;
      nb.paranoia = clamp(nb.paranoia + 15, 0, 100);
      nb.suspicion = clamp(nb.suspicion + (truth.isInfected ? 15 : 8), 0, 100);
    }

    let uncertain = false;
    if (isLowSanity) {
      const rider = UNRELIABLE_HALLUCINATIONS[Math.floor(Math.random() * UNRELIABLE_HALLUCINATIONS.length)];
      note += ` ${rider}`;
      uncertain = true;
      nb.suspicion = clamp(nb.suspicion + 10, 0, 100);
    }

    nb.notes.unshift({ text: note, uncertain });
    this.addLog(note, uncertain ? 'eerie' : 'neighbor');
    this.sound.playSFX(uncertain ? 'whisper' : 'creak');

    this._checkNeighborParanoiaStandoff();
    this.save();
    this.onChange();
  }

  neighborDecision(action) {
    const s = this.state;
    const nb = s?.neighbor;
    if (!nb || !nb.admitted || nb.status !== 'inside') return;
    const truth = NEIGHBOR_TRUTHS[nb.truthId];

    if (action === 'give_antibiotics') {
      if (s.resources.antibiotics <= 0) return;
      s.resources.antibiotics -= 1;
      nb.antibioticsGiven = true;
      nb.paranoia = clamp(nb.paranoia - 24, 0, 100);
      if (nb.truthId === 'sepsis_innocent') {
        nb.status = 'cured';
        nb.health = 90;
        nb.fever = 36.8;
        nb.suspicion = 0;
        s.barricade = clamp(s.barricade + 24, 0, 100);
        s.resources.food += 1;
        s.stats.neighborOutcome = '治愈成为挚友盟友';
        for (const sv of s.survivors) {
          if (sv.alive) sv.sanity = clamp(sv.sanity + 20, 0, 100);
        }
        nb.notes.unshift({ text: '服下强效抗生素仅一晚，老周高烧骤退、淤紫消散！他泣不成声地帮你们重新加固了防盗门，并掏出一直贴身藏着的压缩饼干。', uncertain: false });
        this.addLog('奇迹发生了——抗生素起效了！老周的高烧彻底退去，他果然只是败血症。他主动接过锤子悄声帮你们修补了门锁，301 室久违地有了人情味。', 'warm');
      } else if (nb.truthId === 'latent_infected') {
        nb.health = clamp(nb.health + 8, 0, 100);
        nb.suspicion = clamp(nb.suspicion + 26, 0, 100);
        nb.notes.unshift({ text: '【骇人发现】强效抗生素完全无效！他的额头仍在发烫，手腕却冰冷如铁，脉搏越来越慢……细菌感染绝不会这样！', uncertain: false });
        this.addLog('一整盒抗生素下肚，老周手腕上的寒意与青黑却丝毫没有消退。苏晚脸色煞白地退后了一步。', 'danger');
        this.sound.playSFX('whisper');
      } else {
        nb.health = clamp(nb.health + 15, 0, 100);
        nb.paranoia = clamp(nb.paranoia - 30, 0, 100);
        nb.suspicion = clamp(nb.suspicion - 15, 0, 100);
        nb.notes.unshift({ text: '老周接过珍贵的抗生素时浑身颤抖，泪水夺眶而出，连声说再也不怀疑你们了。', uncertain: false });
        this.addLog('老周吃下药后情绪彻底平复，紧绷的对立气氛终于缓和。', 'warm');
      }
    } else if (action === 'give_meds') {
      if (s.resources.meds <= 0) return;
      s.resources.meds -= 1;
      nb.health = clamp(nb.health + 20, 0, 100);
      nb.paranoia = clamp(nb.paranoia - 16, 0, 100);
      nb.notes.unshift({ text: '重新清理包扎了手臂伤口。老周的咳嗽暂时止住了，神色缓和了些。', uncertain: false });
      this.addLog('你为老周换上干净绷带，他低声道谢，隔间里总算安静下来。', 'neighbor');
    } else if (action === 'comfort') {
      nb.paranoia = clamp(nb.paranoia - 22, 0, 100);
      for (const sv of s.survivors) {
        if (sv.alive) sv.sanity = clamp(sv.sanity + 6, 0, 100);
      }
      nb.notes.unshift({ text: '你隔着半步坐下，聊起第一天那碗糖醋萝卜和他的女儿。他红着眼眶安静了下来。', uncertain: false });
      this.addLog('你们轻声聊起爆发前的小事，压在屋里的猜忌阴云散开了一角。', 'warm');
    } else if (action === 'toggle_lock') {
      nb.locked = !nb.locked;
      this.sound.playSFX('lightSwitch');
      if (nb.locked) {
        nb.paranoia = clamp(nb.paranoia + 24, 0, 100);
        this.emitNoise(22, 2, 0.56, '隔间拍门');
        nb.notes.unshift({ text: '你合上了北侧隔间的铜插销。门内立刻传来老周惊恐的拍门声：“小陈？！你们把我锁起来干什么？！”', uncertain: false });
        this.addLog('你反锁了隔离间的门。门内急促的质问与拍打声瞬间拉高了室内噪音！', 'danger');
      } else {
        nb.paranoia = clamp(nb.paranoia - 10, 0, 100);
        nb.notes.unshift({ text: '你重新拉开了隔间的插销。老周缩在床角，警惕地盯着门缝。', uncertain: false });
        this.addLog('你解开了北侧隔间的门锁。', 'neighbor');
      }
    } else if (action === 'exile') {
      nb.status = 'exiled';
      nb.admitted = false;
      s.uiNeighborOpen = false;
      s.stats.neighborOutcome = truth.isInfected ? '及时驱逐了潜伏感染者' : '因猜忌错逐无辜邻居';
      for (const sv of s.survivors) {
        if (sv.alive) sv.sanity = clamp(sv.sanity - (truth.isInfected ? 8 : 22), 0, 100);
      }
      this.emitNoise(24, 0, 0.15, '争执驱逐');
      this.addLog(
        truth.isInfected
          ? '你狠心把步伐僵硬的老周推出防盗门并迅速落锁。关门前最后一眼，他浑浊的眼睛里已几乎看不见人的神采。'
          : '在冰冷的猜忌下，你把高烧发抖的老周推出了门外。他在楼梯口绝望地拍了两下门，随后只剩下逐渐远去的咳嗽声。苏晚捂住脸失声痛哭。',
        'danger'
      );
    } else if (action === 'eliminate') {
      nb.status = 'eliminated';
      nb.admitted = false;
      s.uiNeighborOpen = false;
      this.emitNoise(20, 2, 0.56, null);
      if (truth.isInfected) {
        s.stats.neighborOutcome = '在变异前含泪终结了感染者';
        for (const sv of s.survivors) {
          if (sv.alive) sv.sanity = clamp(sv.sanity - 16, 0, 100);
        }
        this.addLog('你颤抖着掀开他左肩的毛衣——赫然是一圈发黑溃烂的半月形齿痕。你救了整屋人，却再也洗不净手上的寒意。', 'danger');
      } else {
        s.stats.neighborOutcome = '被恐惧吞噬 · 误杀无辜邻居';
        for (const sv of s.survivors) {
          if (sv.alive) sv.sanity = clamp(sv.sanity - 36, 0, 100);
        }
        this.addLog('一切归于死寂。当你检查他的身体时，手臂上只有深可见骨的碎玻璃伤口，口袋里滑出一张沾血的女儿照片。他没有被咬……你们杀了一个只是发烧的邻居。', 'danger');
      }
    }

    this._checkNeighborParanoiaStandoff();
    this._checkVitalConditions();
    this.save();
    this.onChange();
  }

  _checkNeighborParanoiaStandoff() {
    const s = this.state;
    const nb = s.neighbor;
    if (!nb.admitted || nb.status !== 'inside' || nb.climaxTriggered) return;

    if (nb.truthId === 'trauma_unstable' && nb.paranoia >= 75 && this.listeners.choiceModal) {
      nb.climaxTriggered = true;
      s.uiNeighborOpen = false;
      this.sound.playSFX('phaseShift');
      this.listeners.choiceModal({
        tag: '心理危机 · 双向猜忌爆发',
        title: '失控的猜疑对峙',
        body:
          '长期的闭门监视与反锁彻底击穿了老周的理智！\n' +
          '深夜的客厅里，他握着一把水果刀抵在胸前，双眼布满血丝地嘶喊：\n' +
          '“别过来！你们天天偷看我、锁我门，其实就是想趁我睡着把我处理掉对不对？！把门钥匙交出来！”',
        choices: [
          {
            label: '让苏晚放下武器，轻声提起他女儿与第一天的萝卜（需要苏晚存活）',
            action: () => {
              nb.paranoia = 20;
              nb.suspicion = 0;
              nb.status = 'cured';
              s.stats.neighborOutcome = '化解双向猜忌 · 重建信任';
              for (const sv of s.survivors) {
                if (sv.alive) sv.sanity = clamp(sv.sanity + 14, 0, 100);
              }
              this.addLog('苏晚摊开双手一步步靠近，轻声呼唤着他的名字。水果刀“当啷”一声掉在地上，老周跪在地板上嚎啕大哭，屋里的冰霜终于化开。', 'warm');
              this.save();
              this.onChange();
            }
          },
          {
            label: '陈屿强行夺刀并将他推出 301 室',
            action: () => {
              const chen = s.survivors.find(sv => sv.id === 'chen');
              if (chen) chen.hp = clamp(chen.hp - 18, 0, 100);
              nb.status = 'exiled';
              nb.admitted = false;
              s.stats.neighborOutcome = '对峙冲突后驱逐';
              this.emitNoise(32, 1, 0.5, '室内搏斗');
              this.addLog('混乱夺刀中陈屿手臂被划伤，最终将崩溃的老周推出了防盗门。剧烈的动静惊动了整栋楼。', 'danger');
              this._checkVitalConditions();
              this.save();
              this.onChange();
            }
          }
        ]
      });
    }
  }

  // --- PERIOD & DAY PROGRESSION ---
  advancePeriod() {
    const s = this.state;
    if (!s || s.ended || s.activeKnock) return;

    this._periodElapsed = 0;

    // If currently Night, open Night Scavenge / Watch modal before advancing to next Day
    if (s.periodIndex === 3 && !s.uiNightOpen) {
      s.uiNightOpen = true;
      s.paused = true;
      this.onChange();
      return;
    }

    s.periodIndex += 1;
    this._onPeriodEntered();
    this.save();
    this.onChange();
  }

  completeNightPhase(scavengeResult = null) {
    const s = this.state;
    if (!s || s.ended) return;
    s.uiNightOpen = false;
    s.paused = false;

    if (scavengeResult) {
      s.stats.scavengesDone += 1;
      for (const [k, v] of Object.entries(scavengeResult.loot || {})) {
        s.resources[k] = (s.resources[k] || 0) + v;
      }
      const surv = s.survivors.find(sv => sv.id === scavengeResult.survivorId);
      if (surv) {
        surv.stamina = clamp(surv.stamina - 28, 0, 100);
        surv.sanity = clamp(surv.sanity + (scavengeResult.sanity || -4), 0, 100);
        if (scavengeResult.injured) {
          surv.hp = clamp(surv.hp - scavengeResult.injured, 0, 100);
        }
      }
      this.addLog(scavengeResult.log, scavengeResult.injured ? 'danger' : 'normal');
    } else {
      // Rested at home
      for (const sv of s.survivors) {
        if (sv.alive) {
          sv.stamina = clamp(sv.stamina + 28, 0, 100);
          sv.sanity = clamp(sv.sanity + (s.lightsOn && s.powerOn ? 6 : 2), 0, 100);
        }
      }
      this.addLog('全员紧锁门窗守夜熬过漆黑长夜。', 'normal');
    }

    // Move to next Day Morning!
    s.day += 1;
    s.periodIndex = 0;
    this._onNewDay();
    this._onPeriodEntered();
    this.save();
    this.onChange();
  }

  _onNewDay() {
    const s = this.state;

    // Daily hunger & sanity upkeep
    for (const sv of s.survivors) {
      if (!sv.alive) continue;
      sv.hunger = clamp(sv.hunger - 22, 0, 100);
      if (sv.hunger <= 15) {
        sv.hp = clamp(sv.hp - 14, 0, 100);
        sv.sanity = clamp(sv.sanity - 10, 0, 100);
      }
      if (s.phase === 'post') {
        sv.sanity = clamp(sv.sanity - 6, 0, 100);
      }
    }

    // Phase transitions!
    if (s.day === 3 && s.phase === 'pre') {
      s.phase = 'mid';
      this.sound.setPhase('mid');
      this.sound.playSFX('phaseShift');
      this._spawnStreetZombies(3);
      s.paused = true;
      this.addLog('暴雨与警笛惊醒了整座安宁里。爆发开始了。', 'danger');
      if (this.listeners.phaseTransition) this.listeners.phaseTransition(PHASES.mid);
    } else if (s.day === 6 && s.phase === 'mid') {
      s.phase = 'post';
      s.powerOn = false;
      s.lightsOn = false;
      this.sound.setPhase('post');
      this.sound.playSFX('phaseShift');
      this._spawnStreetZombies(5);
      s.paused = true;
      this.addLog('整座街区彻底断电，警笛声永远沉寂。世界进入了死寂的余烬。', 'eerie');
      if (this.listeners.phaseTransition) this.listeners.phaseTransition(PHASES.post);
    }

    // Old Zhou daily evolution
    const nb = s.neighbor;
    if (nb.admitted && nb.status === 'inside') {
      nb.unreadAlert = true;
      if (nb.truthId === 'sepsis_innocent') {
        nb.health = clamp(nb.health - 12, 10, 100);
        nb.fever = Math.min(40.2, +(nb.fever + 0.4).toFixed(1));
        this.addLog(`隔间里的老周昨晚剧烈寒战并断续咳嗽（体温升至 ${nb.fever}°C），声音在静夜里格外刺耳。`, 'neighbor');
        this.emitNoise(18, 2, 0.56, null);
        this.sound.playSFX('cough');
      } else if (nb.truthId === 'latent_infected') {
        nb.health = clamp(nb.health - 10, 10, 100);
        nb.suspicion = clamp(nb.suspicion + 10, 0, 100);
        this.addLog('隔间里几乎听不到翻身声，但门缝渗出一股说不出的甜腥寒气。他似乎已经很久没有喝水了。', 'eerie');
        if (s.day >= 7 && !nb.climaxTriggered) {
          this._triggerInfectedTurnClimax();
        }
      } else if (nb.truthId === 'trauma_unstable') {
        nb.paranoia = clamp(nb.paranoia + 10, 0, 100);
        this.addLog('老周整夜睁着眼盯着门板，稍微有点脚步声就会猛然坐起。', 'neighbor');
        this._checkNeighborParanoiaStandoff();
      }
    }

    // Victory check: Survive to Day 9 Morning!
    if (s.day >= 9) {
      this._triggerVictoryEnding();
      return;
    }

    this._checkVitalConditions();
  }

  _triggerInfectedTurnClimax() {
    const s = this.state;
    const nb = s.neighbor;
    nb.climaxTriggered = true;
    this.sound.playSFX('phaseShift');

    if (nb.locked) {
      nb.status = 'turned_dead';
      nb.admitted = false;
      s.stats.neighborOutcome = '提前反锁隔离 · 避免屋内失控';
      this.emitNoise(42, 2, 0.56, '隔间暴动');
      this.addLog('【变异爆发】黎明前北侧隔间突然爆发出非人的嘶吼与疯狂撞门！幸好你早已反锁了铜插销——直到一声沉闷倒地后门内才归于死寂。你的警惕救了全屋，但剧烈声响已惊动了楼道！', 'danger');
    } else {
      nb.status = 'turned_dead';
      nb.admitted = false;
      s.stats.neighborOutcome = '未能识破潜伏感染 · 惨烈夜袭';
      for (const sv of s.survivors) {
        if (sv.alive) {
          sv.hp = clamp(sv.hp - 36, 0, 100);
          sv.sanity = clamp(sv.sanity - 28, 0, 100);
        }
      }
      this.emitNoise(48, 2, 0.56, '屋内搏斗');
      this.addLog('【噩梦爆发】凌晨四点，没有反锁的隔间门无声滑开！彻底变异的老周扑向卧室！在一片漆黑的尖叫与搏斗中，你们拼尽全力才将他制伏，但两人都鲜血淋漓、濒临崩溃！', 'danger');
      this._checkVitalConditions();
    }
  }

  _onPeriodEntered() {
    const s = this.state;
    if (s.ended) return;

    // Trigger key narrative knocks at scheduled moments
    const key = `${s.day}_${s.periodIndex}`;
    const scheduleMap = {
      '1_1': null,
      '1_2': 'pre_zhou_radish',
      '2_2': 'pre_courier',
      '3_2': 'mid_zhou_bleeding',
      '4_2': 'mid_raider',
      '5_1': 'mid_mother',
      '5_3': 'mid_walker',
      '6_3': 'post_mimic',
      '7_1': 'post_trader',
      '8_3': 'post_stalker'
    };

    const knockId = scheduleMap[key];
    if (knockId && !this._scheduledKnockDone[key]) {
      this._scheduledKnockDone[key] = true;
      this.triggerKnock(knockId);
    }
  }

  _spawnStreetZombies(targetCount) {
    const s = this.state;
    while (s.streetZombies.length < targetCount) {
      s.streetZombies.push({
        x: Math.random(),
        dir: Math.random() > 0.5 ? 1 : -1,
        speed: 0.03 + Math.random() * 0.04,
        alerted: false,
        alertTimer: 0,
        seed: Math.random() * 10
      });
    }
  }

  // Real-time Simulation Step (called every frame from main loop)
  update(dt) {
    const s = this.state;
    if (!s || !s.started || s.ended) return;

    // Noise ripple animation runs even while knock modal is active
    for (let i = s.noiseRipples.length - 1; i >= 0; i--) {
      s.noiseRipples[i].age += dt;
      if (s.noiseRipples[i].age >= s.noiseRipples[i].maxAge) {
        s.noiseRipples.splice(i, 1);
      }
    }

    // Active Door Knock & Hold-Breath Physics (always real-time 1x!)
    if (s.activeKnock) {
      this._updateKnockPhysics(dt);
      return;
    }

    if (s.paused || s.uiNightOpen || s.uiNeighborOpen) return;

    const simDt = dt * s.speed;

    // Advance Period automatically (~48s per period at 1x)
    this._periodElapsed += simDt;
    if (this._periodElapsed >= 48) {
      this._periodElapsed = 0;
      this.advancePeriod();
      return;
    }

    // Passive noise decay toward floor
    const baseFloor = (s.lightsOn && s.powerOn ? 6 : 3) + (s.neighbor.admitted && s.neighbor.status === 'inside' && s.neighbor.fever > 38.8 ? 5 : 0);
    const decay = PHASES[s.phase].noiseDecayRate;
    if (s.noise > baseFloor) {
      s.noise = Math.max(baseFloor, s.noise - decay * simDt);
    } else {
      s.noise = Math.min(baseFloor, s.noise + 2 * simDt);
    }

    // Subtle darkness sanity drain in mid/post when lights off
    if ((!s.lightsOn || !s.powerOn) && s.phase !== 'pre') {
      for (const sv of s.survivors) {
        if (sv.alive) sv.sanity = clamp(sv.sanity - 0.14 * simDt, 0, 100);
      }
    }

    // Update street zombies movement & attraction toward house
    for (const z of s.streetZombies) {
      if (z.alerted) {
        z.alertTimer -= simDt;
        z.x = Math.max(0.05, z.x - 0.08 * simDt);
        if (z.alertTimer <= 0 && s.noise < 28) z.alerted = false;
      } else {
        z.x += z.dir * z.speed * simDt;
        if (z.x <= 0.08) { z.x = 0.08; z.dir = 1; }
        if (z.x >= 0.92) { z.x = 0.92; z.dir = -1; }
      }
    }

    // Move survivors & progress active tasks
    for (const sv of s.survivors) {
      if (!sv.alive) continue;
      if (sv.floor !== sv.targetFloor) {
        // Walk toward indoor wooden stairs at rx=0.41 first
        const dx = 0.41 - sv.x;
        if (Math.abs(dx) > 0.02) {
          sv.x += Math.sign(dx) * Math.min(Math.abs(dx), 0.32 * simDt);
        } else {
          sv.floor += Math.sign(sv.targetFloor - sv.floor);
        }
      } else if (Math.abs(sv.targetX - sv.x) > 0.01) {
        const dx = sv.targetX - sv.x;
        sv.x += Math.sign(dx) * Math.min(Math.abs(dx), 0.32 * simDt);
      } else if (sv.task) {
        if (!sv.task.startedSound) {
          sv.task.startedSound = true;
          this.sound.playSFX(sv.task.sfx);
        }
        sv.task.elapsed += simDt;
        if (sv.task.elapsed >= sv.task.duration) {
          const done = sv.task;
          sv.task = null;
          this._completeTask(sv, done);
          this.onChange();
        }
      }
    }
  }

  _updateKnockPhysics(dt) {
    const s = this.state;
    const k = s.activeKnock;
    if (!k) return;

    if (s.breathGaspCooldown > 0) {
      s.breathGaspCooldown = Math.max(0, s.breathGaspCooldown - dt);
    }

    const lightExposed = s.lightsOn && s.powerOn && !s.windowBoarded;
    const noiseExposed = s.noise > 24;
    const neighborCoughRisk = s.neighbor.admitted && s.neighbor.status === 'inside' && s.neighbor.fever > 39.0;

    if (s.isHoldingBreath) {
      // Drain lung oxygen; heartbeat accelerates!
      s.breathOxygen = clamp(s.breathOxygen - 23 * dt, 0, 100);
      const tension = 1 - s.breathOxygen / 100;
      s.heartBPM = Math.round(82 + tension * 76);

      // Heartbeat pulse timer
      const beatInterval = 60 / s.heartBPM;
      this._hbAccum += dt;
      if (this._hbAccum >= beatInterval) {
        this._hbAccum = 0;
        this.sound.playHeartbeat(0.45 + tension * 0.55);
        if (this.listeners.heartbeat) this.listeners.heartbeat(0.45 + tension * 0.55);
      }

      // Outsider suspicion decays when holding breath in darkness!
      const exposurePenalty = (lightExposed ? 6.5 : 0) + (noiseExposed ? 4.5 : 0) + (neighborCoughRisk ? 1.5 : 0);
      const netDecay = Math.max(2.2, k.suspicionDecay - exposurePenalty);
      k.suspicion = clamp(k.suspicion - netDecay * dt, 0, 100);

      // OXYGEN DEPLETED -> Involuntary Gasp / Cough!
      if (s.breathOxygen <= 0) {
        s.isHoldingBreath = false;
        s.breathGaspCooldown = 1.6;
        this.sound.playGasp();
        this.emitNoise(34, 0, 0.14, null);
        k.suspicion = clamp(k.suspicion + 32, 0, 100);
        k.transcript.push({
          kind: 'sound',
          text: '你憋不住呛咳出声——门外猛地撞向铁门！'
        });
        if (['zombie', 'mimic', 'hostile_human'].includes(k.threatLevel)) {
          this.sound.playKnock('slam');
        }
        this.onChange();
      }
    } else {
      // Shallow quiet breath recovery
      s.breathOxygen = clamp(s.breathOxygen + 38 * dt, 0, 100);
      s.heartBPM = Math.max(72, Math.round(s.heartBPM - 28 * dt));
      if (this.listeners.heartbeat) this.listeners.heartbeat(0);

      // Suspicion slowly rises if not holding breath and lights/noise expose you
      const creep = (lightExposed ? 4.8 : 0.9) + (noiseExposed ? 2.4 : 0);
      k.suspicion = clamp(k.suspicion + creep * dt, 0, 100);
    }

    // Check Hide Success!
    if (k.suspicion <= 0) {
      this._applyKnockOutcome(k.hideOutcome, 'hide');
      return;
    }

    // Check Hostile Breach / Exposure Failure!
    if (k.suspicion >= 100 && k.failOutcome) {
      this._applyKnockOutcome(k.failOutcome, 'fail');
    }
  }

  _checkVitalConditions() {
    const s = this.state;
    if (!s || s.ended) return;

    for (const sv of s.survivors) {
      if (sv.alive && sv.hp <= 0) {
        sv.alive = false;
        this.addLog(`${sv.name}倒在了冰冷的地板上，再也没有呼吸。`, 'danger');
      }
    }

    const aliveCount = s.survivors.filter(sv => sv.alive).length;
    if (aliveCount === 0) {
      this._endGame('tragic_death', '终章 · 寂静的 301 室', '最后一点体温也在安宁里散尽。窗外雾气依旧，防盗门再也不会被人从里面打开。');
      return;
    }

    if (s.barricade <= 0) {
      this._endGame('breach', '终章 · 失守之门', '变形的防盗门在一声巨响后彻底倾倒。楼道里积蓄多日的阴影涌进了 301 室，吞没了最后一缕烛火。');
      return;
    }

    const avgSanity = s.survivors.reduce((acc, sv) => acc + (sv.alive ? sv.sanity : 0), 0) / aliveCount;
    if (avgSanity <= 0) {
      this._endGame('madness', '终章 · 门里的怪物', '你们再也分不清敲门声是来自门外还是脑海深处。某个深夜，有人笑着拉开了防盗门插销，去迎接早已不存在的晴天。');
    }
  }

  _triggerVictoryEnding() {
    const s = this.state;
    const alive = s.survivors.filter(sv => sv.alive).length;
    const nb = s.neighbor;
    let title = '终章 · 破晓汽笛';
    let epilogue =
      '第 9 天破晓，三声厚重的装甲车汽笛划破死寂的安宁里。你们背起残存的行囊推开 301 室大门，走出这栋困住你们整整九天的孤宅。\n' +
      '冷雾渐渐散去，远处天边透出一线灰白微光——那光远不及第一天午后温暖，却终于让你们再次呼吸到了自由的空气。';

    if (nb.status === 'cured' && alive === 2) {
      title = '真结局 · 守住人间余温';
      epilogue =
        '第 9 天破晓，装甲搜救队的探照灯照亮了安宁里。你、苏晚，还有扛着旧行李包的老周一起走下满是尘埃的楼梯。\n' +
        '在最黑暗的猜忌与寂静里，你们既守住了理智，也守住了身为“人”的底线。老周回头望了一眼 4 号楼，轻声说：“等安顿下来，我再给你们腌一坛脆萝卜。”';
    } else if (nb.status === 'eliminated' && !NEIGHBOR_TRUTHS[nb.truthId].isInfected) {
      title = '黑暗结局 · 活着走出门的人';
      epilogue =
        '第 9 天破晓，搜救队把你们接上了装甲车。你们活下来了。\n' +
        '可每当夜里有人轻敲车厢门，你都会浑身僵硬地屏住呼吸——因为你永远记得，在北侧隔间里，你们曾亲手杀死过一个只是发了高烧的邻居。';
    }

    this._endGame('survived', title, epilogue);
  }

  _endGame(endingId, title, epilogue) {
    const s = this.state;
    s.ended = true;
    s.paused = true;
    const truth = NEIGHBOR_TRUTHS[s.neighbor.truthId];
    try {
      localStorage.removeItem(SAVE_KEY);
    } catch {
      // ignore
    }
    this.onChange();
    if (this.listeners.ending) {
      this.listeners.ending({
        endingId,
        title,
        epilogue,
        truthTitle: truth.truthTitle,
        truthReveal: truth.truthReveal,
        stats: {
          days: s.day,
          knocksHidden: s.stats.knocksHidden,
          peakNoise: Math.round(s.stats.peakNoise),
          neighborOutcome: s.stats.neighborOutcome
        }
      });
    }
  }
}
