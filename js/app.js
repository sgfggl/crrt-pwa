import { loadState, saveState, loadTheme, saveTheme, DEFAULT_STATE } from './storage.js';
import {
  CITRATE_05_PRODUCT,
  BASE_FLUID_4000,
  CALCIUM_AGENTS,
  KCL_AGENTS,
  ANTICOAG_PROTOCOLS,
  COMPARISON_ROWS,
  TROUBLESHOOTING_ITEMS
} from './data.js';
import {
  round,
  recommendPrescription,
  calculatePrescription,
  calculateFluidCompounding,
  calculateCitrate05Compounding,
  evaluateTitration,
  formatOrderSummary
} from './calc.js';

let state = loadState();
let currentTab = 'prescribe';
let deferredPrompt = null;

const mainEl = document.getElementById('main-content');
const navBtns = document.querySelectorAll('.nav-item');
const toastEl = document.getElementById('toast');
const btnTheme = document.getElementById('btn-theme');
const btnInstall = document.getElementById('btn-install');

let toastTimer = null;
function showToast(msg) {
  toastEl.textContent = msg;
  toastEl.classList.remove('hidden');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => toastEl.classList.add('hidden'), 2400);
}

function updateState(patch, rerender = true) {
  state = { ...state, ...patch };
  saveState(state);
  if (rerender) render();
}

function applyTheme(theme) {
  document.documentElement.setAttribute('data-theme', theme);
  const metaTheme = document.querySelector('meta[name="theme-color"]');
  if (metaTheme) metaTheme.setAttribute('content', theme === 'dark' ? '#131c31' : '#0369a1');
}

