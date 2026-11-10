import React, { useState } from 'react';
import {
  PhoneCall, Play, FastForward, CheckCircle2,
  AlertCircle, ChevronRight, MapPin, Trash2, RotateCcw,
  Activity, BedDouble, Crosshair, Sparkles
} from 'lucide-react';
import CitySectorMap from './CitySectorMap';

const LANDMARKS = [
  { name: 'Connaught Inner Circle', x: 10.0, y: 10.0 },
  { name: 'Ring Road Flyover', x: 12.0, y: 4.0 },
  { name: 'Okhla Industrial Phase-II', x: 16.0, y: 15.0 },
  { name: 'Yamuna Vihar Crossing', x: 15.0, y: 5.0 },
  { name: 'Karol Bagh Market', x: 7.5, y: 11.0 },
  { name: 'Rohini Sector-14', x: 4.0, y: 16.0 },
];

const KTAS_COLORS = {
  1: { bg: 'bg-red-50', text: 'text-red-700', border: 'border-red-300', dot: 'bg-red-600', label: 'KTAS 1 Resus' },
  2: { bg: 'bg-orange-50', text: 'text-orange-700', border: 'border-orange-300', dot: 'bg-orange-600', label: 'KTAS 2 Emergent' },
  3: { bg: 'bg-amber-50', text: 'text-amber-700', border: 'border-amber-300', dot: 'bg-amber-600', label: 'KTAS 3 Urgent' },
  4: { bg: 'bg-blue-50', text: 'text-blue-700', border: 'border-blue-300', dot: 'bg-blue-600', label: 'KTAS 4 Less Urgent' },
  5: { bg: 'bg-emerald-50', text: 'text-emerald-700', border: 'border-emerald-300', dot: 'bg-emerald-600', label: 'KTAS 5 Non-Urgent' },
};

