import React, { useState } from 'react';

// Coordinate transform: 20km x 20km mapped to 600px x 600px (1km = 30px)
const SCALE = 30;
const MAP_SIZE = 600;

const toSvgX = (x_km) => Math.min(Math.max(x_km * SCALE, 15), MAP_SIZE - 15);
const toSvgY = (y_km) => Math.min(Math.max((20 - y_km) * SCALE, 15), MAP_SIZE - 15); // invert Y so 0,0 is bottom-left
const toKmX = (svgX) => Math.round((svgX / SCALE) * 10) / 10;
const toKmY = (svgY) => Math.round(((MAP_SIZE - svgY) / SCALE) * 10) / 10;

const KTAS_COLORS = {
  1: '#DC2626', // Red
  2: '#EA580C', // Orange
  3: '#D97706', // Amber
  4: '#2563EB', // Blue
  5: '#16A34A', // Green
};

export default function CitySectorMapSVG({
  hospitals = [],
  ambulances = [],
  calls = [],
  selectedCallId = null,
  onSelectCall = () => {},
  onMapClickCoordinates = null, // callback({ x_km, y_km })
  isPinPlacing = false,
}) {
  const [hoveredEntity, setHoveredEntity] = useState(null);

  const handleSvgClick = (e) => {
    if (!onMapClickCoordinates) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const svgX = e.clientX - rect.left;
    const svgY = e.clientY - rect.top;
    const x_km = Math.max(0.5, Math.min(19.5, toKmX(svgX)));
    const y_km = Math.max(0.5, Math.min(19.5, toKmY(svgY)));
    onMapClickCoordinates({ x_km, y_km });
  };

  return (
    <div className="relative bg-slate-50 border border-slate-200 rounded-xl overflow-hidden shadow-sm flex flex-col">
      {/* Map toolbar */}
      <div className="flex items-center justify-between px-4 py-2.5 bg-white border-b border-slate-200 text-xs">
        <div className="flex items-center gap-3">
          <span className="font-semibold text-slate-800">Metropolitan Sector Grid (20 km × 20 km)</span>
          <span className="text-slate-400">|</span>
          <span className="text-slate-500">Scale: 1 km = 30 px</span>
        </div>
        <div className="flex items-center gap-4">
          <div className="flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-full bg-slate-400 animate-pulse"></span>
            <span className="text-slate-600">Staged (Untriaged)</span>
          </div>
          <div className="flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-full bg-red-600"></span>
            <span className="text-slate-600">KTAS 1 Resus</span>
          </div>
          <div className="flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-full bg-amber-500"></span>
            <span className="text-slate-600">KTAS 3 Urgent</span>
          </div>
          <div className="flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-full bg-blue-600"></span>
            <span className="text-slate-600">Ambulance</span>
          </div>
        </div>
      </div>

      {/* SVG Canvas */}
      <div className="relative bg-[#F4F6F9] flex justify-center items-center p-2">
        <svg
          viewBox={`0 0 ${MAP_SIZE} ${MAP_SIZE}`}
          className={`w-full max-w-[600px] h-auto bg-slate-100 rounded-lg shadow-inner ${
            isPinPlacing ? 'cursor-crosshair' : 'cursor-default'
          }`}
          onClick={handleSvgClick}
        >
          <defs>
            {/* Grid pattern */}
            <pattern id="grid" width="30" height="30" patternUnits="userSpaceOnUse">
              <path d="M 30 0 L 0 0 0 30" fill="none" stroke="#E2E8F0" strokeWidth="0.8" />
            </pattern>
            {/* Marker arrow for dispatched route */}
            <marker
              id="arrow-amb"
              viewBox="0 0 10 10"
              refX="6"
              refY="5"
              markerWidth="6"
              markerHeight="6"
              orient="auto-start-reverse"
            >
              <path d="M 0 0 L 10 5 L 0 10 z" fill="#2563EB" />
            </marker>
            <marker
              id="arrow-hosp"
              viewBox="0 0 10 10"
              refX="6"
              refY="5"
              markerWidth="6"
              markerHeight="6"
              orient="auto-start-reverse"
            >
              <path d="M 0 0 L 10 5 L 0 10 z" fill="#EA580C" />
            </marker>
          </defs>

          {/* Grid background */}
          <rect width={MAP_SIZE} height={MAP_SIZE} fill="url(#grid)" />

          {/* Realistic Geographic Features */}
          {/* River Yamuna Corridor */}
          <path
            d="M 440 0 Q 420 180 390 320 T 410 600"
            fill="none"
            stroke="#CFFAFE"
            strokeWidth="38"
            strokeLinecap="round"
            opacity="0.8"
          />
          <path
            d="M 440 0 Q 420 180 390 320 T 410 600"
            fill="none"
            stroke="#A5F3FC"
            strokeWidth="14"
            strokeLinecap="round"
            opacity="0.9"
          />

          {/* Ring Road Expressway (Circular arterial) */}
          <ellipse
            cx={300}
            cy={300}
            rx={210}
            ry={210}
            fill="none"
            stroke="#CBD5E1"
            strokeWidth="7"
          />
          <ellipse
            cx={300}
            cy={300}
            rx={210}
            ry={210}
            fill="none"
            stroke="#94A3B8"
            strokeWidth="2.5"
            strokeDasharray="8,6"
          />

          {/* Inner Ring Corridor */}
          <circle
            cx={300}
            cy={300}
            r={110}
            fill="none"
            stroke="#CBD5E1"
            strokeWidth="4"
          />

          {/* Major Arterial Radial Highways */}
          <line x1="300" y1="0" x2="300" y2="600" stroke="#CBD5E1" strokeWidth="5" />
          <line x1="0" y1="300" x2="600" y2="300" stroke="#CBD5E1" strokeWidth="5" />
          <line x1="0" y1="600" x2="600" y2="0" stroke="#E2E8F0" strokeWidth="3" strokeDasharray="6,4" />
          <line x1="0" y1="0" x2="600" y2="600" stroke="#E2E8F0" strokeWidth="3" strokeDasharray="6,4" />

          {/* Sector Labels */}
          <text x="70" y="50" fill="#94A3B8" fontSize="11" fontWeight="bold">NW SECTOR</text>
          <text x="490" y="50" fill="#94A3B8" fontSize="11" fontWeight="bold">NE SECTOR</text>
          <text x="70" y="570" fill="#94A3B8" fontSize="11" fontWeight="bold">SW SECTOR</text>
          <text x="490" y="570" fill="#94A3B8" fontSize="11" fontWeight="bold">SE SECTOR</text>
          <text x="270" y="305" fill="#64748B" fontSize="10" fontWeight="bold">CENTRAL</text>

          {/* GA Route Vectors (Rendered when call has Phase 3 dispatched) */}
          {calls.map((call) => {
            const p3 = call.phase3_result;
            if (!p3) return null;

            // Ambulance position
            const amb = ambulances.find((a) => a.id === p3.ambulance_id);
            // Hospital position
            const hosp = hospitals.find((h) => h.id === p3.hospital_id);

            const px = toSvgX(call.x_km);
            const py = toSvgY(call.y_km);

            return (
              <g key={`route-${call.call_id}`}>
                {/* Leg 1: Ambulance -> Patient */}
                {amb && (
                  <line
                    x1={toSvgX(amb.x_km)}
                    y1={toSvgY(amb.y_km)}
                    x2={px}
                    y2={py}
                    stroke="#2563EB"
                    strokeWidth="2.2"
                    strokeDasharray="5,4"
                    markerEnd="url(#arrow-amb)"
                    opacity="0.8"
                  />
                )}
                {/* Leg 2: Patient -> Hospital */}
                {hosp && (
                  <line
                    x1={px}
                    y1={py}
                    x2={toSvgX(hosp.x_km)}
                    y2={toSvgY(hosp.y_km)}
                    stroke={KTAS_COLORS[p3.ktas_final] || '#EA580C'}
                    strokeWidth="2.8"
                    markerEnd="url(#arrow-hosp)"
                    opacity="0.9"
                  />
                )}
              </g>
            );
          })}

          {/* 18 Ambulance Markers */}
          {ambulances.map((amb) => {
            const ax = toSvgX(amb.x_km);
            const ay = toSvgY(amb.y_km);
            const isDispatched = amb.status === 'DISPATCHED';

            return (
              <g
                key={amb.id}
                transform={`translate(${ax}, ${ay})`}
                onMouseEnter={() => setHoveredEntity({ type: 'AMBULANCE', data: amb })}
                onMouseLeave={() => setHoveredEntity(null)}
                className="cursor-pointer"
              >
                <circle
                  r={isDispatched ? 7 : 6}
                  fill={isDispatched ? '#1D4ED8' : '#64748B'}
                  stroke="#FFFFFF"
                  strokeWidth="1.5"
                />
                <text
                  y={-9}
                  textAnchor="middle"
                  fill="#1E293B"
                  fontSize="8"
                  fontWeight="bold"
                >
                  {amb.id}
                </text>
              </g>
            );
          })}

          {/* 6 Hospital Shields */}
          {hospitals.map((hosp) => {
            const hx = toSvgX(hosp.x_km);
            const hy = toSvgY(hosp.y_km);
            const openBeds = hosp.open_beds ?? (hosp.total_beds - hosp.occupied_baseline);
            const assigned = hosp.new_ga_assigned || 0;

            return (
              <g
                key={hosp.id}
                transform={`translate(${hx}, ${hy})`}
                onMouseEnter={() => setHoveredEntity({ type: 'HOSPITAL', data: hosp })}
                onMouseLeave={() => setHoveredEntity(null)}
                className="cursor-pointer"
              >
                {/* Outer badge */}
                <rect
                  x="-18"
                  y="-18"
                  width="36"
                  height="36"
                  rx="7"
                  fill="#1E3A8A"
                  stroke="#FFFFFF"
                  strokeWidth="2"
                  filter="drop-shadow(0 2px 4px rgba(0,0,0,0.15))"
                />
                {/* Red cross symbol */}
                <path
                  d="M -3 -11 H 3 V -3 H 11 V 3 H 3 V 11 H -3 V 3 H -11 V -3 H -3 Z"
                  fill="#FFFFFF"
                />
                {/* Bed count pill badge */}
                <g transform="translate(0, 24)">
                  <rect
                    x="-26"
                    y="-8"
                    width="52"
                    height="16"
                    rx="4"
                    fill="#FFFFFF"
                    stroke="#CBD5E1"
                    strokeWidth="1"
                  />
                  <text
                    textAnchor="middle"
                    y="4"
                    fill="#1E3A8A"
                    fontSize="9"
                    fontWeight="bold"
                  >
                    Beds: {openBeds - assigned}/{hosp.total_beds}
                  </text>
                </g>
                <text
                  y={-22}
                  textAnchor="middle"
                  fill="#0F172A"
                  fontSize="9.5"
                  fontWeight="bold"
                  stroke="#FFFFFF"
                  strokeWidth="3"
                  paintOrder="stroke"
                >
                  {hosp.name.split(' ')[0]}
                </text>
              </g>
            );
          })}

          {/* Patient 911 Call Pins */}
          {calls.map((call) => {
            const cx = toSvgX(call.x_km);
            const cy = toSvgY(call.y_km);
            const isSelected = call.call_id === selectedCallId;
            const ktas = call.phase2_result?.ktas_final;
            const color = ktas ? KTAS_COLORS[ktas] : '#64748B';
            const isStaged = call.status === 'STAGED';

            return (
              <g
                key={call.call_id}
                transform={`translate(${cx}, ${cy})`}
                onClick={(e) => {
                  e.stopPropagation();
                  onSelectCall(call.call_id);
                }}
                onMouseEnter={() => setHoveredEntity({ type: 'CALL', data: call })}
                onMouseLeave={() => setHoveredEntity(null)}
                className="cursor-pointer"
              >
                {/* Pulse ring for staged or selected */}
                {(isStaged || isSelected) && (
                  <circle
                    r={isSelected ? 16 : 12}
                    fill="none"
                    stroke={color}
                    strokeWidth="1.5"
                    className="pin-staged"
                    opacity="0.6"
                  />
                )}
                {/* Pin body */}
                <circle
                  r={isSelected ? 9 : 7}
                  fill={color}
                  stroke="#FFFFFF"
                  strokeWidth="2"
                />
                <text
                  y="3"
                  textAnchor="middle"
                  fill="#FFFFFF"
                  fontSize={isSelected ? '8' : '7'}
                  fontWeight="bold"
                >
                  {ktas ? `T${ktas}` : '?'}
                </text>
                <text
                  y={-11}
                  textAnchor="middle"
                  fill="#0F172A"
                  fontSize="8"
                  fontWeight="bold"
                  stroke="#FFFFFF"
                  strokeWidth="2"
                  paintOrder="stroke"
                >
                  {call.call_id.slice(0, 6)}
                </text>
              </g>
            );
          })}
        </svg>

        {/* Hover inspection tooltip */}
        {hoveredEntity && (
          <div className="absolute top-4 left-4 bg-slate-900/90 text-white p-3 rounded-lg text-xs shadow-lg pointer-events-none max-w-xs backdrop-blur-sm border border-slate-700">
            {hoveredEntity.type === 'HOSPITAL' && (
              <div>
                <div className="font-bold text-sm text-blue-300">{hoveredEntity.data.name}</div>
                <div className="text-slate-300 mt-1">
                  Available Beds: {hoveredEntity.data.open_beds} / {hoveredEntity.data.total_beds}
                </div>
                <div className="text-slate-400 text-[11px] mt-1">
                  Specialties: {hoveredEntity.data.specialties?.join(', ')}
                </div>
              </div>
            )}
            {hoveredEntity.type === 'AMBULANCE' && (
              <div>
                <div className="font-bold text-sm text-indigo-300">{hoveredEntity.data.id}</div>
                <div className="text-slate-300">Status: {hoveredEntity.data.status}</div>
                <div className="text-slate-400">Position: ({hoveredEntity.data.x_km} km, {hoveredEntity.data.y_km} km)</div>
              </div>
            )}
            {hoveredEntity.type === 'CALL' && (
              <div>
                <div className="font-bold text-sm text-amber-300">911 Call #{hoveredEntity.data.call_id}</div>
                <div className="text-slate-300">Status: {hoveredEntity.data.status}</div>
                <div className="text-slate-300">
                  Age: {hoveredEntity.data.age_years}y | Breathing: {hoveredEntity.data.breathing_score}/10
                </div>
                {hoveredEntity.data.phase1_result && (
                  <div className="text-blue-300">Phase 1 Urgency: {hoveredEntity.data.phase1_result.u_base}/100</div>
                )}
                {hoveredEntity.data.phase2_result && (
                  <div className="text-emerald-300 font-semibold">
                    Phase 2: KTAS {hoveredEntity.data.phase2_result.ktas_final} ({hoveredEntity.data.phase2_result.region_type})
                  </div>
                )}
                {hoveredEntity.data.phase3_result && (
                  <div className="text-amber-200">
                    Phase 3: {hoveredEntity.data.phase3_result.ambulance_id} &rarr; {hoveredEntity.data.phase3_result.hospital_name} ({hoveredEntity.data.phase3_result.t_total} min)
                  </div>
                )}
              </div>
            )}
          </div>
        )}
      </div>

      {/* Helper footer */}
      <div className="px-4 py-2 bg-slate-50 border-t border-slate-200 text-[11px] text-slate-500 flex justify-between items-center">
        <span>Click on any patient pin to inspect their full Soft Computing mathematical proof</span>
        {isPinPlacing && <span className="font-semibold text-blue-600 animate-pulse">Pin Placement Mode Active: Click map to drop caller location</span>}
      </div>
    </div>
  );
}