/* ==================== VIEW 1: PRESCRIBE ==================== */
function renderPrescribeView() {
  const calc = calculatePrescription(state);
  const orderText = formatOrderSummary(state, calc);

  const anticoagOptions = [
    { id: 'citrate05', label: '0.5%枸橼酸置换液 (新)' },
    { id: 'citrate4', label: '4%枸橼酸钠' },
    { id: 'ufh', label: '普通肝素' },
    { id: 'enoxaparin', label: '依诺肝素' },
    { id: 'nadroparin', label: '那屈肝素' },
    { id: 'nafamostat', label: '萘莫司他' },
    { id: 'argatroban', label: '阿加曲班' },
    { id: 'none', label: '无抗凝' }
  ];

  const modalities = ['CVVH', 'CVVHDF', 'CVVHD', 'SCUF'];

  return `
    <!-- Patient & Modality Card -->
    <section class="card">
      <div class="card-header">
        <div>
          <h2 class="card-title">患者与模式设置</h2>
          <p class="card-subtitle">支持成人与儿童体重 · 自动计算前稀释校正剂量</p>
        </div>
        <button class="quick-btn" id="btn-auto-balance">智能配平参数</button>
      </div>

      <div class="form-grid">
        <div class="field">
          <label>体重 <span class="unit">kg${calc.isPeds ? ' · 儿童' : ' · 成人'}</span></label>
          <input type="number" class="input" data-field="weight" value="${state.weight}" min="3" max="200" step="1" />
        </div>
        <div class="field">
          <label>红细胞压积 Hct <span class="unit">%</span></label>
          <input type="number" class="input" data-field="hct" value="${state.hct}" min="15" max="60" step="1" />
        </div>
        <div class="field">
          <label>目标有效剂量 <span class="unit">mL/kg/h</span></label>
          <input type="number" class="input" data-field="targetDose" value="${state.targetDose}" min="15" max="50" step="5" />
        </div>
        <div class="field">
          <label>净超滤脱水 Quf <span class="unit">mL/h</span></label>
          <input type="number" class="input" data-field="qUf" value="${state.qUf}" min="0" max="1000" step="20" />
        </div>
        <div class="field field-full">
          <label>当前动脉 HCO₃⁻（全抗凝模式联动计算 5% 碳酸氢钠走速） <span class="unit">mmol/L</span></label>
          <input type="number" class="input" data-field="patientHco3" value="${state.patientHco3}" min="5" max="45" step="1" />
        </div>
      </div>

      <div class="divider"></div>

      <div class="field" style="margin-bottom:10px;">
        <label>治疗模式</label>
        <div class="segment-bar">
          ${modalities.map(m => `
            <button class="segment-btn ${state.modality === m ? 'active' : ''}" data-modality="${m}">${m}</button>
          `).join('')}
        </div>
      </div>

      <div class="field">
        <label>抗凝方式</label>
        <div class="chip-row">
          ${anticoagOptions.map(a => `
            <button class="chip ${state.anticoag === a.id ? 'active' : ''}" data-anticoag="${a.id}">${a.label}</button>
          `).join('')}
        </div>
      </div>
    </section>

    <!-- Flow Parameters Card -->
    <section class="card">
      <div class="card-header">
        <h2 class="card-title">机器流速参数</h2>
        ${state.anticoag === 'citrate05' ? `<span class="badge badge-primary">前稀释 = 0.5%枸橼酸置换液</span>` : ''}
      </div>

      <div class="form-grid">
        <div class="field">
          <label>血流速 Qb <span class="unit">mL/min</span></label>
          <input type="number" class="input" data-field="qb" value="${state.qb}" min="20" max="300" step="10" />
        </div>
        ${state.modality !== 'SCUF' ? `
          <div class="field">
            <label>${state.anticoag === 'citrate05' ? '前稀释 (0.5%枸橼酸)' : '前稀释置换液'} <span class="unit">mL/h</span></label>
            <input type="number" class="input" data-field="qPre" value="${state.qPre}" min="0" max="5000" step="50" />
          </div>
        ` : ''}
        ${(state.modality === 'CVVH' || state.modality === 'CVVHDF') ? `
          <div class="field">
            <label>后稀释置换液 <span class="unit">mL/h</span></label>
            <input type="number" class="input" data-field="qPost" value="${state.qPost}" min="0" max="4000" step="50" />
          </div>
        ` : ''}
        ${(state.modality === 'CVVHD' || state.modality === 'CVVHDF') ? `
          <div class="field">
            <label>透析液 Qd <span class="unit">mL/h</span></label>
            <input type="number" class="input" data-field="qDial" value="${state.qDial}" min="0" max="4000" step="50" />
          </div>
        ` : ''}
        ${state.anticoag === 'citrate4' ? `
          <div class="field">
            <label>4% 枸橼酸钠泵速 <span class="unit">mL/h</span></label>
            <input type="number" class="input" data-field="citrate4Rate" value="${state.citrate4Rate}" min="0" max="600" step="10" />
          </div>
        ` : ''}
      </div>

      ${calc.isRca ? `
        <div class="divider"></div>
        <div class="form-grid">
          <div class="field">
            <label>补钙制剂选择</label>
            <select class="select" data-field="calciumAgent">
              ${Object.values(CALCIUM_AGENTS).map(c => `
                <option value="${c.id}" ${state.calciumAgent === c.id ? 'selected' : ''}>${c.name}</option>
              `).join('')}
            </select>
          </div>
          <div class="field">
            <label>后稀释/透析液含钙?</label>
            <select class="select" data-field="postHasCalcium">
              <option value="true" ${state.postHasCalcium ? 'selected' : ''}>含钙 (常规4000mL基础液)</option>
              <option value="false" ${!state.postHasCalcium ? 'selected' : ''}>无钙置换液/透析液</option>
            </select>
          </div>
        </div>
      ` : ''}
    </section>

    <!-- Core Calculated Results -->
    <section class="card card-highlight">
      <div class="card-header">
        <h2 class="card-title">实时剂量与安全评估</h2>
        <span class="badge badge-${calc.doseStatus}">${calc.doseLabel}</span>
      </div>

      <div class="metrics-grid">
        <div class="metric-box ${calc.doseStatus}">
          <div class="metric-label">实际有效剂量 (前稀释校正)</div>
          <div class="metric-value">${round(calc.effectiveDose, 1)} <span style="font-size:12px;font-weight:600;">mL/kg/h</span></div>
          <div class="metric-sub">稀释因子 DF = ${round(calc.dilutionFactor * 100, 1)}%</div>
        </div>
        <div class="metric-box ${calc.ffStatus}">
          <div class="metric-label">滤过分数 FF</div>
          <div class="metric-value">${round(calc.filtrationFraction, 1)}%</div>
          <div class="metric-sub">${calc.ffLabel}</div>
        </div>
        <div class="metric-box">
          <div class="metric-label">处方总废液剂量</div>
          <div class="metric-value">${round(calc.prescribedDose, 1)} <span style="font-size:12px;font-weight:600;">mL/kg/h</span></div>
          <div class="metric-sub">总废液 ${Math.round(calc.prescribedEffluent)} mL/h</div>
        </div>
        <div class="metric-box">
          <div class="metric-label">血浆流量 Qp</div>
          <div class="metric-value">${Math.round(calc.qp)} <span style="font-size:12px;font-weight:600;">mL/h</span></div>
          <div class="metric-sub">Qb ${calc.qb} mL/min · Hct ${calc.hct}%</div>
        </div>
      </div>

      ${calc.warnings.map(w => `
        <div class="alert alert-${w.level}" style="margin-top:10px;">${w.text}</div>
      `).join('')}
    </section>

    <!-- Anticoagulation Specific Panel -->
    ${calc.isRca && calc.rca ? `
      <section class="card">
        <div class="card-header">
          <h2 class="card-title">局部枸橼酸抗凝（RCA）核心参数</h2>
          <span class="badge badge-${calc.rca.citStatus}">${calc.rca.citLabel}</span>
        </div>

        <div class="metrics-grid" style="margin-bottom:10px;">
          <div class="metric-box ${calc.rca.citStatus}">
            <div class="metric-label">滤器前枸橼酸浓度</div>
            <div class="metric-value">${round(calc.rca.citBloodConc, 2)} <span style="font-size:12px;font-weight:600;">mmol/L血</span></div>
            <div class="metric-sub">常规目标 3.0 mmol/L（2.5–3.5）</div>
          </div>
          <div class="metric-box info">
            <div class="metric-label">初始补钙参考泵速</div>
            <div class="metric-value">${round(calc.rca.estCaPumpMlH, 1)} <span style="font-size:12px;font-weight:600;">mL/h</span></div>
            <div class="metric-sub">${calc.rca.calciumAgent.name} · 按体内iCa²⁺滴定</div>
          </div>
          <div class="metric-box ${calc.rca.estNaHco3MlH === 0 ? 'caution' : 'safe'}">
            <div class="metric-label">5% 碳酸氢钠建议走速</div>
            <div class="metric-value">${calc.rca.estNaHco3MlH} <span style="font-size:12px;font-weight:600;">mL/h</span></div>
            <div class="metric-sub">${calc.rca.estNaHco3MlH === 0 ? '产碱已够，建议暂停' : `已按 HCO₃⁻ ${state.patientHco3} 扣除产碱`}</div>
          </div>
          <div class="metric-box">
            <div class="metric-label">预计体内产碱量 (HCO₃⁻)</div>
            <div class="metric-value">${round(calc.rca.estHco3GenMmolH, 1)} <span style="font-size:12px;font-weight:600;">mmol/h</span></div>
            <div class="metric-sub">废液总碱需求 ≈ ${round(calc.rca.totalBufferDemandMmolH, 1)} mmol/h</div>
          </div>
        </div>

        <div class="alert ${calc.rca.estNaHco3MlH === 0 ? 'alert-caution' : 'alert-safe'}" style="margin-bottom:10px;">
          <strong>5% 碳酸氢钠调整：</strong>${calc.rca.naHco3Advice}
        </div>

        <div class="kv-list">
          <div class="kv-row">
            <span class="kv-key">枸橼酸输入负荷</span>
            <span class="kv-val">${round(calc.rca.citLoadMmolH, 1)} mmol/h</span>
          </div>
          <div class="kv-row">
            <span class="kv-key">${state.anticoag === 'citrate05' ? '0.5% 枸橼酸置换液 (5000mL)' : '4% 枸橼酸钠 (200mL)'} 换袋周期</span>
            <span class="kv-val">${calc.rca.citBagHours > 0 ? `约 ${round(calc.rca.citBagHours, 1)} 小时/袋` : '—'}</span>
          </div>
          <div class="kv-row">
            <span class="kv-key">常规置换液 (4000mL) 换袋周期</span>
            <span class="kv-val">${calc.rca.convBagHours > 0 ? `约 ${round(calc.rca.convBagHours, 1)} 小时/袋` : '未使用'}</span>
          </div>
          <div class="kv-row">
            <span class="kv-key">补钙通路要求</span>
            <span class="kv-val" style="font-weight:600;font-size:12px;">${calc.rca.calciumAgent.route}</span>
          </div>
        </div>
      </section>
    ` : calc.nonRca ? `
      <section class="card">
        <div class="card-header">
          <h2 class="card-title">${calc.nonRca.title}</h2>
          <span class="badge badge-accent">按体重 ${calc.weight} kg 计算</span>
        </div>
        ${calc.nonRcaBicarb ? `
          <div class="metrics-grid" style="margin-bottom:10px;">
            <div class="metric-box safe">
              <div class="metric-label">5% 碳酸氢钠建议走速</div>
              <div class="metric-value">${calc.nonRcaBicarb.estNaHco3MlH} <span style="font-size:12px;font-weight:600;">mL/h</span></div>
              <div class="metric-sub">约 ${calc.nonRcaBicarb.per4000Ml} mL / 4000mL基础液</div>
            </div>
            <div class="metric-box info">
              <div class="metric-label">目标置换液 HCO₃⁻</div>
              <div class="metric-value">${calc.nonRcaBicarb.targetConc} <span style="font-size:12px;font-weight:600;">mmol/L</span></div>
              <div class="metric-sub">当前动脉 HCO₃⁻ ${calc.nonRcaBicarb.patientHco3} mmol/L</div>
            </div>
          </div>
          <div class="alert alert-info" style="margin-bottom:10px;">
            <strong>5% 碳酸氢钠调整：</strong>${calc.nonRcaBicarb.note}（常规基础液总流速 ${calc.nonRcaBicarb.convFlow} mL/h，单独泵入或按袋配比）。
          </div>
        ` : ''}
        <div class="kv-list">
          <div class="kv-row">
            <span class="kv-key">首剂 / 预冲</span>
            <span class="kv-val">${calc.nonRca.bolus}</span>
          </div>
          <div class="kv-row">
            <span class="kv-key">维持方案</span>
            <span class="kv-val">${calc.nonRca.maint}</span>
          </div>
          <div class="kv-row">
            <span class="kv-key">监测目标</span>
            <span class="kv-val">${calc.nonRca.target}</span>
          </div>
        </div>
      </section>
    ` : ''}

    <!-- Order Copy Card -->
    <section class="card">
      <div class="card-header">
        <h2 class="card-title">床旁医嘱摘要</h2>
        <button class="quick-btn" id="btn-sync-fluid">同步至置换液调配 →</button>
      </div>
      <div class="order-preview">${orderText}</div>
      <div style="margin-top:10px;display:flex;gap:8px;">
        <button class="action-btn" id="btn-copy-order">复制床旁处方摘要</button>
      </div>
    </section>

    <div class="disclaimer">提示：计算结果基于 KDIGO 指南及药品说明书，仅供 ICU 医护临床决策参考，请结合患者实时血气与电解质调整。</div>
  `;
}

