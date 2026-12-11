// Clinical reference data for CRRT fluids, anticoagulation protocols, and troubleshooting

export const CITRATE_05_PRODUCT = {
  name: '枸橼酸钠血滤置换液（0.5% / 18 mmol/L）',
  manufacturer: '成都青山利康药业股份有限公司',
  approvalNo: '国药准字 H20253505',
  insurance: '国家医保乙类（国谈目录）',
  bagVolumeMl: 5000,
  pricePerBag: 107.88,
  ingredientsPer5000mL: [
    { name: '氯化钠 (NaCl)', amount: '25.15 g', conc: 'Na⁺ 86.1 / Cl⁻ 86.1 mmol/L' },
    { name: '枸橼酸钠 (C₆H₅Na₃O₇·2H₂O)', amount: '26.45 g', conc: 'Citrate³⁻ 18.0 / Na⁺ 54.0 mmol/L' },
    { name: '总离子浓度', amount: '等渗无钙配方', conc: 'Na⁺ 140 · Cl⁻ 86 · Citrate 18 mmol/L' },
    { name: '不含成分（需监测补充）', amount: '0', conc: '无 Ca²⁺ · 无 Mg²⁺ · 无 K⁺ · 无葡萄糖' }
  ],
  highlights: [
    '我国首个获批 CRRT 适应症的枸橼酸钠成品置换液（抗凝 + 置换液二合一），告别超说明书使用 4% 采血用枸橼酸钠。',
    '适用人群覆盖成人及各年龄段儿童患者（需匹配儿童体重管路与设备）。',
    '滤器寿命显著延长（可达 79.8h，为肝素抗凝的 2 倍、4% 枸橼酸钠的 1.3 倍）。',
    '等渗钠浓度（140 mmol/L），相比高渗 4% 枸橼酸钠（Na⁺ 408 mmol/L），高钠血症风险降至 0.8%，酸碱更稳定。',
    '5000mL 大袋直接作前稀释液泵入，无需额外设置抗凝泵，减少换袋频次与院感风险。',
    '速记口诀：前稀释流速 (mL/h) = 10 × 血流速 (mL/min) → 滤器前枸橼酸精准达到 3.0 mmol/L 血流量！'
  ],
  contraindications: [
    '重度肝功能损害（枸橼酸主要在肝脏、骨骼肌和肾皮质三羧酸循环代谢）。',
    '休克伴严重低灌注 / 肌肉血流灌注不足或显著高乳酸血症（氧代谢障碍）。',
    '出现严重代谢性酸中毒、顽固低游离钙或 总钙/游离钙 ≥ 2.5 时立即停用（完全代谢时间约 30 分钟，停药后可迅速缓解）。'
  ]
};

export const BASE_FLUID_4000 = {
  name: '血液滤过置换基础液（常规 A 液，4000mL）',
  bagVolumeMl: 4000,
  raw: {
    na: 113,
    cl: 118,
    ca: 1.6,
    mg: 0.797,
    glucose: 10.6,
    k: 0,
    hco3: 0
  },
  // Standard mixture: 4000mL A + 250mL 5% NaHCO3 (148.8 mmol Na+ & HCO3-) = 4250mL
  with250NaHco3: {
    volumeMl: 4250,
    na: 141.4,
    cl: 111.1,
    ca: 1.51,
    mg: 0.75,
    glucose: 10.0,
    k: 0,
    hco3: 35.0
  }
};

