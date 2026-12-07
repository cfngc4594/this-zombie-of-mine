// Narrative Data, 3-Phase Emotional Arc, Shelter Stations, Knock Encounters & Neighbor Paranoia System

export const PERIODS = [
  { id: 'morning', label: '清晨', clock: '08:00', isDark: false },
  { id: 'afternoon', label: '午后', clock: '14:30', isDark: false },
  { id: 'dusk', label: '黄昏', clock: '19:15', isDark: true },
  { id: 'night', label: '深夜', clock: '23:40', isDark: true }
];

export const PHASES = {
  pre: {
    id: 'pre',
    dayLabel: '第 1 天',
    title: '最后的晴日',
    text: '午后的太阳还暖，窗台的绿萝刚抽新芽。',
    noiseMultiplier: 0.4,
    noiseDecayRate: 9.5,
    ambientThreat: 0
  },
  mid: {
    id: 'mid',
    dayLabel: '第 3 天',
    title: '失序之夜',
    text: '凌晨两点，暴雨与警笛撕裂了安宁里。',
    noiseMultiplier: 1.0,
    noiseDecayRate: 6.2,
    ambientThreat: 2
  },
  post: {
    id: 'post',
    dayLabel: '第 6 天',
    title: '死寂余烬',
    text: '警笛停了。停电，断水，楼里彻底安静下来。',
    noiseMultiplier: 1.35,
    noiseDecayRate: 4.1,
    ambientThreat: 4
  }
};

export const RADIO_BROADCASTS = {
  1: '【FM 94.6 城市之声】午间气温 21°C，微风。市疾控中心提示：城南近期出现数起发热伴躁动症状病例，请市民减少前往医院急诊，居家多通风、勤洗手。',
  2: '【FM 94.6 紧急插播】……滋滋……请安宁区居民立即返回室内并锁闭门窗！不要接近眼神涣散、出现攻击性咬伤行为的异常人员！重复，警方正在封锁跨江大桥……（信号中断）',
  3: '【FM 94.6 应急循环】全市进入一级静默管控。市政供电与供水将出现区域性中断。切勿在夜间开灯或制造剧烈声响，感染体对高频敲击与人声极度敏感！',
  4: '【FM 94.6 疾控断片】……医学鉴别要点……滋……普通创伤败血症也会导致高热、寒战、淤青发黑与谵妄，极易被误判为感染！真正潜伏期变异者的核心特征是：额头滚烫但手腕冰冷、脉搏异常缓慢（低于50次/分）、瞳孔对强光几乎无收缩反应……滋滋……',
  5: '【FM 94.6 杂音】……这里是大桥北侧临时检查站……我们守不住了……不要来北口……把门反锁，关掉灯，屏住呼吸……它们听得见呼吸声……',
  6: '【FM 94.6 死寂电流】只有单调的白色噪点。偶尔在电流深处，似乎夹杂着某个人反复低语：“……开门……是我……”',
  7: '【FM 94.6 加密短波】……听得到吗……西郊军用机场仍在运行……第 9 天破晓将派装甲搜救队沿安宁大道进行最后一次清扫撤离……请活到第 9 天……',
  8: '【FM 94.6 断续信标】滴——滴——滴——距离安宁大道撤离窗口还有 24 小时。今晚楼道活动异常频繁，务必保持绝对静默。',
  9: '【FM 94.6 撤离通告】装甲车队已进入安宁里外围！所有幸存者请在黎明前做好准备，听见三声长鸣汽笛后立即下楼汇合！'
};

export const INITIAL_SURVIVORS = [
  {
    id: 'chen',
    name: '陈屿',
    role: '建筑制图员',
    trait: '擅长加固门窗与夜间潜行，脚步更轻，但容易将压力压抑成偏执猜忌。',
    hp: 95,
    hunger: 88,
    stamina: 92,
    sanity: 88,
    floor: 1,
    x: 0.42,
    targetFloor: 1,
    targetX: 0.42,
    task: null,
    alive: true,
    accentColor: '#c9a678'
  },
  {
    id: 'su',
    name: '苏晚',
    role: '儿科护士',
    trait: '擅长照料伤员与医学查验（检查老周时能获得更准确可靠的体征判断），共情心强。',
    hp: 92,
    hunger: 90,
    stamina: 88,
    sanity: 90,
    floor: 1,
    x: 0.62,
    targetFloor: 1,
    targetX: 0.62,
    task: null,
    alive: true,
    accentColor: '#a6b8c4'
  }
];