/* ==================== VIEW 2: FLUID COMPOUNDING ==================== */
function renderFluidView() {
  const citRes = calculateCitrate05Compounding(state);
  const res = calculateFluidCompounding(state);
  const kclName = (KCL_AGENTS[state.kclConcType] || KCL_AGENTS.kcl_10).name;

  return `
    <!-- Shared KCl Concentration Selector -->
    <section class="card">
      <div class="field">
        <label>院内氯化钾制剂规格（同步应用于下方两种置换液调配器）</label>
        <div class="segment-bar">
          <button class="segment-btn ${state.kclConcType === 'kcl_10' ? 'active' : ''}" data-kcl-type="kcl_10">10% 氯化钾 (1.34 mmol/mL)</button>
          <button class="segment-btn ${state.kclConcType === 'kcl_15' ? 'active' : ''}" data-kcl-type="kcl_15">15% 氯化钾 (2.01 mmol/mL)</button>
        </div>
      </div>
    </section>

    <!-- 0.5% Sodium Citrate Hemofiltration Replacement Fluid (5000mL) Dynamic Compounder -->
    <section class="card card-highlight">
      <div class="card-header">
        <div>
          <h2 class="card-title">0.5% 枸橼酸钠置换液动态调配器</h2>
          <p class="card-subtitle">5000 mL/袋 · 无 K⁺ / Mg²⁺ / Ca²⁺ / 糖，按实时化验补配</p>
        </div>
        <span class="badge badge-accent">5000 mL/袋</span>
      </div>

      <div class="form-grid">
        <div class="field">
          <label>血钾 K⁺ <span class="unit">mmol/L</span></label>
          <input type="number" class="input" data-field="patientK" value="${state.patientK}" min="1.5" max="9.0" step="0.1" />
        </div>
        <div class="field">
          <label>血镁 Mg²⁺ <span class="unit">mmol/L</span></label>
          <input type="number" class="input" data-field="patientMg" value="${state.patientMg}" min="0.2" max="3.0" step="0.05" />
        </div>
        <div class="field">
          <label>血糖 Glu <span class="unit">mmol/L</span></label>
          <input type="number" class="input" data-field="patientGlu" value="${state.patientGlu}" min="1.5" max="35.0" step="0.5" />
        </div>
        <div class="field">
          <label>动脉 HCO₃⁻ <span class="unit">mmol/L</span></label>
          <input type="number" class="input" data-field="patientHco3" value="${state.patientHco3}" min="5" max="45" step="1" />
        </div>
      </div>

      <div class="divider"></div>

      <div class="metrics-grid">
        <div class="metric-box ${citRes.kLevel}">
          <div class="metric-label">每袋加 ${kclName}</div>
          <div class="metric-value">${citRes.kclMl} <span style="font-size:12px;">mL</span></div>
          <div class="metric-sub">终钾 ≈ ${round(citRes.actualKConc, 1)} mmol/L</div>
        </div>
        <div class="metric-box ${citRes.mgLevel}">
          <div class="metric-label">每袋加 25% 硫酸镁</div>
          <div class="metric-value">${citRes.mgso4Ml} <span style="font-size:12px;">mL</span></div>
          <div class="metric-sub">终镁 ≈ ${round(citRes.actualMgConc, 2)} mmol/L</div>
        </div>
        <div class="metric-box ${citRes.gluLevel}">
          <div class="metric-label">每袋加 50% 葡萄糖</div>
          <div class="metric-value">${citRes.gs50Ml} <span style="font-size:12px;">mL</span></div>
          <div class="metric-sub">终糖 ≈ ${round(citRes.actualGluConc, 1)} mmol/L</div>
        </div>
        <div class="metric-box ${citRes.hco3Level}">
          <div class="metric-label">5% NaHCO₃ 建议走速</div>
          <div class="metric-value">${citRes.naHco3MlH} <span style="font-size:12px;">mL/h</span></div>
          <div class="metric-sub">单泵输注 · 产碱 ≈ ${round(citRes.hco3GenMmolH, 1)} mmol/h</div>
        </div>
      </div>

      <div class="alert alert-danger" style="margin-top:10px;">
        <strong>🚫 严禁向本袋内加入任何钙剂或碳酸氢钠！</strong>钙剂会中和枸橼酸导致滤器立即凝血；补钙及 5% 碳酸氢钠均须经<strong>独立通路</strong>泵入。
      </div>
      <div class="alert alert-${citRes.hco3Level}" style="margin-top:8px;">
        <strong>5% 碳酸氢钠走速（联动处方流速）：</strong>${citRes.hco3Note}
      </div>
      <div class="alert alert-info" style="margin-top:8px;">
        <strong>加钾（5000mL 袋）：</strong>${citRes.kNote}
      </div>
      <div class="alert alert-${citRes.mgLevel}" style="margin-top:8px;">
        <strong>加镁（5000mL 袋）：</strong>${citRes.mgNote}
      </div>
      <div class="alert alert-${citRes.gluLevel}" style="margin-top:8px;">
        <strong>加糖（5000mL 袋）：</strong>${citRes.gluNote}
      </div>
    </section>

    <!-- Conventional 4000mL Base Fluid Compounding Calculator -->
    <section class="card">
      <div class="card-header">
        <div>
          <h2 class="card-title">常规置换液动态调配器</h2>
          <p class="card-subtitle">基于 4000 mL 血液滤过置换基础液（青山利康 A液）</p>
        </div>
        <span class="badge badge-primary">4000 mL/袋</span>
      </div>

      <div class="form-grid">
        <div class="field">
          <label>患者当前血钾 K⁺ <span class="unit">mmol/L</span></label>
          <input type="number" class="input" data-field="patientK" value="${state.patientK}" min="1.5" max="9.0" step="0.1" />
        </div>
        <div class="field">
          <label>患者当前血钠 Na⁺ <span class="unit">mmol/L</span></label>
          <input type="number" class="input" data-field="patientNa" value="${state.patientNa}" min="100" max="185" step="1" />
        </div>
        <div class="field">
          <label>动脉 HCO₃⁻ <span class="unit">mmol/L</span></label>
          <input type="number" class="input" data-field="patientHco3" value="${state.patientHco3}" min="5" max="45" step="1" />
        </div>
        <div class="field">
          <label>常规基础液总流速 <span class="unit">mL/h</span></label>
          <input type="number" class="input" data-field="fluidFlowTotal" value="${state.fluidFlowTotal}" min="0" max="6000" step="100" />
        </div>
        <div class="field field-full">
          <label>是否同时使用枸橼酸抗凝（影响 5% NaHCO₃ 速度）</label>
          <div class="segment-bar">
            <button class="segment-btn ${state.isRcaActive ? 'active' : ''}" data-rca-active="true">正在使用枸橼酸抗凝 (RCA)</button>
            <button class="segment-btn ${!state.isRcaActive ? 'active' : ''}" data-rca-active="false">非枸橼酸 (肝素/无抗凝等)</button>
          </div>
        </div>
        ${res.naMode !== 'normal' ? `
          <div class="field field-full">
            <label>首 24h 目标置换液钠浓度（安全上限 ΔNa ≤ 6–8 mmol/L） <span class="unit">mmol/L</span></label>
            <input type="number" class="input" data-field="targetNa24h" value="${res.recommendedTargetNa}" min="110" max="175" step="1" />
          </div>
        ` : ''}
      </div>

      <div class="divider"></div>

      <div class="metrics-grid">
        <div class="metric-box info">
          <div class="metric-label">每袋 4000mL 加 ${kclName}</div>
          <div class="metric-value">${res.kclMl} <span style="font-size:13px;">mL</span></div>
          <div class="metric-sub">配后终钾 ≈ ${round(res.actualKConc, 1)} mmol/L</div>
        </div>
        <div class="metric-box ${state.isRcaActive ? 'caution' : 'safe'}">
          <div class="metric-label">5% NaHCO₃ 建议泵速</div>
          <div class="metric-value">${res.naHco3Rate} <span style="font-size:13px;">mL/h</span></div>
          <div class="metric-sub">约合 ${res.naHco3Per4000} mL / 4000mL基础液</div>
        </div>
      </div>

      <div class="alert alert-info" style="margin-top:10px;">
        <strong>钾离子调整：</strong>${res.kNote}
      </div>
      <div class="alert ${state.isRcaActive ? 'alert-caution' : 'alert-safe'}" style="margin-top:8px;">
        <strong>碳酸氢钠调整：</strong>${res.bicarbNote}
      </div>
      <div class="alert ${res.naMode === 'normal' ? 'alert-safe' : 'alert-danger'}" style="margin-top:8px;">
        <strong>血钠精准校正：</strong>${res.naAdvice}
      </div>
    </section>

    <!-- 0.5% Citrate Replacement Fluid Official Spec Card -->
    <section class="card">
      <div class="card-header">
        <div>
          <h2 class="card-title">${CITRATE_05_PRODUCT.name}</h2>
          <p class="card-subtitle">${CITRATE_05_PRODUCT.manufacturer} · ${CITRATE_05_PRODUCT.approvalNo}</p>
        </div>
        <span class="badge badge-accent">5000 mL</span>
      </div>

      <div class="table-wrap">
        <table class="data-table">
          <thead>
            <tr>
              <th>成分项目</th>
              <th>每袋 (5000mL)</th>
              <th>电解质浓度</th>
            </tr>
          </thead>
          <tbody>
            ${CITRATE_05_PRODUCT.ingredientsPer5000mL.map(row => `
              <tr>
                <td><strong>${row.name}</strong></td>
                <td>${row.amount}</td>
                <td>${row.conc}</td>
              </tr>
            `).join('')}
          </tbody>
        </table>
      </div>

      <ul class="bullet-list" style="margin-top:10px;">
        ${CITRATE_05_PRODUCT.highlights.map(h => `<li>${h}</li>`).join('')}
      </ul>
    </section>

    <!-- Conventional 4000mL Base Fluid Reference Card -->
    <section class="card">
      <div class="card-header">
        <h2 class="card-title">${BASE_FLUID_4000.name} 成分对照</h2>
      </div>
      <div class="table-wrap">
        <table class="data-table">
          <thead>
            <tr>
              <th>离子 (mmol/L)</th>
              <th>基础液 A液 (4000mL)</th>
              <th>+ 250mL 5% NaHCO₃ (4250mL)</th>
            </tr>
          </thead>
          <tbody>
            <tr><td>Na⁺</td><td>${BASE_FLUID_4000.raw.na}</td><td><strong>${BASE_FLUID_4000.with250NaHco3.na}</strong></td></tr>
            <tr><td>Cl⁻</td><td>${BASE_FLUID_4000.raw.cl}</td><td>${BASE_FLUID_4000.with250NaHco3.cl}</td></tr>
            <tr><td>HCO₃⁻</td><td>0</td><td><strong>${BASE_FLUID_4000.with250NaHco3.hco3}</strong></td></tr>
            <tr><td>Ca²⁺</td><td>${BASE_FLUID_4000.raw.ca}</td><td>${BASE_FLUID_4000.with250NaHco3.ca}</td></tr>
            <tr><td>Mg²⁺</td><td>${BASE_FLUID_4000.raw.mg}</td><td>${BASE_FLUID_4000.with250NaHco3.mg}</td></tr>
            <tr><td>Glucose</td><td>${BASE_FLUID_4000.raw.glucose}</td><td>${BASE_FLUID_4000.with250NaHco3.glucose}</td></tr>
            <tr><td>K⁺</td><td>0（按血钾加 KCl）</td><td>10% KCl 每 10mL ≈ +3.2 mmol/L；15% KCl 每 10mL ≈ +4.7 mmol/L</td></tr>
          </tbody>
        </table>
      </div>
    </section>
  `;
}