export const CALCIUM_AGENTS = {
  ca_gluc_10: {
    id: 'ca_gluc_10',
    name: '10% 葡萄糖酸钙',
    concMmolPerMl: 0.225,
    spec: '10mL/支（含元素钙 2.25 mmol）',
    route: '中心静脉单独通路持续泵入（外周静脉渗漏风险较低，但仍推荐中心静脉）'
  },
  cacl2_3: {
    id: 'cacl2_3',
    name: '3% 氯化钙',
    concMmolPerMl: 0.204,
    spec: '含元素钙 0.204 mmol/mL（直接提供游离钙，不依赖肝脏代谢）',
    route: '必须经中心静脉单独通路持续泵入（严禁外周静脉，渗漏易致组织坏死）'
  },
  cacl2_5: {
    id: 'cacl2_5',
    name: '5% 氯化钙',
    concMmolPerMl: 0.34,
    spec: '含元素钙 0.34 mmol/mL',
    route: '必须经中心静脉单独通路泵入（严禁外周静脉，渗漏易致组织坏死）'
  },
  cacl2_10: {
    id: 'cacl2_10',
    name: '10% 氯化钙',
    concMmolPerMl: 0.68,
    spec: '10mL/支（含元素钙 6.8 mmol）',
    route: '必须经中心静脉单独通路泵入，浓度高，注意微量泵精准控制'
  }
};

export const KCL_AGENTS = {
  kcl_10: {
    id: 'kcl_10',
    name: '10% 氯化钾',
    concMmolPerMl: 1.341,
    spec: '10mL/支 = 13.4 mmol K⁺'
  },
  kcl_15: {
    id: 'kcl_15',
    name: '15% 氯化钾',
    concMmolPerMl: 2.012,
    spec: '10mL/支 = 20.1 mmol K⁺（高浓度钾制剂，加液后务必摇匀）'
  }
};

