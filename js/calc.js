// Core clinical calculation engine for CRRT dosing, anticoagulation, fluid compounding & bedside titration
import { CALCIUM_AGENTS, KCL_AGENTS, BASE_FLUID_4000 } from './data.js';

export function round(val, digits = 1) {
  if (!Number.isFinite(val)) return 0;
  const p = 10 ** digits;
  return Math.round(val * p) / p;
}

/**
 * Auto-recommend balanced CRRT flow parameters based on weight, target dose, modality, and anticoagulation
 */
export function recommendPrescription({ weight, hct, targetDose, modality, anticoag, qUf, postHasCalcium }) {
  const w = Math.max(3, Number(weight) || 65);
  const isPeds = w < 35;
  const hctFrac = Math.min(0.65, Math.max(0.15, (Number(hct) || 30) / 100));
  const dose = Math.max(10, Number(targetDose) || 25);
  const uf = Math.max(0, Number(qUf) || 0);

  // Target effective effluent mL/h (add ~10% buffer for pre-dilution if needed)
  let targetEff = Math.round((w * dose) / 50) * 50;
  if (isPeds) targetEff = Math.round((w * dose) / 10) * 10;

  // Recommended blood flow Qb (mL/min)
  let qb;
  if (isPeds) {
    // Pediatric: 3-5 mL/kg/min, min 20 mL/min
    qb = Math.max(20, Math.min(120, Math.round((w * 4) / 5) * 5));
  } else if (anticoag === 'citrate05') {
    // For 0.5% citrate (18 mmol/L): Qpre = 10 * Qb gives 3.0 mmol/L blood.
    // Pick Qb so Qpre is roughly 60-70% of total effluent, clamped to 100-180 mL/min.
    const desiredPre = targetEff * 0.65;
    qb = Math.max(100, Math.min(180, Math.round((desiredPre / 10) / 10) * 10));
  } else if (anticoag === 'citrate4') {
    qb = Math.max(120, Math.min(180, Math.round((w * 2.2) / 10) * 10));
  } else if (anticoag === 'none') {
    qb = 200; // High Qb to prevent clotting
  } else {
    qb = Math.max(150, Math.min(200, Math.round((w * 2.5) / 10) * 10));
  }

  let qPre = 0;
  let qPost = 0;
  let qDial = 0;
  let citrate4Rate = 0;

  if (modality === 'SCUF') {
    qPre = 0;
    qPost = 0;
    qDial = 0;
    if (anticoag === 'citrate4') citrate4Rate = Math.round(qb * 1.32);
    return { qb, qPre, qPost, qDial, citrate4Rate };
  }

  if (anticoag === 'citrate05') {
    // Exact 3.0 mmol/L blood: Qpre = 10 * Qb
    qPre = Math.round((qb * 10) / 50) * 50;
    if (isPeds) qPre = Math.round(qb * 10);

    // Account for pre-dilution factor to achieve target effective dose
    const qp = qb * 60 * (1 - hctFrac);
    const df = qp / (qp + qPre);
    const neededPrescribedEff = Math.ceil((w * dose) / df / 50) * 50;
    const remainder = Math.max(0, neededPrescribedEff - qPre - uf);

    if (modality === 'CVVH') {
      qPost = remainder;
      qDial = 0;
    } else if (modality === 'CVVHDF') {
      qDial = Math.round((remainder * 0.6) / 50) * 50;
      qPost = Math.max(0, remainder - qDial);
    } else if (modality === 'CVVHD') {
      // Even in CVVHD, 0.5% citrate requires pre-dilution pump, plus dialysate
      qDial = remainder;
      qPost = 0;
    }
  } else {
    if (anticoag === 'citrate4') {
      citrate4Rate = Math.round((qb * 60 * 3.0) / 136 / 5) * 5;
    }

    // For non-citrate05 modes
    const neededRaw = Math.max(0, targetEff - uf - citrate4Rate);
    if (modality === 'CVVH') {
      if (anticoag === 'none') {
        // 100% pre-dilution for no-anticoag to protect filter
        qPre = Math.round((neededRaw * 1.15) / 50) * 50;
        qPost = 0;
      } else {
        // 50/50 or 40/60 split
        qPre = Math.round((neededRaw * 0.45) / 50) * 50;
        qPost = Math.max(0, Math.round((neededRaw * 0.6) / 50) * 50);
      }
      qDial = 0;
    } else if (modality === 'CVVHDF') {
      qDial = Math.round((neededRaw * 0.5) / 50) * 50;
      qPre = Math.round((neededRaw * 0.25) / 50) * 50;
      qPost = Math.max(0, neededRaw - qDial - qPre);
    } else if (modality === 'CVVHD') {
      qPre = 0;
      qPost = 0;
      qDial = neededRaw;
    }
  }

  // Ensure FF < 23% if possible by nudging post -> pre in CVVH
  const qp = qb * 60 * (1 - hctFrac);
  const preTot = qPre + citrate4Rate;
  const ff = ((preTot + qPost + uf) / (qp + preTot)) * 100;
  if (ff > 23 && modality === 'CVVH' && qPost > 200 && anticoag !== 'citrate05') {
    const shift = Math.min(qPost, 300);
    qPost -= shift;
    qPre += shift;
  }

  return { qb, qPre, qPost, qDial, citrate4Rate };
}

/**
 * Full prescription calculation
 */
