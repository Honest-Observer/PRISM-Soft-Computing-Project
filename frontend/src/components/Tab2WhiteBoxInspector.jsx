import React, { useState } from 'react';
import {
  Cpu, Sliders, CheckCircle2, AlertTriangle, ArrowRight,
  TrendingUp, Activity, HelpCircle, RefreshCw, Layers
} from 'lucide-react';

// Single membership function SVG chart component
function FuzzyCurveChart({ title, universeMin, universeMax, curves, inputValue, inputUnit = '' }) {
  const width = 280;
  const height = 120;
  const padL = 30;
  const padR = 15;
  const padT = 15;
  const padB = 25;
  const plotW = width - padL - padR;
  const plotH = height - padT - padB;

  const toX = (val) => padL + ((val - universeMin) / (universeMax - universeMin)) * plotW;
  const toY = (mu) => padT + (1 - mu) * plotH;

  const colors = ['#2563EB', '#D97706', '#DC2626'];

  return (
    <div className="bg-white p-3 rounded-lg border border-slate-200">
      <div className="flex justify-between items-center mb-1 text-xs">
        <span className="font-semibold text-slate-800">{title}</span>
        <span className="font-mono text-slate-600 font-bold">
          {inputValue !== null ? `${inputValue} ${inputUnit}` : '--'}
        </span>
      </div>
      <svg viewBox={`0 0 ${width} ${height}`} className="w-full h-auto">
        {/* Axes */}
        <line x1={padL} y1={toY(0)} x2={width - padR} y2={toY(0)} stroke="#CBD5E1" strokeWidth="1" />
        <line x1={padL} y1={padT} x2={padL} y2={toY(0)} stroke="#CBD5E1" strokeWidth="1" />
        {/* Y ticks (0, 0.5, 1.0) */}
        <text x={padL - 5} y={toY(0) + 3} textAnchor="end" fontSize="8" fill="#94A3B8">0</text>
        <text x={padL - 5} y={toY(0.5) + 3} textAnchor="end" fontSize="8" fill="#94A3B8">0.5</text>
        <text x={padL - 5} y={toY(1.0) + 3} textAnchor="end" fontSize="8" fill="#94A3B8">1</text>
        {/* X ticks */}
        <text x={padL} y={height - 8} textAnchor="middle" fontSize="8" fill="#94A3B8">{universeMin}</text>
        <text x={width - padR} y={height - 8} textAnchor="middle" fontSize="8" fill="#94A3B8">{universeMax}</text>

        {/* Curves */}
        {curves.map((curve, idx) => {
          const color = colors[idx % colors.length];
          const points = curve.coords.map(([x, y]) => `${toX(x)},${toY(y)}`).join(' ');
          return (
            <g key={curve.name}>
              <polyline points={points} fill="none" stroke={color} strokeWidth="1.5" />
              {/* Curve label */}
              <text
                x={toX(curve.labelX)}
                y={toY(0.85)}
                textAnchor="middle"
                fontSize="8.5"
                fontWeight="bold"
                fill={color}
              >
                {curve.name}
              </text>
            </g>
          );
        })}

        {/* Vertical input marker */}
        {inputValue !== null && (
          <g>
            <line
              x1={toX(inputValue)}
              y1={padT}
              x2={toX(inputValue)}
              y2={toY(0)}
              stroke="#0F172A"
              strokeWidth="1.8"
              strokeDasharray="3,2"
            />
            <circle cx={toX(inputValue)} cy={toY(0)} r="3" fill="#0F172A" />
          </g>
        )}
      </svg>
    </div>
  );
}