export const ANTICOAG_PROTOCOLS = [
  {
    id: 'citrate05',
    shortName: '0.5% 枸橼酸置换液',
    tag: '首选推荐 · 院内新液',
    badgeClass: 'badge-primary',
    summary: '5000mL 成品等渗枸橼酸钠血滤置换液（18 mmol/L）直接作前稀释液，兼具抗凝与置换液功能；后稀释/透析配用常规 4000mL 基础液。',
    indications: 'KDIGO 及中华医学会 ICU 指南首选抗凝方案；尤其适用于高出血风险、术后、外伤、血小板减少及各年龄段儿童患者。',
    contraindications: '重度肝衰竭、顽固休克伴严重组织低灌注/高乳酸（> 4–6 mmol/L 需高度警惕蓄积）。',
    target: '滤后游离钙 0.25–0.35 mmol/L（说明书允许 0.2–0.4）；体内游离钙 1.0–1.2 mmol/L；总钙/游离钙 < 2.5。',
    monitoring: '初始 1–2h 测滤后及体内 iCa²⁺；稳定后可减少滤后钙频次（每 6–8h 监测体内 iCa²⁺、电解质、血气及每日 tCa/iCa、血镁、血磷）。',
    pearls: [
      '前稀释流速 (mL/h) ≈ 10 × 血流速 (mL/min) 即达 3.0 mmol/L 标准枸橼酸浓度（如 Qb 130 → 前稀释 1300 mL/h）。',
      '本液不含 K⁺、Mg²⁺、Ca²⁺、葡萄糖，后稀释配用常规置换液可部分补充，仍需严密监测血钾、血镁、血糖及血磷。',
      '1 mmol 枸橼酸在体内代谢产生约 3 mmol HCO₃⁻，需相应减少 5% NaHCO₃ 输注速度，预防代谢性碱中毒。'
    ]
  },
  {
    id: 'citrate4',
    shortName: '4% 枸橼酸钠溶液',
    tag: '传统局部枸橼酸',
    badgeClass: 'badge-accent',
    summary: '4% 枸橼酸钠（136 mmol/L, Na⁺ 408 mmol/L, 200mL/袋）经动脉端单独泵入，配合常规置换液/透析液。',
    indications: '无 0.5% 成品枸橼酸置换液时的常规 RCA 方案。',
    contraindications: '同 0.5% 枸橼酸（重度肝衰、严重休克低灌注）；另需警惕高钠血症及容量负荷。',
    target: '滤后游离钙 0.25–0.35 mmol/L；体内游离钙 1.0–1.2 mmol/L；tCa/iCa < 2.5。',
    monitoring: '前 6h 每 2h 测滤后 + 体内血气（2 组），稳定后每 4–6h 复查；每日查血清总钙、血钠、血镁。',
    pearls: [
      '4% 枸橼酸初始泵速 (mL/h) ≈ 1.3–1.5 × 血流速 (mL/min)（如 Qb 150 → 约 200 mL/h，达 3.0 mmol/L）。',
      '4% 枸橼酸含钠高达 408 mmol/L，极易诱发高钠血症和代谢性碱中毒，需降低置换液钠浓度并大幅下调 5% NaHCO₃。',
      '200mL/袋约每 1 小时换袋一次，护理工作量较大，注意无菌操作及计入总入量/前稀释量。'
    ]
  },
  {
    id: 'ufh',
    shortName: '普通肝素 (UFH)',
    tag: '经典全身抗凝',
    badgeClass: 'badge-caution',
    summary: '成本低、易监测、可用鱼精蛋白拮抗，但增加出血风险且存在 HIT 风险。',
    indications: '无活动性出血及高出血风险、存在枸橼酸禁忌（如重度肝衰/严重乳酸性酸中毒）或已因其他适应症（如房颤/VTE/ECMO）需全身抗凝者。',
    contraindications: '活动性出血、近期颅内出血/大手术、肝素诱导血小板减少症（HIT）、严重血小板减少（< 50×10⁹/L）。',
    target: 'APTT 45–60 s（或基础值 1.5–2.0 倍）；或 ACT 160–200 s。',
    monitoring: '启动后 2–4h 测 APTT，调整后 2–4h 复查，稳定后每 6–12h 监测；每日监测血小板计数（警惕 HIT）。',
    pearls: [
      '常规首剂 20–30 IU/kg（出血倾向者可免首剂），维持 5–10 IU/kg/h（常见 300–600 IU/h）经滤器前动脉端持续泵入。',
      '高出血风险者不宜使用普通肝素，首选局部枸橼酸抗凝。'
    ]
  },
  {
    id: 'enoxaparin',
    shortName: '依诺肝素 (Enoxaparin)',
    tag: '低分子肝素',
    badgeClass: 'badge-caution',
    summary: '常用规格 4000 AXaIU (40mg) / 0.4mL，抗 Xa/IIa 比值高、操作简便，但肾衰患者清除减慢易蓄积。',
    indications: '无高出血风险、无 HIT 病史，且不适合局部枸橼酸或不便频繁监测 APTT 的患者。',
    contraindications: '活动性出血、HIT 病史、严重血小板减少（< 50×10⁹/L）、近期颅内出血或大手术。',
    target: '抗 Xa 因子活性 0.25–0.35 IU/mL（常规不测 APTT；多数医院未常规开展抗 Xa 监测，需警惕蓄积出血）。',
    monitoring: '有条件者测抗 Xa 因子活性；严密监测血红蛋白、出血征象、血小板及滤器 TMP。',
    pearls: [
      'CRRT 参考剂量：首剂 0.15 mg/kg（15 AXaIU/kg）静脉推注，维持 0.05 mg/kg/h（5 AXaIU/kg/h）滤器前持续泵入；或间断追加 10–20 mg（1000–2000 AXaIU）q6–8h。',
      '有出血倾向者可免首剂或减量 30–50%；鱼精蛋白仅能部分拮抗（约 60% 抗 Xa 活性）。'
    ]
  },
  {
    id: 'nadroparin',
    shortName: '那屈肝素 (Nadroparin)',
    tag: '低分子肝素',
    badgeClass: 'badge-caution',
    summary: '常用规格 4100 AXaIU / 0.4mL，临床使用广泛，与依诺肝素同属低分子肝素，肾功能不全时存在蓄积风险。',
    indications: '无高出血风险、无 HIT 病史，需便捷全身抗凝的 CRRT 患者。',
    contraindications: '活动性出血、HIT 病史、严重血小板减少。',
    target: '抗 Xa 因子活性 0.25–0.35 IU/mL。',
    monitoring: '有条件者测抗 Xa 因子活性；监测血红蛋白、皮肤黏膜/引流液出血情况及滤器压力。',
    pearls: [
      'CRRT 参考剂量：首剂 15–25 AXaIU/kg 滤器前动脉端推注，维持 5–10 AXaIU/kg/h 持续泵入；或间断追加 10–15 AXaIU/kg q6–8h。',
      '若出现出血倾向或长时程 CRRT 蓄积风险，建议改换 0.5% 枸橼酸钠血滤置换液局部抗凝。'
    ]
  },
  {
    id: 'nafamostat',
    shortName: '甲磺酸萘莫司他 (NM)',
    tag: '高出血+枸橼酸禁忌',
    badgeClass: 'badge-primary',
    summary: '超短半衰期（5–8 分钟）丝氨酸蛋白酶抑制剂，实现类似“局部抗凝”效果，不依赖肝脏代谢。',
    indications: '高出血风险且同时存在枸橼酸禁忌（如重度肝衰竭、严重休克/高乳酸）或 HIT 患者的优选替代方案。',
    contraindications: '对本药过敏；注意警惕高钾血症（抑制肾远曲小管排钾，CRRT 期间可通过无钾置换液控制）。',
    target: '滤器后 ACT 150–180 s 或 APTT 维持基础值 1.5–2.0 倍，同时体内凝血功能基本不受影响。',
    monitoring: '启动后 2–4h 测体内/滤器后 APTT 或 ACT；监测血钾及滤器跨膜压。',
    pearls: [
      '配制：必须用 5% 葡萄糖注射液溶解稀释（不可用生理盐水，易析出沉淀！）。',
      '常规维持剂量：0.1–0.5 mg/kg/h（成人常见 20–40 mg/h）滤器前动脉端持续泵入；预冲管路可用 20 mg 加入 500mL 盐水预冲。',
      '部分高吸附膜（如 AN69ST/oXiris）会吸附萘莫司他，可能需要略微上调维持剂量。'
    ]
  },
  {
    id: 'argatroban',
    shortName: '阿加曲班',
    tag: 'HIT 专用抗凝',
    badgeClass: 'badge-caution',
    summary: '直接凝血酶抑制剂，经肝脏代谢，适用于肝素诱导血小板减少症（HIT）。',
    indications: '确诊或高度怀疑 HIT 的 CRRT 患者。',
    contraindications: '活动性出血；重度肝功能不全需大幅减量（半衰期显著延长）。',
    target: 'APTT 维持基础值 1.5–2.0 倍（45–65 s）。',
    monitoring: '启动或调量后 2h 测 APTT，稳定后每 6–12h 复查。',
    pearls: [
      'ICU 危重患者起始剂量宜低：0.5–1.0 μg/kg/min（伴肝功能不全或 MODS 建议从 0.2–0.5 μg/kg/min 起始），通常无需负荷量。'
    ]
  },
  {
    id: 'none',
    shortName: '无抗凝方案',
    tag: '极高出血/严重凝血障碍',
    badgeClass: 'badge-danger',
    summary: '不使用任何抗凝剂，通过提高血流速、高比例前稀释与低滤过分数延长滤器寿命。',
    indications: '严重活动性出血或严重凝血功能障碍（如 INR > 2.5、APTT > 60s、PLT < 30×10⁹/L）且不适合枸橼酸或萘莫司他时。',
    contraindications: '高凝状态患者极易迅速凝血失血。',
    target: '保持滤过分数 FF < 20%，血流速尽可能 ≥ 180–200 mL/min（成人），减少停泵报警。',
    monitoring: '严密监测跨膜压（TMP）、滤器前压及静脉壶凝血征象。',
    pearls: [
      '采用高比例前稀释（如 100% 前稀释 CVVH 或 CVVHD 纯透析模式），降低滤器内血液浓缩。',
      '确保血管通路极度通畅（避免反复动脉压报警导致血流停滞）。',
      '必要时每 1–2h 生理盐水 100–200 mL 快速冲洗管路观察滤器凝血情况（需计入超滤平衡）。'
    ]
  }
];