export function calculatePrescription(state) {
  const weight = Math.max(1, Number(state.weight) || 65);
  const hct = Math.min(65, Math.max(10, Number(state.hct) || 30));
  const hctFrac = hct / 100;
  const qb = Math.max(10, Number(state.qb) || 130);
  const qPre = state.modality === 'SCUF' ? 0 : Math.max(0, Number(state.qPre) || 0);
  const qPost = (state.modality === 'SCUF' || state.modality === 'CVVHD') ? 0 : Math.max(0, Number(state.qPost) || 0);
  const qDial = (state.modality === 'CVVH' || state.modality === 'SCUF') ? 0 : Math.max(0, Number(state.qDial) || 0);
  const qUf = Math.max(0, Number(state.qUf) || 0);
  const citrate4Rate = state.anticoag === 'citrate4' ? Math.max(0, Number(state.citrate4Rate) || 0) : 0;

  const isPeds = weight < 35;
  const qp = qb * 60 * (1 - hctFrac); // Plasma flow mL/h
  const totalPre = qPre + citrate4Rate;
  const dilutionFactor = qp / (qp + totalPre);

  const prescribedEffluent = totalPre + qPost + qDial + qUf; // mL/h
  const effectiveEffluent = prescribedEffluent * dilutionFactor; // mL/h

  const prescribedDose = prescribedEffluent / weight; // mL/kg/h
  const effectiveDose = effectiveEffluent / weight; // mL/kg/h

  // Filtration Fraction (%) = (Q_pre_total + Q_post + Q_uf) / (Qp + Q_pre_total) * 100
  const filtrationFraction = ((totalPre + qPost + qUf) / (qp + totalPre)) * 100;

  let ffStatus = 'safe';
  let ffLabel = '安全 (< 20%)';
  if (filtrationFraction >= 25) {
    ffStatus = 'danger';
    ffLabel = '过高 (> 25% 凝血高危)';
  } else if (filtrationFraction >= 20) {
    ffStatus = 'caution';
    ffLabel = '警戒 (20–25%)';
  }

  let doseStatus = 'safe';
  let doseLabel = '达标 (KDIGO 20–25)';
  if (state.modality === 'SCUF') {
    doseStatus = 'info';
    doseLabel = '单纯超滤模式';
  } else if (effectiveDose < 20) {
    doseStatus = 'caution';
    doseLabel = '偏低 (< 20 mL/kg/h)';
  } else if (effectiveDose > 35) {
    doseStatus = 'caution';
    doseLabel = '偏高 (注意营养/药物丢失)';
  }

  // Anticoagulation specific metrics
  const isRca = state.anticoag === 'citrate05' || state.anticoag === 'citrate4';
  let rca = null;
  if (isRca) {
    const citConc = state.anticoag === 'citrate05' ? 18 : 136; // mmol/L
    const citFlowMlH = state.anticoag === 'citrate05' ? qPre : citrate4Rate;
    const citLoadMmolH = (citFlowMlH / 1000) * citConc;
    const citBloodConc = citLoadMmolH / ((qb * 60) / 1000); // mmol/L blood

    // Approximate citrate clearance by filter across effluent
    const sieving = 0.95;
    const clearedFraction = Math.min(0.75, (prescribedEffluent * sieving) / (qp + totalPre));
    const netCitToPatientMmolH = citLoadMmolH * (1 - clearedFraction);
    const estHco3GenMmolH = netCitToPatientMmolH * 3; // 1 citrate -> 3 HCO3-

    // Buffer-balance calculation for 5% NaHCO3 (0.5952 mmol/mL)
    const patientHco3 = Number(state.patientHco3) || 22;
    let targetBufferConc = 28; // mmol/L effluent (replaces ~24 plasma HCO3- + endogenous acid)
    if (patientHco3 < 15) targetBufferConc = 35;
    else if (patientHco3 < 20) targetBufferConc = 32;
    else if (patientHco3 > 30) targetBufferConc = 18;
    else if (patientHco3 > 26) targetBufferConc = 23;

    const totalBufferDemandMmolH = (prescribedEffluent / 1000) * targetBufferConc;
    const netNaHco3NeededMmolH = Math.max(0, totalBufferDemandMmolH - estHco3GenMmolH);
    const rawNaHco3MlH = netNaHco3NeededMmolH / 0.5952;
    const estNaHco3MlH = isPeds ? Math.round(rawNaHco3MlH) : Math.round(rawNaHco3MlH / 5) * 5;
    let naHco3Advice = '';
    if (estNaHco3MlH === 0) {
      naHco3Advice = '枸橼酸代谢产碱已覆盖废液 HCO₃⁻ 丢失，建议暂停 5% NaHCO₃（0 mL/h），密切监测血气防代谢性碱中毒。';
    } else {
      naHco3Advice = `按当前动脉 HCO₃⁻ (${patientHco3} mmol/L) 扣除枸橼酸产碱量后，建议单独泵入 5% NaHCO₃ 约 ${estNaHco3MlH} mL/h，2–4h 按血气滴定。`;
    }

    // Calcium loss & initial supplementation estimate
    // Typical calcium loss in effluent ~ 1.25 mmol/L effluent (depends on iCa & citrate-Ca complexes)
    const estCaLossMmolH = (prescribedEffluent / 1000) * 1.25;
    // Post-dilution / dialysate calcium contribution if using standard 4000mL Ca-containing base fluid (Ca ~ 1.5 mmol/L)
    const convPostDialFlow = qPost + qDial;
    const caFromFluidMmolH = state.postHasCalcium ? (convPostDialFlow / 1000) * 1.5 : 0;
    const netCaNeededMmolH = Math.max(0.3, estCaLossMmolH - caFromFluidMmolH * 0.75);

    const agent = CALCIUM_AGENTS[state.calciumAgent] || CALCIUM_AGENTS.ca_gluc_10;
    const estCaPumpMlH = netCaNeededMmolH / agent.concMmolPerMl;

    // Bag change intervals
    const citBagVol = state.anticoag === 'citrate05' ? 5000 : 200;
    const citBagHours = citFlowMlH > 0 ? citBagVol / citFlowMlH : 0;
    const convBagHours = convPostDialFlow > 0 ? 4000 / convPostDialFlow : 0;

    let citStatus = 'safe';
    let citLabel = '目标范围 (2.5–3.5)';
    if (citBloodConc < 2.5) {
      citStatus = 'caution';
      citLabel = '偏低 (滤器易凝血)';
    } else if (citBloodConc > 4.0) {
      citStatus = 'danger';
      citLabel = '过高 (警惕蓄积/代碱)';
    } else if (citBloodConc > 3.5) {
      citStatus = 'caution';
      citLabel = '偏高 (3.5–4.0)';
    }

    rca = {
      citConc,
      citFlowMlH,
      citLoadMmolH,
      citBloodConc,
      citStatus,
      citLabel,
      netCitToPatientMmolH,
      estHco3GenMmolH,
      totalBufferDemandMmolH,
      estNaHco3MlH,
      naHco3Advice,
      estCaLossMmolH,
      netCaNeededMmolH,
      estCaPumpMlH,
      calciumAgent: agent,
      citBagVol,
      citBagHours,
      convPostDialFlow,
      convBagHours
    };
  }

  // Non-RCA anticoagulation weight-based dosing
  let nonRca = null;
  if (!isRca) {
    if (state.anticoag === 'ufh') {
      nonRca = {
        title: '普通肝素 (UFH) 体重参考方案',
        bolus: `${Math.round(weight * 20)}–${Math.round(weight * 30)} IU 静脉推注（有出血倾向可免首剂）`,
        maint: `${Math.round(weight * 5)}–${Math.round(weight * 10)} IU/h 滤器前动脉端持续泵入`,
        target: 'APTT 45–60 s（基础值 1.5–2.0 倍）或 ACT 160–200 s'
      };
    } else if (state.anticoag === 'enoxaparin') {
      nonRca = {
        title: '依诺肝素 (Enoxaparin) 体重参考方案',
        bolus: `${round(weight * 0.15, 1)} mg（${Math.round(weight * 15)} AXaIU）静脉推注（有出血倾向可免首剂）`,
        maint: `${round(weight * 0.05, 2)} mg/h（${Math.round(weight * 5)} AXaIU/h）滤器前持续泵入，或 10–20 mg q6–8h 间断追加`,
        target: '抗 Xa 因子活性 0.25–0.35 IU/mL（肾衰易蓄积，严密监测出血及滤器 TMP）'
      };
    } else if (state.anticoag === 'nadroparin') {
      nonRca = {
        title: '那屈肝素 (Nadroparin) 体重参考方案',
        bolus: `${Math.round(weight * 15)}–${Math.round(weight * 25)} AXaIU 滤器前动脉端推注（有出血倾向可减量或免首剂）`,
        maint: `${Math.round(weight * 5)}–${Math.round(weight * 10)} AXaIU/h 持续泵入，或 ${Math.round(weight * 10)}–${Math.round(weight * 15)} AXaIU q6–8h 追加`,
        target: '抗 Xa 因子活性 0.25–0.35 IU/mL（肾衰易蓄积，出血风险高者改选局部枸橼酸）'
      };
    } else if (state.anticoag === 'nafamostat') {
      nonRca = {
        title: '甲磺酸萘莫司他 (NM) 体重参考方案',
        bolus: '管路预冲：20 mg 加入 500 mL 生理盐水预冲；通常无需体内负荷量',
        maint: `${round(weight * 0.2, 1)}–${round(weight * 0.5, 1)} mg/h（0.2–0.5 mg/kg/h，5% GS 溶解稀释）滤器前动脉端泵入`,
        target: '滤器后 ACT 150–180 s 或 APTT 基础值 1.5–2.0 倍（注意用 5% 葡萄糖配制）'
      };
    } else if (state.anticoag === 'argatroban') {
      nonRca = {
        title: '阿加曲班 (HIT 专用) 体重参考方案',
        bolus: 'ICU 危重患者通常免负荷量',
        maint: `${round(weight * 0.5 * 60 / 1000, 2)}–${round(weight * 1.0 * 60 / 1000, 2)} mg/h（0.5–1.0 μg/kg/min；肝损减至 0.2–0.5 μg/kg/min）`,
        target: 'APTT 基础值 1.5–2.0 倍（45–65 s），调量后 2h 复查'
      };
    } else {
      nonRca = {
        title: '无抗凝优化策略',
        bolus: '不使用抗凝剂',
        maint: '建议提高血流速 Qb ≥ 180–200 mL/min（成人），优先 100% 前稀释或 CVVHD，严格保持 FF < 20%',
        target: '必要时每 1–2h 生理盐水 100–200 mL 冲管评估凝血，并计入脱水总量'
      };
    }
  }

  // Universal 5% NaHCO3 recommendation for non-RCA modes (based on conventional A fluid flow & arterial HCO3-)
  let nonRcaBicarb = null;
  if (!isRca && state.modality !== 'SCUF') {
    const patientHco3 = Number(state.patientHco3) || 22;
    const convFlow = qPre + qPost + qDial; // mL/h
    let targetConc = 32; // mmol/L
    let note = '血 HCO₃⁻ 正常，常规目标置换液 HCO₃⁻ ≈ 32 mmol/L';
    if (patientHco3 < 15) {
      targetConc = 38;
      note = '重度代谢性酸中毒：上调目标 HCO₃⁻ 至 ~38 mmol/L，2–4h 复查血气防过矫';
    } else if (patientHco3 < 20) {
      targetConc = 35;
      note = '轻中度代谢性酸中毒：目标 HCO₃⁻ ≈ 35 mmol/L（约 235–250 mL / 4000mL 基础液）';
    } else if (patientHco3 > 30) {
      targetConc = 22;
      note = '明显代谢性碱中毒：大幅下调 5% NaHCO₃ 走速（目标 ~22 mmol/L），复查血气';
    } else if (patientHco3 > 26) {
      targetConc = 26;
      note = '偏碱倾向：适当下调 5% NaHCO₃ 走速（目标 ~26 mmol/L）';
    }
    const rawMlH = ((convFlow / 1000) * targetConc) / 0.5952;
    const estNaHco3MlH = isPeds ? Math.round(rawMlH) : Math.round(rawMlH / 5) * 5;
    const per4000Ml = convFlow > 0 ? Math.round((estNaHco3MlH / convFlow) * 4000) : 0;
    nonRcaBicarb = {
      patientHco3,
      convFlow,
      targetConc,
      estNaHco3MlH,
      per4000Ml,
      note
    };
  }

  // Warnings
  const warnings = [];
  if (isPeds) {
    warnings.push({
      level: 'info',
      text: `当前为儿童体重（${weight} kg）：请选择匹配儿童体重的滤器与管路（体外循环血容量应 < 患者总血容量的 10%）。0.5% 枸橼酸钠血滤置换液获批适用于各年龄段儿童。`
    });
  }
  if (filtrationFraction >= 25) {
    warnings.push({
      level: 'danger',
      text: `滤过分数 FF = ${round(filtrationFraction, 1)}%（> 25%），滤器内血液高度浓缩极易凝血！建议提高血流速 Qb、增加前稀释或改为 CVVHDF/透析模式。`
    });
  }
  if (state.anticoag === 'citrate05' && qPre === 0) {
    warnings.push({
      level: 'danger',
      text: '已选择 0.5% 枸橼酸钠血滤置换液，必须经前稀释（PBP）泵入，当前前稀释流速为 0！'
    });
  }
  if (state.anticoag === 'citrate05' && (qPost + qDial) === 0) {
    warnings.push({
      level: 'caution',
      text: '仅使用 0.5% 枸橼酸钠血滤置换液（不含 K⁺/Mg²⁺/Ca²⁺/糖）且无常规置换液补充时，需高度关注低钾、低镁、低磷、低血糖及碱中毒风险。'
    });
  }

  return {
    weight,
    hct,
    isPeds,
    qb,
    qPre,
    qPost,
    qDial,
    qUf,
    citrate4Rate,
    qp,
    dilutionFactor,
    prescribedEffluent,
    effectiveEffluent,
    prescribedDose,
    effectiveDose,
    doseStatus,
    doseLabel,
    filtrationFraction,
    ffStatus,
    ffLabel,
    isRca,
    rca,
    nonRca,
    nonRcaBicarb,
    warnings
  };
}

