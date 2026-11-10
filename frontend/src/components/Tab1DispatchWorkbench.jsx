import React, { useState, useCallback } from 'react';
import { Play, RotateCcw, Trash2, Crosshair, ChevronRight, Plus } from 'lucide-react';
import CitySectorMap from './CitySectorMap';
import { Panel, Button, Tag, KtasTag, Bar, EmptyState, StatTile } from './ui';
import { KTAS } from '../constants';

const LANDMARKS = [
  { name: 'Connaught Inner Circle', x: 10.0, y: 10.0 },
  { name: 'Ring Road Flyover', x: 12.0, y: 4.0 },
  { name: 'Okhla Industrial Phase-II', x: 16.0, y: 15.0 },
  { name: 'Yamuna Vihar Crossing', x: 15.0, y: 5.0 },
  { name: 'Karol Bagh Market', x: 7.5, y: 11.0 },
  { name: 'Rohini Sector-14', x: 4.0, y: 16.0 },
];

// Linguistic descriptors for the intake sliders
const getAgeBadge = (val) => {
  if (val < 16) return { text: 'Pediatric (<16)', tone: 'info' };
  if (val <= 64) return { text: 'Adult (16–64)', tone: 'neutral' };
  return { text: 'Elderly (≥65)', tone: 'info' };
};
const getBreathingBadge = (val) => {
  if (val <= 3.5) return { text: 'Normal', tone: 'ok' };
  if (val <= 7.0) return { text: 'Labored', tone: 'warn' };
  return { text: 'Gasping, critical', tone: 'crit' };
};
const getConsciousnessBadge = (val) => {
  if (val <= 3.5) return { text: 'Alert', tone: 'ok' };
  if (val <= 7.0) return { text: 'Verbal / drowsy', tone: 'warn' };
  return { text: 'Unresponsive', tone: 'crit' };
};
const getTraumaBadge = (val) => {
  if (val <= 3.5) return { text: 'None / minor', tone: 'ok' };
  if (val <= 7.0) return { text: 'Moderate injury', tone: 'warn' };
  return { text: 'Severe trauma', tone: 'crit' };
};

function CueSlider({ id, label, valueText, badge, ...inputProps }) {
  return (
    <div>
      <div className="mb-1.5 flex items-center justify-between gap-2">
        <label htmlFor={id} className="text-[13px] font-medium">
          {label} <span className="font-normal tabular-nums text-muted">{valueText}</span>
        </label>
        <Tag tone={badge.tone}>{badge.text}</Tag>
      </div>
      <input id={id} type="range" {...inputProps} />
    </div>
  );
}

