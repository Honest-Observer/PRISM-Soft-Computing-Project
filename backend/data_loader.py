"""
data_loader.py
Loads the Kaggle KTAS dataset from backend/data/ or synthesizes a deterministic
1,267-record fallback with realistic marginal distributions.

Observable pre-hospital attributes (C_obs):
  age_granule   : PEDIATRIC / ADULT / ELDERLY
  mental_granule: ALERT / VERBAL_DROWSY / PAIN_UNRESPONSIVE
  trauma_granule: NONE_MINOR / MODERATE_INJURY / SEVERE_TRAUMA_HEMORRHAGE
  resp_granule  : NORMAL_BREATHING / LABORED_FAST / GASPING_CRITICAL

Decision attribute (D): KTAS_expert (1–5)
Benchmark-only column: KTAS_RN
All post-outcome leakage columns are dropped immediately.
"""
import os
import numpy as np
import pandas as pd
from pathlib import Path

DATA_DIR = Path(__file__).parent / "data"
LEAKAGE_COLS = [
    "Disposition", "Length of stay_min", "KTAS duration_min",
    "mistriage", "Error_group", "Patients number per hour",
]
HIDDEN_VITALS = ["SBP", "DBP", "HR", "BT", "Saturation"]
N_RECORDS = 1267
SEED = 42

# Marginal distributions for synthetic fallback (from published KTAS statistics)
KTAS_DIST      = [0.08, 0.15, 0.32, 0.27, 0.18]   # KTAS 1-5 proportions
AGE_DIST       = [0.12, 0.65, 0.23]                 # PEDIATRIC / ADULT / ELDERLY
MENTAL_DIST    = [0.55, 0.28, 0.17]                 # ALERT / VERBAL_DROWSY / PAIN_UNR
TRAUMA_DIST    = [0.52, 0.31, 0.17]                 # NONE_MINOR / MODERATE / SEVERE
RESP_DIST      = [0.60, 0.25, 0.15]                 # NORMAL / LABORED / GASPING

AGE_GRANULES    = ["PEDIATRIC", "ADULT", "ELDERLY"]
MENTAL_GRANULES = ["ALERT", "VERBAL_DROWSY", "PAIN_UNRESPONSIVE"]
TRAUMA_GRANULES = ["NONE_MINOR", "MODERATE_INJURY", "SEVERE_TRAUMA_HEMORRHAGE"]
RESP_GRANULES   = ["NORMAL_BREATHING", "LABORED_FAST", "GASPING_CRITICAL"]


def _discretize_age(age):
    if age < 16:
        return "PEDIATRIC"
    if age <= 64:
        return "ADULT"
    return "ELDERLY"


def _discretize_mental(mental_code):
    """AVPU: 1=Alert, 2=Verbal, 3=Pain, 4=Unresponsive"""
    if mental_code <= 1:
        return "ALERT"
    if mental_code == 2:
        return "VERBAL_DROWSY"
    return "PAIN_UNRESPONSIVE"


def _discretize_resp(rr):
    if 12 <= rr <= 20:
        return "NORMAL_BREATHING"
    if (21 <= rr <= 28) or (9 <= rr <= 11):
        return "LABORED_FAST"
    return "GASPING_CRITICAL"


def _discretize_trauma(injury, nrs_pain, chief=""):
    """injury: 0=No, 1=Yes; nrs_pain: 0-10"""
    chief_low = str(chief).lower()
    high_risk_keywords = ["chest", "head", "vascular", "haemorrhage", "hemorrhage",
                          "stroke", "cardiac", "MI", "drowning", "neck"]
    is_high_risk = any(kw in chief_low for kw in high_risk_keywords)
    if injury == 1 and (nrs_pain >= 8 or is_high_risk):
        return "SEVERE_TRAUMA_HEMORRHAGE"
    if injury == 1 or 4 <= nrs_pain <= 7:
        return "MODERATE_INJURY"
    return "NONE_MINOR"


def load_ktas_dataset():
    """
    Attempts to load the real Kaggle CSV. Falls back to deterministic synthesis.
    Returns (df_granules, source_label) where df_granules has columns:
      [age_granule, mental_granule, trauma_granule, resp_granule, KTAS_expert, KTAS_RN]
    """
    csv_candidates = list(DATA_DIR.glob("*.csv"))
    if csv_candidates:
        path = csv_candidates[0]
        try:
            # Try semicolon then comma delimiter; handle encoding
            for sep in [";", ","]:
                for enc in ["utf-8", "latin-1"]:
                    try:
                        df = pd.read_csv(path, sep=sep, encoding=enc)
                        if "KTAS_expert" in df.columns and len(df) > 10:
                            df = _preprocess_real(df)
                            return df, "Kaggle KTAS"
                    except Exception:
                        continue
        except Exception:
            pass

    return _synthesize_deterministic(), "Deterministic KTAS Emulation"


