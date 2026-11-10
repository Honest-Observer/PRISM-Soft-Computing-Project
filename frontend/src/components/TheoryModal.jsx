import React from 'react';
import { X, BookOpen, Cpu, ShieldCheck, Zap } from 'lucide-react';

export default function TheoryModal({ isOpen, onClose, initialSection = 'overview' }) {
  const [activeTab, setActiveTab] = React.useState(initialSection);

  React.useEffect(() => {
    if (initialSection) setActiveTab(initialSection);
  }, [initialSection]);

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 backdrop-blur-sm p-4">
      <div className="bg-white rounded-xl shadow-2xl w-full max-w-4xl max-h-[90vh] flex flex-col border border-slate-200 overflow-hidden animate-in fade-in zoom-in-95 duration-150">
        
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 bg-slate-900 text-white">
          <div className="flex items-center gap-3">
            <BookOpen className="w-5 h-5 text-blue-400" />
            <div>
              <h2 className="text-base font-semibold tracking-wide">Soft Computing Theoretical Foundation</h2>
              <p className="text-xs text-slate-300">Mathematical Specifications, Invariants & Academic Formulations</p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Tab Selector */}
        <div className="flex border-b border-slate-200 bg-slate-50 px-6 gap-2 text-sm font-medium">
          <button
            onClick={() => setActiveTab('overview')}
            className={`py-3 px-4 border-b-2 transition-all flex items-center gap-2 ${
              activeTab === 'overview'
                ? 'border-blue-600 text-blue-700 bg-white shadow-sm -mb-px rounded-t'
                : 'border-transparent text-slate-600 hover:text-slate-900'
            }`}
          >
            <ShieldCheck className="w-4 h-4" /> 1. Orthogonal Synergies
          </button>
          <button
            onClick={() => setActiveTab('phase1')}
            className={`py-3 px-4 border-b-2 transition-all flex items-center gap-2 ${
              activeTab === 'phase1'
                ? 'border-blue-600 text-blue-700 bg-white shadow-sm -mb-px rounded-t'
                : 'border-transparent text-slate-600 hover:text-slate-900'
            }`}
          >
            <Cpu className="w-4 h-4" /> Phase 1: Mamdani FIS
          </button>
          <button
            onClick={() => setActiveTab('phase2')}
            className={`py-3 px-4 border-b-2 transition-all flex items-center gap-2 ${
              activeTab === 'phase2'
                ? 'border-blue-600 text-blue-700 bg-white shadow-sm -mb-px rounded-t'
                : 'border-transparent text-slate-600 hover:text-slate-900'
            }`}
          >
            <Cpu className="w-4 h-4" /> Phase 2: Pawlak & VPRS
          </button>
          <button
            onClick={() => setActiveTab('phase3')}
            className={`py-3 px-4 border-b-2 transition-all flex items-center gap-2 ${
              activeTab === 'phase3'
                ? 'border-blue-600 text-blue-700 bg-white shadow-sm -mb-px rounded-t'
                : 'border-transparent text-slate-600 hover:text-slate-900'
            }`}
          >
            <Zap className="w-4 h-4" /> Phase 3: Elitist GA
          </button>
        </div>

        {/* Content Body */}
        <div className="p-6 overflow-y-auto space-y-6 text-slate-800 text-sm leading-relaxed">
          {activeTab === 'overview' && (
            <div className="space-y-4">
              <div className="bg-blue-50 border border-blue-200 rounded-lg p-4">
                <h3 className="font-semibold text-blue-900 mb-1">The Core Soft Computing Paradigm: Resolving Distinct Uncertainties</h3>
                <p className="text-blue-800 text-xs">
                  PRISM-SC eliminates the clinical telemetry paradox (requiring 20+ laboratory vitals before dispatching an ambulance).
                  Instead, each Soft Computing paradigm handles a specific form of mathematical uncertainty:
                </p>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <div className="p-4 bg-slate-50 border border-slate-200 rounded-lg">
                  <div className="text-xs font-bold uppercase text-indigo-700 mb-1">Uncertainty 1: Linguistic Vagueness</div>
                  <div className="font-semibold text-slate-900 mb-2">Phase 1: Mamdani Fuzzy FIS</div>
                  <p className="text-xs text-slate-600">
                    Bystanders describe symptoms using continuous subjective impressions ("gasping", "barely awake").
                    Fuzzy logic models continuous degrees of truth using triangular and trapezoidal membership functions.
                  </p>
                </div>
                <div className="p-4 bg-slate-50 border border-slate-200 rounded-lg">
                  <div className="text-xs font-bold uppercase text-emerald-700 mb-1">Uncertainty 2: Missing Attributes</div>
                  <div className="font-semibold text-slate-900 mb-2">Phase 2: Rough Set Theory</div>
                  <p className="text-xs text-slate-600">
                    16+ hospital vitals (SpO2, BP, core temp) are missing. Equivalence classes form granules. Patients with the same symptoms
                    land in Lower Approximations (certain) or Boundary Regions (historical split), resolved via Phase 1 fuzzy urgency.
                  </p>
                </div>
                <div className="p-4 bg-slate-50 border border-slate-200 rounded-lg">
                  <div className="text-xs font-bold uppercase text-amber-700 mb-1">Uncertainty 3: Combinatorial Logistics</div>
                  <div className="font-semibold text-slate-900 mb-2">Phase 3: Constrained Elitist GA</div>
                  <p className="text-xs text-slate-600">
                    Routing N patients to M ambulances and H hospitals is NP-hard. GA optimizes urgency-weighted golden-hour response time
                    while enforcing zero double-booking and hard penalties on bed overflow and specialty mismatch.
                  </p>
                </div>
              </div>

              <div className="border-t border-slate-200 pt-3">
                <h4 className="font-semibold text-slate-900 text-xs uppercase tracking-wider mb-2">Five Invariants Enforced</h4>
                <ul className="text-xs text-slate-600 space-y-1.5 list-disc pl-5">
                  <li><strong>Zero Telemetry Paradox:</strong> Never expects post-arrival measurements at intake time.</li>
                  <li><strong>No Dimensionality Gimmick:</strong> Rough Sets model granular incomplete data bounds, not arbitrary feature dropping.</li>
                  <li><strong>Sequential Synergy:</strong> Continuous fuzzy urgency U_base serves as the cautious tie-breaker for rough boundary regions.</li>
                  <li><strong>Explicit Staging:</strong> Adding a call never secretly mutates beds until pipeline is executed.</li>
                  <li><strong>100% Offline White-Box:</strong> Transparent SVG visualizations, zero external tile APIs or black-box wrappers.</li>
                </ul>
              </div>
            </div>
          )}

          {activeTab === 'phase1' && (
            <div className="space-y-4">
              <h3 className="text-base font-semibold text-slate-900">Phase 1: Mamdani Fuzzy Inference System</h3>
              <p className="text-xs text-slate-600">
                Maps 4 continuous inputs: Breathing <code className="bg-slate-100 px-1 py-0.5 rounded">[0,10]</code>,
                Consciousness <code className="bg-slate-100 px-1 py-0.5 rounded">[0,10]</code>,
                Trauma <code className="bg-slate-100 px-1 py-0.5 rounded">[0,10]</code>,
                and Age <code className="bg-slate-100 px-1 py-0.5 rounded">[0,100]</code> to output urgency <code className="bg-slate-100 px-1 py-0.5 rounded">U_base ∈ [0,100]</code>.
              </p>

              <div className="bg-slate-50 p-4 rounded-lg border border-slate-200 space-y-3 font-mono text-xs">
                <div>
                  <div className="font-sans font-semibold text-slate-800 text-xs mb-1">1. Piecewise Linear Membership Primitives:</div>
                  <div className="text-slate-700 bg-white p-2 rounded border border-slate-200">
                    trimf(x; [a,b,c]) = max(0, min((x-a)/(b-a), (c-x)/(c-b)))<br/>
                    trapmf(x; [a,b,c,d]) = max(0, min((x-a)/(b-a), 1, (d-x)/(d-c)))
                  </div>
                </div>

                <div>
                  <div className="font-sans font-semibold text-slate-800 text-xs mb-1">2. Firing Strength (Mamdani Minimum T-Norm):</div>
                  <div className="text-slate-700 bg-white p-2 rounded border border-slate-200">
                    &alpha;_r = min( &mu;_resp,i(x_resp), &mu;_mental,j(x_mental), &mu;_trauma,k(x_trauma) )
                  </div>
                </div>

                <div>
                  <div className="font-sans font-semibold text-slate-800 text-xs mb-1">3. Consequent Implication & Aggregation (Max S-Norm):</div>
                  <div className="text-slate-700 bg-white p-2 rounded border border-slate-200">
                    &mu;'_r(u) = min( &alpha;_r, &mu;_cons,r(u) )<br/>
                    &mu;_agg(u) = max (r=1..27) &mu;'_r(u), &nbsp; for u &isin; [0, 100] (201-point discrete grid)
                  </div>
                </div>

                <div>
                  <div className="font-sans font-semibold text-slate-800 text-xs mb-1">4. Centroid of Area (COA) Defuzzification:</div>
                  <div className="text-slate-700 bg-white p-2 rounded border border-slate-200">
                    U_base = ( &Sigma; u_m &middot; &mu;_agg(u_m) ) / ( &Sigma; &mu;_agg(u_m) )
                  </div>
                </div>
              </div>

              <div className="text-xs text-slate-600 bg-amber-50 border border-amber-200 p-3 rounded-lg">
                <strong>Why Mamdani with Centroid?</strong> Unlike Sugeno (which uses polynomial functions suitable for PID control),
                Mamdani preserves linguistic interpretability in both antecedents and consequents. Centroid defuzzification avoids the discontinuous
                jumps that occur with Mean-of-Maximum (MoM) when secondary symptoms shift.
              </div>
            </div>
          )}

          {activeTab === 'phase2' && (
            <div className="space-y-4">
              <h3 className="text-base font-semibold text-slate-900">Phase 2: Pawlak & Variable-Precision Rough Sets (VPRS)</h3>
              <p className="text-xs text-slate-600">
                Classifies the patient into KTAS 1–5 using equivalence classes over the 1,267-patient historical information table
                IS = (U, C_obs &cup; C_hidden, D) where 16+ clinical vitals in C_hidden are unobserved at call time.
              </p>

              <div className="bg-slate-50 p-4 rounded-lg border border-slate-200 space-y-3 font-mono text-xs">
                <div>
                  <div className="font-sans font-semibold text-slate-800 text-xs mb-1">1. Indiscernibility Relation:</div>
                  <div className="text-slate-700 bg-white p-2 rounded border border-slate-200">
                    IND(C_obs) = {`{ (x, y) ∈ U × U : ∀ c ∈ C_obs, c(x) = c(y) }`} &rarr; partitions U into [x]_{'{C_obs}'}
                  </div>
                </div>

                <div>
                  <div className="font-sans font-semibold text-slate-800 text-xs mb-1">2. Rough Membership Degree:</div>
                  <div className="text-slate-700 bg-white p-2 rounded border border-slate-200">
                    &mu;_Rough(x, D_k) = |[x]_{'{C_obs}'} &cap; D_k| / |[x]_{'{C_obs}'}|
                  </div>
                </div>

                <div>
                  <div className="font-sans font-semibold text-slate-800 text-xs mb-1">3. Variable-Precision Lower Approximation (&beta; = 0.75):</div>
                  <div className="text-slate-700 bg-white p-2 rounded border border-slate-200">
                    R_&beta;(D_k) = &cup; {`{ [x] : &mu;_Rough(x, D_k) ≥ 0.75 }`}<br/>
                    Certainty guarantee: at least 75% agreement suppresses clinical recording noise.
                  </div>
                </div>

                <div>
                  <div className="font-sans font-semibold text-slate-800 text-xs mb-1">4. Boundary Region & Fuzzy Tie-Breaking:</div>
                  <div className="text-slate-700 bg-white p-2 rounded border border-slate-200">
                    If max_k &mu;_Rough(x, D_k) &lt; 0.75 &rarr; Patient &isin; Boundary Region BND(D)<br/>
                    Tie-breaker: If U_base &ge; 70.0 &rarr; KTAS_final = min(K_plausible) [worst-case safe escalation]<br/>
                    Else &rarr; KTAS_final = argmax_k &mu;_Rough(x, D_k) [modal class]
                  </div>
                </div>

                <div>
                  <div className="font-sans font-semibold text-slate-800 text-xs mb-1">5. Composite Priority Weight:</div>
                  <div className="text-slate-700 bg-white p-2 rounded border border-slate-200">
                    W_p = 0.60 &middot; U_base + 0.40 &middot; (100 - 20 &middot; (KTAS_final - 1)) &isin; [0, 100]
                  </div>
                </div>
              </div>
            </div>
          )}

          {activeTab === 'phase3' && (
            <div className="space-y-4">
              <h3 className="text-base font-semibold text-slate-900">Phase 3: Constrained Elitist Genetic Algorithm</h3>
              <p className="text-xs text-slate-600">
                Optimizes city-wide emergency dispatch (Ambulance &rarr; Patient &rarr; Hospital) across a 20km &times; 20km metropolitan grid.
              </p>

              <div className="bg-slate-50 p-4 rounded-lg border border-slate-200 space-y-3 font-mono text-xs">
                <div>
                  <div className="font-sans font-semibold text-slate-800 text-xs mb-1">1. Chromosome Representation:</div>
                  <div className="text-slate-700 bg-white p-2 rounded border border-slate-200">
                    A = [a_1, a_2, ..., a_N] &rarr; Duplicate-free permutation subset of ambulance IDs<br/>
                    B = [h_1, h_2, ..., h_N] &rarr; Integer array of destination hospital IDs
                  </div>
                </div>

                <div>
                  <div className="font-sans font-semibold text-slate-800 text-xs mb-1">2. Cost Function J(C) & Hard Constraints:</div>
                  <div className="text-slate-700 bg-white p-2 rounded border border-slate-200">
                    J(C) = &Sigma; (W_p/100) &middot; (1.5 &middot; T_pickup + T_hospital) + P_bed + P_spec + P_golden<br/><br/>
                    P_bed = &Sigma; 5000 &middot; max(0, Load(h) - Beds_avail(h))<br/>
                    P_spec = 1500 per specialty mismatch (scaled 2.0&times; for KTAS 1-2)<br/>
                    P_golden = 800 &middot; (T_total - 45 min) for critical patients exceeding Golden Hour
                  </div>
                </div>

                <div>
                  <div className="font-sans font-semibold text-slate-800 text-xs mb-1">3. Fitness Function & Operators:</div>
                  <div className="text-slate-700 bg-white p-2 rounded border border-slate-200">
                    Fitness(C) = 10000 / (100 + J(C))<br/>
                    Selection: Tournament (k = 4)<br/>
                    Elitism: Top 4 chromosomes (5%) preserved without modification<br/>
                    Crossover: Order-Preserving OX1 on A (zero duplicate ambulances) + Uniform on B (p_c = 0.85)<br/>
                    Mutation: Swap on A + Capacity-aware reassignment on B (p_m = 0.15)
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="px-6 py-3 bg-slate-100 border-t border-slate-200 flex justify-between items-center text-xs text-slate-500">
          <span>PRISM-SC Academic Defense Blueprint</span>
          <button
            onClick={onClose}
            className="px-4 py-1.5 bg-slate-900 text-white rounded hover:bg-slate-800 font-medium transition"
          >
            Close Inspector
          </button>
        </div>

      </div>
    </div>
  );
}
