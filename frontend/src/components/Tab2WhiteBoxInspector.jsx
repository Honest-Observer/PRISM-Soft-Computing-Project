import React, { useState } from 'react';
import { CheckCircle2, AlertTriangle, BookOpen, RefreshCw } from 'lucide-react';
import { Panel, Button, Segmented, Stat, StatTile, Tag, KtasTag, Bar, EmptyState } from './ui';

const STAGES = [
  { value: '2A', label: 'Fuzzy inference' },
  { value: '2B', label: 'Rough-set triage' },
  { value: '2C', label: 'Genetic algorithm' },
];

const CURVE_COLORS = ['#3560C8', '#A8630A', '#B3261E'];

/** Membership functions for one fuzzy input, with the patient's value marked. */
function FuzzyCurveChart({ title, universeMin, universeMax, curves, inputValue, inputUnit = '' }) {
  const width = 280;
  const height = 130;
  const padL = 30;
  const padR = 12;
  const padT = 14;
  const padB = 26;
  const plotW = width - padL - padR;
  const plotH = height - padT - padB;

  const toX = (val) => padL + ((val - universeMin) / (universeMax - universeMin)) * plotW;
  const toY = (mu) => padT + (1 - mu) * plotH;

  return (
    <div className="rounded-md border border-line p-3">
      <div className="mb-1 flex items-baseline justify-between gap-2 text-[13px]">
        <span className="font-medium">{title}</span>
        <span className="font-semibold tabular-nums">
          {inputValue !== null && inputValue !== undefined ? `${inputValue} ${inputUnit}` : '--'}
        </span>
      </div>
      <svg viewBox={`0 0 ${width} ${height}`} className="h-auto w-full" role="img" aria-label={`${title} membership functions`}>
        <line x1={padL} y1={toY(0)} x2={width - padR} y2={toY(0)} stroke="#CBD1DA" />
        <line x1={padL} y1={padT} x2={padL} y2={toY(0)} stroke="#CBD1DA" />
        {[0, 0.5, 1].map((t) => (
          <text key={t} x={padL - 5} y={toY(t) + 3} textAnchor="end" fontSize="9" fill="#8791A1">{t}</text>
        ))}
        <text x={padL} y={height - 9} textAnchor="middle" fontSize="9" fill="#8791A1">{universeMin}</text>
        <text x={width - padR} y={height - 9} textAnchor="middle" fontSize="9" fill="#8791A1">{universeMax}</text>

        {curves.map((curve, idx) => {
          const color = CURVE_COLORS[idx % CURVE_COLORS.length];
          const points = curve.coords.map(([x, y]) => `${toX(x)},${toY(y)}`).join(' ');
          return (
            <g key={curve.name}>
              <polyline points={points} fill="none" stroke={color} strokeWidth="1.75" />
              <text x={toX(curve.labelX)} y={toY(0.85)} textAnchor="middle" fontSize="9.5" fontWeight="600" fill={color}>
                {curve.name}
              </text>
            </g>
          );
        })}

        {inputValue !== null && inputValue !== undefined && (
          <g>
            <line x1={toX(inputValue)} y1={padT} x2={toX(inputValue)} y2={toY(0)} stroke="#16202E" strokeWidth="1.5" strokeDasharray="3,2" />
            <circle cx={toX(inputValue)} cy={toY(0)} r="3" fill="#16202E" />
          </g>
        )}
      </svg>
    </div>
  );
}

function PendingState({ title, children }) {
  return <EmptyState title={title}>{children}</EmptyState>;
}