def _safe_float(val, default=0.0):
    try:
        if pd.isna(val):
            return default
        s = str(val).strip()
        if s in ('#NULL!', '?', '', 'nan', 'NULL', 'None', '-'):
            return default
        return float(s)
    except (ValueError, TypeError):
        return default


def _safe_int(val, default=0):
    try:
        return int(_safe_float(val, default))
    except (ValueError, TypeError):
        return default


def _preprocess_real(df: pd.DataFrame) -> pd.DataFrame:
    # Drop leakage columns that happen to exist
    df = df.drop(columns=[c for c in LEAKAGE_COLS if c in df.columns], errors='ignore')
    
    rows = []
    for _, row in df.iterrows():
        ktas_expert = _safe_int(row.get("KTAS_expert"), 0)
        if ktas_expert < 1 or ktas_expert > 5:
            continue
        
        age = _safe_float(row.get("Age"), 35.0)
        mental_code = _safe_int(row.get("Mental"), 1)
        injury = _safe_int(row.get("Injury"), 0)
        nrs_pain = _safe_float(row.get("NRS_pain"), 0.0)
        chief = str(row.get("Chief_complain", ""))
        rr = _safe_float(row.get("RR"), 16.0)
        ktas_rn = _safe_int(row.get("KTAS_RN"), ktas_expert)
        if ktas_rn < 1 or ktas_rn > 5:
            ktas_rn = ktas_expert

        rows.append({
            "age_granule": _discretize_age(age),
            "mental_granule": _discretize_mental(mental_code),
            "trauma_granule": _discretize_trauma(injury, nrs_pain, chief),
            "resp_granule": _discretize_resp(rr),
            "KTAS_expert": ktas_expert,
            "KTAS_RN": ktas_rn,
        })
    return pd.DataFrame(rows)


def _synthesize_deterministic() -> pd.DataFrame:
    """
    Generates 1,267 synthetic KTAS records with seeded RNG preserving realistic
    boundary region overlaps: patients with similar bystander granules can have
    different KTAS labels (caused by hidden hospital vitals), creating the Boundary Regions
    that Phase 2 must navigate.
    """
    rng = np.random.default_rng(SEED)
    n = N_RECORDS
    rows = []

    # Joint distribution: higher severity granules correlate with lower KTAS numbers
    for _ in range(n):
        ktas = rng.choice(5, p=KTAS_DIST) + 1  # 1–5

        # Conditional distributions: sicker patients more likely in worse granules
        if ktas <= 2:
            age_p     = [0.15, 0.40, 0.45]
            mental_p  = [0.10, 0.30, 0.60]
            trauma_p  = [0.10, 0.30, 0.60]
            resp_p    = [0.10, 0.25, 0.65]
        elif ktas == 3:
            age_p     = [0.12, 0.65, 0.23]
            mental_p  = [0.45, 0.35, 0.20]
            trauma_p  = [0.40, 0.40, 0.20]
            resp_p    = [0.50, 0.35, 0.15]
        else:
            age_p     = [0.10, 0.75, 0.15]
            mental_p  = [0.75, 0.20, 0.05]
            trauma_p  = [0.70, 0.25, 0.05]
            resp_p    = [0.80, 0.15, 0.05]

        age_g    = rng.choice(AGE_GRANULES, p=age_p)
        mental_g = rng.choice(MENTAL_GRANULES, p=mental_p)
        trauma_g = rng.choice(TRAUMA_GRANULES, p=trauma_p)
        resp_g   = rng.choice(RESP_GRANULES, p=resp_p)

        # Nurse triage: has realistic 15% error rate vs expert
        ktas_rn = ktas
        if rng.random() < 0.15:
            ktas_rn = int(np.clip(ktas + rng.choice([-1, 1]), 1, 5))

        rows.append({
            "age_granule": age_g,
            "mental_granule": mental_g,
            "trauma_granule": trauma_g,
            "resp_granule": resp_g,
            "KTAS_expert": ktas,
            "KTAS_RN": ktas_rn,
        })

    return pd.DataFrame(rows)