export default function Tab2WhiteBoxInspector({
  statusData,
  selectedCallId,
  onSelectCallId,
  onOpenTheory,
  onRerunGA,
  gaResult,
}) {
  const [activeSubTab, setActiveSubTab] = useState('2A'); // '2A' | '2B' | '2C'
  const [showAllRules, setShowAllRules] = useState(false);

  // GA hyperparameter sliders
  const [popSize, setPopSize] = useState(80);
  const [generations, setGenerations] = useState(60);
  const [crossoverRate, setCrossoverRate] = useState(0.85);
  const [mutationRate, setMutationRate] = useState(0.15);

  const calls = statusData?.staged_calls || [];
  const currentCall = calls.find((c) => c.call_id === selectedCallId) || calls[0] || null;

  const p1 = currentCall?.phase1_result;
  const p2 = currentCall?.phase2_result;
  const p3 = currentCall?.phase3_result;

  return (
    <div className="space-y-4">
      
      {/* Patient Selector Bar */}
      <div className="bg-white p-3.5 rounded-xl border border-slate-200 shadow-sm flex flex-wrap items-center justify-between gap-3 text-xs">
        <div className="flex items-center gap-2">
          <span className="font-bold text-slate-700 uppercase tracking-wide">Inspecting Patient:</span>
          <select
            value={currentCall?.call_id || ''}
            onChange={(e) => onSelectCallId(e.target.value)}
            className="font-mono bg-slate-50 border border-slate-300 rounded px-2.5 py-1 text-slate-900 font-bold focus:ring-2 focus:ring-blue-500"
          >
            {calls.map((c) => (
              <option key={c.call_id} value={c.call_id}>
                #{c.call_id} &mdash; Age: {c.age_years}y, Resp: {c.breathing_score}, {c.status}
              </option>
            ))}
            {calls.length === 0 && <option value="">No calls staged</option>}
          </select>
        </div>

        {/* Sub-tab navigation */}
        <div className="flex bg-slate-100 p-1 rounded-lg gap-1 font-medium">
          <button
            onClick={() => setActiveSubTab('2A')}
            className={`px-3 py-1.5 rounded transition ${
              activeSubTab === '2A'
                ? 'bg-white text-blue-900 shadow-sm font-bold'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Sub-Tab 2A: Mamdani Fuzzy FIS
          </button>
          <button
            onClick={() => setActiveSubTab('2B')}
            className={`px-3 py-1.5 rounded transition ${
              activeSubTab === '2B'
                ? 'bg-white text-blue-900 shadow-sm font-bold'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Sub-Tab 2B: Rough Set Granule
          </button>
          <button
            onClick={() => setActiveSubTab('2C')}
            className={`px-3 py-1.5 rounded transition ${
              activeSubTab === '2C'
                ? 'bg-white text-blue-900 shadow-sm font-bold'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Sub-Tab 2C: Genetic Algorithm
          </button>
        </div>

        {/* On-demand Formula Button */}
        <button
          onClick={() => onOpenTheory(activeSubTab === '2A' ? 'phase1' : activeSubTab === '2B' ? 'phase2' : 'phase3')}
          className="px-3 py-1.5 bg-blue-50 border border-blue-200 text-blue-800 rounded-lg hover:bg-blue-100 font-semibold flex items-center gap-1.5 transition"
        >
          <HelpCircle className="w-3.5 h-3.5" /> View Mathematical Equations
        </button>
      </div>

      {/* ─── SUB-TAB 2A: MAMDANI FUZZY FIS ─── */}
      {activeSubTab === '2A' && (
        <div className="space-y-4">
          {!p1 ? (
            <div className="bg-white p-8 rounded-xl border border-slate-200 text-center text-slate-500 text-xs">
              Phase 1 has not been run for this patient yet. Return to Tab 1 and click <strong>Run 1. Fuzzy FIS</strong>.
            </div>
          ) : (
            <>
              {/* Summary Header */}
              <div className="bg-gradient-to-r from-purple-50 via-white to-blue-50 p-4 rounded-xl border border-purple-200 flex flex-wrap justify-between items-center gap-3">
                <div>
                  <div className="text-xs font-bold uppercase tracking-wider text-purple-900">
                    Phase 1 Output &mdash; Continuous Base Urgency Score
                  </div>
                  <div className="flex items-baseline gap-2 mt-1">
                    <span className="text-3xl font-extrabold text-purple-950 font-mono">
                      {p1.u_base}
                    </span>
                    <span className="text-sm font-semibold text-purple-800">/ 100</span>
                    <span className="ml-3 px-2.5 py-0.5 rounded-full text-xs font-bold bg-purple-200 text-purple-900">
                      Tier: {p1.risk_label}
                    </span>
                  </div>
                </div>
                <div className="text-right text-xs text-slate-600">
                  <div>Routing Tag: <span className="font-bold text-slate-900">{p1.required_specialty}</span></div>
                  <div>Defuzzification: <span className="font-mono text-slate-800">Centroid of Area (COA)</span></div>
                </div>
              </div>

              {/* 2x2 Grid of SVG Membership Curves */}
              <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-3">
                <FuzzyCurveChart
                  title="1. Breathing Severity (x_resp)"
                  universeMin={0}
                  universeMax={10}
                  inputValue={currentCall.breathing_score}
                  curves={[
                    { name: 'Normal', labelX: 1.0, coords: [[0, 1], [2, 1], [4, 0]] },
                    { name: 'Labored', labelX: 5.0, coords: [[2.5, 0], [5, 1], [7.5, 0]] },
                    { name: 'Gasping', labelX: 8.5, coords: [[6, 0], [8, 1], [10, 1]] },
                  ]}
                />
                <FuzzyCurveChart
                  title="2. Consciousness Loss (x_mental)"
                  universeMin={0}
                  universeMax={10}
                  inputValue={currentCall.consciousness_score}
                  curves={[
                    { name: 'Alert', labelX: 1.0, coords: [[0, 1], [2, 1], [4, 0]] },
                    { name: 'Drowsy', labelX: 5.0, coords: [[2.5, 0], [5, 1], [7.5, 0]] },
                    { name: 'Unresponsive', labelX: 8.5, coords: [[6, 0], [8, 1], [10, 1]] },
                  ]}
                />
                <FuzzyCurveChart
                  title="3. Visible Trauma / Bleed (x_trauma)"
                  universeMin={0}
                  universeMax={10}
                  inputValue={currentCall.trauma_score}
                  curves={[
                    { name: 'Minor', labelX: 1.0, coords: [[0, 1], [2, 1], [4, 0]] },
                    { name: 'Moderate', labelX: 5.0, coords: [[2.5, 0], [5, 1], [7.5, 0]] },
                    { name: 'Severe', labelX: 8.5, coords: [[6, 0], [8, 1], [10, 1]] },
                  ]}
                />
                <FuzzyCurveChart
                  title="4. Patient Age (x_age)"
                  universeMin={0}
                  universeMax={100}
                  inputUnit="yrs"
                  inputValue={currentCall.age_years}
                  curves={[
                    { name: 'Pediatric', labelX: 8, coords: [[0, 1], [8, 1], [16, 0]] },
                    { name: 'Adult', labelX: 40, coords: [[12, 0], [22, 1], [55, 1], [68, 0]] },
                    { name: 'Elderly', labelX: 85, coords: [[60, 0], [72, 1], [100, 1]] },
                  ]}
                />
              </div>

              {/* Aggregated Membership Curve & Centroid */}
              <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-sm">
                <div className="flex justify-between items-center mb-2 text-xs">
                  <span className="font-bold text-slate-800">
                    Aggregated Consequent Polygon &mu;_agg(u) and Centroid Line
                  </span>
                  <span className="text-slate-500 font-mono">
                    U_base = &Sigma;(u &middot; &mu;_agg) / &Sigma;&mu;_agg = <strong>{p1.u_base}</strong>
                  </span>
                </div>
                <div className="w-full h-32 bg-slate-50 rounded-lg border border-slate-200 relative p-2">
                  <svg viewBox="0 0 600 100" className="w-full h-full">
                    {/* Background grid */}
                    <line x1="40" y1="80" x2="580" y2="80" stroke="#CBD5E1" strokeWidth="1" />
                    <text x="40" y="93" fontSize="9" fill="#94A3B8">0 (T5 Non-Urgent)</text>
                    <text x="580" y="93" textAnchor="end" fontSize="9" fill="#94A3B8">100 (T1 Critical)</text>

                    {/* Polygon fill */}
                    {p1.agg_curve_x && p1.agg_curve_y && (
                      <polygon
                        points={`40,80 ${p1.agg_curve_x.map((x, i) => `${40 + (x / 100) * 540},${80 - (p1.agg_curve_y[i] || 0) * 65}`).join(' ')} 580,80`}
                        fill="#C4B5FD"
                        fillOpacity="0.4"
                        stroke="#7C3AED"
                        strokeWidth="1.8"
                      />
                    )}

                    {/* Vertical Centroid Line */}
                    <line
                      x1={40 + (p1.u_base / 100) * 540}
                      y1="10"
                      x2={40 + (p1.u_base / 100) * 540}
                      y2="80"
                      stroke="#DC2626"
                      strokeWidth="2.5"
                    />
                    <text
                      x={40 + (p1.u_base / 100) * 540}
                      y="12"
                      textAnchor="middle"
                      fill="#DC2626"
                      fontSize="9.5"
                      fontWeight="bold"
                    >
                      COA: {p1.u_base}
                    </text>
                  </svg>
                </div>
              </div>

              {/* Fired Rules Accordion */}
              <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-sm">
                <div className="flex justify-between items-center mb-3">
                  <div className="text-xs font-bold uppercase tracking-wider text-slate-800">
                    Active Fired Rules (Firing Strength &alpha;_r &gt; 0)
                  </div>
                  <button
                    onClick={() => setShowAllRules(!showAllRules)}
                    className="text-xs text-blue-700 hover:underline font-semibold"
                  >
                    {showAllRules ? 'Hide Inactive Rules' : 'View Full 27-Rule Knowledge Base'}
                  </button>
                </div>

                <div className="space-y-1.5 text-xs">
                  {p1.fired_rules
                    ?.filter((r) => showAllRules || r.alpha > 0)
                    .map((r) => (
                      <div
                        key={r.rule_num}
                        className={`p-2 rounded border flex items-center justify-between font-mono text-[11px] ${
                          r.alpha > 0
                            ? 'bg-purple-50/70 border-purple-200 text-purple-950 font-semibold'
                            : 'bg-slate-50 border-slate-200 text-slate-400'
                        }`}
                      >
                        <div>
                          <span className="font-bold text-slate-700 mr-2">Rule #{r.rule_num}:</span>
                          <span>IF Resp is <strong>{r.breathing}</strong> ({r.breathing_mu.toFixed(2)}) </span>
                          <span>AND Mental is <strong>{r.consciousness}</strong> ({r.consciousness_mu.toFixed(2)}) </span>
                          <span>AND Trauma is <strong>{r.trauma}</strong> ({r.trauma_mu.toFixed(2)}) </span>
                          <span>&rarr; THEN Urgency is <strong>{r.consequent_label}</strong></span>
                        </div>
                        <span className="font-bold text-xs px-2 py-0.5 rounded bg-white border border-purple-300 text-purple-800">
                          &alpha; = {r.alpha.toFixed(2)}
                        </span>
                      </div>
                    ))}
                </div>
              </div>
            </>
          )}
        </div>
      )}

      {/* ─── SUB-TAB 2B: PAWLAK & VPRS ROUGH SET GRANULE ─── */}
      {activeSubTab === '2B' && (
        <div className="space-y-4">
          {!p2 ? (
            <div className="bg-white p-8 rounded-xl border border-slate-200 text-center text-slate-500 text-xs">
              Phase 2 has not been run for this patient yet. Return to Tab 1 and click <strong>Run 2. Rough Set</strong>.
            </div>
          ) : (
            <>
              {/* Granule Identification Banner */}
              <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-sm flex flex-wrap justify-between items-center gap-3">
                <div>
                  <div className="text-xs font-bold uppercase tracking-wider text-slate-500">
                    Patient 4-Attribute Equivalence Granule [x]_C_obs
                  </div>
                  <div className="flex flex-wrap gap-2 mt-2">
                    <span className="px-2 py-1 bg-slate-100 rounded text-slate-800 font-mono text-xs font-semibold">
                      Age: {p2.granule_key.age_granule}
                    </span>
                    <span className="px-2 py-1 bg-slate-100 rounded text-slate-800 font-mono text-xs font-semibold">
                      Mental: {p2.granule_key.mental_granule}
                    </span>
                    <span className="px-2 py-1 bg-slate-100 rounded text-slate-800 font-mono text-xs font-semibold">
                      Trauma: {p2.granule_key.trauma_granule}
                    </span>
                    <span className="px-2 py-1 bg-slate-100 rounded text-slate-800 font-mono text-xs font-semibold">
                      Resp: {p2.granule_key.resp_granule}
                    </span>
                  </div>
                </div>

                <div className="text-right text-xs">
                  <div className="text-slate-500">Historical ER Patients Matched:</div>
                  <div className="text-2xl font-black text-slate-900 font-mono">
                    {p2.matched_count} <span className="text-xs font-normal text-slate-500">patients</span>
                  </div>
                  {p2.relaxed_attribute && (
                    <div className="text-[11px] text-amber-700 font-medium">
                      Reduct Relaxation applied: relaxed {p2.relaxed_attribute}
                    </div>
                  )}
                </div>
              </div>

              {/* 3-Zone Rough Set Approximation Indicator */}
              <div
                className={`p-4 rounded-xl border ${
                  p2.region_type === 'LOWER_APPROX'
                    ? 'bg-emerald-50 border-emerald-300'
                    : 'bg-amber-50 border-amber-300'
                }`}
              >
                <div className="flex items-center gap-2 mb-1">
                  {p2.region_type === 'LOWER_APPROX' ? (
                    <CheckCircle2 className="w-5 h-5 text-emerald-600" />
                  ) : (
                    <AlertTriangle className="w-5 h-5 text-amber-600" />
                  )}
                  <h4 className="text-sm font-bold text-slate-900">
                    {p2.region_type === 'LOWER_APPROX'
                      ? 'Variable-Precision Lower Approximation (Certain Classification)'
                      : 'Boundary Region (Historical Split &mdash; Resolved by Fuzzy Tie-Breaker)'}
                  </h4>
                </div>
                <p className="text-xs text-slate-700 mt-1 leading-relaxed">
                  {p2.resolution_reason}
                </p>
              </div>

              {/* KTAS Class Distribution vs VPRS beta=0.75 */}
              <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-sm space-y-3">
                <div className="flex justify-between items-center text-xs">
                  <span className="font-bold text-slate-800">
                    Rough Membership &mu;_Rough(x, D_k) Across KTAS Classes
                  </span>
                  <span className="text-blue-700 font-semibold font-mono">
                    VPRS Threshold: &beta; = 0.75 (75%)
                  </span>
                </div>

                <div className="space-y-2">
                  {[1, 2, 3, 4, 5].map((k) => {
                    const count = p2.class_distribution[k] || 0;
                    const mu = p2.rough_memberships[k] || 0;
                    const pct = (mu * 100).toFixed(1);
                    const isSelected = p2.ktas_final === k;

                    return (
                      <div key={k} className="text-xs">
                        <div className="flex justify-between items-center mb-1">
                          <span className="font-semibold text-slate-700">
                            KTAS {k} {isSelected && <span className="text-blue-600 font-bold">&larr; FINAL ASSIGNMENT</span>}
                          </span>
                          <span className="font-mono text-slate-600">
                            {count} patients ({pct}%)
                          </span>
                        </div>
                        <div className="relative w-full h-3 bg-slate-100 rounded-full overflow-hidden border border-slate-200">
                          {/* VPRS 75% guide line */}
                          <div className="absolute top-0 bottom-0 left-[75%] w-0.5 bg-red-400 z-10" />
                          <div
                            style={{ width: `${pct}%` }}
                            className={`h-full transition-all duration-300 ${
                              isSelected ? 'bg-blue-600' : 'bg-slate-400'
                            }`}
                          />
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Human-Readable IF-THEN Decision Rule */}
              <div className="bg-slate-900 text-white p-4 rounded-xl shadow-sm">
                <div className="text-[10px] font-bold uppercase tracking-wider text-blue-400 mb-1">
                  Extracted White-Box Rule (100% Legally & Clinically Auditable)
                </div>
                <div className="font-mono text-xs text-slate-200 font-semibold">
                  {p2.if_then_rule}
                </div>
                <div className="mt-2 pt-2 border-t border-slate-800 text-[11px] text-slate-400 flex justify-between">
                  <span>Composite Priority Weight W_p passed to GA: <strong className="text-white">{p2.composite_weight}</strong></span>
                  <span>Formula: W_p = 0.60 &times; U_base + 0.40 &times; (100 - 20 &times; (KTAS - 1))</span>
                </div>
              </div>
            </>
          )}
        </div>
      )}

      {/* ─── SUB-TAB 2C: GENETIC ALGORITHM OPTIMIZER LAB ─── */}
      {activeSubTab === '2C' && (
        <div className="space-y-4">
          {!gaResult && !p3 ? (
            <div className="bg-white p-8 rounded-xl border border-slate-200 text-center text-slate-500 text-xs">
              Phase 3 Genetic Algorithm has not executed yet. Return to Tab 1 and click <strong>Execute Full 3-Phase Pipeline</strong> or <strong>3. GA Route</strong>.
            </div>
          ) : (
            <>
              {/* Selected Patient GA Dispatch & Route Breakdown Card */}
              {p3 ? (
                <div className="bg-gradient-to-r from-blue-50 to-indigo-50 p-4 rounded-xl border-2 border-blue-400 shadow-sm">
                  <div className="flex justify-between items-center mb-2">
                    <div className="flex items-center gap-2">
                      <span className="w-2.5 h-2.5 rounded-full bg-blue-600 animate-pulse"></span>
                      <span className="text-xs font-bold uppercase tracking-wider text-blue-950">
                        Active Patient #{currentCall.call_id.slice(0, 8)} Dispatch Solution
                      </span>
                      <span className="text-[10px] bg-blue-200 text-blue-900 px-2 py-0.5 rounded-full font-bold">
                        KTAS {p2?.ktas_final || p3.ktas_final} Priority
                      </span>
                    </div>
                    <span className="text-xs font-semibold text-slate-600">
                      Target Specialty: <strong className="text-blue-900">{p1?.required_specialty || currentCall?.chief_complaint_tag}</strong>
                    </span>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-4 gap-3 text-xs mt-3">
                    <div className="bg-white p-3 rounded-lg border border-blue-200 shadow-xs">
                      <div className="text-[10px] font-bold uppercase text-slate-400">Assigned Ambulance</div>
                      <div className="text-base font-extrabold text-blue-900 font-mono mt-0.5">
                        {p3.ambulance_id}
                      </div>
                      <div className="text-[10px] text-slate-500 mt-1">
                        Pickup Leg t_pickup: <strong className="text-slate-700">{p3.t_pickup} min</strong>
                      </div>
                    </div>

                    <div className="bg-white p-3 rounded-lg border border-blue-200 shadow-xs">
                      <div className="text-[10px] font-bold uppercase text-slate-400">Receiving Hospital</div>
                      <div className="text-base font-extrabold text-indigo-900 truncate mt-0.5" title={p3.hospital_name}>
                        {p3.hospital_name}
                      </div>
                      <div className="text-[10px] text-slate-500 mt-1">
                        Transit Leg t_hosp: <strong className="text-slate-700">{p3.t_hospital} min</strong>
                      </div>
                    </div>

                    <div className="bg-white p-3 rounded-lg border border-blue-200 shadow-xs">
                      <div className="text-[10px] font-bold uppercase text-slate-400">Total Transit Time</div>
                      <div className={`text-base font-extrabold font-mono mt-0.5 ${
                        p3.t_total <= 45 ? 'text-emerald-700' : 'text-amber-600'
                      }`}>
                        {p3.t_total} min
                      </div>
                      <div className="text-[10px] text-slate-500 mt-1">
                        Golden-Hour Cap: <strong>45 min</strong> ({p3.t_total <= 45 ? '✓ Compliant' : '⚠ Delay'})
                      </div>
                    </div>

                    <div className="bg-white p-3 rounded-lg border border-blue-200 shadow-xs">
                      <div className="text-[10px] font-bold uppercase text-slate-400">Specialty Match Status</div>
                      <div className="text-base font-extrabold font-mono mt-0.5">
                        {p3.specialty_match ? (
                          <span className="text-emerald-600 font-bold">✓ Matched</span>
                        ) : (
                          <span className="text-red-600 font-bold">⚠ Mismatched</span>
                        )}
                      </div>
                      <div className="text-[10px] text-slate-500 mt-1">
                        Objective Cost J_p: <strong className="text-slate-800">
                          {((p2?.composite_weight || 50) / 100 * (1.5 * p3.t_pickup + p3.t_hospital)).toFixed(1)}
                        </strong>
                      </div>
                    </div>
                  </div>
                </div>
              ) : (
                <div className="p-3 bg-amber-50 border border-amber-200 rounded-lg text-amber-800 text-xs">
                  Phase 3 dispatch for selected patient #{currentCall?.call_id?.slice(0, 8)} pending GA execution.
                </div>
              )}

              {/* GA Metrics Top Bar */}
              <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
                <div className="bg-white p-3 rounded-lg border border-slate-200">
                  <div className="text-[10px] font-bold uppercase text-slate-400">Best Fitness</div>
                  <div className="text-xl font-extrabold text-blue-900 font-mono mt-0.5">
                    {gaResult?.best_fitness ?? '--'}
                  </div>
                </div>
                <div className="bg-white p-3 rounded-lg border border-slate-200">
                  <div className="text-[10px] font-bold uppercase text-slate-400">Hospital Bed Overflows</div>
                  <div className={`text-xl font-extrabold font-mono mt-0.5 ${
                    gaResult?.penalty_detail?.bed_overflows === 0 ? 'text-emerald-600' : 'text-red-600'
                  }`}>
                    {gaResult?.penalty_detail?.bed_overflows ?? 0}
                  </div>
                </div>
                <div className="bg-white p-3 rounded-lg border border-slate-200">
                  <div className="text-[10px] font-bold uppercase text-slate-400">Specialty Mismatches</div>
                  <div className={`text-xl font-extrabold font-mono mt-0.5 ${
                    gaResult?.penalty_detail?.specialty_mismatches === 0 ? 'text-emerald-600' : 'text-amber-600'
                  }`}>
                    {gaResult?.penalty_detail?.specialty_mismatches ?? 0}
                  </div>
                </div>
                <div className="bg-white p-3 rounded-lg border border-slate-200">
                  <div className="text-[10px] font-bold uppercase text-slate-400">Golden-Hour Compliance</div>
                  <div className="text-xl font-extrabold text-emerald-600 font-mono mt-0.5">
                    {gaResult?.penalty_detail?.golden_compliance_pct ?? 100}%
                  </div>
                </div>
              </div>

              {/* Fitness Convergence Curve */}
              {gaResult?.generations_history && (
                <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-sm">
                  <div className="flex justify-between items-center mb-2 text-xs">
                    <span className="font-bold text-slate-800">
                      Best vs. Mean Fitness Convergence Curve (60 Generations)
                    </span>
                    <span className="text-slate-500 font-mono text-[11px]">
                      Monotonic non-decreasing best fitness via 5% Elitism
                    </span>
                  </div>
                  <div className="w-full h-40 bg-slate-50 rounded-lg border border-slate-200 relative p-2">
                    <svg viewBox="0 0 600 120" className="w-full h-full">
                      <line x1="30" y1="100" x2="580" y2="100" stroke="#CBD5E1" strokeWidth="1" />
                      <line x1="30" y1="15" x2="30" y2="100" stroke="#CBD5E1" strokeWidth="1" />

                      {/* Best fitness points */}
                      {(() => {
                        const hist = gaResult.generations_history;
                        const maxFit = Math.max(...hist.map((h) => h.best_fitness), 1);
                        const minFit = Math.min(...hist.map((h) => h.mean_fitness), 0);
                        const range = Math.max(0.1, maxFit - minFit);

                        const toSvgY = (f) => 100 - ((f - minFit) / range) * 80;
                        const toSvgX = (g) => 30 + ((g - 1) / (hist.length - 1)) * 550;

                        const bestPoints = hist.map((h) => `${toSvgX(h.generation)},${toSvgY(h.best_fitness)}`).join(' ');
                        const meanPoints = hist.map((h) => `${toSvgX(h.generation)},${toSvgY(h.mean_fitness)}`).join(' ');

                        return (
                          <g>
                            <polyline points={meanPoints} fill="none" stroke="#94A3B8" strokeWidth="1.5" strokeDasharray="3,3" />
                            <polyline points={bestPoints} fill="none" stroke="#1D4ED8" strokeWidth="2.5" />
                          </g>
                        );
                      })()}
                    </svg>
                  </div>
                  <div className="flex justify-between text-[10px] text-slate-500 mt-1">
                    <div className="flex items-center gap-2">
                      <span className="w-3 h-0.5 bg-blue-700"></span>
                      <span>Best Fitness (Monotonic)</span>
                      <span className="w-3 h-0.5 bg-slate-400 border-dashed"></span>
                      <span>Mean Population Fitness</span>
                    </div>
                    <span>Gen 1 &rarr; Gen {gaResult.generations_history.length}</span>
                  </div>
                </div>
              )}

              {/* Winning Elite Chromosome Gene Viewer */}
              {gaResult?.assignments && (
                <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-sm">
                  <div className="text-xs font-bold uppercase tracking-wider text-slate-800 mb-2">
                    Winning Chromosome Gene Allocations (Ambulance &rarr; Patient &rarr; Hospital)
                  </div>
                  <div className="space-y-1.5 max-h-48 overflow-y-auto pr-1 text-xs">
                    {gaResult.assignments.map((asgn, idx) => {
                      const isSelected = asgn.patient_id === currentCall?.call_id;
                      return (
                        <div
                          key={idx}
                          onClick={() => onSelectCall(asgn.patient_id)}
                          className={`p-2 rounded-lg flex items-center justify-between font-mono text-[11px] transition cursor-pointer ${
                            isSelected
                              ? 'bg-blue-100 border-2 border-blue-600 shadow-xs'
                              : 'bg-slate-50 border border-slate-200 hover:bg-slate-100'
                          }`}
                        >
                          <div className="flex items-center gap-2">
                            <span className={`font-bold ${isSelected ? 'text-blue-900 underline' : 'text-slate-700'}`}>
                              #{asgn.patient_id.slice(0, 7)}:
                            </span>
                            <span className="bg-blue-100 text-blue-900 px-1.5 py-0.5 rounded font-bold">
                              {asgn.ambulance_id}
                            </span>
                            <ArrowRight className="w-3 h-3 text-slate-400" />
                            <span className="bg-emerald-100 text-emerald-900 px-1.5 py-0.5 rounded font-bold">
                              {asgn.hospital_name}
                            </span>
                          </div>
                          <div className="flex items-center gap-3">
                            <span className="text-slate-500">{asgn.t_total} min</span>
                            {asgn.specialty_match ? (
                              <span className="text-emerald-700 font-bold">&check; Spec Match</span>
                            ) : (
                              <span className="text-red-600 font-bold">&cross; Spec Mismatch</span>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* Custom GA Hyperparameter Re-run Lab */}
              <div className="bg-slate-50 p-4 rounded-xl border border-slate-200">
                <div className="text-xs font-bold text-slate-800 mb-3 flex items-center gap-1.5">
                  <Sliders className="w-3.5 h-3.5 text-blue-700" /> Re-Run Evolution with Custom GA Hyperparameters
                </div>
                <div className="grid grid-cols-2 md:grid-cols-4 gap-4 text-xs">
                  <div>
                    <label className="text-[11px] text-slate-600 font-medium block mb-1">
                      Pop Size: <strong className="text-slate-900 font-mono">{popSize}</strong>
                    </label>
                    <input
                      type="range"
                      min="20"
                      max="200"
                      step="10"
                      value={popSize}
                      onChange={(e) => setPopSize(parseInt(e.target.value))}
                      className="w-full accent-blue-900"
                    />
                  </div>
                  <div>
                    <label className="text-[11px] text-slate-600 font-medium block mb-1">
                      Generations: <strong className="text-slate-900 font-mono">{generations}</strong>
                    </label>
                    <input
                      type="range"
                      min="10"
                      max="200"
                      step="10"
                      value={generations}
                      onChange={(e) => setGenerations(parseInt(e.target.value))}
                      className="w-full accent-blue-900"
                    />
                  </div>
                  <div>
                    <label className="text-[11px] text-slate-600 font-medium block mb-1">
                      Crossover (p_c): <strong className="text-slate-900 font-mono">{crossoverRate}</strong>
                    </label>
                    <input
                      type="range"
                      min="0.5"
                      max="0.95"
                      step="0.05"
                      value={crossoverRate}
                      onChange={(e) => setCrossoverRate(parseFloat(e.target.value))}
                      className="w-full accent-blue-900"
                    />
                  </div>
                  <div>
                    <label className="text-[11px] text-slate-600 font-medium block mb-1">
                      Mutation (p_m): <strong className="text-slate-900 font-mono">{mutationRate}</strong>
                    </label>
                    <input
                      type="range"
                      min="0.01"
                      max="0.5"
                      step="0.01"
                      value={mutationRate}
                      onChange={(e) => setMutationRate(parseFloat(e.target.value))}
                      className="w-full accent-blue-900"
                    />
                  </div>
                </div>

                <div className="mt-3 flex justify-end">
                  <button
                    onClick={() => onRerunGA({
                      pop_size: popSize,
                      generations,
                      crossover_rate: crossoverRate,
                      mutation_rate: mutationRate,
                    })}
                    className="py-1.5 px-4 bg-blue-900 text-white rounded-lg text-xs font-semibold hover:bg-blue-800 transition flex items-center gap-1.5"
                  >
                    <RefreshCw className="w-3.5 h-3.5" /> Re-Evolve Dispatch
                  </button>
                </div>
              </div>
            </>
          )}
        </div>
      )}

    </div>
  );
}