export const STATIONS = [
  {
    id: 'door',
    name: '防盗门',
    floor: 0,
    rx: 0.09,
    ix: 0.184,
    iy: 0.790,
    icon: 'door',
    actions: [
      { id: 'barricade', label: '钉木板加固', cost: { wood: 1, parts: 1 }, noise: 38, duration: 4.5, sfx: 'hammer' },
      { id: 'seal_door', label: '胶带塞门缝', cost: { parts: 1 }, noise: 9, duration: 3.5, sfx: 'creak' },
      { id: 'listen_door', label: '贴门听动静', cost: {}, noise: 4, duration: 2.5, sfx: 'creak' }
    ]
  },
  {
    id: 'switch',
    name: '电闸',
    floor: 0,
    rx: 0.27,
    ix: 0.323,
    iy: 0.728,
    icon: 'switch',
    actions: [
      { id: 'toggle_lights', label: '开关室内灯', cost: {}, noise: 3, duration: 1.0, sfx: 'lightSwitch' }
    ]
  },
  {
    id: 'storage',
    name: '杂物柜',
    floor: 0,
    rx: 0.78,
    ix: 0.695,
    iy: 0.822,
    icon: 'storage',
    actions: [
      { id: 'rummage_storage', label: '翻找物资', cost: {}, noise: 17, duration: 4.0, sfx: 'creak' }
    ]
  },
  {
    id: 'stove',
    name: '灶台',
    floor: 1,
    rx: 0.20,
    ix: 0.274,
    iy: 0.562,
    icon: 'stove',
    actions: [
      { id: 'brew_tea', label: '泡茉莉花茶', phaseOnly: ['pre'], cost: { water: 1 }, noise: 8, duration: 3.0, sfx: 'click' },
      { id: 'cook_meal', label: '生火做热饭', cost: { food: 1, water: 1 }, noise: 23, duration: 4.5, sfx: 'click' },
      { id: 'eat_cold', label: '吃冷罐头', cost: { food: 1 }, noise: 6, duration: 2.2, sfx: 'click' }
    ]
  },
  {
    id: 'radio',
    name: '收音机',
    floor: 1,
    rx: 0.54,
    ix: 0.508,
    iy: 0.535,
    icon: 'radio',
    actions: [
      { id: 'listen_radio', label: '听广播', cost: {}, noise: 14, duration: 3.0, sfx: 'radio' }
    ]
  },
  {
    id: 'workbench',
    name: '工作台',
    floor: 1,
    rx: 0.72,
    ix: 0.640,
    iy: 0.538,
    icon: 'workbench',
    actions: [
      { id: 'craft_meds', label: '做绷带', cost: { parts: 1, water: 1 }, noise: 12, duration: 3.5, sfx: 'creak' },
      { id: 'chop_furniture', label: '劈柜子取木板', cost: {}, noise: 46, duration: 4.2, sfx: 'hammer' },
      { id: 'craft_decoy', label: '做诱饵罐引怪', cost: { parts: 1, wood: 1 }, noise: 15, duration: 3.8, sfx: 'click' }
    ]
  },
  {
    id: 'window',
    name: '临街窗',
    floor: 1,
    rx: 0.90,
    ix: 0.790,
    iy: 0.525,
    icon: 'window',
    actions: [
      { id: 'water_plant', label: '给绿萝浇水', phaseOnly: ['pre'], cost: {}, noise: 3, duration: 2.5, sfx: 'click' },
      { id: 'board_window', label: '钉木板封窗', cost: { wood: 1 }, noise: 36, duration: 4.0, sfx: 'hammer' },
      { id: 'peek_window', label: '掀帘看街上', cost: {}, noise: 3, duration: 2.2, sfx: 'creak' }
    ]
  },
  {
    id: 'bed',
    name: '床',
    floor: 2,
    rx: 0.20,
    ix: 0.272,
    iy: 0.312,
    icon: 'bed',
    actions: [
      { id: 'rest', label: '躺一会儿', cost: {}, noise: 2, duration: 4.2, sfx: 'click' },
      { id: 'heal_self', label: '包扎伤口', cost: { meds: 1 }, noise: 5, duration: 3.0, sfx: 'click' }
    ]
  },
  {
    id: 'neighbor_cot',
    name: '北侧隔间',
    floor: 2,
    rx: 0.50,
    ix: 0.486,
    iy: 0.312,
    icon: 'neighbor_cot',
    actions: [
      { id: 'inspect_neighbor', label: '看老周', requiresNeighbor: true, cost: {}, noise: 4, duration: 1.0, sfx: 'creak' },
      { id: 'search_loft_meds', label: '翻旧药箱', forbidsNeighbor: true, cost: {}, noise: 11, duration: 3.2, sfx: 'creak' }
    ]
  },
  {
    id: 'rain_collector',
    name: '集水桶',
    floor: 2,
    rx: 0.87,
    ix: 0.748,
    iy: 0.312,
    icon: 'rain_collector',
    actions: [
      { id: 'collect_water', label: '收雨水', cost: {}, noise: 10, duration: 3.5, sfx: 'click' },
      { id: 'watch_skyline', label: '望窗外', cost: {}, noise: 2, duration: 2.6, sfx: 'click' }
    ]
  }
];