/**
 * Compounding calculator for conventional 4000mL base fluid (青山利康血液滤过置换基础液)
 */
export function calculateFluidCompounding(state) {
  const k = Number(state.patientK) || 4.0;
  const na = Number(state.patientNa) || 140;
  const hco3 = Number(state.patientHco3) || 22;
  const fluidFlow = Math.max(0, Number(state.fluidFlowTotal) || 2000);
  const isRca = Boolean(state.isRcaActive);
  const kclAgent = KCL_AGENTS[state.kclConcType] || KCL_AGENTS.kcl_10;

  // 1. Potassium supplementation per 4000mL bag (+ 250mL 5% NaHCO3 = 4.25L)
  let targetK = 4.0;
  let kNotePrefix = '血钾正常';
  if (k < 3.0) {
    targetK = 5.0;
    kNotePrefix = '重度低钾（建议同时静脉补钾，2h 复查血钾）';
  } else if (k < 3.5) {
    targetK = 4.5;
    kNotePrefix = '轻中度低钾';
  } else if (k <= 4.5) {
    targetK = 4.0;
    kNotePrefix = '血钾正常，维持平衡';
  } else if (k <= 5.5) {
    targetK = 3.0;
    kNotePrefix = '轻度高钾，缓慢降钾';
  } else if (k <= 6.0) {
    targetK = 2.0;
    kNotePrefix = '中度高钾，每 2–4h 监测血钾';
  } else {
    targetK = 0;
    kNotePrefix = '重度高钾 (> 6.0 mmol/L)：暂不加钾（无钾置换液），每 1–2h 复查血钾防反跳低钾';
  }
  const kclMl = targetK > 0 ? round((targetK * 4.25) / kclAgent.concMmolPerMl, 1) : 0;
  const actualKConc = (kclMl * kclAgent.concMmolPerMl) / 4.25;
  const kNote = targetK > 0
    ? `${kNotePrefix}：每袋 4000mL 基础液加 ${kclAgent.name} ${kclMl} mL（终钾 ≈ ${round(actualKConc, 1)} mmol/L）。${kclAgent.id === 'kcl_15' ? '⚠️ 15% KCl 浓度较高，加入后务必充分摇匀！' : ''}`
    : kNotePrefix;

  // 2. 5% NaHCO3 infusion rate (mL/h)
  // Baseline for 4000mL A fluid: 250 mL 5% NaHCO3 gives ~35 mmol/L HCO3- (ratio 250/4000 = 6.25%).
  // Standard clinical ratio without RCA: 5.5% - 6.25% of conventional base fluid flow (e.g. 2000 mL/h -> 110-125 mL/h).
  let bicarbRatio = 0.06; // ~33.6 mmol/L
  let bicarbNote = '常规目标 HCO₃⁻ 约 32–35 mmol/L';
  if (hco3 < 16) {
    bicarbRatio = 0.068;
    bicarbNote = '明显代谢性酸中毒：适当上调 5% NaHCO₃ 比例，复查血气防过矫';
  } else if (hco3 > 28) {
    bicarbRatio = 0.045;
    bicarbNote = '偏碱倾向：下调 5% NaHCO₃ 输注速率';
  }

  let naHco3Rate = fluidFlow * bicarbRatio;
  if (isRca) {
    // Under RCA, citrate metabolism generates substantial bicarbonate (~25-40 mmol/h).
    // Typically reduce 5% NaHCO3 by 30-50% (or pause if metabolic alkalosis occurs).
    naHco3Rate = naHco3Rate * 0.55;
    bicarbNote = '枸橼酸抗凝中：1 mmol 枸橼酸代谢产 3 mmol HCO₃⁻，已自动下调 5% NaHCO₃ 约 45%（若出现代碱可进一步减量或停泵）。';
  }
  const naHco3Per4000 = fluidFlow > 0 ? (naHco3Rate / fluidFlow) * 4000 : 0;

  // 3. Sodium adjustment for dysnatremia (based on 4000mL A + 250mL 5% NaHCO3 -> 4250mL, Na 141.4 mmol/L)
  // Safe correction limit: max 6-8 mmol/L per 24h
  let naMode = 'normal'; // normal | hypo | hyper
  let recommendedTargetNa = 140;
  let addWaterMl = 0;
  let addNacl10Ml = 0;
  let naAdvice = '血钠在常规范围（130–150 mmol/L），使用标准配置（Na⁺ ≈ 140–141 mmol/L）即可，无需额外加注射用水或浓钠。';

  if (na < 130) {
    naMode = 'hypo';
    recommendedTargetNa = Math.min(138, Math.round(na + 6));
    const targetNa = Number(state.targetNa24h) && Math.abs(state.targetNa24h - na) <= 12
      ? Number(state.targetNa24h)
      : recommendedTargetNa;
    // 600.8 mmol total Na in 4250mL -> add sterile water Vw so 600.8 / (4.25 + Vw/1000) = targetNa
    addWaterMl = Math.max(0, Math.round(((600.8 / targetNa) - 4.25) * 1000));
    naAdvice = `重度低钠血症（${na} mmol/L）：24h 升钠严禁超过 6–8 mmol/L（防渗透性脱髓鞘 ODS）！建议首 24h 目标置换液钠 ≈ ${targetNa} mmol/L，每袋 4000mL 基础液（配 250mL 5% NaHCO₃）需加入灭菌注射用水约 ${addWaterMl} mL（或先抽出等量后再加入，并每 2–4h 复查血钠）。`;
  } else if (na > 150) {
    naMode = 'hyper';
    recommendedTargetNa = Math.max(142, Math.round(na - 6));
    const targetNa = Number(state.targetNa24h) && Math.abs(na - state.targetNa24h) <= 12
      ? Number(state.targetNa24h)
      : recommendedTargetNa;
    // 10% NaCl = 1.711 mmol/mL. (600.8 + 1.711 * V) / (4.25 + V/1000) = targetNa
    addNacl10Ml = Math.max(0, Math.round(((targetNa - BASE_FLUID_4000.with250NaHco3.na) * 4.25) / (1.711 - targetNa / 1000)));
    naAdvice = `重度高钠血症（${na} mmol/L）：24h 降钠不宜超过 8–10 mmol/L（防脑水肿）！建议首 24h 目标置换液钠 ≈ ${targetNa} mmol/L，每袋 4000mL 基础液（配 250mL 5% NaHCO₃）需额外加入 10% NaCl 约 ${addNacl10Ml} mL，每 2–4h 复查血钠。`;
  }

  return {
    k,
    kclAgent,
    targetK,
    kclMl,
    actualKConc,
    kNote,
    naHco3Rate: Math.round(naHco3Rate),
    naHco3Per4000: Math.round(naHco3Per4000),
    bicarbNote,
    naMode,
    recommendedTargetNa,
    addWaterMl,
    addNacl10Ml,
    naAdvice
  };
}

