import React, { useEffect, useRef, useState } from 'react';
import { X } from 'lucide-react';

const SECTIONS = [
  { id: 'overview', label: 'Overview' },
  { id: 'phase1', label: 'Phase 1: Mamdani FIS' },
  { id: 'phase2', label: 'Phase 2: Pawlak & VPRS' },
  { id: 'phase3', label: 'Phase 3: Elitist GA' },
];

function Formula({ title, children }) {
  return (
    <div>
      <h4 className="mb-1.5 text-[13px] font-semibold">{title}</h4>
      <div className="rounded-md border border-line bg-canvas px-3 py-2.5 font-mono text-[13px] leading-relaxed">
        {children}
      </div>
    </div>
  );
}

function Code({ children }) {
  return <code className="rounded bg-canvas px-1 py-0.5 font-mono text-[13px]">{children}</code>;
}

export default function TheoryModal({ isOpen, onClose, initialSection = 'overview' }) {
  const [activeTab, setActiveTab] = useState(initialSection);
  const closeRef = useRef(null);

  useEffect(() => {
    if (initialSection) setActiveTab(initialSection);
  }, [initialSection]);

  // Escape closes; focus moves into the dialog when it opens
  useEffect(() => {
    if (!isOpen) return undefined;
    closeRef.current?.focus();
    const onKey = (e) => {
      if (e.key === 'Escape') onClose();
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-ink/50 p-4"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="theory-title"
        className="flex max-h-[90vh] w-full max-w-4xl flex-col overflow-hidden rounded-lg border border-line bg-white shadow-xl"
      >
        <header className="flex items-start justify-between gap-4 border-b border-line bg-gradient-to-r from-white via-accent-soft to-violet-soft px-5 py-4">
          <div>
            <h2 id="theory-title" className="text-base font-semibold">Soft computing foundations</h2>
            <p className="text-xs text-muted">Mathematical specifications, invariants and formulations</p>
          </div>
          <button
            ref={closeRef}
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="rounded p-1 text-muted transition-colors hover:bg-canvas hover:text-ink"
          >
            <X className="h-5 w-5" aria-hidden="true" />
          </button>
        </header>

        <div role="tablist" aria-label="Theory sections" className="flex gap-1 overflow-x-auto border-b border-line px-5">
          {SECTIONS.map((s) => {
            const active = activeTab === s.id;
            return (
              <button
                key={s.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setActiveTab(s.id)}
                className={`-mb-px whitespace-nowrap rounded-t-lg border-b-2 px-3 py-2.5 text-sm font-medium transition-colors ${
                  active ? 'border-accent bg-accent-soft text-accent' : 'border-transparent text-muted hover:bg-canvas hover:text-ink'
                }`}
              >
                {s.label}
              </button>
            );
          })}
        </div>

        <div className="space-y-5 overflow-y-auto p-5 text-sm leading-relaxed">
          {activeTab === 'overview' && (
            <>
              <div>
                <h3 className="text-base font-semibold">Three kinds of uncertainty, three methods</h3>
                <p className="mt-1 max-w-3xl text-muted">
                  PRISM-SC removes the clinical telemetry paradox: needing 20+ laboratory vitals before an ambulance
                  can be dispatched. Each soft computing paradigm handles one specific form of uncertainty.
                </p>
              </div>

              <div className="grid grid-cols-1 gap-x-6 gap-y-5 md:grid-cols-3">
                <div className="rounded-lg border border-violet/20 bg-violet-soft p-4">
                  <h4 className="font-semibold">Phase 1: Mamdani fuzzy FIS</h4>
                  <p className="text-xs text-muted">Linguistic vagueness</p>
                  <p className="mt-2 text-[13px] text-muted">
                    Bystanders describe symptoms as continuous impressions (“gasping”, “barely awake”). Fuzzy logic
                    models degrees of truth with triangular and trapezoidal membership functions.
                  </p>
                </div>
                <div className="rounded-lg border border-teal/20 bg-teal-soft p-4">
                  <h4 className="font-semibold">Phase 2: Rough set theory</h4>
                  <p className="text-xs text-muted">Missing attributes</p>
                  <p className="mt-2 text-[13px] text-muted">
                    16+ hospital vitals (SpO2, BP, core temperature) are missing. Equivalence classes form granules.
                    Patients with the same symptoms land in lower approximations (certain) or boundary regions
                    (historical split), resolved with the Phase 1 fuzzy urgency.
                  </p>
                </div>
                <div className="rounded-lg border border-warn/25 bg-warn-soft p-4">
                  <h4 className="font-semibold">Phase 3: Constrained elitist GA</h4>
                  <p className="text-xs text-muted">Combinatorial logistics</p>
                  <p className="mt-2 text-[13px] text-muted">
                    Routing N patients to M ambulances and H hospitals is NP-hard. The GA optimizes urgency-weighted
                    golden-hour response time with no double-booking and hard penalties for bed overflow and
                    specialty mismatch.
                  </p>
                </div>
              </div>

              <div className="border-t border-line pt-4">
                <h4 className="mb-2 font-semibold">Five enforced invariants</h4>
                <ul className="list-disc space-y-1.5 pl-5 text-[13px] text-muted">
                  <li><strong className="text-ink">Zero telemetry paradox:</strong> never expects post-arrival measurements at intake time.</li>
                  <li><strong className="text-ink">No dimensionality gimmick:</strong> rough sets model granular incomplete data bounds, not arbitrary feature dropping.</li>
                  <li><strong className="text-ink">Sequential synergy:</strong> continuous fuzzy urgency U_base is the cautious tie-breaker for rough boundary regions.</li>
                  <li><strong className="text-ink">Explicit staging:</strong> adding a call never secretly changes beds until the pipeline is executed.</li>
                  <li><strong className="text-ink">100% offline white box:</strong> transparent SVG visualizations, zero external tile APIs or black-box wrappers.</li>
                </ul>
              </div>
            </>
          )}

          {activeTab === 'phase1' && (
            <>
              <div>
                <h3 className="text-base font-semibold">Phase 1: Mamdani fuzzy inference system</h3>
                <p className="mt-1 max-w-3xl text-muted">
                  Maps four continuous inputs (breathing <Code>[0,10]</Code>, consciousness <Code>[0,10]</Code>,
                  trauma <Code>[0,10]</Code> and age <Code>[0,100]</Code>) to the output urgency{' '}
                  <Code>U_base ∈ [0,100]</Code>.
                </p>
              </div>

              <div className="space-y-4">
                <Formula title="1. Piecewise-linear membership primitives">
                  trimf(x; [a,b,c]) = max(0, min((x−a)/(b−a), (c−x)/(c−b)))<br />
                  trapmf(x; [a,b,c,d]) = max(0, min((x−a)/(b−a), 1, (d−x)/(d−c)))
                </Formula>
                <Formula title="2. Firing strength (Mamdani minimum t-norm)">
                  α_r = min( μ_resp,i(x_resp), μ_mental,j(x_mental), μ_trauma,k(x_trauma) )
                </Formula>
                <Formula title="3. Consequent implication and aggregation (max s-norm)">
                  μ′_r(u) = min( α_r, μ_cons,r(u) )<br />
                  μ_agg(u) = max over r = 1..27 of μ′_r(u), for u ∈ [0, 100] (201-point discrete grid)
                </Formula>
                <Formula title="4. Centroid of area (COA) defuzzification">
                  U_base = ( Σ u_m · μ_agg(u_m) ) / ( Σ μ_agg(u_m) )
                </Formula>
              </div>

              <p className="rounded-md border border-warn/30 bg-warn-soft p-3 text-[13px]">
                <strong>Why Mamdani with centroid?</strong> Unlike Sugeno, which uses polynomial functions suited to PID
                control, Mamdani keeps linguistic interpretability in both antecedents and consequents. Centroid
                defuzzification avoids the discontinuous jumps of mean-of-maximum (MoM) when secondary symptoms shift.
              </p>
            </>
          )}

          {activeTab === 'phase2' && (
            <>
              <div>
                <h3 className="text-base font-semibold">Phase 2: Pawlak and variable-precision rough sets (VPRS)</h3>
                <p className="mt-1 max-w-3xl text-muted">
                  Classifies the patient into KTAS 1–5 using equivalence classes over the 1,267-patient historical
                  information table IS = (U, C_obs ∪ C_hidden, D), where 16+ clinical vitals in C_hidden are
                  unobserved at call time.
                </p>
              </div>

              <div className="space-y-4">
                <Formula title="1. Indiscernibility relation">
                  IND(C_obs) = {'{ (x, y) ∈ U × U : ∀ c ∈ C_obs, c(x) = c(y) }'} → partitions U into [x]_C_obs
                </Formula>
                <Formula title="2. Rough membership degree">
                  μ_Rough(x, D_k) = |[x]_C_obs ∩ D_k| / |[x]_C_obs|
                </Formula>
                <Formula title="3. Variable-precision lower approximation (β = 0.75)">
                  R_β(D_k) = ∪ {'{ [x] : μ_Rough(x, D_k) ≥ 0.75 }'}<br />
                  Certainty guarantee: at least 75% agreement suppresses clinical recording noise.
                </Formula>
                <Formula title="4. Boundary region and fuzzy tie-breaking">
                  If max_k μ_Rough(x, D_k) &lt; 0.75 → patient ∈ boundary region BND(D)<br />
                  Tie-breaker: if U_base ≥ 70.0 → KTAS_final = min(K_plausible) [worst-case safe escalation]<br />
                  Else → KTAS_final = argmax_k μ_Rough(x, D_k) [modal class]
                </Formula>
                <Formula title="5. Composite priority weight">
                  W_p = 0.60 · U_base + 0.40 · (100 − 20 · (KTAS_final − 1)) ∈ [0, 100]
                </Formula>
              </div>
            </>
          )}

          {activeTab === 'phase3' && (
            <>
              <div>
                <h3 className="text-base font-semibold">Phase 3: Constrained elitist genetic algorithm</h3>
                <p className="mt-1 max-w-3xl text-muted">
                  Optimizes city-wide emergency dispatch (ambulance → patient → hospital) across a 20 km × 20 km
                  metropolitan grid.
                </p>
              </div>

              <div className="space-y-4">
                <Formula title="1. Chromosome representation">
                  A = [a_1, a_2, ..., a_N] → duplicate-free permutation subset of ambulance IDs<br />
                  B = [h_1, h_2, ..., h_N] → integer array of destination hospital IDs
                </Formula>
                <Formula title="2. Cost function J(C) and hard constraints">
                  J(C) = Σ (W_p/100) · (1.5 · T_pickup + T_hospital) + P_bed + P_spec + P_golden<br /><br />
                  P_bed = Σ 5000 · max(0, Load(h) − Beds_avail(h))<br />
                  P_spec = 1500 per specialty mismatch (scaled 2.0× for KTAS 1–2)<br />
                  P_golden = 800 · (T_total − 45 min) for critical patients exceeding the golden hour
                </Formula>
                <Formula title="3. Fitness function and operators">
                  Fitness(C) = 10000 / (100 + J(C))<br />
                  Selection: tournament (k = 4)<br />
                  Elitism: top 4 chromosomes (5%) preserved without modification<br />
                  Crossover: order-preserving OX1 on A (zero duplicate ambulances) + uniform on B (p_c = 0.85)<br />
                  Mutation: swap on A + capacity-aware reassignment on B (p_m = 0.15)
                </Formula>
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}