// Door Knock Encounters across all 3 phases
export const KNOCK_EVENTS = {
  pre_zhou_radish: {
    id: 'pre_zhou_radish',
    phase: 'pre',
    title: '轻快熟悉的敲门声',
    tag: '邻里拜访',
    knockStyle: 'warm',
    peepholeType: 'warm_zhou',
    peepholeText: '楼道暖黄的声控灯亮着。201 室的老周穿着洗得发白的灰毛衣，手里端着一小瓷碗脆萝卜，笑得眼角全是褶子。',
    initialLines: [
      { kind: 'sound', text: '“咚、咚、咚——”三声很有礼貌的轻敲。' },
      { kind: 'outside', text: '“小陈、小苏，是我，201 老周！刚腌好一坛糖醋白萝卜，脆得很，给你们端一碗尝尝！”' }
    ],
    talkResponse: '“哎呀不用客气！我女儿下个月放假回来最爱吃这个。对了，你们听新闻说城南流感没？菜市场今天连蒜都涨价了，哈哈。”',
    canHoldBreath: true,
    initialSuspicion: 42,
    suspicionDecay: 14,
    threatLevel: 'friendly',
    openOutcome: {
      log: '你拉开门，暖黄的楼道灯光淌进玄关。老周笑眯眯地把一碗糖醋萝卜塞进你手里，还顺口叮嘱晚上降温记得关窗。那时谁也没想过，两天后会以那样的方式再见。',
      tone: 'warm',
      effects: { food: 1, sanityAll: 12, markZhouKnown: true }
    },
    hideOutcome: {
      log: '你们没有应声。几秒后，老周嘀咕了一句“出门买菜了吧”，轻轻把瓷碗放在门口鞋垫旁，哼着小曲下楼了。',
      tone: 'warm',
      effects: { food: 1, markZhouKnown: true }
    }
  },

  pre_courier: {
    id: 'pre_courier',
    phase: 'pre',
    title: '急促慌乱的拍门声',
    tag: '不安征兆',
    knockStyle: 'urgent',
    peepholeType: 'panicked_courier',
    peepholeText: '快递小哥脸色发白，额头全是冷汗，不停回头张望黑漆漆的楼梯拐角。他袖口似乎蹭到了一抹刺眼的暗红。',
    initialLines: [
      { kind: 'sound', text: '“啪啪啪啪！”拍门声又急又重，几乎带着颤音。' },
      { kind: 'outside', text: '“301！你们网上买的急救箱和胶带我放门口了！快……快拿进去把门反锁！”' }
    ],
    talkResponse: '“别问了！前面十字路口有人发疯扑着咬交警，血喷了一地！我得赶紧回家接我妈——你们千万别出门！”',
    canHoldBreath: true,
    initialSuspicion: 38,
    suspicionDecay: 18,
    threatLevel: 'friendly',
    openOutcome: {
      log: '你刚拉开一条门缝，快递员就把纸箱推了进来，头也不回地冲下楼梯。箱子里有胶带零件和绷带，但楼梯玻璃上留下的半枚血手印，让客厅里的温暖瞬间凉了半截。',
      tone: 'danger',
      effects: { parts: 2, meds: 1, sanityAll: -6, addClue: '爆发前夜：楼下快递员目击路口出现疯狂咬人者，楼梯玻璃出现血迹。' }
    },
    hideOutcome: {
      log: '你屏住呼吸没有开门。门外传来纸箱重重落地的声音和仓皇逃窜的脚步。等彻底安静后，你迅速收回了门口的包裹，却觉得后背发凉。',
      tone: 'eerie',
      effects: { parts: 1, meds: 1, sanityAll: -4, addClue: '爆发前夜：快递员仓皇丢下包裹逃离，外面似乎已开始失控。' }
    }
  },

  mid_zhou_bleeding: {
    id: 'mid_zhou_bleeding',
    phase: 'mid',
    title: '虚弱嘶哑的拍门与求救',
    tag: '关键抉择 · 受伤邻居',
    knockStyle: 'urgent',
    peepholeType: 'bleeding_zhou',
    peepholeText: '声控灯一明一灭。201 老周瘫靠在门框边，左前臂胡乱缠着一块浸透暗红血迹的旧抹布，嘴唇惨白发抖，目光死死盯着猫眼。',
    initialLines: [
      { kind: 'sound', text: '“砰……咚咚……”沉重而不稳的敲门声，伴随急促的喘息。' },
      { kind: 'outside', text: '“小陈！小苏！救救我……是我，201 老周！一楼那疯子撞碎了玻璃门扑过来，我躲的时候胳膊划在碎玻璃上了！楼道里还有东西在爬上来，求你们开开门！”' }
    ],
    talkResponse: '“我发誓不是咬的！真是碎玻璃划的！你们前天还吃过我腌的萝卜……求你了小陈，让我进去止个血，我女儿还在外地呢，我不想死在楼道里……”',
    canHoldBreath: true,
    initialSuspicion: 74,
    suspicionDecay: 10.5,
    threatLevel: 'neighbor_arrival',
    openOutcome: {
      log: '你咬牙拔开插销，把浑身湿冷发抖的老周拖进 301 室，随后死死反锁防盗门。他感激得几乎语无伦次，可当苏晚端来清水时，你们两人的目光都不自觉落在了那块不断渗血的抹布上——那真的是碎玻璃吗？',
      tone: 'neighbor',
      effects: { admitNeighbor: true, noise: 18, sanityAll: -5 }
    },
    hideOutcome: {
      log: '你们捂住嘴，在黑暗里一动不动。门外老周的拍门声越来越微弱：“……小陈？我知道你们在里面……算了，不连累你们……” 几分钟后楼下传来重物拖行和一声戛然而止的闷哼。苏晚死死咬着嘴唇，眼泪无声砸在地板上。',
      tone: 'danger',
      effects: { rejectNeighbor: true, sanityAll: -22, addClue: '你没有给流血的老周开门。那晚之后，楼道里偶尔会响起熟悉的叹息声。' }
    }
  },

  mid_raider: {
    id: 'mid_raider',
    phase: 'mid',
    title: '粗暴的铁器叩门声',
    tag: '危险访客 · 武装掠夺者',
    knockStyle: 'slam',
    peepholeType: 'raider',
    peepholeText: '两个裹着雨衣的壮汉堵在走廊，前面那人手里的钢筋撬棍正一下下敲着你的门框，另一人侧耳紧贴门缝偷听。',
    initialLines: [
      { kind: 'sound', text: '“当！当！当！”金属敲击防盗门的刺耳巨响。' },
      { kind: 'outside', text: '“里面有人吧？别装死，我们刚才在楼下看见这层窗帘动了。物业统一收缴物资，自觉把门打开！”' }
    ],
    talkResponse: '“哈！果然有人！把罐头和药递出来，老子只拿一半，不然我把这破锁撬了，顺便把楼下那些玩意引上来！”',
    canHoldBreath: true,
    initialSuspicion: 78,
    suspicionDecay: 12,
    threatLevel: 'hostile_human',
    openOutcome: {
      log: '门刚打开一条缝，对方就用撬棍别住门框闯了进来！一阵扭打后你们虽拼命将他们赶了出去，但被抢走了食物，门体和陈屿都受了伤。',
      tone: 'danger',
      effects: { food: -2, parts: -1, hpChen: -22, barricade: -20, sanityAll: -12, noise: 35 }
    },
    hideOutcome: {
      log: '你们彻底屏住呼吸藏进阴影。门外两人用力扭了两次把手，又敲了几下玻璃，低声咒骂着“妈的，空房子”转身上了四楼。后背早已被冷汗浸透。',
      tone: 'eerie',
      effects: { sanityAll: 4 }
    },
    failOutcome: {
      log: '一阵突如其来的动静彻底暴露了你们！掠夺者疯狂砸门撬锁，你们死命顶住防盗门才勉强熬到楼下尸吼把他们惊走，门体严重受损！',
      tone: 'danger',
      effects: { barricade: -32, hpChen: -12, sanityAll: -14, noise: 40 }
    }
  },

  mid_walker: {
    id: 'mid_walker',
    phase: 'mid',
    title: '湿黏沉重的抓挠与撞击',
    tag: '感染体逼近',
    knockStyle: 'eerie',
    peepholeType: 'zombie',
    peepholeText: '一张青灰肿胀的脸几乎贴在猫眼玻璃上！浑浊失焦的眼白微微颤动，黑褐色的涎水顺着下巴滴落，指甲正一下下刮擦着铁门漆面。',
    initialLines: [
      { kind: 'sound', text: '“滋啦……滋啦……”指甲缓慢刮过防盗门的声音令人牙酸。' },
      { kind: 'outside', text: '喉咙深处挤出破风箱般的湿重低吼，沉重的肩胛时不时撞在门板上。' }
    ],
    talkResponse: '你的声音像按下了开关！门外瞬间爆发出狂躁的嘶嚎，门板被疯狂捶打得嗡嗡作响！',
    canHoldBreath: true,
    initialSuspicion: 72,
    suspicionDecay: 13.5,
    threatLevel: 'zombie',
    openOutcome: {
      log: '致命的错误！感染体猛扑进玄关，陈屿拼死用门板夹住它才将它推出楼道，但剧烈搏斗让你们伤痕累累、惊魂未定！',
      tone: 'danger',
      effects: { hpChen: -30, hpSu: -14, barricade: -22, sanityAll: -18, noise: 45 }
    },
    hideOutcome: {
      log: '在死一般的寂静里，你听见门外那东西凑在门缝边反复嗅闻了足足半分钟，最终被楼下的一声雷鸣引走，拖着蹒跚的脚步离开了三楼。',
      tone: 'eerie',
      effects: { sanityAll: 2, threatDelta: -1 }
    },
    failOutcome: {
      log: '暴露的声响激怒了门外的感染体！它疯狂用头颅和拳头撞击铁门，整扇门都在剧烈震颤，直到防盗门被撞裂一道缝隙才被别的动静引开！',
      tone: 'danger',
      effects: { barricade: -35, sanityAll: -15, noise: 42 }
    }
  },

  mid_mother: {
    id: 'mid_mother',
    phase: 'mid',
    title: '压抑哭泣的颤抖敲门',
    tag: '求助者',
    knockStyle: 'warm',
    peepholeType: 'mother',
    peepholeText: '一名单薄的年轻母亲怀里紧裹着发抖的孩子，没有携带武器。她眼神清澈却充满绝望，在寒冷的楼道里哈出明显的白雾。',
    initialLines: [
      { kind: 'sound', text: '“咚、咚……”很轻、生怕惊动整栋楼的小心叩门。' },
      { kind: 'outside', text: '“对不起打扰你们……我孩子昨晚淋雨发高烧了，我不用进屋，只要一点点绷带或退烧药，我可以用我在药房抄的笔记换……”' }
    ],
    talkResponse: '“谢谢你们愿意回我一句话……我真的没有被咬，孩子只是风寒，我把药房医生的手记从门缝塞进去，求你们救救孩子……”',
    canHoldBreath: true,
    initialSuspicion: 55,
    suspicionDecay: 15,
    threatLevel: 'friendly',
    openOutcome: {
      log: '你从门缝递出一份药物（若无药则递出半瓶饮水）。母亲泪流满面地鞠了一躬，塞给你一张泛黄的急诊鉴别便签后迅速隐入楼道。苏晚长长舒了一口气，觉得屋里似乎没那么冷了。',
      tone: 'warm',
      effects: {
        shareAid: true,
        sanityAll: 14,
        addClue: '急诊医生手记：真正潜伏变异者在临近发作时，手腕体温会反常冰凉且脉搏低于 50，切勿单凭发烧发黑就错杀败血症伤员。'
      }
    },
    hideOutcome: {
      log: '你们选择屏息保持沉默。门外的啜泣持续了一分钟，随后慢慢消失在漆黑的楼梯间。苏晚盯着紧闭的防盗门，久久没有说话。',
      tone: 'eerie',
      effects: { sanityAll: -10 }
    }
  },

  post_mimic: {
    id: 'post_mimic',
    phase: 'post',
    title: '极其怪异的匀速敲门',
    tag: '极度异常 · 拟声异变体',
    knockStyle: 'eerie',
    peepholeType: 'mimic',
    peepholeText: '惨白冰冷的走廊里，一个瘦长的人影僵直地贴在门前，脖颈以绝非活人的角度歪折了四十五度。零下几度的楼道里，它嘴边没有一丝白气。',
    initialLines: [
      { kind: 'sound', text: '“咚……咚……咚……”间隔精确得像秒表，毫无急迫感。' },
      { kind: 'outside', text: '门外传来一个干涩、像坏掉录音机一样重复拼凑的男声：“……老……周……在吗……开……门……热……茶……”' }
    ],
    talkResponse: '门外的声音骤然停了。三秒死寂后，它用和你刚才一模一样的语调重复了你的最后一个字，随后整个身体猛烈砸向门板！',
    canHoldBreath: true,
    initialSuspicion: 84,
    suspicionDecay: 10.5,
    threatLevel: 'mimic',
    openOutcome: {
      log: '噩梦成真！歪折的头颅瞬间挤进门缝，冰冷死灰的手死死扣住门框！陈屿抄起扳手砸断它的指骨才合上门锁，整间屋子都弥漫着令人作呕的甜腥味。',
      tone: 'danger',
      effects: { hpChen: -32, hpSu: -18, barricade: -28, sanityAll: -26, noise: 48 }
    },
    hideOutcome: {
      log: '你的肺几乎要炸开，心跳震得耳膜发痛。门外那个“东西”又用空洞的声音喊了一句“……开……门……”，紧接着发出关节错位的咔哒声，慢慢倒退着消失在楼道阴影里。',
      tone: 'eerie',
      effects: { sanityAll: -4, addClue: '爆发后异象：出现了会生硬模仿人类只言片语的异变体，绝不可仅凭门外人声就轻易开门。' }
    },
    failOutcome: {
      log: '你失控的喘息惊动了它！拟声异变体发出一阵扭曲的笑声般嘶鸣，疯狂撞击门板，连隔壁隔间里的空气仿佛都凝固了！',
      tone: 'danger',
      effects: { barricade: -38, sanityAll: -22, noise: 46 }
    }
  },

  post_trader: {
    id: 'post_trader',
    phase: 'post',
    title: '克制而规律的暗号敲击',
    tag: '废墟行商',
    knockStyle: 'warm',
    peepholeType: 'trader',
    peepholeText: '戴着防毒半面罩的瘦高行商站在三步之外，刻意举起双手，掌心托着一盒未开封的抗生素对着猫眼晃了晃，呼出清晰的白色雾气。',
    initialLines: [
      { kind: 'sound', text: '“咚咚—咚。”短促克制的三下敲门，随后立刻退后两步。' },
      { kind: 'outside', text: '“别紧张，我不进门。安宁里还喘气的没几户了。我有强效抗生素和罐头，只换木板或零件——要换就开一条链条缝。”' }
    ],
    talkResponse: '“聪明，谨慎才能活到第九天。2 块木板或零件换 1 盒抗生素加 1 份罐头，货从门缝递，两清。”',
    canHoldBreath: true,
    initialSuspicion: 45,
    suspicionDecay: 16,
    threatLevel: 'friendly',
    openOutcome: {
      log: '你挂上防盗链完成交易。行商压低声音丢下一句“西郊机场的装甲车第九天拂晓会沿主路清扫，撑住”，便像影子一样融进了寒雾。',
      tone: 'warm',
      effects: { tradeOffer: true, sanityAll: 8 }
    },
    hideOutcome: {
      log: '你不敢冒险，屏息等在黑暗中。行商等了片刻，轻叹一声把药品收回背包，悄无声息地离开了。',
      tone: 'eerie',
      effects: {}
    }
  },

  post_stalker: {
    id: 'post_stalker',
    phase: 'post',
    title: '多只手同时按在门板上',
    tag: '尸群围门',
    knockStyle: 'slam',
    peepholeType: 'swarm',
    peepholeText: '猫眼的光线被完全遮挡——至少三张青白腐烂的面孔挤在门外，乱糟糟的手掌胡乱拍打着门面，顺着门缝发出贪婪的抽吸声。',
    initialLines: [
      { kind: 'sound', text: '“咚！咚！滋啦——砰！”杂乱而沉重的拍击几乎震落门框灰尘。' },
      { kind: 'outside', text: '数道重叠的喉音在门外低回。只要屋里发出一丝声响，它们就会彻底发狂。' }
    ],
    talkResponse: '任何声音都是自杀！门外的尸群瞬间沸腾，拼死冲撞防盗门！',
    canHoldBreath: true,
    initialSuspicion: 88,
    suspicionDecay: 9.5,
    threatLevel: 'zombie',
    openOutcome: {
      log: '绝望的崩坏！尸群挤开防盗门，你们拼死抵挡才勉强重新合上门栓，代价惨重无比！',
      tone: 'danger',
      effects: { hpChen: -38, hpSu: -26, barricade: -42, sanityAll: -25, noise: 55 }
    },
    hideOutcome: {
      log: '你们如石雕般僵在漆黑玄关，连指尖都在发麻。不知过了多久，远处传来铁皮滚落街面的回响，门外窒息的抓挠声才终于渐渐散去。',
      tone: 'eerie',
      effects: { sanityAll: 6, threatDelta: -2 }
    },
    failOutcome: {
      log: '窒息的呛咳彻底引爆了门外尸群！它们像浪潮般撞击防盗门，木屑纷飞，门栓几近崩裂！',
      tone: 'danger',
      effects: { barricade: -46, hpChen: -14, sanityAll: -20, noise: 50 }
    }
  }
};