/**
 * Dynamic compounding calculator for 0.5% Sodium Citrate Hemofiltration Replacement Fluid (5000mL bag)
 * Official spec: Na+ 140, Cl- 86, Citrate 18 mmol/L; NO K+, NO Mg2+, NO Ca2+, NO Glucose!
 */
export function calculateCitrate05Compounding(state) {
  const k = Number(state.patientK) || 4.0;
  const mg = Number(state.patientMg) || 0.85;
  const glu = Number(state.patientGlu) || 7.5;
  const hco3 = Number(state.patientHco3) || 22;
  const kclAgent = KCL_AGENTS[state.kclConcType] || KCL_AGENTS.kcl_10;

  // Reuse full prescription buffer-balance math for 5% NaHCO3 recommendation under 0.5% citrate
  const rxCalc = calculatePrescription({ ...state, anticoag: 'citrate05' });
  const rcaInfo = rxCalc.rca;
  const naHco3MlH = rcaInfo ? rcaInfo.estNaHco3MlH : 0;
  const hco3GenMmolH = rcaInfo ? rcaInfo.estHco3GenMmolH : 0;
  const hco3Level = naHco3MlH === 0 ? 'caution' : (hco3 < 18 ? 'caution' : 'safe');
  const hco3Note = naHco3MlH === 0
    ? `当前处方下枸橼酸预计产碱 ${round(hco3GenMmolH, 1)} mmol/h，已覆盖废液丢失，建议暂停 5% NaHCO₃（0 mL/h）；若出现代谢性碱中毒可增加后稀释/透析液流速或适当下调 Qb。`
    : `当前处方下枸橼酸预计产碱 ${round(hco3GenMmolH, 1)} mmol/h，结合动脉 HCO₃⁻ (${hco3} mmol/L)，建议经单独通路泵入 5% NaHCO₃ 约 ${naHco3MlH} mL/h（严禁与钙剂同路或直接加入 5000mL 枸橼酸袋内！）。`;

  // 1. Potassium per 5000mL bag (5 L)
  let targetK = 4.0;
  let kLevel = 'safe';
  let kPrefix = '血钾正常';
  if (k < 3.0) {
    targetK = 5.0;
    kLevel = 'danger';
    kPrefix = '重度低钾（建议同时静脉补钾，2h 复查血钾）';
  } else if (k < 3.5) {
    targetK = 4.5;
    kLevel = 'caution';
    kPrefix = '轻中度低钾';
  } else if (k <= 4.5) {
    targetK = 4.0;
    kLevel = 'safe';
    kPrefix = '血钾正常，维持平衡';
  } else if (k <= 5.5) {
    targetK = 3.0;
    kLevel = 'info';
    kPrefix = '轻度高钾，缓慢降钾';
  } else if (k <= 6.0) {
    targetK = 2.0;
    kLevel = 'caution';
    kPrefix = '中度高钾';
  } else {
    targetK = 0;
    kLevel = 'danger';
    kPrefix = '重度高钾 (> 6.0 mmol/L)：本袋不加钾，每 1–2h 复查血钾';
  }
  const kclMl = targetK > 0 ? round((targetK * 5) / kclAgent.concMmolPerMl, 1) : 0;
  const actualKConc = (kclMl * kclAgent.concMmolPerMl) / 5;
  const kNote = targetK > 0
    ? `${kPrefix}：每袋 5000mL 枸橼酸置换液加 ${kclAgent.name} ${kclMl} mL（终钾 ≈ ${round(actualKConc, 1)} mmol/L）。${kclAgent.id === 'kcl_15' ? '⚠️ 15% KCl 浓度高，加液后务必充分摇匀！' : ''}`
    : kPrefix;

  // 2. Magnesium per 5000mL bag (25% MgSO4 = 1.014 mmol Mg2+/mL, 10mL = 2.5g = 10.14 mmol)
  let targetMg = 0.8;
  let mgLevel = 'safe';
  let mgNote = '';
  if (mg < 0.70) {
    targetMg = 1.2;
    mgLevel = 'caution';
    mgNote = '低镁血症（枸橼酸可螯合 Mg²⁺ 加重低镁！）：每袋 5000mL 加 25% 硫酸镁约 6 mL（终浓度 ~1.2 mmol/L），必要时另经静脉缓慢静滴 25% 硫酸镁 10 mL (2.5g)。';
  } else if (mg <= 1.05) {
    targetMg = 0.8;
    mgLevel = 'safe';
    mgNote = '血镁正常：因本液不含镁，每袋 5000mL 加 25% 硫酸镁约 4 mL（终浓度 ~0.8 mmol/L）维持稳态；或按科室习惯经后稀释/静脉常规补镁。';
  } else if (mg <= 1.25) {
    targetMg = 0.5;
    mgLevel = 'info';
    mgNote = '血镁略高：每袋 5000mL 减量加 25% 硫酸镁约 2.5 mL（终浓度 ~0.5 mmol/L）或暂不加镁，动态复查。';
  } else {
    targetMg = 0;
    mgLevel = 'caution';
    mgNote = '高镁血症 (> 1.25 mmol/L)：本袋不加硫酸镁，每日复查血镁。';
  }
  const mgso4Ml = targetMg > 0 ? round((targetMg * 5) / 1.014, 1) : 0;
  const actualMgConc = (mgso4Ml * 1.014) / 5;

  // 3. Glucose per 5000mL bag (50% GS = 2.775 mmol/mL, 20mL = 10g = 55.5 mmol)
  let targetGlu = 5.5;
  let gluLevel = 'safe';
  let gluNote = '';
  if (glu < 4.5) {
    targetGlu = 10.0;
    gluLevel = 'danger';
    gluNote = '低血糖 / 低血糖高危：本液无糖！每袋 5000mL 加 50% 葡萄糖 18–20 mL（约 1 支，终浓度 ~10 mmol/L），并立即处理低血糖、每 1–2h 监测血糖。';
  } else if (glu <= 10.0) {
    targetGlu = 5.5;
    gluLevel = 'safe';
    gluNote = '血糖在目标范围：每袋 5000mL 加 50% 葡萄糖 10 mL（半支，终浓度 ~5.5 mmol/L）预防医源性低血糖（若后稀释已使用含糖常规液且肠内/肠外营养充足，可酌情减半或不加）。';
  } else {
    targetGlu = 0;
    gluLevel = 'info';
    gluNote = '高血糖 (> 10.0 mmol/L)：本袋可不加葡萄糖（0 mL），利用无糖置换液辅助控糖，但仍需每 2–4h 监测血糖防低血糖。';
  }
  const gs50Ml = targetGlu > 0 ? round((targetGlu * 5) / 2.775, 0) : 0;
  const actualGluConc = (gs50Ml * 2.775) / 5;

  return {
    k,
    mg,
    glu,
    hco3,
    kclAgent,
    kclMl,
    actualKConc,
    kLevel,
    kNote,
    mgso4Ml,
    actualMgConc,
    mgLevel,
    mgNote,
    gs50Ml,
    actualGluConc,
    gluLevel,
    gluNote,
    naHco3MlH,
    hco3GenMmolH,
    hco3Level,
    hco3Note
  };
}