/* ==================== VIEW 3: BEDSIDE TITRATION ==================== */
function renderTitrateView() {
  const t = evaluateTitration(state);

  return `
    <!-- RCA Calcium & Flow Titration -->
    <section class="card card-highlight">
      <div class="card-header">
        <div>
          <h2 class="card-title">RCA 钙离子床旁滴定器</h2>
          <p class="card-subtitle">输入最新血气游离钙，直接生成调参指令</p>
        </div>
        <span class="badge badge-primary">闭环调整</span>
      </div>

      <div class="field" style="margin-bottom:10px;">
        <label>当前枸橼酸类型</label>
        <div class="segment-bar">
          <button class="segment-btn ${state.titrateAnticoag === 'citrate05' ? 'active' : ''}" data-titrate-type="citrate05">0.5% 枸橼酸置换液</button>
          <button class="segment-btn ${state.titrateAnticoag === 'citrate4' ? 'active' : ''}" data-titrate-type="citrate4">4% 枸橼酸钠溶液</button>
        </div>
      </div>

      <div class="form-grid">
        <div class="field">
          <label>滤后游离钙 Post-iCa²⁺ <span class="unit">mmol/L</span></label>
          <input type="number" class="input" data-field="postIca" value="${state.postIca}" min="0.05" max="1.2" step="0.01" />
        </div>
        <div class="field">
          <label>当前枸橼酸流速 <span class="unit">mL/h</span></label>
          <input type="number" class="input" data-field="currentCitFlow" value="${state.currentCitFlow}" min="50" max="3000" step="50" />
        </div>
        <div class="field">
          <label>体内游离钙 Sys-iCa²⁺ <span class="unit">mmol/L</span></label>
          <input type="number" class="input" data-field="sysIca" value="${state.sysIca}" min="0.5" max="2.0" step="0.01" />
        </div>
        <div class="field">
          <label>当前补钙泵速 <span class="unit">mL/h</span></label>
          <input type="number" class="input" data-field="currentCaRate" value="${state.currentCaRate}" min="0" max="50" step="0.5" />
        </div>
      </div>

      <div class="alert alert-${t.postAction.level}" style="margin-top:12px;">
        <strong>滤后钙（抗凝控制）：${t.postAction.title}</strong><br />
        ${t.postAction.detail}
      </div>

      <div class="alert alert-${t.sysAction.level}" style="margin-top:8px;">
        <strong>体内钙（补钙控制）：${t.sysAction.title}</strong><br />
        ${t.sysAction.detail}
      </div>
    </section>

    <!-- Citrate Accumulation Detector -->
    <section class="card">
      <div class="card-header">
        <div>
          <h2 class="card-title">枸橼酸蓄积风险判别器</h2>
          <p class="card-subtitle">计算血清总钙 / 体内游离钙比值（tCa / iCa）</p>
        </div>
        <span class="badge badge-${t.accum.level}">tCa/iCa = ${round(t.accum.ratio, 2)}</span>
      </div>

      <div class="form-grid-3">
        <div class="field">
          <label>血清总钙 tCa <span class="unit">mmol/L</span></label>
          <input type="number" class="input" data-field="totalCa" value="${state.totalCa}" min="1.0" max="5.0" step="0.05" />
        </div>
        <div class="field">
          <label>血乳酸 Lac <span class="unit">mmol/L</span></label>
          <input type="number" class="input" data-field="lactate" value="${state.lactate}" min="0.3" max="25" step="0.1" />
        </div>
        <div class="field">
          <label>动脉 pH</label>
          <input type="number" class="input" data-field="arterialPh" value="${state.arterialPh}" min="6.80" max="7.70" step="0.01" />
        </div>
      </div>

      <div class="alert alert-${t.accum.level}" style="margin-top:10px;">
        <strong>${t.accum.title}</strong><br />
        ${t.accum.detail}
      </div>
    </section>

    <!-- RCA Acid-Base Quick Matrix -->
    <section class="card">
      <div class="card-header">
        <h2 class="card-title">RCA 酸碱失衡调参口诀</h2>
      </div>
      <div class="table-wrap">
        <table class="data-table">
          <thead>
            <tr>
              <th>酸碱异常</th>
              <th>常见机制</th>
              <th>床旁调整动作</th>
            </tr>
          </thead>
          <tbody>
            <tr>
              <td><strong>代谢性碱中毒</strong><br />(pH > 7.45, HCO₃⁻ ↑)</td>
              <td>进入体内的枸橼酸过多，代谢产碱超过清除</td>
              <td>① 下调或暂停 5% NaHCO₃；<br />② <strong>增加透析液/后稀释流速</strong>（多清除枸橼酸）；<br />③ 适当<strong>降低血流速 Qb</strong>（同步降枸橼酸流速）。</td>
            </tr>
            <tr>
              <td><strong>代谢性酸中毒</strong><br />(tCa/iCa < 2.5，无蓄积)</td>
              <td>枸橼酸供碱不足或废液清除 HCO₃⁻ 过多</td>
              <td>① 上调 5% NaHCO₃ 输注速度；<br />② 必要时略调低透析液流速或提高血流速 Qb（同步增枸橼酸）。</td>
            </tr>
            <tr>
              <td><strong>高阴离子间隙代酸</strong><br />(tCa/iCa ≥ 2.5，伴低钙)</td>
              <td><strong>枸橼酸蓄积！</strong>（肝衰/休克无法代谢产碱）</td>
              <td><strong>立即减量或停用枸橼酸！</strong>增补钙剂、增加废液清除，改换无抗凝或甲磺酸萘莫司他。</td>
            </tr>
          </tbody>
        </table>
      </div>
    </section>

    <!-- Heparin APTT Titration -->
    <section class="card">
      <div class="card-header">
        <h2 class="card-title">普通肝素 APTT 滴定助手</h2>
        <span class="badge badge-${t.apttAction.level}">目标 45–60 s</span>
      </div>
      <div class="field" style="max-width:220px;">
        <label>当前 APTT <span class="unit">秒 (s)</span></label>
        <input type="number" class="input" data-field="aptt" value="${state.aptt}" min="15" max="180" step="1" />
      </div>
      <div class="alert alert-${t.apttAction.level}" style="margin-top:10px;">
        <strong>${t.apttAction.title}</strong><br />
        ${t.apttAction.detail}
      </div>
    </section>
  `;
}