export const NEIGHBOR_TRUTHS = {
  sepsis_innocent: {
    id: 'sepsis_innocent',
    isInfected: false,
    truthTitle: '真相：碎玻璃割伤引发的急性败血症',
    truthReveal:
      '老周没有撒谎。那天在楼道里，他确实摔在了碎玻璃上。\n' +
      '细菌感染引发的高烧、寒战与淤紫，几乎和早期变异一模一样。真正让人发疯的，是关上门之后不断放大的猜忌。',
    woundClueNormal: '纱布下是一道细长撕裂口，边缘发紫化脓。像玻璃划的……可这黑紫色看着实在发毛。',
    woundClueNurse: '苏晚仔细看过创面：斜切直线，没有齿痕，是化脓性细菌感染，不是咬伤。',
    pupilClueNormal: '手电一照，他疼得眯眼躲开，眼白全是红血丝。',
    pupilClueNurse: '苏晚试了光反射：双侧瞳孔收缩很快，充血只是高烧烧的，神经没坏。',
    tempClueNormal: '额头滚烫，手腕也发烫，脉搏跳得又快又乱。',
    tempClueNurse: '苏晚摸了腕脉：高热 39.6°C，四肢发烫，脉搏 118 次/分——是败血症，不是低温慢脉的变异。',
    nightClue: '凌晨门缝里，他蜷在毯子里发抖，借着窗光摩挲着女儿的照片，小声念叨：“丫头，爸撑得住……”',
    questionLowParanoia: '“烧得迷糊了，吵着你们了吧……真没骗你。哪天我要真不对劲，别心软，直接捆起来。”',
    questionHighParanoia: '“你手里藏着扳手干什么？那是发炎，不是被咬了！别把我赶出去行不行？！”'
  },

  latent_infected: {
    id: 'latent_infected',
    isInfected: true,
    truthTitle: '真相：左肩隐性咬伤 · 缓慢变异中',
    truthReveal:
      '前臂确实是碎玻璃划的——但他藏起了左肩毛衣下那圈半月形齿痕。\n' +
      '他太怕孤零零死在漆黑楼道里，只想再听听活人的声音。',
    woundClueNormal: '前臂确实像划伤，可换药时他死死攥着左肩领口不让碰，指缝里飘出一股甜腥铁锈味。',
    woundClueNurse: '苏晚扯开领口一角：锁骨下方藏着一圈青黑的半月形齿痕，不流脓，渗着发冷的黑液。',
    pupilClueNormal: '强光直射眼睛，他慢了半拍才躲开，瞳孔看着有点发木。',
    pupilClueNurse: '苏晚拿手电照了两次：瞳孔对强光几乎不收缩，聚焦迟钝。脑干已经出问题了。',
    tempClueNormal: '怪事——额头烫得像炭火，摸他手腕却像摸一块冰凉的冷肉。',
    tempClueNurse: '苏晚按住他手腕脸色一下白了：额头滚烫，四肢却冰凉发僵，脉搏慢得吓人，不到 42 次/分。',
    nightClue: '凌晨三点，行军床是空的。他背对着门笔直站在墙角，指甲一下下刮着墙皮，忽然僵硬地转过半张脸。',
    questionLowParanoia: '他攥紧领口避开目光：“就是有点冷……家里还有生肉吗？哎我饿糊涂了……”',
    questionHighParanoia: '他喉咙里挤出一声干笑，声音不像自己：“别拿手电照我……我都听见你们商量怎么处理我了。”'
  },

  trauma_unstable: {
    id: 'trauma_unstable',
    isInfected: false,
    truthTitle: '真相：未感染 · 极度惊恐与被害妄想',
    truthReveal:
      '老周没有被咬，伤口早就开始结痂了。真正压垮他的，是亲眼看见二楼惨剧后的创伤，以及屋里彼此提防的沉默。',
    woundClueNormal: '普通的玻璃割伤，已经开始结痂，纱布缠得歪歪扭扭——像他自己反复拆开看过很多遍。',
    woundClueNurse: '苏晚看过创面：浅表干净，愈合正常，没有咬伤也没有败血感染，纯粹是吓坏了。',
    pupilClueNormal: '灯刚一亮，他像受惊的野兽缩到床角，瞳孔猛地缩成针尖。',
    pupilClueNurse: '苏晚看了眼神：对光收缩极快，典型的急性惊恐应激，没有任何变异迹象。',
    tempClueNormal: '额头直冒冷汗，体温其实不高，心跳快得发慌。',
    tempClueNurse: '苏晚量过脉搏：37.3°C 正常体温，心率 110 只是惊恐发作。',
    nightClue: '他没睡，抱膝坐在床头死死盯着门锁，手里紧攥着一把不知从哪摸来的铁勺。',
    questionLowParanoia: '“你们锁我门干什么？……哦没锁啊。刚才窗外好像有人在喊我女儿。”',
    questionHighParanoia: '“别装了！你们在客厅嘀嘀咕咕，是不是打算趁我睡着动手？！离我远点！”'
  }
};