export default function Tab1DispatchWorkbench({
  statusData,
  onRefreshStatus,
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

  // Linguistic badges calculation
  const getAgeBadge = (val) => {
    if (val < 16) return { text: 'Pediatric (<16)', color: 'bg-purple-100 text-purple-800' };
    if (val <= 64) return { text: 'Adult (16–64)', color: 'bg-slate-100 text-slate-700' };
    return { text: 'Elderly (≥65)', color: 'bg-rose-100 text-rose-800' };
  };

  const getBreathingBadge = (val) => {
    if (val <= 3.5) return { text: 'Normal', color: 'bg-emerald-100 text-emerald-800' };
    if (val <= 7.0) return { text: 'Labored', color: 'bg-amber-100 text-amber-800' };
    return { text: 'Gasping Critical', color: 'bg-red-100 text-red-800' };
  };

  const getConsciousnessBadge = (val) => {
    if (val <= 3.5) return { text: 'Alert', color: 'bg-emerald-100 text-emerald-800' };
    if (val <= 7.0) return { text: 'Verbal / Drowsy', color: 'bg-amber-100 text-amber-800' };
    return { text: 'Unresponsive', color: 'bg-red-100 text-red-800' };
  };

  const getTraumaBadge = (val) => {
    if (val <= 3.5) return { text: 'None / Minor', color: 'bg-emerald-100 text-emerald-800' };
    if (val <= 7.0) return { text: 'Moderate Injury', color: 'bg-amber-100 text-amber-800' };
    return { text: 'Severe Trauma', color: 'bg-red-100 text-red-800' };
  };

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

  const handleMapCoordSelect = ({ x_km, y_km }) => {
    setXKm(x_km);
    setYKm(y_km);
    setIsPinPlacing(false);
  };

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

  return (
    <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-start">
      
      {/* ─── LEFT PANEL (3 Cols): Call Intake & Execution Controls ─── */}
      <div className="xl:col-span-3 space-y-4">
        
        {/* Preset Cluster Scenario Selector */}
        <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-sm">
          <div className="flex items-center justify-between mb-2">
            <span className="text-xs font-bold uppercase tracking-wider text-slate-500">Preset Hotspot Scenarios</span>
            <button
              onClick={onResetBoard}
              className="text-xs text-slate-500 hover:text-red-600 flex items-center gap-1 transition"
              title="Reset all calls and hospital allocations"
            >
              <RotateCcw className="w-3 h-3" /> Reset
            </button>
          </div>
          <select
            onChange={(e) => {
              if (e.target.value) {
                onStagePreset(e.target.value);
                e.target.value = '';
              }
            }}
            className="w-full text-xs bg-slate-50 border border-slate-300 rounded-lg p-2.5 text-slate-800 font-medium focus:outline-none focus:ring-2 focus:ring-blue-500"
            defaultValue=""
          >
            <option value="" disabled>-- Load Realistic Emergency Scenario --</option>
            <option value="highway_pileup">Scenario A: Highway Multi-Vehicle Pileup (8 Calls)</option>
            <option value="industrial_leak">Scenario B: Industrial Chemical Leak (12 Calls)</option>
            <option value="monsoon_surge">Scenario C: City-Wide Monsoon Flood Surge (15 Calls)</option>
          </select>
        </div>

        {/* Individual Call Stager Card */}
        <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-sm">
          <div className="flex items-center gap-2 mb-3 text-slate-800">
            <PhoneCall className="w-4 h-4 text-blue-600" />
            <h2 className="text-sm font-semibold">911 Bystander Call Intake</h2>
          </div>
          <p className="text-[11px] text-slate-500 mb-4">
            Zero Telemetry Paradox: Only 4 observable pre-hospital cues accepted. Post-arrival vitals remain unobserved.
          </p>

          <form onSubmit={handleStageCallSubmit} className="space-y-3.5 text-xs">
            {/* Coordinate Selector */}
            <div className="p-2.5 bg-slate-50 rounded-lg border border-slate-200 space-y-2">
              <div className="flex items-center justify-between">
                <span className="font-medium text-slate-700 flex items-center gap-1">
                  <MapPin className="w-3.5 h-3.5 text-slate-500" /> Sector Coordinates
                </span>
                <button
                  type="button"
                  onClick={() => setIsPinPlacing(!isPinPlacing)}
                  className={`px-2 py-0.5 rounded text-[11px] font-semibold flex items-center gap-1 transition ${
                    isPinPlacing
                      ? 'bg-blue-600 text-white'
                      : 'bg-slate-200 text-slate-700 hover:bg-slate-300'
                  }`}
                >
                  <Crosshair className="w-3 h-3" />
                  {isPinPlacing ? 'Click Map...' : 'Pick on Map'}
                </button>
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <span className="text-[10px] text-slate-400">X (km):</span>
                  <input
                    type="number"
                    step="0.1"
                    min="0"
                    max="20"
                    value={xKm}
                    onChange={(e) => setXKm(e.target.value)}
                    className="w-full bg-white border border-slate-200 rounded px-2 py-1 text-slate-800 font-mono"
                  />
                </div>
                <div>
                  <span className="text-[10px] text-slate-400">Y (km):</span>
                  <input
                    type="number"
                    step="0.1"
                    min="0"
                    max="20"
                    value={yKm}
                    onChange={(e) => setYKm(e.target.value)}
                    className="w-full bg-white border border-slate-200 rounded px-2 py-1 text-slate-800 font-mono"
                  />
                </div>
              </div>

              <div>
                <select
                  onChange={handleLandmarkSelect}
                  className="w-full text-[11px] bg-white border border-slate-200 rounded p-1 text-slate-600"
                  defaultValue=""
                >
                  <option value="" disabled>-- Or jump to city landmark --</option>
                  {LANDMARKS.map((lm) => (
                    <option key={lm.name} value={lm.name}>
                      {lm.name} ({lm.x}, {lm.y})
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {/* Slider 1: Age */}
            <div>
              <div className="flex justify-between items-center mb-1">
                <span className="font-medium text-slate-700">1. Patient Age: <span className="font-mono text-slate-900">{age} yrs</span></span>
                <span className={`text-[10px] font-bold px-1.5 py-0.5 rounded ${getAgeBadge(age).color}`}>
                  {getAgeBadge(age).text}
                </span>
              </div>
              <input
                type="range"
                min="0"
                max="100"
                value={age}
                onChange={(e) => setAge(e.target.value)}
                className="w-full cursor-pointer accent-blue-900"
              />
            </div>

            {/* Slider 2: Breathing */}
            <div>
              <div className="flex justify-between items-center mb-1">
                <span className="font-medium text-slate-700">2. Breathing Pattern: <span className="font-mono text-slate-900">{breathing}/10</span></span>
                <span className={`text-[10px] font-bold px-1.5 py-0.5 rounded ${getBreathingBadge(breathing).color}`}>
                  {getBreathingBadge(breathing).text}
                </span>
              </div>
              <input
                type="range"
                min="0"
                max="10"
                step="0.1"
                value={breathing}
                onChange={(e) => setBreathing(e.target.value)}
                className="w-full cursor-pointer accent-blue-900"
              />
            </div>

            {/* Slider 3: Consciousness */}
            <div>
              <div className="flex justify-between items-center mb-1">
                <span className="font-medium text-slate-700">3. Consciousness / AVPU: <span className="font-mono text-slate-900">{consciousness}/10</span></span>
                <span className={`text-[10px] font-bold px-1.5 py-0.5 rounded ${getConsciousnessBadge(consciousness).color}`}>
                  {getConsciousnessBadge(consciousness).text}
                </span>
              </div>
              <input
                type="range"
                min="0"
                max="10"
                step="0.1"
                value={consciousness}
                onChange={(e) => setConsciousness(e.target.value)}
                className="w-full cursor-pointer accent-blue-900"
              />
            </div>

            {/* Slider 4: Visible Trauma */}
            <div>
              <div className="flex justify-between items-center mb-1">
                <span className="font-medium text-slate-700">4. Visible Trauma / Bleed: <span className="font-mono text-slate-900">{trauma}/10</span></span>
                <span className={`text-[10px] font-bold px-1.5 py-0.5 rounded ${getTraumaBadge(trauma).color}`}>
                  {getTraumaBadge(trauma).text}
                </span>
              </div>
              <input
                type="range"
                min="0"
                max="10"
                step="0.1"
                value={trauma}
                onChange={(e) => setTrauma(e.target.value)}
                className="w-full cursor-pointer accent-blue-900"
              />
            </div>

            <button
              type="submit"
              className="w-full py-2 bg-slate-800 text-white rounded-lg font-semibold hover:bg-slate-900 transition flex items-center justify-center gap-1.5 shadow-sm"
            >
              + Stage 911 Call to Queue
            </button>
            <div className="text-[10px] text-center text-slate-400">
              Staging adds call as untriaged (does not alter hospital beds)
            </div>
          </form>
        </div>

        {/* Execution Control Box */}
        <div className="bg-gradient-to-b from-blue-50 to-white p-4 rounded-xl border border-blue-200 shadow-sm space-y-3">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-blue-950 uppercase tracking-wide flex items-center gap-1.5">
              <Sparkles className="w-3.5 h-3.5 text-blue-600" /> Pipeline Orchestration
            </span>
            <span className="text-[11px] font-semibold text-blue-700 bg-blue-100 px-2 py-0.5 rounded-full">
              {stagedCalls.length} Calls in System
            </span>
          </div>

          {/* Primary Execute All Button */}
          <button
            onClick={() => onExecuteAll()}
            disabled={isExecuting || stagedCalls.length === 0}
            className={`w-full py-2.5 rounded-lg text-xs font-bold tracking-wide uppercase shadow transition flex items-center justify-center gap-2 ${
              isExecuting || stagedCalls.length === 0
                ? 'bg-slate-300 text-slate-500 cursor-not-allowed'
                : 'bg-blue-900 text-white hover:bg-blue-800'
            }`}
          >
            <Play className="w-4 h-4 fill-white" />
            {isExecuting ? 'Computing Optimization...' : 'Execute Full 3-Phase Pipeline'}
          </button>

          {/* Viva Step-by-Step Mode Bar */}
          <div className="pt-2 border-t border-blue-100">
            <div className="text-[11px] font-semibold text-slate-600 mb-1.5">Viva Voce Step-by-Step Mode:</div>
            <div className="grid grid-cols-3 gap-1.5 text-[10px]">
              <button
                onClick={onRunPhase1}
                disabled={isExecuting || stagedCalls.length === 0}
                className="py-1.5 px-1 bg-white border border-purple-300 text-purple-800 rounded font-semibold hover:bg-purple-50 disabled:opacity-40 transition text-center shadow-xs"
                title="Runs Mamdani FIS: computes U_base continuous urgency"
              >
                1. Fuzzy FIS
              </button>
              <button
                onClick={onRunPhase2}
                disabled={isExecuting || stagedCalls.length === 0}
                className="py-1.5 px-1 bg-white border border-emerald-300 text-emerald-800 rounded font-semibold hover:bg-emerald-50 disabled:opacity-40 transition text-center shadow-xs"
                title="Runs Rough Set Engine: assigns KTAS 1-5"
              >
                2. Rough Set
              </button>
              <button
                onClick={() => onRunPhase3()}
                disabled={isExecuting || stagedCalls.length === 0}
                className="py-1.5 px-1 bg-white border border-amber-300 text-amber-800 rounded font-semibold hover:bg-amber-50 disabled:opacity-40 transition text-center shadow-xs"
                title="Runs Genetic Algorithm: assigns Ambulance & Hospital"
              >
                3. GA Route
              </button>
            </div>
          </div>
        </div>

      </div>

      {/* ─── CENTER PANEL (6 Cols): Interactive Real Delhi Leaflet Map ─── */}
      <div className="xl:col-span-6">
        <CitySectorMap
          hospitals={hospitals}
          ambulances={ambulances}
          calls={stagedCalls}
          selectedCallId={selectedCallId}
          onSelectCall={(id) => {
            setSelectedCallId(id);
            onSelectCallForInspector(id);
          }}
          onMapClickCoordinates={handleMapCoordSelect}
          isPinPlacing={isPinPlacing}
        />
      </div>

      {/* ─── RIGHT PANEL (3 Cols): Hospital Beds & Active Queue ─── */}
      <div className="xl:col-span-3 space-y-4">
        
        {/* Hospital Bed Utilization */}
        <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-sm">
          <div className="flex items-center justify-between mb-2">
            <h3 className="text-xs font-bold uppercase tracking-wide text-slate-700 flex items-center gap-1.5">
              <BedDouble className="w-3.5 h-3.5 text-blue-700" /> Hospital Bed Allocations
            </h3>
            <span className="text-[10px] text-slate-400">Capacity & GA Impact</span>
          </div>

          <div className="space-y-2.5">
            {hospitals.map((hosp) => {
              const baseline = hosp.occupied_baseline;
              const newlyAssigned = hosp.new_ga_assigned || 0;
              const total = hosp.total_beds;
              const remaining = total - baseline - newlyAssigned;
              const pctBaseline = (baseline / total) * 100;
              const pctNew = (newlyAssigned / total) * 100;

              return (
                <div key={hosp.id} className="text-xs">
                  <div className="flex justify-between items-center text-[11px] mb-1">
                    <span className="font-semibold text-slate-800 truncate" title={hosp.name}>
                      {hosp.name}
                    </span>
                    <span className="font-mono text-[10px] text-slate-500">
                      {remaining < 0 ? (
                        <span className="text-red-600 font-bold">OVERFLOW ({remaining})</span>
                      ) : (
                        `${total - remaining}/${total} beds`
                      )}
                    </span>
                  </div>

                  {/* Dual-color Progress Bar */}
                  <div className="w-full h-2.5 bg-slate-100 rounded-full overflow-hidden flex border border-slate-200">
                    {/* Baseline occupied */}
                    <div
                      style={{ width: `${pctBaseline}%` }}
                      className="bg-slate-400 h-full"
                      title={`Baseline: ${baseline} beds`}
                    />
                    {/* Newly routed by GA */}
                    <div
                      style={{ width: `${pctNew}%` }}
                      className="bg-blue-600 h-full animate-in fade-in duration-300"
                      title={`GA Assigned: +${newlyAssigned} beds`}
                    />
                  </div>
                </div>
              );
            })}
          </div>

          <div className="mt-3 pt-2 border-t border-slate-100 flex items-center justify-between text-[10px] text-slate-500">
            <div className="flex items-center gap-1.5">
              <span className="w-2 h-2 rounded bg-slate-400"></span>
              <span>Baseline Occupied</span>
            </div>
            <div className="flex items-center gap-1.5">
              <span className="w-2 h-2 rounded bg-blue-600"></span>
              <span>+ Newly GA-Routed</span>
            </div>
          </div>
        </div>

        {/* Active Emergency Calls Queue */}
        <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-sm flex flex-col">
          <div className="flex items-center justify-between mb-3">
            <h3 className="text-xs font-bold uppercase tracking-wide text-slate-700 flex items-center gap-1.5">
              <Activity className="w-3.5 h-3.5 text-blue-700" /> Active Emergency Queue
            </h3>
            <span className="text-[11px] font-mono text-slate-500">
              {stagedCalls.length} Staged
            </span>
          </div>

          {stagedCalls.length === 0 ? (
            <div className="p-8 text-center text-slate-400 text-xs border border-dashed border-slate-200 rounded-lg">
              No calls active. Use the intake sliders on the left or load a preset scenario.
            </div>
          ) : (
            <div className="space-y-2 max-h-[360px] overflow-y-auto pr-1">
              {stagedCalls.map((call) => {
                const ktas = call.phase2_result?.ktas_final;
                const ktasMeta = ktas ? KTAS_COLORS[ktas] : null;
                const p3 = call.phase3_result;

                return (
                  <div
                    key={call.call_id}
                    className={`p-2.5 rounded-lg border text-xs transition ${
                      selectedCallId === call.call_id
                        ? 'border-blue-500 bg-blue-50/50 shadow-sm'
                        : 'border-slate-200 bg-slate-50/60 hover:bg-white'
                    }`}
                  >
                    <div className="flex items-center justify-between mb-1">
                      <span className="font-bold text-slate-900 font-mono text-[11px]">
                        #{call.call_id}
                      </span>
                      <button
                        onClick={() => onDeleteCall(call.call_id)}
                        className="text-slate-400 hover:text-red-600 transition"
                        title="Remove call"
                      >
                        <Trash2 className="w-3 h-3" />
                      </button>
                    </div>

                    {/* Status Pipeline Step Indicator */}
                    <div className="mb-2 text-[10px]">
                      {call.status === 'STAGED' && (
                        <span className="inline-block px-1.5 py-0.5 rounded bg-slate-200 text-slate-700 font-semibold">
                          Awaiting Triage
                        </span>
                      )}
                      {call.status === 'PHASE1_FUZZIFIED' && (
                        <span className="inline-block px-1.5 py-0.5 rounded bg-purple-100 text-purple-800 font-semibold">
                          Phase 1: U_base = {call.phase1_result.u_base}
                        </span>
                      )}
                      {call.status === 'PHASE2_TRIAGED' && (
                        <span className={`inline-block px-1.5 py-0.5 rounded font-semibold ${ktasMeta?.bg} ${ktasMeta?.text}`}>
                          Phase 2: {ktasMeta?.label} ({call.phase2_result.region_type === 'LOWER_APPROX' ? 'Certain' : 'Boundary Resolved'})
                        </span>
                      )}
                      {call.status === 'PHASE3_DISPATCHED' && p3 && (
                        <div className="space-y-0.5">
                          <span className={`inline-block px-1.5 py-0.5 rounded font-semibold ${ktasMeta?.bg} ${ktasMeta?.text}`}>
                            {ktasMeta?.label}
                          </span>
                          <div className="text-[11px] text-blue-900 font-semibold">
                            {p3.ambulance_id} &rarr; {p3.hospital_name} ({p3.t_total}m)
                          </div>
                        </div>
                      )}
                    </div>

                    {/* Symptom summary badges */}
                    <div className="flex flex-wrap gap-1 mb-2 text-[9px] text-slate-500">
                      <span>Age: {call.age_years}y</span>
                      <span>&bull;</span>
                      <span>Resp: {call.breathing_score}</span>
                      <span>&bull;</span>
                      <span>Mental: {call.consciousness_score}</span>
                      <span>&bull;</span>
                      <span>Trauma: {call.trauma_score}</span>
                    </div>

                    {/* Inspect Math button */}
                    <button
                      onClick={() => onSelectCallForInspector(call.call_id)}
                      className="w-full py-1 px-2 bg-white border border-slate-300 rounded text-slate-700 hover:text-blue-900 hover:border-blue-400 font-semibold text-[10px] flex items-center justify-center gap-1 transition"
                    >
                      Inspect Soft Computing Proof <ChevronRight className="w-3 h-3" />
                    </button>
                  </div>
                );
              })}
            </div>
          )}
        </div>

      </div>

    </div>
  );
}

