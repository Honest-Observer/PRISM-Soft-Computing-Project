"""
phase1_mamdani_fis.py
Pure NumPy Mamdani Fuzzy Inference System for PRISM-SC.

Inputs (continuous sliders, 0–10 or 0–100):
  x_resp    : Breathing severity  [0, 10]
  x_mental  : Consciousness loss  [0, 10]
  x_trauma  : Visible trauma      [0, 10]
  x_age     : Patient age (years) [0, 100]

Output:
  U_base ∈ [0, 100]  — Base Physiological Urgency Score
  risk_label          — Linguistic tier label
  required_specialty  — Hospital specialty routing tag

27-rule Mamdani knowledge base with Min T-norm, Max S-norm aggregation,
age vulnerability demographic escalation, and Centroid of Area defuzzification.
All membership functions are piecewise linear (NumPy vectorized).
"""
import numpy as np

# ─── Membership function primitives ───────────────────────────────────────────

def trimf(x: np.ndarray, params: list) -> np.ndarray:
    """Triangular membership: params = [a, b, c]"""
    a, b, c = params
    with np.errstate(divide='ignore', invalid='ignore'):
        left  = np.where(b > a, (x - a) / (b - a), 0.0)
        right = np.where(c > b, (c - x) / (c - b), 0.0)
    return np.clip(np.minimum(left, right), 0.0, 1.0)


def trapmf(x: np.ndarray, params: list) -> np.ndarray:
    """Trapezoidal membership: params = [a, b, c, d]"""
    a, b, c, d = params
    with np.errstate(divide='ignore', invalid='ignore'):
        left  = np.where(b > a, (x - a) / (b - a), 1.0 if a == b else 0.0)
        top   = np.ones_like(x, dtype=float)
        right = np.where(d > c, (d - x) / (d - c), 1.0 if c == d else 0.0)
    return np.clip(np.minimum(np.minimum(left, top), right), 0.0, 1.0)


# ─── Membership function definitions ──────────────────────────────────────────

def mu_resp(x):
    """Breathing severity [0,10]: Normal / Labored / Gasping"""
    return {
        "Normal":  trapmf(np.array([x]), [0,  0,   2.0, 4.0])[0],
        "Labored": trimf( np.array([x]), [2.5, 5.0, 7.5])[0],
        "Gasping": trapmf(np.array([x]), [6.0, 8.0, 10.0, 10.0])[0],
    }


def mu_mental(x):
    """Consciousness [0,10]: Alert / Drowsy / Unresponsive"""
    return {
        "Alert":        trapmf(np.array([x]), [0, 0, 2.0, 4.0])[0],
        "Drowsy":       trimf( np.array([x]), [2.5, 5.0, 7.5])[0],
        "Unresponsive": trapmf(np.array([x]), [6.0, 8.0, 10.0, 10.0])[0],
    }


def mu_trauma(x):
    """Visible trauma [0,10]: Minor / Moderate / Severe"""
    return {
        "Minor":    trapmf(np.array([x]), [0, 0, 2.0, 4.0])[0],
        "Moderate": trimf( np.array([x]), [2.5, 5.0, 7.5])[0],
        "Severe":   trapmf(np.array([x]), [6.0, 8.0, 10.0, 10.0])[0],
    }


def mu_age(x):
    """Age [0,120]: Pediatric / Adult / Elderly"""
    return {
        "Pediatric": trapmf(np.array([x]), [0, 0, 8, 16])[0],
        "Adult":     trapmf(np.array([x]), [12, 22, 55, 68])[0],
        "Elderly":   trapmf(np.array([x]), [60, 72, 120, 120])[0],
    }


# ─── Output membership functions (universe [0,100]) ───────────────────────────

OUTPUT_GRID = np.linspace(0, 100, 201)   # 201-point integration grid

OUTPUT_MFS = {
    "T5_NonUrgent": lambda u: trapmf(u, [0,  0,  12, 25]),
    "T4_LowUrgent": lambda u: trimf( u, [18, 32, 46]),
    "T3_Urgent":    lambda u: trimf( u, [38, 54, 70]),
    "T2_Emergency": lambda u: trimf( u, [62, 76, 90]),
    "T1_Critical":  lambda u: trapmf(u, [82, 92, 100, 100]),
}

TIER_ORDER = ["T5_NonUrgent", "T4_LowUrgent", "T3_Urgent", "T2_Emergency", "T1_Critical"]
TIER_LABELS = {
    "T5_NonUrgent": "Non-Urgent",
    "T4_LowUrgent": "Low-Urgent",
    "T3_Urgent":    "Urgent",
    "T2_Emergency": "Emergency",
    "T1_Critical":  "Critical Resus",
}

# Consequent mapping by severity index S' → tier index (0=T5 .. 4=T1)
def _severity_to_tier_idx(s_prime: int) -> int:
    if s_prime <= 1:  return 0  # T5
    if s_prime <= 3:  return 1  # T4
    if s_prime <= 5:  return 2  # T3
    if s_prime <= 7:  return 3  # T2
    return 4                    # T1