export const COMPARISON_ROWS = [
  { item: '治疗方案', a: '0.5% 枸橼酸钠血滤置换液（前稀释）+ 常规置换液（后稀释/透析）', b: '4% 枸橼酸钠溶液（单独泵入）+ 常规置换液' },
  { item: '药品规格', a: '5000 mL/袋（国谈医保乙类）', b: '200 mL/袋（自费/超说明书）' },
  { item: '典型用量示例', a: '前稀释 1300 mL/h + 后稀释 700 mL/h', b: '4% 枸橼酸 200 mL/h + 置换液 2000 mL/h' },
  { item: '换袋频次', a: '枸橼酸液约 3.3–3.8h/袋，常规液约 5.7–8h/袋（操作简便）', b: '4% 枸橼酸约 1h/袋，常规液约 2h/袋（换袋繁琐）' },
  { item: '滤器寿命', a: '可达 79.8h（约为 4% 枸橼酸的 1.3 倍、肝素的 2 倍）', b: '较长，但受换袋停顿及血钙波动影响略短' },
  { item: '高钠/酸碱风险', a: 'Na⁺ 140 mmol/L 等渗，高钠血症风险仅 0.8%', b: 'Na⁺ 408 mmol/L 高渗，高钠与代碱风险较高' },
  { item: '钙离子监测', a: '前期 1–2 次确认滤后钙后，后续可重点监测体内游离钙', b: '前期每 2h 测体内+体外 2 组血气，稳定后每 4–6h' },
  { item: '患者承担费用', a: '医保乙类报销后约 6.9 元/小时（负担显著降低）', b: '4% 枸橼酸自费+额外3L袋耗材，约 31.5 元/小时' },
  { item: '儿童适用性', a: '说明书明确适用于成人及各年龄段儿童', b: '超说明书使用，儿童微量泵与电解质管理复杂' }
];