// Sanity-corrupted unreliable horror riders appended when investigator sanity is very low
export const UNRELIABLE_HALLUCINATIONS = [
  '……等等，刚才那一瞬间，他的影子是不是朝相反的方向歪了一下？',
  '你总觉得他眼角余光一直在盯着你的脖颈——可再看过去，他又只是低着头。',
  '耳边忽然嗡鸣作响，你分不清是他在喘息，还是门外有什么东西贴在墙上呼吸。',
  '手电筒的光线晃了一下，那一秒他的嘴角像是扯到了耳根，眨眼后却又恢复如常。'
];

// Night Scavenging Locations
export const SCAVENGE_LOCATIONS = [
  {
    id: 'mart',
    name: '楼下「晨光便利店」',
    riskLabel: '中等风险 · 满地碎玻璃',
    desc: '卷帘门半塌，货架倾倒。最容易找到罐头和矿泉水，但踩碎玻璃的噪音极易引来街角徘徊者。',
    lootPool: { food: [1, 3], water: [1, 2], parts: [0, 1] },
    danger: 0.35,
    storySteps: [
      {
        text: '你贴着墙根钻进半开的卷帘门。月光照亮满地碎玻璃，收银台后方传来一阵缓慢拖沓的脚步声。',
        choices: [
          {
            label: '踮脚绕去深处仓库（安静，搜索仔细）',
            noiseRisk: 0.15,
            bonus: { food: 2, water: 1 },
            sanity: -4,
            result: '你屏住呼吸贴着货架移动，在储物箱底摸到两盒完整罐头和一瓶矿泉水，有惊无险地撤回。'
          },
          {
            label: '快速扫空近处货架立刻撤离（较响，更快）',
            noiseRisk: 0.45,
            bonus: { food: 1, water: 2, parts: 1 },
            sanity: -2,
            result: '货架铁盒哗啦一声滑落，黑暗深处猛地响起嘶吼！你抓起背包头也不回地冲回了 4 号楼。'
          }
        ]
      }
    ]
  },
  {
    id: 'clinic',
    name: '安宁社区诊所',
    riskLabel: '高风险 · 珍贵药品',
    desc: '消毒水混着血腥味弥漫在漆黑走廊。这里藏着能救命的抗生素与绷带，但候诊室深处似乎关着什么。',
    lootPool: { meds: [1, 2], antibiotics: [1, 1], water: [0, 1] },
    danger: 0.55,
    storySteps: [
      {
        text: '药房的玻璃窗碎了一半。里间诊疗室的磨砂玻璃后，隐约映出一个不停用额头轻轻撞击门板的黑影。',
        choices: [
          {
            label: '只撬外间药柜拿抗生素（克制贪心）',
            noiseRisk: 0.25,
            bonus: { antibiotics: 1, meds: 1 },
            sanity: -6,
            result: '你用布包住撬头轻轻别开药柜，摸出一盒强效抗生素和绷带。里间的撞击声突然停了一秒，你立刻翻窗撤离。'
          },
          {
            label: '冒险搜刮手术台急救箱（高收益高危）',
            noiseRisk: 0.62,
            bonus: { antibiotics: 1, meds: 2, parts: 1 },
            sanity: -10,
            result: '金属托盘坠地发出刺耳回响，磨砂门瞬间被撞开！你拼死反手甩上门栓才带着整箱药品逃生。'
          }
        ]
      }
    ]
  },
  {
    id: 'hardware',
    name: '老刘五金杂货铺',
    riskLabel: '中低风险 · 建材零件',
    desc: '加固防盗门与封窗的木板、铁钉和胶带都在这里，但厚重卷帘门拉动时会发出刺耳摩擦声。',
    lootPool: { wood: [2, 3], parts: [1, 3] },
    danger: 0.3,
    storySteps: [
      {
        text: '五金店后巷冷清得发瘆。通风窗刚好能钻进一个人，里面堆满松木板与铁钉盒。',
        choices: [
          {
            label: '挑轻便建材分批递出（极静）',
            noiseRisk: 0.15,
            bonus: { wood: 2, parts: 2 },
            sanity: -3,
            result: '你把钉盒裹在衣服里避免作响，悄悄运走了足够加固大门的木板与零件。'
          },
          {
            label: '多扛几块厚木板（较重易磕碰）',
            noiseRisk: 0.48,
            bonus: { wood: 4, parts: 2 },
            sanity: -5,
            result: '木板磕碰墙面引来了巷口的黑影，你咬紧牙关狂奔回楼道，肩膀磨得生疼，但满载而归。'
          }
        ]
      }
    ]
  },
  {
    id: 'apt402',
    name: '402 寂静住户',
    riskLabel: '未知心理冲击 · 家庭遗物',
    desc: '就在你们楼上。门虚掩着，屋里毫无动静，餐桌上还摆着三天前没吃完的晚饭。',
    lootPool: { food: [1, 2], meds: [0, 1], water: [1, 2] },
    danger: 0.4,
    storySteps: [
      {
        text: '客厅墙上贴着孩子的画。卧室门反锁着，门缝底下塞出一张染血的字条：“我被咬了，请别开门，客厅柜子里的吃的都拿走吧，愿你们活下去。”',
        choices: [
          {
            label: '默哀片刻，只取走客厅留下的补给',
            noiseRisk: 0.1,
            bonus: { food: 2, water: 1, meds: 1 },
            sanity: -9,
            result: '你轻轻合上 402 的房门。手里沉甸甸的罐头让你活了下去，可卧室里那句遗言沉甸甸地压在胸口。'
          },
          {
            label: '翻找所有抽屉（搜刮彻底但内心煎熬）',
            noiseRisk: 0.32,
            bonus: { food: 2, water: 2, parts: 2, meds: 1 },
            sanity: -16,
            result: '翻动抽屉时卧室门内突然传来一声低沉抓挠。你抓起东西仓皇退回楼道，耳边久久回响着那声抓门声。'
          }
        ]
      }
    ]
  }
];