export default function Tab1DispatchWorkbench({
  statusData,
  onSelectCallForInspector,
  onStageCall,
  onStagePreset,
  onResetBoard,
  onDeleteCall,
  onRunPhase1,
  onRunPhase2,
  onRunPhase3,
  onExecuteAll,
  isExecuting,
}) {
  // Call intake form state
  const [age, setAge] = useState(45);
  const [breathing, setBreathing] = useState(5.0);
  const [consciousness, setConsciousness] = useState(3.0);
  const [trauma, setTrauma] = useState(4.0);
  const [xKm, setXKm] = useState(10.0);
  const [yKm, setYKm] = useState(10.0);
  const [isPinPlacing, setIsPinPlacing] = useState(false);
  const [selectedCallId, setSelectedCallId] = useState(null);

  const handleStageCallSubmit = (e) => {
    e.preventDefault();
    onStageCall({
      age_years: parseFloat(age),
      breathing_score: parseFloat(breathing),
      consciousness_score: parseFloat(consciousness),
      trauma_score: parseFloat(trauma),
      x_km: parseFloat(xKm),
      y_km: parseFloat(yKm),
      chief_complaint_tag: trauma >= 7.0 ? 'TRAUMA_SURGERY' : breathing >= 7.0 ? 'CARDIAC_RESPIRATORY' : 'GENERAL_ER',
    });
    setIsPinPlacing(false);
  };

  const handleMapCoordSelect = useCallback(({ x_km, y_km }) => {
    setXKm(x_km);
    setYKm(y_km);
    setIsPinPlacing(false);
  }, []);

  const handleSelectCall = useCallback(
    (id) => {
      setSelectedCallId(id);
      onSelectCallForInspector(id);
    },
    [onSelectCallForInspector]
  );

  const handleLandmarkSelect = (e) => {
    const lm = LANDMARKS.find((l) => l.name === e.target.value);
    if (lm) {
      setXKm(lm.x);
      setYKm(lm.y);
    }
  };

  const stagedCalls = statusData?.staged_calls || [];
  const hospitals = statusData?.hospitals || [];
  const ambulances = statusData?.ambulances || [];

  const stagedCount = stagedCalls.filter((c) => c.status === 'STAGED').length;
  const p1Count = stagedCalls.filter((c) => c.status === 'PHASE1_FUZZIFIED').length;
  const p2Count = stagedCalls.filter((c) => c.status === 'PHASE2_TRIAGED').length;
  const p3Count = stagedCalls.filter((c) => c.status === 'PHASE3_DISPATCHED').length;

  const noCalls = stagedCalls.length === 0;
  const runDisabled = isExecuting || noCalls;

  return (
    <div className="space-y-4">
      {/* ─── Pipeline command bar ─── */}
      <section className="panel flex flex-wrap items-center justify-between gap-x-8 gap-y-4 px-4 py-3.5">
        <div
          role="group"
          aria-label="Calls by pipeline stage"
          className="grid min-w-[280px] flex-1 grid-cols-2 gap-3 sm:grid-cols-4 xl:max-w-[640px]"
        >
          <StatTile label="Awaiting triage" value={stagedCount} tone="neutral" />
          <StatTile label="Fuzzy scored" value={p1Count} tone="violet" />
          <StatTile label="Triaged" value={p2Count} tone="teal" />
          <StatTile label="Dispatched" value={p3Count} tone="ok" />
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <div className="flex items-center gap-1.5" role="group" aria-label="Run a single phase">
            <span className="mr-1 hidden text-xs text-muted sm:inline">Step by step</span>
            <Button
              size="sm"
              className="!border-violet/30 !bg-violet-soft !text-violet hover:!bg-violet/10"
              onClick={onRunPhase1}
              disabled={runDisabled}
              title="Runs Mamdani FIS: computes U_base continuous urgency"
            >
              1. Fuzzy FIS
            </Button>
            <Button
              size="sm"
              className="!border-teal/30 !bg-teal-soft !text-teal hover:!bg-teal/10"
              onClick={onRunPhase2}
              disabled={runDisabled}
              title="Runs Rough Set Engine: assigns KTAS 1-5"
            >
              2. Rough set
            </Button>
            <Button
              size="sm"
              className="!border-warn/30 !bg-warn-soft !text-warn hover:!bg-warn/10"
              onClick={() => onRunPhase3()}
              disabled={runDisabled}
              title="Runs Genetic Algorithm: assigns ambulance and hospital"
            >
              3. GA routing
            </Button>
          </div>
          <Button
            variant="primary"
            icon={Play}
            onClick={() => onExecuteAll()}
            disabled={runDisabled}
          >
            {isExecuting ? 'Computing optimization…' : 'Run full pipeline'}
          </Button>
        </div>
      </section>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2 xl:grid-cols-[320px_minmax(0,1fr)_340px]">
        {/* ─── Call intake ─── */}
        <Panel
          title="911 call intake"
          description="Only the four cues a bystander can observe are collected."
          tone="accent"
          className="order-3 self-start lg:order-3 xl:order-1"
        >
          <div className="mb-4 border-b border-line pb-4">
            <label htmlFor="scenario" className="field-label">Load a scenario</label>
            <select
              id="scenario"
              onChange={(e) => {
                if (e.target.value) {
                  onStagePreset(e.target.value);
                  e.target.value = '';
                }
              }}
              className="field"
              defaultValue=""
            >
              <option value="" disabled>Choose a realistic emergency…</option>
              <option value="highway_pileup">A: Highway multi-vehicle pileup (8 calls)</option>
              <option value="industrial_leak">B: Industrial chemical leak (12 calls)</option>
              <option value="monsoon_surge">C: City-wide monsoon flood surge (15 calls)</option>
            </select>
          </div>

          <form onSubmit={handleStageCallSubmit} className="space-y-4">
            <fieldset className="space-y-2.5">
              <div className="flex items-center justify-between">
                <legend className="text-[13px] font-medium">Caller location (km)</legend>
                <Button
                  size="sm"
                  variant={isPinPlacing ? 'primary' : 'secondary'}
                  icon={Crosshair}
                  onClick={() => setIsPinPlacing(!isPinPlacing)}
                  aria-pressed={isPinPlacing}
                >
                  {isPinPlacing ? 'Click the map…' : 'Pick on map'}
                </Button>
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label htmlFor="x-km" className="text-xs text-muted">X</label>
                  <input
                    id="x-km"
                    type="number"
                    step="0.1"
                    min="0"
                    max="20"
                    value={xKm}
                    onChange={(e) => setXKm(e.target.value)}
                    className="field tabular-nums"
                  />
                </div>
                <div>
                  <label htmlFor="y-km" className="text-xs text-muted">Y</label>
                  <input
                    id="y-km"
                    type="number"
                    step="0.1"
                    min="0"
                    max="20"
                    value={yKm}
                    onChange={(e) => setYKm(e.target.value)}
                    className="field tabular-nums"
                  />
                </div>
              </div>

              <select
                aria-label="Jump to a city landmark"
                onChange={handleLandmarkSelect}
                className="field text-[13px]"
                defaultValue=""
              >
                <option value="" disabled>Or jump to a landmark…</option>
                {LANDMARKS.map((lm) => (
                  <option key={lm.name} value={lm.name}>
                    {lm.name} ({lm.x}, {lm.y})
                  </option>
                ))}
              </select>
            </fieldset>

            <CueSlider
              id="cue-age"
              label="Patient age"
              valueText={`${age} yrs`}
              badge={getAgeBadge(age)}
              min="0"
              max="100"
              value={age}
              onChange={(e) => setAge(e.target.value)}
            />
            <CueSlider
              id="cue-breathing"
              label="Breathing"
              valueText={`${breathing}/10`}
              badge={getBreathingBadge(breathing)}
              min="0"
              max="10"
              step="0.1"
              value={breathing}
              onChange={(e) => setBreathing(e.target.value)}
            />
            <CueSlider
              id="cue-consciousness"
              label="Consciousness (AVPU)"
              valueText={`${consciousness}/10`}
              badge={getConsciousnessBadge(consciousness)}
              min="0"
              max="10"
              step="0.1"
              value={consciousness}
              onChange={(e) => setConsciousness(e.target.value)}
            />
            <CueSlider
              id="cue-trauma"
              label="Visible trauma / bleeding"
              valueText={`${trauma}/10`}
              badge={getTraumaBadge(trauma)}
              min="0"
              max="10"
              step="0.1"
              value={trauma}
              onChange={(e) => setTrauma(e.target.value)}
            />

            <div>
              <Button type="submit" variant="primary" icon={Plus} className="w-full">
                Add call to queue
              </Button>
              <p className="mt-2 text-xs text-muted">
                Added calls are untriaged. Hospital beds don’t change until the pipeline runs.
              </p>
            </div>
          </form>
        </Panel>

        {/* ─── Map and hospital capacity ─── */}
        <div className="order-1 space-y-4 lg:col-span-2 xl:order-2 xl:col-span-1">
          <CitySectorMap
            hospitals={hospitals}
            ambulances={ambulances}
            calls={stagedCalls}
            selectedCallId={selectedCallId}
            onSelectCall={handleSelectCall}
            onMapClickCoordinates={handleMapCoordSelect}
            isPinPlacing={isPinPlacing}
          />

          <Panel
            title="Hospital beds"
            tone="teal"
            description="Beds in use, including patients newly routed by the GA"
            action={
              <div className="hidden items-center gap-4 text-xs text-muted sm:flex">
                <span className="flex items-center gap-1.5">
                  <span className="h-2 w-2 rounded-sm bg-line-strong" /> Baseline
                </span>
                <span className="flex items-center gap-1.5">
                  <span className="h-2 w-2 rounded-sm bg-accent" /> Routed by GA
                </span>
              </div>
            }
          >
            {hospitals.length === 0 ? (
              <p className="text-sm text-muted">No hospital data available.</p>
            ) : (
              <ul className="grid grid-cols-1 gap-x-8 gap-y-4 sm:grid-cols-2 2xl:grid-cols-3">
                {hospitals.map((hosp) => {
                  const baseline = hosp.occupied_baseline;
                  const newlyAssigned = hosp.new_ga_assigned || 0;
                  const total = hosp.total_beds;
                  const remaining = total - baseline - newlyAssigned;
                  const pctBaseline = (baseline / total) * 100;
                  const pctNew = (newlyAssigned / total) * 100;

                  return (
                    <li key={hosp.id}>
                      <div className="mb-1.5 flex items-baseline justify-between gap-2 text-[13px]">
                        <span className="truncate font-medium" title={hosp.name}>{hosp.name}</span>
                        {remaining < 0 ? (
                          <span className="shrink-0 font-medium tabular-nums text-crit">
                            Over by {Math.abs(remaining)}
                          </span>
                        ) : (
                          <span className="shrink-0 tabular-nums text-muted">
                            {total - remaining}/{total}
                          </span>
                        )}
                      </div>
                      <Bar
                        className="h-2"
                        segments={[
                          { pct: pctBaseline, className: 'bg-line-strong', title: `Baseline: ${baseline} beds` },
                          { pct: pctNew, className: 'bg-accent', title: `GA assigned: +${newlyAssigned} beds` },
                        ]}
                      />
                    </li>
                  );
                })}
              </ul>
            )}
          </Panel>
        </div>

        {/* ─── Emergency queue ─── */}
        <Panel
          title={`Emergency queue (${stagedCalls.length})`}
          tone="violet"
          className="order-2 self-start lg:order-2 xl:order-3"
          bodyClassName="p-0"
          action={
            <Button
              size="sm"
              variant="quiet"
              icon={RotateCcw}
              onClick={onResetBoard}
              title="Reset all calls and hospital allocations"
            >
              Reset board
            </Button>
          }
        >
          {noCalls ? (
            <div className="p-4">
              <EmptyState title="No calls in the queue">
                Add a call with the intake form or load a scenario to get started.
              </EmptyState>
            </div>
          ) : (
            <ul className="max-h-[640px] divide-y divide-line overflow-y-auto">
              {stagedCalls.map((call) => {
                const ktas = call.phase2_result?.ktas_final;
                const p3 = call.phase3_result;
                const selected = selectedCallId === call.call_id;

                return (
                  <li
                    key={call.call_id}
                    className={`border-l-[3px] px-4 py-3 transition-colors ${selected ? 'bg-accent-soft' : 'hover:bg-canvas/70'}`}
                    style={{ borderLeftColor: ktas ? KTAS[ktas].hex : '#C9D2E3' }}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <div className="truncate font-mono text-[13px] font-medium" title={call.call_id}>
                          #{call.call_id}
                        </div>
                        <div className="mt-0.5 text-xs tabular-nums text-muted">
                          Age {call.age_years} · Resp {call.breathing_score} · Mental {call.consciousness_score} · Trauma {call.trauma_score}
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => onDeleteCall(call.call_id)}
                        className="-mr-1 shrink-0 rounded p-1 text-subtle transition-colors hover:bg-crit-soft hover:text-crit"
                        title="Remove call"
                        aria-label={`Remove call ${call.call_id}`}
                      >
                        <Trash2 className="h-4 w-4" aria-hidden="true" />
                      </button>
                    </div>

                    <div className="mt-2 flex flex-wrap items-center gap-1.5">
                      {call.status === 'STAGED' && <Tag>Awaiting triage</Tag>}
                      {call.status === 'PHASE1_FUZZIFIED' && (
                        <Tag tone="violet">Urgency U_base {call.phase1_result.u_base}</Tag>
                      )}
                      {call.status === 'PHASE2_TRIAGED' && (
                        <>
                          <KtasTag ktas={ktas} />
                          <span className="text-xs text-muted">
                            {call.phase2_result.region_type === 'LOWER_APPROX' ? 'Certain' : 'Boundary resolved'}
                          </span>
                        </>
                      )}
                      {call.status === 'PHASE3_DISPATCHED' && p3 && <KtasTag ktas={ktas} />}
                    </div>

                    {call.status === 'PHASE3_DISPATCHED' && p3 && (
                      <p className="mt-2 text-[13px] font-medium">
                        {p3.ambulance_id} → {p3.hospital_name}{' '}
                        <span className="font-normal tabular-nums text-muted">({p3.t_total} min)</span>
                      </p>
                    )}

                    <button
                      type="button"
                      onClick={() => onSelectCallForInspector(call.call_id)}
                      className="mt-2 inline-flex items-center gap-0.5 text-[13px] font-medium text-accent hover:underline"
                    >
                      Inspect the reasoning <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </Panel>
      </div>
    </div>
  );
}