function GaSlider({ id, label, value, ...rest }) {
  return (
    <div>
      <label htmlFor={id} className="mb-1.5 block text-[13px] font-medium">
        {label} <span className="font-normal tabular-nums text-muted">{value}</span>
      </label>
      <input id={id} type="range" value={value} {...rest} />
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
  isExecuting = false,
}) {
  const [activeSubTab, setActiveSubTab] = useState('2A'); // '2A' | '2B' | '2C'
  const [showAllRules, setShowAllRules] = useState(false);

  // GA hyperparameters
  const [popSize, setPopSize] = useState(80);
  const [generations, setGenerations] = useState(60);
  const [crossoverRate, setCrossoverRate] = useState(0.85);
  const [mutationRate, setMutationRate] = useState(0.15);

  const calls = statusData?.staged_calls || [];
  const currentCall = calls.find((c) => c.call_id === selectedCallId) || calls[0] || null;

  const p1 = currentCall?.phase1_result;
  const p2 = currentCall?.phase2_result;
  const p3 = currentCall?.phase3_result;

  const theorySection = activeSubTab === '2A' ? 'phase1' : activeSubTab === '2B' ? 'phase2' : 'phase3';

  return (
    <div className="space-y-4">
      {/* ─── Patient and stage selection ─── */}
      <section className="panel flex flex-wrap items-center justify-between gap-x-6 gap-y-3 bg-gradient-to-r from-white to-accent-soft px-4 py-3">
        <div className="flex min-w-0 items-center gap-3">
          <label htmlFor="inspect-patient" className="shrink-0 text-[13px] font-medium">Patient</label>
          <select
            id="inspect-patient"
            value={currentCall?.call_id || ''}
            onChange={(e) => onSelectCallId(e.target.value)}
            className="field w-auto min-w-0 max-w-[420px] font-mono text-[13px]"
          >
            {calls.map((c) => (
              <option key={c.call_id} value={c.call_id}>
                #{c.call_id} — age {c.age_years}, resp {c.breathing_score}, {c.status}
              </option>
            ))}
            {calls.length === 0 && <option value="">No calls staged</option>}
          </select>
        </div>

        <Segmented label="Inspector stage" options={STAGES} value={activeSubTab} onChange={setActiveSubTab} />

        <Button size="sm" icon={BookOpen} onClick={() => onOpenTheory(theorySection)}>
          View equations
        </Button>
      </section>

      {/* ─── 2A: Mamdani fuzzy inference ─── */}
      {activeSubTab === '2A' && (
        <div className="space-y-4">
          {!p1 ? (
            <PendingState title="Fuzzy inference hasn’t run for this patient">
              Open the Dispatch Workbench and run <strong>1. Fuzzy FIS</strong> or the full pipeline.
            </PendingState>
          ) : (
            <>
              <Panel tone="violet" className="bg-violet-soft/40" bodyClassName="flex flex-wrap items-end justify-between gap-x-8 gap-y-4 p-4">
                <div className="flex flex-wrap items-end gap-x-10 gap-y-3">
                  <Stat
                    size="lg"
                    label="Base urgency U_base (0–100)"
                    value={p1.u_base}
                    hint={`Defuzzified by centroid of area`}
                  />
                  <div>
                    <div className="text-xs text-muted">Risk tier</div>
                    <div className="mt-1.5"><Tag tone="violet">{p1.risk_label}</Tag></div>
                  </div>
                  <div>
                    <div className="text-xs text-muted">Routing tag</div>
                    <div className="mt-1 text-sm font-medium">{p1.required_specialty}</div>
                  </div>
                </div>
              </Panel>

              <Panel tone="violet" title="Input membership" description="How each observed cue maps to linguistic terms. The dashed line marks this patient.">
                <div className="grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-4">
                  <FuzzyCurveChart
                    title="Breathing severity"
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
                    title="Consciousness loss"
                    universeMin={0}
                    universeMax={10}
                    inputValue={currentCall.consciousness_score}
                    curves={[
                      { name: 'Alert', labelX: 1.0, coords: [[0, 1], [2, 1], [4, 0]] },
                      { name: 'Drowsy', labelX: 5.0, coords: [[2.5, 0], [5, 1], [7.5, 0]] },
                      { name: 'Unresponsive', labelX: 8.0, coords: [[6, 0], [8, 1], [10, 1]] },
                    ]}
                  />
                  <FuzzyCurveChart
                    title="Visible trauma / bleeding"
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
                    title="Patient age"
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
              </Panel>

              <Panel
                tone="violet"
                title="Aggregated output and centroid"
                action={
                  <span className="hidden font-mono text-xs text-muted sm:inline">
                    U_base = Σ(u·μ_agg) / Σμ_agg = <strong className="text-ink">{p1.u_base}</strong>
                  </span>
                }
              >
                <div className="rounded-md border border-line bg-canvas p-2">
                  <svg viewBox="0 0 600 100" className="h-32 w-full" role="img" aria-label="Aggregated consequent membership with centroid line">
                    <line x1="40" y1="80" x2="580" y2="80" stroke="#CBD1DA" />
                    <text x="40" y="94" fontSize="10" fill="#8791A1">0 (KTAS 5, non-urgent)</text>
                    <text x="580" y="94" textAnchor="end" fontSize="10" fill="#8791A1">100 (KTAS 1, critical)</text>

                    {p1.agg_curve_x && p1.agg_curve_y && (
                      <polygon
                        points={`40,80 ${p1.agg_curve_x.map((x, i) => `${40 + (x / 100) * 540},${80 - (p1.agg_curve_y[i] || 0) * 65}`).join(' ')} 580,80`}
                        fill="#3560C8"
                        fillOpacity="0.15"
                        stroke="#3560C8"
                        strokeWidth="1.75"
                      />
                    )}

                    <line x1={40 + (p1.u_base / 100) * 540} y1="14" x2={40 + (p1.u_base / 100) * 540} y2="80" stroke="#B3261E" strokeWidth="2" />
                    <text x={40 + (p1.u_base / 100) * 540} y="10" textAnchor="middle" fill="#B3261E" fontSize="10.5" fontWeight="600">
                      Centroid {p1.u_base}
                    </text>
                  </svg>
                </div>
              </Panel>

              <Panel
                tone="violet"
                title="Fired rules"
                description="Rules with firing strength α greater than zero"
                bodyClassName="p-0"
                action={
                  <Button size="sm" variant="quiet" onClick={() => setShowAllRules(!showAllRules)}>
                    {showAllRules ? 'Show fired rules only' : 'Show all 27 rules'}
                  </Button>
                }
              >
                <ul className="divide-y divide-line">
                  {p1.fired_rules
                    ?.filter((r) => showAllRules || r.alpha > 0)
                    .map((r) => (
                      <li
                        key={r.rule_num}
                        className={`flex flex-wrap items-center justify-between gap-x-4 gap-y-1 px-4 py-2.5 text-[13px] ${
                          r.alpha > 0 ? '' : 'text-subtle'
                        }`}
                      >
                        <p className="min-w-0 flex-1 basis-[420px] leading-6">
                          <span className="mr-2 font-semibold">Rule {r.rule_num}</span>
                          If breathing is <strong>{r.breathing}</strong> ({r.breathing_mu.toFixed(2)}),
                          consciousness is <strong>{r.consciousness}</strong> ({r.consciousness_mu.toFixed(2)})
                          and trauma is <strong>{r.trauma}</strong> ({r.trauma_mu.toFixed(2)}),
                          then urgency is <strong>{r.consequent_label}</strong>.
                        </p>
                        <span className="w-20 shrink-0 text-right font-mono text-xs tabular-nums">
                          α = {r.alpha.toFixed(2)}
                        </span>
                      </li>
                    ))}
                </ul>
              </Panel>
            </>
          )}
        </div>
      )}

      {/* ─── 2B: Pawlak & VPRS rough set ─── */}
      {activeSubTab === '2B' && (
        <div className="space-y-4">
          {!p2 ? (
            <PendingState title="Rough-set triage hasn’t run for this patient">
              Open the Dispatch Workbench and run <strong>2. Rough set</strong> or the full pipeline.
            </PendingState>
          ) : (
            <>
              <Panel tone="teal" className="bg-teal-soft/40" bodyClassName="flex flex-wrap items-start justify-between gap-x-8 gap-y-4 p-4">
                <div>
                  <h2 className="text-sm font-semibold">Equivalence granule</h2>
                  <p className="mt-0.5 text-xs text-muted">The patient’s four observed attributes, matched against historical ER patients.</p>
                  <dl className="mt-3 flex flex-wrap gap-x-6 gap-y-2 text-[13px]">
                    <div><dt className="text-xs text-muted">Age</dt><dd className="font-medium">{p2.granule_key.age_granule}</dd></div>
                    <div><dt className="text-xs text-muted">Mental</dt><dd className="font-medium">{p2.granule_key.mental_granule}</dd></div>
                    <div><dt className="text-xs text-muted">Trauma</dt><dd className="font-medium">{p2.granule_key.trauma_granule}</dd></div>
                    <div><dt className="text-xs text-muted">Respiration</dt><dd className="font-medium">{p2.granule_key.resp_granule}</dd></div>
                  </dl>
                </div>
                <div className="sm:text-right">
                  <Stat size="lg" label="Historical patients matched" value={p2.matched_count} />
                  {p2.relaxed_attribute && (
                    <p className="mt-1 text-xs text-warn">Reduct relaxation applied: relaxed {p2.relaxed_attribute}</p>
                  )}
                </div>
              </Panel>

              <div
                className={`flex items-start gap-3 rounded-lg border p-4 ${
                  p2.region_type === 'LOWER_APPROX' ? 'border-ok/30 bg-ok-soft' : 'border-warn/30 bg-warn-soft'
                }`}
              >
                {p2.region_type === 'LOWER_APPROX' ? (
                  <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-ok" aria-hidden="true" />
                ) : (
                  <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-warn" aria-hidden="true" />
                )}
                <div>
                  <h3 className="text-sm font-semibold">
                    {p2.region_type === 'LOWER_APPROX'
                      ? 'Lower approximation: certain classification'
                      : 'Boundary region: historical split, resolved by the fuzzy tie-breaker'}
                  </h3>
                  <p className="mt-1 text-sm leading-relaxed text-ink/80">{p2.resolution_reason}</p>
                </div>
              </div>

              <Panel
                tone="teal"
                title="Rough membership across KTAS classes"
                action={<span className="text-xs text-muted">VPRS threshold β = 0.75 (marker on each bar)</span>}
              >
                <ul className="space-y-3">
                  {[1, 2, 3, 4, 5].map((k) => {
                    const count = p2.class_distribution[k] || 0;
                    const mu = p2.rough_memberships[k] || 0;
                    const pct = (mu * 100).toFixed(1);
                    const isSelected = p2.ktas_final === k;

                    return (
                      <li key={k}>
                        <div className="mb-1 flex items-center justify-between gap-2 text-[13px]">
                          <span className="flex items-center gap-2 font-medium">
                            KTAS {k}
                            {isSelected && <KtasTag ktas={k}>Final assignment</KtasTag>}
                          </span>
                          <span className="tabular-nums text-muted">{count} patients ({pct}%)</span>
                        </div>
                        <Bar
                          className="h-2.5"
                          marker={75}
                          segments={[{ pct: Number(pct), className: isSelected ? 'bg-accent' : 'bg-subtle' }]}
                        />
                      </li>
                    );
                  })}
                </ul>
              </Panel>

              <Panel tone="teal" title="Extracted decision rule" description="Plain-language rule that can be audited clinically and legally">
                <p className="rounded-md border-l-2 border-teal bg-teal-soft/60 px-3 py-2.5 font-mono text-[13px] leading-relaxed">
                  {p2.if_then_rule}
                </p>
                <div className="mt-3 flex flex-wrap justify-between gap-x-6 gap-y-1 text-xs text-muted">
                  <span>
                    Composite priority weight W_p passed to the GA:{' '}
                    <strong className="text-ink">{p2.composite_weight}</strong>
                  </span>
                  <span className="font-mono">W_p = 0.60 × U_base + 0.40 × (100 − 20 × (KTAS − 1))</span>
                </div>
              </Panel>
            </>
          )}
        </div>
      )}

      {/* ─── 2C: Genetic algorithm ─── */}
      {activeSubTab === '2C' && (
        <div className="space-y-4">
          {!gaResult && !p3 ? (
            <PendingState title="The genetic algorithm hasn’t run yet">
              Open the Dispatch Workbench and run <strong>3. GA routing</strong> or the full pipeline.
            </PendingState>
          ) : (
            <>
              {p3 ? (
                <Panel
                  tone="warn"
                  title={`Dispatch solution for patient #${currentCall.call_id.slice(0, 8)}`}
                  action={
                    <>
                      <KtasTag ktas={p2?.ktas_final || p3.ktas_final} />
                      <span className="hidden text-xs text-muted sm:inline">
                        Target specialty: <strong className="text-ink">{p1?.required_specialty || currentCall?.chief_complaint_tag}</strong>
                      </span>
                    </>
                  }
                >
                  <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
                    <StatTile tone="accent" label="Ambulance" value={<span className="font-mono text-lg">{p3.ambulance_id}</span>} hint={`Pickup leg: ${p3.t_pickup} min`} />
                    <StatTile tone="violet" label="Receiving hospital" value={<span className="block truncate text-base leading-7" title={p3.hospital_name}>{p3.hospital_name}</span>} hint={`Transit leg: ${p3.t_hospital} min`} />
                    <StatTile
                      tone={p3.t_total <= 45 ? 'ok' : 'warn'}
                      label="Total time"
                      value={`${p3.t_total} min`}
                      hint={`Golden-hour cap 45 min: ${p3.t_total <= 45 ? 'compliant' : 'delayed'}`}
                    />
                    <StatTile
                      tone={p3.specialty_match ? 'ok' : 'crit'}
                      label="Specialty match"
                      value={p3.specialty_match ? 'Matched' : 'Mismatched'}
                      hint={`Objective cost J_p: ${((p2?.composite_weight || 50) / 100 * (1.5 * p3.t_pickup + p3.t_hospital)).toFixed(1)}`}
                    />
                  </div>
                </Panel>
              ) : (
                <div className="rounded-lg border border-warn/30 bg-warn-soft px-4 py-3 text-sm text-warn">
                  Dispatch for patient #{currentCall?.call_id?.slice(0, 8)} is pending GA execution.
                </div>
              )}

              <section className="grid grid-cols-2 gap-3 md:grid-cols-4" aria-label="Genetic algorithm results">
                <StatTile tone="accent" label="Best fitness" value={gaResult?.best_fitness ?? '--'} />
                <StatTile
                  tone={gaResult?.penalty_detail?.bed_overflows === 0 ? 'ok' : 'crit'}
                  label="Hospital bed overflows"
                  value={gaResult?.penalty_detail?.bed_overflows ?? 0}
                />
                <StatTile
                  tone={gaResult?.penalty_detail?.specialty_mismatches === 0 ? 'ok' : 'warn'}
                  label="Specialty mismatches"
                  value={gaResult?.penalty_detail?.specialty_mismatches ?? 0}
                />
                <StatTile tone="ok" label="Golden-hour compliance" value={`${gaResult?.penalty_detail?.golden_compliance_pct ?? 100}%`} />
              </section>

              {gaResult?.generations_history && (
                <Panel
                  tone="warn"
                  title="Fitness convergence"
                  description={`Best fitness never decreases because of 5% elitism. Generation 1 to ${gaResult.generations_history.length}.`}
                  action={
                    <div className="hidden items-center gap-4 text-xs text-muted sm:flex">
                      <span className="flex items-center gap-1.5"><span className="h-0.5 w-4 bg-accent" /> Best</span>
                      <span className="flex items-center gap-1.5"><span className="h-0.5 w-4 border-t-2 border-dashed border-subtle" /> Population mean</span>
                    </div>
                  }
                >
                  <div className="rounded-md border border-line bg-canvas p-2">
                    <svg viewBox="0 0 600 120" className="h-44 w-full" role="img" aria-label="Best and mean fitness by generation">
                      <line x1="30" y1="100" x2="580" y2="100" stroke="#CBD1DA" />
                      <line x1="30" y1="15" x2="30" y2="100" stroke="#CBD1DA" />
                      {(() => {
                        const hist = gaResult.generations_history;
                        const maxFit = Math.max(...hist.map((h) => h.best_fitness), 1);
                        const minFit = Math.min(...hist.map((h) => h.mean_fitness), 0);
                        const range = Math.max(0.1, maxFit - minFit);
                        const steps = Math.max(1, hist.length - 1);

                        const toSvgY = (f) => 100 - ((f - minFit) / range) * 80;
                        const toSvgX = (g) => 30 + ((g - 1) / steps) * 550;

                        const bestPoints = hist.map((h) => `${toSvgX(h.generation)},${toSvgY(h.best_fitness)}`).join(' ');
                        const meanPoints = hist.map((h) => `${toSvgX(h.generation)},${toSvgY(h.mean_fitness)}`).join(' ');

                        return (
                          <g>
                            <polyline points={meanPoints} fill="none" stroke="#8791A1" strokeWidth="1.5" strokeDasharray="3,3" />
                            <polyline points={bestPoints} fill="none" stroke="#3560C8" strokeWidth="2.25" />
                          </g>
                        );
                      })()}
                    </svg>
                  </div>
                </Panel>
              )}

              {gaResult?.assignments && (
                <Panel
                  tone="warn"
                  title="Winning chromosome"
                  description="Ambulance, patient and hospital allocations. Select a row to inspect that patient."
                  bodyClassName="p-0"
                >
                  <div className="max-h-72 overflow-auto">
                    <table className="w-full min-w-[560px] border-collapse text-left text-[13px]">
                      <thead className="sticky top-0 bg-warn-soft text-xs text-muted">
                        <tr>
                          <th scope="col" className="px-4 py-2 font-medium">Patient</th>
                          <th scope="col" className="px-4 py-2 font-medium">Ambulance</th>
                          <th scope="col" className="px-4 py-2 font-medium">Hospital</th>
                          <th scope="col" className="px-4 py-2 text-right font-medium">Total time</th>
                          <th scope="col" className="px-4 py-2 font-medium">Specialty</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-line">
                        {gaResult.assignments.map((asgn, idx) => {
                          const isSelected = asgn.patient_id === currentCall?.call_id;
                          return (
                            <tr
                              key={idx}
                              onClick={() => onSelectCallId(asgn.patient_id)}
                              className={`cursor-pointer transition-colors ${isSelected ? 'bg-accent-soft' : 'hover:bg-canvas'}`}
                            >
                              <td className="px-4 py-2 font-mono">
                                <button
                                  type="button"
                                  onClick={(e) => { e.stopPropagation(); onSelectCallId(asgn.patient_id); }}
                                  className="font-medium text-accent hover:underline"
                                  aria-current={isSelected ? 'true' : undefined}
                                >
                                  #{asgn.patient_id.slice(0, 7)}
                                </button>
                              </td>
                              <td className="px-4 py-2 font-mono">{asgn.ambulance_id}</td>
                              <td className="px-4 py-2">{asgn.hospital_name}</td>
                              <td className="px-4 py-2 text-right tabular-nums">{asgn.t_total} min</td>
                              <td className="px-4 py-2">
                                <Tag tone={asgn.specialty_match ? 'ok' : 'crit'}>
                                  {asgn.specialty_match ? 'Match' : 'Mismatch'}
                                </Tag>
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                </Panel>
              )}

              <Panel tone="warn" title="Re-run evolution" description="Adjust the GA hyperparameters and dispatch again">
                <div className="grid grid-cols-1 gap-x-8 gap-y-5 sm:grid-cols-2 xl:grid-cols-4">
                  <GaSlider id="ga-pop" label="Population size" value={popSize} min="20" max="200" step="10" onChange={(e) => setPopSize(parseInt(e.target.value))} />
                  <GaSlider id="ga-gen" label="Generations" value={generations} min="10" max="200" step="10" onChange={(e) => setGenerations(parseInt(e.target.value))} />
                  <GaSlider id="ga-cx" label="Crossover rate (p_c)" value={crossoverRate} min="0.5" max="0.95" step="0.05" onChange={(e) => setCrossoverRate(parseFloat(e.target.value))} />
                  <GaSlider id="ga-mut" label="Mutation rate (p_m)" value={mutationRate} min="0.01" max="0.5" step="0.01" onChange={(e) => setMutationRate(parseFloat(e.target.value))} />
                </div>
                <div className="mt-5 flex justify-end">
                  <Button
                    variant="primary"
                    icon={RefreshCw}
                    disabled={isExecuting}
                    onClick={() =>
                      onRerunGA({
                        pop_size: popSize,
                        generations,
                        crossover_rate: crossoverRate,
                        mutation_rate: mutationRate,
                      })
                    }
                  >
                    {isExecuting ? 'Evolving…' : 'Re-evolve dispatch'}
                  </Button>
                </div>
              </Panel>
            </>
          )}
        </div>
      )}
    </div>
  );
}