RESP_SETS    = ["Normal", "Labored", "Gasping"]
MENTAL_SETS  = ["Alert", "Drowsy", "Unresponsive"]
TRAUMA_SETS  = ["Minor", "Moderate", "Severe"]


def _determine_specialty(x_trauma, x_resp, x_mental, chief_tag="GENERAL_ER"):
    """Derive required hospital specialty from clinical cues."""
    if chief_tag in ("TRAUMA_SURGERY",) or x_trauma >= 7.5:
        return "TRAUMA_SURGERY"
    if x_resp >= 7.0 or chief_tag == "CARDIAC_RESPIRATORY":
        return "CARDIAC_RESPIRATORY"
    if x_mental >= 7.5 or chief_tag == "NEURO_STROKE":
        return "NEURO_STROKE"
    return "GENERAL_ER"


# ─── Main inference function ───────────────────────────────────────────────────

def run_mamdani_fis(x_resp: float, x_mental: float, x_trauma: float,
                    x_age: float, chief_tag: str = "GENERAL_ER") -> dict:
    """
    Execute the full 27-rule Mamdani FIS.

    Returns a dict with:
      u_base            : float ∈ [0,100]
      risk_label        : str
      fired_rules       : list of dicts (rule#, antecedents, alpha, consequent)
      memberships       : {resp: {..}, mental: {..}, trauma: {..}, age: {..}}
      agg_curve_x       : list[float] — OUTPUT_GRID
      agg_curve_y       : list[float] — aggregated membership values
      required_specialty: str
    """
    # 1. Fuzzify inputs (with defensive clipping to safe domain)
    x_resp = float(np.clip(float(x_resp), 0.0, 10.0))
    x_mental = float(np.clip(float(x_mental), 0.0, 10.0))
    x_trauma = float(np.clip(float(x_trauma), 0.0, 10.0))
    x_age = float(np.clip(float(x_age), 0.0, 120.0))
    chief_tag = str(chief_tag).strip() or "GENERAL_ER"

    mresp   = mu_resp(x_resp)
    mmental = mu_mental(x_mental)
    mtrauma = mu_trauma(x_trauma)
    mage    = mu_age(x_age)

    # Age vulnerability shift
    age_shift = 1 if max(mage["Pediatric"], mage["Elderly"]) >= 0.5 else 0

    # 2. Build 27-rule matrix and evaluate each rule
    fired_rules = []
    agg = np.zeros(201)   # aggregated output membership curve

    rule_num = 0
    for i, rs in enumerate(RESP_SETS):
        for j, ms in enumerate(MENTAL_SETS):
            for k, ts in enumerate(TRAUMA_SETS):
                rule_num += 1
                alpha = min(mresp[rs], mmental[ms], mtrauma[ts])  # Min T-norm

                S_r = 2*i + 2*j + k
                S_prime = S_r + age_shift
                tier_idx = _severity_to_tier_idx(S_prime)
                tier_name = TIER_ORDER[tier_idx]

                # Clipped consequent curve
                cons_curve = np.minimum(alpha, OUTPUT_MFS[tier_name](OUTPUT_GRID))
                agg = np.maximum(agg, cons_curve)   # Max S-norm aggregation

                rule_info = {
                    "rule_num": rule_num,
                    "breathing": rs,
                    "breathing_mu": float(mresp[rs]),
                    "consciousness": ms,
                    "consciousness_mu": float(mmental[ms]),
                    "trauma": ts,
                    "trauma_mu": float(mtrauma[ts]),
                    "alpha": float(alpha),
                    "consequent": tier_name,
                    "consequent_label": TIER_LABELS[tier_name],
                }
                fired_rules.append(rule_info)

    # 3. Centroid of Area (COA) defuzzification
    denom = float(np.sum(agg))
    if denom > 1e-9:
        u_base = float(np.sum(OUTPUT_GRID * agg) / denom)
    else:
        u_base = 0.0

    # 4. Determine risk label from U_base
    if u_base >= 82:    risk_label = "Critical Resus"
    elif u_base >= 62:  risk_label = "Emergency"
    elif u_base >= 38:  risk_label = "Urgent"
    elif u_base >= 18:  risk_label = "Low-Urgent"
    else:               risk_label = "Non-Urgent"

    return {
        "u_base": float(round(u_base, 2)),
        "risk_label": risk_label,
        "fired_rules": fired_rules,
        "memberships": {
            "resp":   {k: float(round(float(v), 4)) for k, v in mresp.items()},
            "mental": {k: float(round(float(v), 4)) for k, v in mmental.items()},
            "trauma": {k: float(round(float(v), 4)) for k, v in mtrauma.items()},
            "age":    {k: float(round(float(v), 4)) for k, v in mage.items()},
        },
        "agg_curve_x": OUTPUT_GRID.tolist(),
        "agg_curve_y": agg.tolist(),
        "required_specialty": _determine_specialty(x_trauma, x_resp, x_mental, chief_tag),
    }