/**
 * Bedside titration advisor for RCA (Post-filter iCa, Systemic iCa, Citrate Accumulation) and Heparin APTT
 */
export function evaluateTitration(state) {
  const postIca = Number(state.postIca);
  const sysIca = Number(state.sysIca);
  const totalCa = Number(state.totalCa);
  const lactate = Number(state.lactate);
  const ph = Number(state.arterialPh);
  const isCit05 = state.titrateAnticoag === 'citrate05';
  const curCit = Number(state.currentCitFlow) || (isCit05 ? 1300 : 180);
  const curCa = Number(state.currentCaRate) || 6;

  // 1. Post-filter iCa2+ (Target: 0.25 - 0.35 mmol/L; acceptable 0.20 - 0.40)
  let postAction = { level: 'safe', title: '滤后游离钙达标（0.25–0.35 mmol/L）', detail: '维持当前枸橼酸流速不变。稳定后按方案定期复查。' };
  if (postIca < 0.20) {
    const newFlow = isCit05 ? Math.max(200, curCit - 100) : Math.max(50, curCit - 15);
    postAction = {
      level: 'caution',
      title: `滤后游离钙过低（${postIca} mmol/L < 0.20）`,
      detail: isCit05
        ? `枸橼酸抗凝过强：下调 0.5% 枸橼酸钠血滤置换液流速 100 mL/h（建议调至 ${newFlow} mL/h），2h 后复查滤后 iCa²⁺。`
        : `枸橼酸抗凝过强：下调 4% 枸橼酸泵速 10–15 mL/h（建议调至 ${newFlow} mL/h），2h 后复查。`
    };
  } else if (postIca < 0.25) {
    const newFlow = isCit05 ? Math.max(200, curCit - 50) : Math.max(50, curCit - 10);
    postAction = {
      level: 'info',
      title: `滤后游离钙略低（${postIca} mmol/L）`,
      detail: isCit05
        ? `在说明书 0.2–0.4 范围内但偏低，可维持或小幅下调 0.5% 枸橼酸置换液 50 mL/h（至 ${newFlow} mL/h）。`
        : `可小幅下调 4% 枸橼酸泵速 5–10 mL/h（至 ${newFlow} mL/h），避免枸橼酸负荷过高。`
    };
  } else if (postIca > 0.45) {
    const newFlow = isCit05 ? curCit + 150 : curCit + 20;
    postAction = {
      level: 'danger',
      title: `滤后游离钙明显偏高（${postIca} mmol/L > 0.45，凝血风险！）`,
      detail: isCit05
        ? `抗凝不足：立即上调 0.5% 枸橼酸钠血滤置换液流速 150 mL/h（建议调至 ${newFlow} mL/h），或核查管路是否夹闭/空袋，1–2h 后复查。`
        : `抗凝不足：立即上调 4% 枸橼酸泵速 20 mL/h（建议调至 ${newFlow} mL/h），1–2h 后复查。`
    };
  } else if (postIca > 0.35) {
    const newFlow = isCit05 ? curCit + 100 : curCit + 10;
    postAction = {
      level: 'caution',
      title: `滤后游离钙偏高（${postIca} mmol/L）`,
      detail: isCit05
        ? `接近抗凝上限：建议上调 0.5% 枸橼酸钠血滤置换液流速 50–100 mL/h（建议调至 ${newFlow} mL/h），2h 后复查。`
        : `建议上调 4% 枸橼酸泵速 10 mL/h（建议调至 ${newFlow} mL/h），2h 后复查。`
    };
  }

  // 2. Systemic iCa2+ (Target: 1.00 - 1.20 mmol/L)
  let sysAction = { level: 'safe', title: '体内游离钙达标（1.00–1.20 mmol/L）', detail: '维持当前补钙泵速不变。' };
  if (sysIca < 0.85) {
    const newCa = round(curCa * 1.3, 1);
    sysAction = {
      level: 'danger',
      title: `严重低钙血症（${sysIca} mmol/L < 0.85，警惕心律失常/低血压！）`,
      detail: `立即中心静脉缓慢推注 10% 葡萄糖酸钙 10–20 mL（或 3% 氯化钙 10–15 mL / 5% 氯化钙 5–10 mL），并将补钙泵速上调 25–30%（至约 ${newCa} mL/h），30–60 min 复查血气并排查枸橼酸蓄积！`
    };
  } else if (sysIca < 1.00) {
    const newCa = round(curCa * 1.15, 1);
    sysAction = {
      level: 'caution',
      title: `体内游离钙偏低（${sysIca} mmol/L）`,
      detail: `可中心静脉推注 10% 葡萄糖酸钙 10 mL（或 3% 氯化钙 10 mL），并将补钙泵速上调 15–20%（至约 ${newCa} mL/h），2h 后复查。`
    };
  } else if (sysIca > 1.30) {
    const newCa = round(curCa * 0.75, 1);
    sysAction = {
      level: 'caution',
      title: `体内游离钙偏高（${sysIca} mmol/L > 1.30）`,
      detail: `暂停补钙 30 分钟后，将补钙泵速下调 20–25%（至约 ${newCa} mL/h），2h 后复查。`
    };
  } else if (sysIca > 1.20) {
    const newCa = round(curCa * 0.9, 1);
    sysAction = {
      level: 'info',
      title: `体内游离钙略高（${sysIca} mmol/L）`,
      detail: `将补钙泵速下调 10%（至约 ${newCa} mL/h），常规复查。`
    };
  }

  // 3. Citrate Accumulation Check (tCa / iCa ratio)
  const caRatio = sysIca > 0 ? totalCa / sysIca : 0;
  let accum = {
    ratio: caRatio,
    level: 'safe',
    title: `tCa / iCa = ${round(caRatio, 2)}（< 2.1，无蓄积征象）`,
    detail: '枸橼酸代谢正常，可继续当前 RCA 方案。'
  };
  if (caRatio >= 2.5 || (caRatio >= 2.25 && (lactate >= 4.0 || ph < 7.25))) {
    accum = {
      ratio: caRatio,
      level: 'danger',
      title: `tCa / iCa = ${round(caRatio, 2)}（高度怀疑枸橼酸蓄积！）`,
      detail: '立即评估：1）降低血流速 Qb 并同步降低枸橼酸流速，同时增加透析/后稀释废液流速以加速清除枸橼酸-钙复合物；2）若伴进行性代酸、顽固低钙（需持续加量补钙）或乳酸升高，立即停用枸橼酸（停用约 30 min 即可代谢缓解），改换无抗凝或甲磺酸萘莫司他！'
    };
  } else if (caRatio >= 2.1) {
    accum = {
      ratio: caRatio,
      level: 'caution',
      title: `tCa / iCa = ${round(caRatio, 2)}（2.1–2.5，蓄积早期预警）`,
      detail: '提示枸橼酸代谢负荷偏高。建议：复核肝功能、乳酸与阴离子间隙（AG）；可略降血流速与枸橼酸目标浓度（如降至 2.5 mmol/L），或增加透析液流速提高清除率，4h 内复查 tCa/iCa。'
    };
  }

  // 4. Heparin APTT titration
  const aptt = Number(state.aptt) || 50;
  let apttAction = { level: 'safe', title: `APTT ${aptt} s（目标 45–60 s 达标）`, detail: '维持当前肝素泵速，每 6–12h 复查。' };
  if (aptt < 35) {
    apttAction = { level: 'caution', title: `APTT ${aptt} s 偏低（< 35 s）`, detail: '抗凝不足：可追加首剂 500–1000 IU，维持泵速上调 20%（约 +100–200 IU/h），2–4h 复查。' };
  } else if (aptt < 45) {
    apttAction = { level: 'info', title: `APTT ${aptt} s 略低（35–44 s）`, detail: '维持泵速上调 10%（约 +50–100 IU/h），4h 复查。' };
  } else if (aptt > 80) {
    apttAction = { level: 'danger', title: `APTT ${aptt} s 显著延长（> 80 s，高出血风险！）`, detail: '立即停泵 1 小时，重启后维持泵速下调 25–30%，检查有无活动性出血，2h 复查 APTT。' };
  } else if (aptt > 60) {
    apttAction = { level: 'caution', title: `APTT ${aptt} s 偏高（61–80 s）`, detail: '维持泵速下调 15–20%（约 -100 IU/h），2–4h 复查。' };
  }

  return { postAction, sysAction, accum, apttAction };
}