/* ==================== VIEW 4: PROTOCOLS & TROUBLESHOOTING ==================== */
function renderProtocolsView() {
  return `
    <!-- Quick Anticoagulation Decision Tree -->
    <section class="card card-highlight">
      <div class="card-header">
        <h2 class="card-title">ICU CRRT 抗凝方式快速决策路径</h2>
        <span class="badge badge-primary">KDIGO 指南</span>
      </div>
      <ul class="bullet-list" style="margin-top:0;">
        <li><strong>第一步（无枸橼酸禁忌）</strong>：无论有无出血风险，均首选 <strong>局部枸橼酸抗凝（优先 0.5% 枸橼酸钠血滤置换液 5000mL）</strong>。</li>
        <li><strong>第二步（存在枸橼酸禁忌：重度肝衰 / 严重休克高乳酸）</strong>：
          <br />• 无高出血风险 → 选 <strong>普通肝素 (UFH)</strong> 或低分子肝素；
          <br />• 合并高出血风险 / 活动性出血 → 选 <strong>甲磺酸萘莫司他 (NM)</strong> 或 <strong>无抗凝方案</strong>（高血流速 + 100% 前稀释）。</li>
        <li><strong>第三步（确诊或怀疑 HIT）</strong>：停用一切肝素制剂 → 选 <strong>局部枸橼酸</strong>、<strong>阿加曲班</strong> 或 <strong>甲磺酸萘莫司他</strong>。</li>
      </ul>
    </section>

    <!-- 0.5% vs 4% Comparison Table -->
    <section class="card">
      <div class="card-header">
        <div>
          <h2 class="card-title">0.5% 枸橼酸置换液 vs 4% 枸橼酸钠对比</h2>
          <p class="card-subtitle">基于药品说明书与临床费用/护理效率对比</p>
        </div>
      </div>
      <div class="table-wrap">
        <table class="data-table">
          <thead>
            <tr>
              <th>对比维度</th>
              <th>0.5% 枸橼酸钠血滤置换液 (5000mL)</th>
              <th>传统 4% 枸橼酸钠 (200mL)</th>
            </tr>
          </thead>
          <tbody>
            ${COMPARISON_ROWS.map(r => `
              <tr>
                <td><strong>${r.item}</strong></td>
                <td>${r.a}</td>
                <td>${r.b}</td>
              </tr>
            `).join('')}
          </tbody>
        </table>
      </div>
    </section>

    <!-- All Anticoagulation Protocols Accordion -->
    <section>
      <h2 class="card-title" style="margin:4px 2px 8px;">各抗凝方案详解（点击展开）</h2>
      ${ANTICOAG_PROTOCOLS.map((p, idx) => `
        <details class="accordion" ${idx === 0 ? 'open' : ''}>
          <summary>
            <span>${p.shortName}</span>
            <span class="badge ${p.badgeClass}">${p.tag}</span>
          </summary>
          <div class="accordion-body">
            <p style="margin:0 0 8px;font-size:13px;color:var(--text);">${p.summary}</p>
            <div class="kv-list">
              <div class="kv-row"><span class="kv-key">适应症</span><span class="kv-val" style="font-weight:500;">${p.indications}</span></div>
              <div class="kv-row"><span class="kv-key">禁忌/慎用</span><span class="kv-val" style="font-weight:500;">${p.contraindications}</span></div>
              <div class="kv-row"><span class="kv-key">控制目标</span><span class="kv-val">${p.target}</span></div>
              <div class="kv-row"><span class="kv-key">监测频次</span><span class="kv-val" style="font-weight:500;">${p.monitoring}</span></div>
            </div>
            <ul class="bullet-list" style="margin-top:8px;">
              ${p.pearls.map(item => `<li>${item}</li>`).join('')}
            </ul>
          </div>
        </details>
      `).join('')}
    </section>

    <!-- Pressure Alarms & Troubleshooting -->
    <section>
      <h2 class="card-title" style="margin:6px 2px 8px;">常见管路压力报警速查</h2>
      ${TROUBLESHOOTING_ITEMS.map(item => `
        <details class="accordion">
          <summary><span>${item.title}</span></summary>
          <div class="accordion-body">
            <p style="margin:0 0 6px;font-size:12.5px;color:var(--text-muted);"><strong>临床意义：</strong>${item.meaning}</p>
            <ul class="bullet-list">
              ${item.actions.map(a => `<li>${a}</li>`).join('')}
            </ul>
          </div>
        </details>
      `).join('')}
    </section>

    <div style="margin-top:4px;">
      <button class="action-btn action-btn-outline" id="btn-reset-all">恢复所有默认示例参数</button>
    </div>
  `;
}

