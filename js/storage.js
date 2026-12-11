// Local persistence for CRRT PWA settings & inputs
const STORAGE_KEY = 'crrt_pwa_state_v1';
const THEME_KEY = 'crrt_pwa_theme';

export const DEFAULT_STATE = {
  // Patient & Prescription
  weight: 65,
  hct: 30,
  targetDose: 25,
  modality: 'CVVH', // CVVH | CVVHDF | CVVHD | SCUF
  anticoag: 'citrate05', // citrate05 | citrate4 | ufh | lmwh | nafamostat | argatroban | none
  qb: 130, // mL/min
  qPre: 1300, // mL/h
  qPost: 700, // mL/h
  qDial: 0, // mL/h
  qUf: 100, // mL/h
  citrate4Rate: 180, // mL/h (when using 4% citrate)
  postHasCalcium: true, // whether post-dilution/dialysate uses standard Ca-containing 4000mL fluid
  calciumAgent: 'ca_gluc_10', // ca_gluc_10 | cacl2_5 | cacl2_10

  // Fluid compounding (shared + 5000mL citrate05 + 4000mL base bag)
  kclConcType: 'kcl_10', // kcl_10 (10% KCl) | kcl_15 (15% KCl)
  patientK: 4.2,
  patientNa: 140,
  patientHco3: 22,
  patientMg: 0.85,
  patientGlu: 7.5,
  targetNa24h: 140,
  fluidFlowTotal: 2000, // mL/h total conventional base fluid flow (for 5% NaHCO3 rate)
  isRcaActive: true,

  // Bedside titration
  titrateAnticoag: 'citrate05',
  postIca: 0.32,
  sysIca: 1.08,
  totalCa: 2.25,
  lactate: 1.8,
  arterialPh: 7.38,
  aptt: 52,
  currentCitFlow: 1300,
  currentCaRate: 6
};

export function loadState() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return { ...DEFAULT_STATE };
    const parsed = { ...DEFAULT_STATE, ...JSON.parse(raw) };
    if (parsed.anticoag === 'lmwh') parsed.anticoag = 'enoxaparin';
    return parsed;
  } catch {
    return { ...DEFAULT_STATE };
  }
}

export function saveState(state) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    // ignore quota errors
  }
}

export function loadTheme() {
  try {
    return localStorage.getItem(THEME_KEY) || 'light';
  } catch {
    return 'light';
  }
}

export function saveTheme(theme) {
  try {
    localStorage.setItem(THEME_KEY, theme);
  } catch {
    // ignore
  }
}