export const TROUBLESHOOTING_ITEMS = [
  {
    title: '跨膜压（TMP）持续升高（> 200–250 mmHg）',
    meaning: '提示滤器中空纤维半透膜堵孔、蛋白沉积或滤器内凝血。',
    actions: [
      '立即检查滤过分数 FF 是否 > 25%：若过高，调高血流速 Qb、增加前稀释比例或降低后稀释/超滤流速。',
      '检查抗凝是否不足（RCA 查滤后 iCa²⁺ 是否 > 0.4 mmol/L；肝素查 APTT）。',
      'TMP > 300 mmHg 且持续上升时，准备回血下机更换滤器，避免完全凝死失血。'
    ]
  },
  {
    title: '滤器前压（Filter Pressure）升高，静脉压正常',
    meaning: '滤器入口或纤维束内血栓阻塞（滤器压降 = 滤器前压 - 静脉压 > 100–150 mmHg）。',
    actions: [
      '检查滤器前压力与静脉压差值，压差迅速增大提示滤器即将凝血。',
      '核实枸橼酸液袋是否排空、管路夹子是否误夹导致抗凝中断。',
      '及时评估是否需要提前回血换套。'
    ]
  },
  {
    title: '静脉压持续升高',
    meaning: '静脉壶凝血、滤网堵塞或中心静脉导管静脉端贴壁/打折/血栓。',
    actions: [
      '检查静脉壶液面及滤网有无血块、管路有无折曲。',
      '检查导管静脉端是否通畅，必要时生理盐水推注或反接（注意再循环率增加 10–15%）。',
      'RCA 模式下静脉壶是最易凝血部位之一（因后稀释含钙液进入静脉壶），可确认后稀释液流速与液面高度。'
    ]
  },
  {
    title: '动脉压过低（负压过大，< -150 至 -200 mmHg）',
    meaning: '导管动脉端引血不畅（贴壁、体位受压、血容量不足或导管血栓）。',
    actions: [
      '调整患者体位、检查导管有无打折，生理盐水抽吸冲管。',
      '适当下调血流速 Qb（注意：RCA 模式下调低 Qb 时必须同步按比例下调枸橼酸流速，防止枸橼酸过量蓄积！）。',
      '评估患者有效循环血容量是否不足。'
    ]
  }
];
