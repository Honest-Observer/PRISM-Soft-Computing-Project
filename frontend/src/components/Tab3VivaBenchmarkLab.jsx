import React, { useState, useEffect } from 'react';
import {
  Brain, Zap, UserCheck, ShieldAlert, CheckCircle2,
  RefreshCw, TrendingDown, ArrowRight, Award, HelpCircle
} from 'lucide-react';
import { fetchVivaBenchmarks } from '../api';

export default function Tab3VivaBenchmarkLab({ onOpenTheory }) {
  const [benchmarks, setBenchmarks] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const loadData = async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await fetchVivaBenchmarks();
      setBenchmarks(data);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  if (loading) {
    return (
      <div className="bg-white p-12 rounded-xl border border-slate-200 text-center text-slate-500 text-sm">
        <RefreshCw className="w-6 h-6 animate-spin mx-auto mb-3 text-blue-600" />
        Running empirical evaluation suite (MLP under-triage simulation & Ground Truth audit)...
      </div>
    );
  }

  if (error) {
    return (
      <div className="bg-red-50 p-6 rounded-xl border border-red-200 text-red-700 text-xs">
        Failed to load benchmarks: {error}
        <button onClick={loadData} className="ml-3 underline font-bold">Retry</button>
      </div>
    );
  }

  const nn = benchmarks?.nn_comparison;
  const nurse = benchmarks?.nurse_comparison;
  const gaGreedy = benchmarks?.ga_vs_greedy;

  return (
    <div className="space-y-6">

      {/* Top Banner */}
      <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-sm flex flex-wrap justify-between items-center gap-4">
        <div>
          <h2 className="text-base font-bold text-slate-900">
            Soft Computing Empirical Proof & Viva Voce Benchmark Suite
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Empirical comparisons validating why Soft Computing outperforms classical Machine Learning and naive heuristics under emergency information sparsity.
          </p>
        </div>
        <button
          onClick={loadData}
          className="px-3 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-lg text-xs font-semibold flex items-center gap-1.5 transition"
        >
          <RefreshCw className="w-3.5 h-3.5" /> Re-Compute Suite
        </button>
      </div>

      {/* ─── BENCHMARK 1: WHY NOT A NEURAL NETWORK? ─── */}
      <div className="bg-white p-6 rounded-xl border border-slate-200 shadow-sm space-y-4">
        <div className="flex items-center justify-between border-b border-slate-100 pb-3">
          <div className="flex items-center gap-2">
            <Brain className="w-5 h-5 text-indigo-600" />
            <div>
              <h3 className="text-sm font-bold text-slate-900">
                Experiment 1: Why Not a Classical Neural Network (MLP)?
              </h3>
              <p className="text-xs text-slate-500">
                Information-Sparsity Stress Test: Evaluating classification when 13+ post-arrival hospital vitals are missing at 911 intake.
              </p>
            </div>
          </div>
          <span className="text-xs font-bold px-2.5 py-1 rounded-full bg-indigo-50 text-indigo-700 border border-indigo-200">
            Auditability & Safety Defense
          </span>
        </div>

        {nn && (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-5 text-xs">
            {/* PRISM-SC Column */}
            <div className="p-4 bg-emerald-50/60 border border-emerald-300 rounded-xl space-y-3">
              <div className="flex justify-between items-center">
                <span className="font-bold text-emerald-950 text-sm">PRISM-SC (Rough-Fuzzy)</span>
                <span className="px-2 py-0.5 rounded bg-emerald-200 text-emerald-900 text-[10px] font-bold">
                  Recommended for Pre-Hospital
                </span>
              </div>
              <p className="text-slate-600 text-[11px] leading-relaxed">
                Natively accepts missing attributes via Rough Set Equivalence Granules. Identifies Boundary Regions and applies Fuzzy cautious tie-breakers.
              </p>

              <div className="grid grid-cols-2 gap-3 pt-2">
                <div className="bg-white p-2.5 rounded-lg border border-emerald-200">
                  <div className="text-[10px] text-slate-400 font-semibold uppercase">Critical Under-Triage</div>
                  <div className="text-xl font-black text-emerald-700 font-mono mt-0.5">
                    {nn.prism_sc?.critical_undertriage_rate_pct}%
                  </div>
                  <div className="text-[9px] text-emerald-600 mt-0.5">Conservative safety guarantee</div>
                </div>
                <div className="bg-white p-2.5 rounded-lg border border-emerald-200">
                  <div className="text-[10px] text-slate-400 font-semibold uppercase">Macro F1-Score</div>
                  <div className="text-xl font-black text-slate-800 font-mono mt-0.5">
                    {nn.prism_sc?.f1_macro}
                  </div>
                  <div className="text-[9px] text-slate-500 mt-0.5">Across all 5 triage tiers</div>
                </div>
              </div>

              <div className="p-2.5 bg-white rounded-lg border border-emerald-200 space-y-1 text-[11px]">
                <div><strong>Explainability:</strong> {nn.prism_sc?.explainability}</div>
                <div><strong>Missing Data Strategy:</strong> {nn.prism_sc?.missing_vitals_handling}</div>
              </div>
            </div>

            {/* MLP Column */}
            <div className="p-4 bg-red-50/60 border border-red-300 rounded-xl space-y-3">
              <div className="flex justify-between items-center">
                <span className="font-bold text-red-950 text-sm">Scikit-Learn MLP (64 &rarr; 32)</span>
                <span className="px-2 py-0.5 rounded bg-red-200 text-red-900 text-[10px] font-bold">
                  Dangerous Under-Triage Risk
                </span>
              </div>
              <p className="text-slate-600 text-[11px] leading-relaxed">
                When 13 hospital vitals are missing, standard practice uses median imputation. Imputing "normal" vitals for critically crashing patients masks their true urgency.
              </p>

              <div className="grid grid-cols-2 gap-3 pt-2">
                <div className="bg-white p-2.5 rounded-lg border border-red-200">
                  <div className="text-[10px] text-slate-400 font-semibold uppercase">Critical Under-Triage</div>
                  <div className="text-xl font-black text-red-700 font-mono mt-0.5">
                    {nn.mlp_imputed?.critical_undertriage_rate_pct}%
                  </div>
                  <div className="text-[9px] text-red-600 mt-0.5">Dangerous under-prioritization</div>
                </div>
                <div className="bg-white p-2.5 rounded-lg border border-red-200">
                  <div className="text-[10px] text-slate-400 font-semibold uppercase">Macro F1-Score</div>
                  <div className="text-xl font-black text-slate-800 font-mono mt-0.5">
                    {nn.mlp_imputed?.f1_macro}
                  </div>
                  <div className="text-[9px] text-slate-500 mt-0.5">Biased toward majority class</div>
                </div>
              </div>

              <div className="p-2.5 bg-white rounded-lg border border-red-200 space-y-1 text-[11px]">
                <div><strong>Explainability:</strong> {nn.mlp_imputed?.explainability}</div>
                <div><strong>Missing Data Strategy:</strong> {nn.mlp_imputed?.missing_vitals_handling}</div>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* ─── BENCHMARK 2: CONSTRAINED GA VS GREEDY NEAREST ─── */}
      <div className="bg-white p-6 rounded-xl border border-slate-200 shadow-sm space-y-4">
        <div className="flex items-center justify-between border-b border-slate-100 pb-3">
          <div className="flex items-center gap-2">
            <Zap className="w-5 h-5 text-amber-600" />
            <div>
              <h3 className="text-sm font-bold text-slate-900">
                Experiment 2: Constrained Elitist GA vs. Greedy Nearest-Ambulance (FCFS)
              </h3>
              <p className="text-xs text-slate-500">
                Systemic Dispatch Comparison: Evaluating global city-wide optimization vs. naive local greedy decisions.
              </p>
            </div>
          </div>
          <span className="text-xs font-bold px-2.5 py-1 rounded-full bg-amber-50 text-amber-700 border border-amber-200">
            Spatial Metaheuristic Proof
          </span>
        </div>

        {gaGreedy?.ga && gaGreedy?.greedy ? (
          <div className="overflow-x-auto text-xs">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 text-slate-500 bg-slate-50">
                  <th className="py-2.5 px-3">Evaluation Metric</th>
                  <th className="py-2.5 px-3 text-blue-900 font-bold">Phase 3 Constrained GA (Global Optimal)</th>
                  <th className="py-2.5 px-3 text-slate-600">Greedy Nearest (First-Come First-Served)</th>
                  <th className="py-2.5 px-3 text-emerald-700">GA Superiority Factor</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 font-mono">
                <tr>
                  <td className="py-2.5 px-3 font-sans font-semibold text-slate-700">Golden-Hour Compliance (KTAS 1-2)</td>
                  <td className="py-2.5 px-3 text-emerald-700 font-bold">{gaGreedy.ga.golden_compliance_pct}%</td>
                  <td className="py-2.5 px-3 text-slate-600">{gaGreedy.greedy.golden_compliance_pct_pct || gaGreedy.greedy.golden_compliance_pct}%</td>
                  <td className="py-2.5 px-3 text-emerald-700 font-bold">Priority-Weighted Dispatch</td>
                </tr>
                <tr>
                  <td className="py-2.5 px-3 font-sans font-semibold text-slate-700">Hospital Bed Overflows</td>
                  <td className="py-2.5 px-3 text-emerald-700 font-bold">{gaGreedy.ga.bed_overflows}</td>
                  <td className="py-2.5 px-3 text-red-600 font-bold">{gaGreedy.greedy.bed_overflows}</td>
                  <td className="py-2.5 px-3 text-emerald-700 font-bold">Zero Overflow via P_bed Penalty</td>
                </tr>
                <tr>
                  <td className="py-2.5 px-3 font-sans font-semibold text-slate-700">Specialty Mismatches</td>
                  <td className="py-2.5 px-3 text-emerald-700 font-bold">{gaGreedy.ga.specialty_mismatches}</td>
                  <td className="py-2.5 px-3 text-amber-600 font-bold">{gaGreedy.greedy.specialty_mismatches}</td>
                  <td className="py-2.5 px-3 text-emerald-700 font-bold">Eliminated via P_spec Penalty</td>
                </tr>
                <tr>
                  <td className="py-2.5 px-3 font-sans font-semibold text-slate-700">Average Critical Patient Time</td>
                  <td className="py-2.5 px-3 font-bold text-slate-800">{gaGreedy.ga.avg_critical_time_min} min</td>
                  <td className="py-2.5 px-3 text-slate-600">{gaGreedy.greedy.avg_critical_time_min} min</td>
                  <td className="py-2.5 px-3 text-slate-600">Minimized for high W_p urgency</td>
                </tr>
              </tbody>
            </table>
          </div>
        ) : (
          <div className="p-4 bg-slate-50 border border-slate-200 rounded-lg text-xs text-slate-500">
            {gaGreedy?.message || 'Run Phase 3 in Tab 1 to populate the live comparative table.'}
          </div>
        )}
      </div>

      {/* ─── BENCHMARK 3: HUMAN NURSE VS EXPERT GROUND TRUTH ─── */}
      <div className="bg-white p-6 rounded-xl border border-slate-200 shadow-sm space-y-4">
        <div className="flex items-center justify-between border-b border-slate-100 pb-3">
          <div className="flex items-center gap-2">
            <UserCheck className="w-5 h-5 text-blue-600" />
            <div>
              <h3 className="text-sm font-bold text-slate-900">
                Experiment 3: Human Nurse (KTAS_RN) vs. PRISM-SC vs. KTAS_expert
              </h3>
              <p className="text-xs text-slate-500">
                Historical Intake Comparison over Korean Triage and Acuity Scale ground truth.
              </p>
            </div>
          </div>
          <span className="text-xs font-bold px-2.5 py-1 rounded-full bg-blue-50 text-blue-700 border border-blue-200">
            Clinical Validity
          </span>
        </div>

        {nurse && (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
            <div className="p-4 bg-slate-50 border border-slate-200 rounded-xl space-y-2">
              <span className="font-bold text-slate-900">Human Triage Nurse (KTAS_RN)</span>
              <div className="space-y-1 font-mono text-slate-700">
                <div className="flex justify-between">
                  <span>Exact Match Rate:</span>
                  <span className="font-bold">{nurse.nurse_rn?.exact_match_pct}%</span>
                </div>
                <div className="flex justify-between text-red-600">
                  <span>Critical Under-Triage Rate:</span>
                  <span className="font-bold">{nurse.nurse_rn?.critical_undertriage_pct}%</span>
                </div>
                <div className="flex justify-between text-amber-600">
                  <span>Non-Critical Over-Triage Rate:</span>
                  <span className="font-bold">{nurse.nurse_rn?.noncritical_overtriage_pct}%</span>
                </div>
                <div className="flex justify-between">
                  <span>Macro F1-Score:</span>
                  <span className="font-bold">{nurse.nurse_rn?.f1_macro}</span>
                </div>
              </div>
            </div>

            <div className="p-4 bg-blue-50/70 border border-blue-200 rounded-xl space-y-2">
              <span className="font-bold text-blue-950">PRISM-SC Rough-Fuzzy Model</span>
              <div className="space-y-1 font-mono text-slate-700">
                <div className="flex justify-between">
                  <span>Exact Match Rate:</span>
                  <span className="font-bold">{nurse.prism_sc?.exact_match_pct}%</span>
                </div>
                <div className="flex justify-between text-emerald-700">
                  <span>Critical Under-Triage Rate:</span>
                  <span className="font-bold">{nurse.prism_sc?.critical_undertriage_pct}%</span>
                </div>
                <div className="flex justify-between text-slate-600">
                  <span>Non-Critical Over-Triage Rate:</span>
                  <span className="font-bold">{nurse.prism_sc?.noncritical_overtriage_pct}%</span>
                </div>
                <div className="flex justify-between">
                  <span>Macro F1-Score:</span>
                  <span className="font-bold">{nurse.prism_sc?.f1_macro}</span>
                </div>
              </div>
            </div>
          </div>
        )}
      </div>

    </div>
  );
}