/* ==================== RENDER & EVENT BINDING ==================== */
function render() {
  if (currentTab === 'prescribe') {
    mainEl.innerHTML = renderPrescribeView();
  } else if (currentTab === 'fluid') {
    mainEl.innerHTML = renderFluidView();
  } else if (currentTab === 'titrate') {
    mainEl.innerHTML = renderTitrateView();
  } else {
    mainEl.innerHTML = renderProtocolsView();
  }

  navBtns.forEach(btn => {
    btn.classList.toggle('active', btn.dataset.tab === currentTab);
  });

  bindEvents();
}

function bindEvents() {
  // Numeric / select inputs
  mainEl.querySelectorAll('[data-field]').forEach(el => {
    const field = el.dataset.field;
    const handler = (e) => {
      let val = e.target.value;
      if (field === 'postHasCalcium') {
        val = val === 'true';
      } else if (el.type === 'number') {
        if (val === '') return;
        val = Number(val);
      }
      updateState({ [field]: val }, true);
    };
    el.addEventListener('change', handler);
  });

  // Modality segmented buttons
  mainEl.querySelectorAll('[data-modality]').forEach(btn => {
    btn.addEventListener('click', () => {
      const modality = btn.dataset.modality;
      const rec = recommendPrescription({ ...state, modality });
      updateState({ modality, ...rec });
    });
  });

  // Anticoag chips
  mainEl.querySelectorAll('[data-anticoag]').forEach(btn => {
    btn.addEventListener('click', () => {
      const anticoag = btn.dataset.anticoag;
      const rec = recommendPrescription({ ...state, anticoag });
      const isRca = anticoag === 'citrate05' || anticoag === 'citrate4';
      updateState({
        anticoag,
        ...rec,
        isRcaActive: isRca,
        titrateAnticoag: anticoag === 'citrate4' ? 'citrate4' : 'citrate05',
        currentCitFlow: anticoag === 'citrate4' ? rec.citrate4Rate : rec.qPre
      });
      showToast(`已切换抗凝方式并自动配平流速`);
    });
  });

  // Auto balance button
  const btnAuto = document.getElementById('btn-auto-balance');
  if (btnAuto) {
    btnAuto.addEventListener('click', () => {
      const rec = recommendPrescription(state);
      updateState(rec);
      showToast('已按体重、目标剂量及抗凝方案配平流速');
    });
  }

  // Copy order summary
  const btnCopy = document.getElementById('btn-copy-order');
  if (btnCopy) {
    btnCopy.addEventListener('click', async () => {
      const calc = calculatePrescription(state);
      const text = formatOrderSummary(state, calc);
      try {
        await navigator.clipboard.writeText(text);
        showToast('处方摘要已复制到剪贴板');
      } catch {
        showToast('复制失败，请长按摘要区域手动复制');
      }
    });
  }

  // Sync to fluid tab
  const btnSyncFluid = document.getElementById('btn-sync-fluid');
  if (btnSyncFluid) {
    btnSyncFluid.addEventListener('click', () => {
      const convFlow = state.anticoag === 'citrate05'
        ? (Number(state.qPost) || 0) + (Number(state.qDial) || 0)
        : (Number(state.qPre) || 0) + (Number(state.qPost) || 0) + (Number(state.qDial) || 0);
      const isRca = state.anticoag === 'citrate05' || state.anticoag === 'citrate4';
      updateState({ fluidFlowTotal: convFlow, isRcaActive: isRca }, false);
      currentTab = 'fluid';
      render();
      window.scrollTo({ top: 0, behavior: 'smooth' });
      showToast(`已同步常规基础液流速 (${convFlow} mL/h)`);
    });
  }

  // Fluid KCl concentration toggle (10% vs 15%)
  mainEl.querySelectorAll('[data-kcl-type]').forEach(btn => {
    btn.addEventListener('click', () => {
      updateState({ kclConcType: btn.dataset.kclType });
    });
  });

  // Fluid RCA active toggle
  mainEl.querySelectorAll('[data-rca-active]').forEach(btn => {
    btn.addEventListener('click', () => {
      updateState({ isRcaActive: btn.dataset.rcaActive === 'true' });
    });
  });

  // Titrate anticoag type toggle
  mainEl.querySelectorAll('[data-titrate-type]').forEach(btn => {
    btn.addEventListener('click', () => {
      const type = btn.dataset.titrateType;
      updateState({
        titrateAnticoag: type,
        currentCitFlow: type === 'citrate05' ? 1300 : 180
      });
    });
  });

  // Reset all button
  const btnReset = document.getElementById('btn-reset-all');
  if (btnReset) {
    btnReset.addEventListener('click', () => {
      state = { ...DEFAULT_STATE };
      saveState(state);
      render();
      showToast('已恢复所有默认示例参数');
    });
  }
}

/* ==================== INIT ==================== */
navBtns.forEach(btn => {
  btn.addEventListener('click', () => {
    currentTab = btn.dataset.tab;
    render();
    window.scrollTo({ top: 0, behavior: 'smooth' });
  });
});

// Theme init & toggle
let currentTheme = loadTheme();
applyTheme(currentTheme);
btnTheme.addEventListener('click', () => {
  currentTheme = currentTheme === 'dark' ? 'light' : 'dark';
  saveTheme(currentTheme);
  applyTheme(currentTheme);
});

// PWA install prompt
window.addEventListener('beforeinstallprompt', (e) => {
  e.preventDefault();
  deferredPrompt = e;
  btnInstall.classList.remove('hidden');
});

btnInstall.addEventListener('click', async () => {
  if (!deferredPrompt) return;
  deferredPrompt.prompt();
  await deferredPrompt.userChoice;
  deferredPrompt = null;
  btnInstall.classList.add('hidden');
});

// Register Service Worker
if ('serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('./sw.js').catch(() => {});
  });
}

render();
