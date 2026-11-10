"""
phase2_rough_set_engine.py
Pawlak & Variable-Precision Rough Set (VPRS) engine for PRISM-SC.

Given the caller's 4 observable attribute granules, this engine:
1. Builds equivalence granules via Indiscernibility Relation IND(C_obs)
   over the historical KTAS dataset.
2. Computes rough membership μ_Rough(x, D_k) for KTAS levels 1–5.
3. Classifies via VPRS Lower Approximation (β=0.75) or resolves
   Boundary Region ambiguity using Phase 1's Fuzzy Urgency Score (U_base).
4. Returns the final KTAS triage tier, composite priority weight W_p,
   and full audit trail for the White-Box Inspector.
"""
import numpy as np
import pandas as pd
from typing import Optional

BETA = 0.75          # VPRS certainty threshold
MIN_GRANULE_SIZE = 5  # Minimum historical patients needed in a granule
BOUNDARY_THRESHOLD = 70.0  # U_base threshold for escalation in Boundary Region

OBS_ATTRIBUTES = ["age_granule", "mental_granule", "trauma_granule", "resp_granule"]


class RoughSetEngine:
    def __init__(self, df_granules: pd.DataFrame):
        """
        df_granules: DataFrame with columns
          [age_granule, mental_granule, trauma_granule, resp_granule,
           KTAS_expert, KTAS_RN]
        """
        self.df = df_granules.copy()
        self._build_granule_index()
        self._compute_attribute_significance()

    def _build_granule_index(self):
        """
        Partition universe U into equivalence classes under IND(C_obs).
        self._granule_map: tuple(age,mental,trauma,resp) → list of row indices
        """
        self._granule_map: dict[tuple, list] = {}
        for idx, row in self.df.iterrows():
            key = (row["age_granule"], row["mental_granule"],
                   row["trauma_granule"], row["resp_granule"])
            self._granule_map.setdefault(key, []).append(idx)

    def _compute_attribute_significance(self):
        r"""
        Rough Set attribute significance σ_c:
        σ_c = 1 - γ(C_obs \ {c}) / γ(C_obs)
        where γ = |POS_C(D)| / |U| (dependency degree, fraction of universe
        in Lower Approximation).
        We approximate by measuring how much classification uncertainty
        increases when each attribute is dropped.
        """
        self.full_dependency = self._dependency_degree(OBS_ATTRIBUTES)
        self.attr_significance = {}
        for drop_attr in OBS_ATTRIBUTES:
            reduced = [a for a in OBS_ATTRIBUTES if a != drop_attr]
            dep_reduced = self._dependency_degree(reduced)
            self.attr_significance[drop_attr] = round(
                self.full_dependency - dep_reduced, 4)

    def _dependency_degree(self, attributes: list) -> float:
        """
        γ(C, D) = |POS_C(D)| / |U|
        A patient x is in POS_C(D) iff their equivalence class (under attrs)
        is fully contained in one KTAS class (Pawlak Lower Approximation).
        """
        if not attributes:
            return 0.0
        pos_count = 0
        grouped = self.df.groupby(attributes)["KTAS_expert"]
        for _, group in grouped:
            vals = group.values
            if len(np.unique(vals)) == 1:
                pos_count += len(vals)
        return pos_count / len(self.df)

    # ─── Main classification function ──────────────────────────────────────

    def classify(self, age_granule: str, mental_granule: str,
                 trauma_granule: str, resp_granule: str,
                 u_base: float) -> dict:
        """
        Classify a new 911 call using Rough Set granule lookup.

        Returns full audit dict:
          granule_key        : dict
          matched_count      : int (after any reduct)
          relaxed_attribute  : str | None
          class_distribution : {ktas: count}
          rough_memberships  : {ktas: float}
          region_type        : "LOWER_APPROX" | "BOUNDARY_REGION"
          lower_classes      : [int]   (VPRS β=0.75 lower approx classes)
          upper_classes      : [int]   (plausible ≥10% classes)
          ktas_final         : int
          resolution_reason  : str
          composite_weight   : float
          if_then_rule       : str
        """
        # Defensive sanitization
        try:
            u_base = float(u_base)
            if np.isnan(u_base):
                u_base = 50.0
        except (ValueError, TypeError):
            u_base = 50.0

        age_granule = str(age_granule).strip().upper()
        mental_granule = str(mental_granule).strip().upper()
        trauma_granule = str(trauma_granule).strip().upper()
        resp_granule = str(resp_granule).strip().upper()

        granule_key = {
            "age_granule": age_granule,
            "mental_granule": mental_granule,
            "trauma_granule": trauma_granule,
            "resp_granule": resp_granule,
        }
        full_key = (age_granule, mental_granule, trauma_granule, resp_granule)
        relaxed_attribute = None

        # Step 1: Look up full 4-attribute granule
        indices = self._granule_map.get(full_key, [])

        # Step 2: Reduct Attribute Relaxation if granule is too small
        if len(indices) < MIN_GRANULE_SIZE:
            least_sig = min(self.attr_significance,
                            key=lambda a: self.attr_significance[a])
            relaxed_attribute = least_sig
            # Build 3-attribute key (drop least significant)
            reduced_attrs = [a for a in OBS_ATTRIBUTES if a != least_sig]
            reduced_vals = {
                "age_granule": age_granule,
                "mental_granule": mental_granule,
                "trauma_granule": trauma_granule,
                "resp_granule": resp_granule,
            }
            reduced_key = tuple(reduced_vals[a] for a in reduced_attrs)
            # Build reduced granule map
            reduced_map: dict[tuple, list] = {}
            for key, idxs in self._granule_map.items():
                r_key = tuple(
                    {"age_granule": key[0], "mental_granule": key[1],
                     "trauma_granule": key[2], "resp_granule": key[3]}[a]
                    for a in reduced_attrs
                )
                reduced_map.setdefault(r_key, []).extend(idxs)
            indices = reduced_map.get(reduced_key, [])

        # Step 3: Compute class distribution and rough memberships
        if len(indices) == 0:
            # Fallback: use entire dataset distribution
            indices = list(self.df.index)
            relaxed_attribute = "all_attributes_fallback"

        ktas_vals = self.df.loc[indices, "KTAS_expert"].values
        total = int(len(ktas_vals))
        class_distribution = {}
        rough_memberships = {}
        for k in range(1, 6):
            count = int(np.sum(ktas_vals == k))
            class_distribution[int(k)] = int(count)
            rough_memberships[int(k)] = float(round(count / total, 4)) if total > 0 else 0.0

        # Step 4: VPRS Lower Approximation (β = 0.75)
        lower_classes = [int(k) for k, mu in rough_memberships.items() if mu >= BETA]
        upper_classes = [int(k) for k, mu in rough_memberships.items() if mu >= 0.10]
        max_mu = float(max(rough_memberships.values()))

        # Step 5: Classification decision
        if lower_classes:
            # Lower Approximation: certain classification
            best_idx = int(np.argmax([rough_memberships[k] for k in lower_classes]))
            ktas_final = int(lower_classes[best_idx])
            region_type = "LOWER_APPROX"
            resolution_reason = (
                f"VPRS Lower Approximation: {rough_memberships[ktas_final]*100:.1f}% "
                f"of {total} historical patients with this granule are KTAS {ktas_final} "
                f"(≥ β={BETA} threshold). Classification is certain."
            )
        else:
            # Boundary Region: use Phase 1 Fuzzy Urgency as tie-breaker
            region_type = "BOUNDARY_REGION"
            if not upper_classes:
                upper_classes = list(range(1, 6))
            k_worst = int(min(upper_classes))   # most urgent plausible class
            k_modal = int(min(rough_memberships, key=lambda k: -rough_memberships[k]))

            if u_base >= BOUNDARY_THRESHOLD:
                ktas_final = k_worst
                resolution_reason = (
                    f"Boundary Region: No class has ≥ {BETA*100:.0f}% agreement "
                    f"(max = {max_mu*100:.1f}%). Phase 1 Fuzzy Urgency U_base = {u_base:.1f} "
                    f"≥ {BOUNDARY_THRESHOLD}, escalating cautiously to KTAS {k_worst} "
                    f"(worst plausible upper bound)."
                )
            else:
                ktas_final = k_modal
                resolution_reason = (
                    f"Boundary Region: No class has ≥ {BETA*100:.0f}% agreement "
                    f"(max = {max_mu*100:.1f}%). Phase 1 Fuzzy Urgency U_base = {u_base:.1f} "
                    f"< {BOUNDARY_THRESHOLD}, assigning modal KTAS {k_modal}."
                )

        # Step 6: Composite priority weight for Phase 3
        composite_weight = float(round(
            0.60 * float(u_base) + 0.40 * (100 - 20 * (ktas_final - 1)), 2))

        # Step 7: Human-readable IF-THEN rule
        rule_str = (
            f"IF Age={age_granule} AND Mental={mental_granule} "
            f"AND Trauma={trauma_granule} AND Resp={resp_granule} "
            f"THEN KTAS={ktas_final}  "
            f"[Support: {total} patients, Certainty: {rough_memberships[ktas_final]*100:.1f}%]"
        )

        return {
            "granule_key": granule_key,
            "matched_count": int(total),
            "relaxed_attribute": relaxed_attribute,
            "class_distribution": {int(k): int(v) for k, v in class_distribution.items()},
            "rough_memberships": {int(k): float(v) for k, v in rough_memberships.items()},
            "region_type": region_type,
            "lower_classes": [int(x) for x in lower_classes],
            "upper_classes": [int(x) for x in upper_classes],
            "ktas_final": int(ktas_final),
            "resolution_reason": resolution_reason,
            "composite_weight": float(composite_weight),
            "if_then_rule": rule_str,
        }

    def compute_global_metrics(self) -> dict:
        """
        Returns global Rough Set dependency γ(D) and attribute significance
        weights σ_c for the system status endpoint.
        """
        return {
            "dependency_degree": float(round(self.full_dependency, 4)),
            "attribute_significance": {str(k): float(v) for k, v in self.attr_significance.items()},
            "total_records": int(len(self.df)),
            "n_granules": int(len(self._granule_map)),
        }