/**
 * Generate plain-text clinical order summary for clipboard copy
 */
export function formatOrderSummary(state, calc) {
  const lines = [
    `【CRRT 床旁处方摘要】`,
    `患者体重: ${calc.weight} kg${calc.isPeds ? ' (儿童)' : ''} | Hct: ${calc.hct}%`,
    `治疗模式: ${state.modality} | 血流速 Qb: ${calc.qb} mL/min`,
    `前稀释: ${calc.qPre} mL/h | 后稀释: ${calc.qPost} mL/h | 透析液: ${calc.qDial} mL/h | 脱水 Quf: ${calc.qUf} mL/h`,
    `处方剂量: ${round(calc.prescribedDose, 1)} mL/kg/h | 有效剂量(前稀释校正): ${round(calc.effectiveDose, 1)} mL/kg/h`,
    `滤过分数 FF: ${round(calc.filtrationFraction, 1)}% (${calc.ffLabel})`
  ];

  if (calc.isRca && calc.rca) {
    const r = calc.rca;
    const citName = state.anticoag === 'citrate05' ? '0.5%枸橼酸钠血滤置换液(18mmol/L)' : '4%枸橼酸钠(136mmol/L)';
    lines.push(`抗凝方案: 局部枸橼酸抗凝 - ${citName}`);
    lines.push(`枸橼酸流速: ${r.citFlowMlH} mL/h (滤器前浓度 ${round(r.citBloodConc, 2)} mmol/L 血流量)`);
    lines.push(`初始补钙建议: ${r.calciumAgent.name} 约 ${round(r.estCaPumpMlH, 1)} mL/h (中心静脉单独泵入，按体内iCa²⁺滴定)`);
    lines.push(`5% 碳酸氢钠建议走速: ${r.estNaHco3MlH} mL/h (已扣除枸橼酸预计产碱 ${round(r.estHco3GenMmolH, 1)} mmol/h，按动脉HCO₃⁻ ${state.patientHco3} mmol/L估算)`);
    lines.push(`监测目标: 滤后 iCa²⁺ 0.25–0.35 mmol/L | 体内 iCa²⁺ 1.0–1.2 mmol/L | tCa/iCa < 2.5`);
  } else if (calc.nonRca) {
    lines.push(`抗凝方案: ${calc.nonRca.title}`);
    lines.push(`用法: ${calc.nonRca.maint}`);
    lines.push(`目标: ${calc.nonRca.target}`);
    if (calc.nonRcaBicarb) {
      lines.push(`5% 碳酸氢钠建议走速: ${calc.nonRcaBicarb.estNaHco3MlH} mL/h (约 ${calc.nonRcaBicarb.per4000Ml} mL/4000mL基础液，按动脉HCO₃⁻ ${calc.nonRcaBicarb.patientHco3} mmol/L估算)`);
    }
  }

  return lines.join('\n');
}
