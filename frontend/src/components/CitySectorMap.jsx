/**
 * CitySectorMap.jsx
 * Real interactive map of Delhi (National Capital Territory) using Leaflet + OpenStreetMap.
 * - 100% FREE tiles: OpenStreetMap (no API key whatsoever)
 * - Smooth scroll: scroll-to-zoom only on ctrl+scroll, pan on regular scroll
 * - Fixed height: map is fully contained, never bleeds out of screen
 * - Road pathways via arterial corridor geometry (OSRM if online, smooth fallback if not)
 */
import React, { useEffect, useRef, useState } from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import CitySectorMapSVG from './CitySectorMapSVG';
import { Navigation, MapPin } from 'lucide-react';

// ─── Coordinate System ────────────────────────────────────────────────────────
// 20km × 20km NCT Delhi bounding box
const LAT_MIN = 28.5100;
const LAT_MAX = 28.6700;
const LNG_MIN = 77.1300;
const LNG_MAX = 77.3100;

export function kmToLatLng(x_km, y_km) {
  const lat = LAT_MIN + (Math.max(0, Math.min(20, y_km)) / 20.0) * (LAT_MAX - LAT_MIN);
  const lng = LNG_MIN + (Math.max(0, Math.min(20, x_km)) / 20.0) * (LNG_MAX - LNG_MIN);
  return [Number(lat.toFixed(6)), Number(lng.toFixed(6))];
}

export function latLngToKm(lat, lng) {
  const x_km = Math.round((Math.max(0, Math.min(1, (lng - LNG_MIN) / (LNG_MAX - LNG_MIN))) * 20.0) * 10) / 10;
  const y_km = Math.round((Math.max(0, Math.min(1, (lat - LAT_MIN) / (LAT_MAX - LAT_MIN))) * 20.0) * 10) / 10;
  return { x_km, y_km };
}

// ─── KTAS Colors ──────────────────────────────────────────────────────────────
const KTAS_COLORS = {
  1: '#DC2626',
  2: '#EA580C',
  3: '#D97706',
  4: '#2563EB',
  5: '#16A34A',
};

// ─── Route cache ──────────────────────────────────────────────────────────────
const routeCache = new Map();

/**
 * Generates a curved arterial-road approximation between two [lat, lng] points.
 * Uses three waypoints that bend toward the nearest major Delhi corridor.
 * This renders immediately at zero latency; OSRM upgrade fires async if online.
 */
function arterialPath(a, b) {
  const [lat1, lng1] = a;
  const [lat2, lng2] = b;
  // Mid-point pulled toward the nearest Ring Road node (~28.585, 77.219)
  const mx = (lat1 + lat2) / 2;
  const my = (lng1 + lng2) / 2;
  const bendLat = mx + (mx > 28.585 ? 0.0045 : -0.0045);
  const bendLng = my + (my > 77.219 ? 0.005 : -0.005);
  return [
    [lat1, lng1],
    [lat1 * 0.6 + bendLat * 0.4, lng1 * 0.65 + bendLng * 0.35],
    [bendLat, bendLng],
    [lat2 * 0.6 + bendLat * 0.4, lng2 * 0.65 + bendLng * 0.35],
    [lat2, lng2],
  ];
}

/** Async OSRM upgrade: replaces straight-line with real driving geometry if the public API is reachable. */
function upgradeRouteWithOSRM(line, fromLatLng, toLatLng, cacheKey) {
  if (routeCache.has(cacheKey)) {
    line.setLatLngs(routeCache.get(cacheKey));
    return;
  }
  const url =
    `https://router.project-osrm.org/route/v1/driving/` +
    `${fromLatLng[1]},${fromLatLng[0]};${toLatLng[1]},${toLatLng[0]}` +
    `?overview=full&geometries=geojson`;
  fetch(url, { signal: AbortSignal.timeout(4000) })
    .then((r) => r.json())
    .then((data) => {
      const coords = data?.routes?.[0]?.geometry?.coordinates;
      if (coords) {
        const pts = coords.map(([lng, lat]) => [lat, lng]);
        routeCache.set(cacheKey, pts);
        line.setLatLngs(pts);
      }
    })
    .catch(() => {/* offline or rate-limited — keep arterial approximation */});
}

// ─── Map Component ────────────────────────────────────────────────────────────
export default function CitySectorMap({
  hospitals = [],
  ambulances = [],
  calls = [],
  selectedCallId = null,
  onSelectCall = () => {},
  onMapClickCoordinates = null,
  isPinPlacing = false,
}) {
  const mapDivRef = useRef(null);        // The raw <div> Leaflet mounts into
  const mapRef    = useRef(null);        // The L.Map instance
  const layerRef  = useRef(null);        // L.LayerGroup for all markers/lines
  const [mode, setMode] = useState('leaflet');   // 'leaflet' | 'svg'
  const [legend, setLegend] = useState(true);

  // ── 1. Mount Leaflet exactly once ────────────────────────────────────────
  useEffect(() => {
    if (mode !== 'leaflet') return;
    if (mapRef.current) return;          // already initialised
    if (!mapDivRef.current) return;

    const map = L.map(mapDivRef.current, {
      center: [28.597, 28.597 < 28.6 ? 77.219 : 77.219],   // Central Delhi
      zoom: 12,
      minZoom: 10,
      maxZoom: 18,
      // Scroll-to-zoom only when user holds Ctrl (prevents accidental zoom while scrolling page)
      scrollWheelZoom: false,
      // Smooth inertia panning
      inertia: true,
      inertiaDeceleration: 2500,
      inertiaMaxSpeed: 1200,
      // Keep controls out of the way
      zoomControl: false,
      attributionControl: true,
    });

    // Fix center — was duplicated above
    map.setView([28.590, 77.219], 12);

    // Add zoom control in top-right so it doesn't overlap the legend
    L.control.zoom({ position: 'topright' }).addTo(map);

    // ── Tiles: OpenStreetMap — completely FREE, zero API key needed ──
    // We use the standard OSM tile server. For better performance we
    // also offer the CartoDB Positron fallback (also 100% free, no key).
    L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
      maxZoom: 19,
      attribution: '© <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors',
    }).addTo(map);

    // Delhi operational boundary rectangle
    L.rectangle([[LAT_MIN, LNG_MIN], [LAT_MAX, LNG_MAX]], {
      color: '#3B82F6',
      weight: 1.5,
      dashArray: '6 5',
      fill: false,
      opacity: 0.55,
    }).addTo(map);

    // Ctrl+scroll = zoom; plain scroll = page scroll (normal browser behavior)
    mapDivRef.current.addEventListener('wheel', (e) => {
      if (e.ctrlKey) {
        e.preventDefault();
        map.scrollWheelZoom.enable();
      } else {
        map.scrollWheelZoom.disable();
      }
    }, { passive: false });

    const layerGroup = L.layerGroup().addTo(map);
    layerRef.current  = layerGroup;
    mapRef.current    = map;

    // Invalidate size after mount so tiles fill the container properly
    setTimeout(() => map.invalidateSize(), 100);
  }, [mode]);

  // ── 2. Click handler (pin placement) ─────────────────────────────────────
  useEffect(() => {
    const map = mapRef.current;
    if (!map || mode !== 'leaflet') return;

    const handleClick = (e) => {
      if (!onMapClickCoordinates || !isPinPlacing) return;
      const { lat, lng } = e.latlng;
      const { x_km, y_km } = latLngToKm(lat, lng);
      onMapClickCoordinates({ x_km, y_km, lat, lng });
    };

    map.on('click', handleClick);
    return () => map.off('click', handleClick);
  }, [onMapClickCoordinates, isPinPlacing, mode]);

  // ── 3. Render all markers / routes whenever data changes ─────────────────
  useEffect(() => {
    const map   = mapRef.current;
    const layer = layerRef.current;
    if (!map || !layer || mode !== 'leaflet') return;

    layer.clearLayers();

    // ── A. Route polylines (after GA dispatch) ───────────────────────────
    calls.forEach((call) => {
      const p3 = call.phase3_result;
      if (!p3) return;

      const patLL  = call.lat  ? [call.lat, call.lng]   : kmToLatLng(call.x_km, call.y_km);
      const ambObj = ambulances.find((a) => a.id === p3.ambulance_id);
      const hospObj = hospitals.find((h) => h.id === p3.hospital_id);
      const isSel  = call.call_id === selectedCallId;
      const kColor = KTAS_COLORS[p3.ktas_final] || '#EA580C';

      // Leg 1: Ambulance → Patient  (dashed blue)
      if (ambObj) {
        const ambLL = ambObj.lat ? [ambObj.lat, ambObj.lng] : kmToLatLng(ambObj.x_km, ambObj.y_km);
        const pts   = arterialPath(ambLL, patLL);
        const line  = L.polyline(pts, {
          color: '#2563EB',
          weight: isSel ? 4 : 2.5,
          dashArray: '7 6',
          opacity: isSel ? 0.95 : 0.65,
        }).addTo(layer);
        line.bindPopup(
          `<div style="font-size:11px;line-height:1.5">
            <b style="color:#1D4ED8">Leg 1 — Ambulance Dispatch</b><br>
            <b>${ambObj.id}</b> → Patient <b>#${call.call_id.slice(0, 8)}</b><br>
            Pickup time: <b>${p3.t_pickup} min</b>
          </div>`
        );
        upgradeRouteWithOSRM(line, ambLL, patLL, `a-${ambObj.id}-${call.call_id}`);
      }

      // Leg 2: Patient → Hospital  (solid KTAS-colored)
      if (hospObj) {
        const hospLL = hospObj.lat ? [hospObj.lat, hospObj.lng] : kmToLatLng(hospObj.x_km, hospObj.y_km);
        const pts    = arterialPath(patLL, hospLL);
        // Selection glow
        if (isSel) {
          L.polyline(pts, { color: kColor, weight: 11, opacity: 0.28 }).addTo(layer);
        }
        const line = L.polyline(pts, {
          color: kColor,
          weight: isSel ? 5 : 3.5,
          opacity: isSel ? 1 : 0.85,
        }).addTo(layer);
        line.bindPopup(
          `<div style="font-size:11px;line-height:1.5">
            <b style="color:${kColor}">Leg 2 — Hospital Transit</b><br>
            Patient <b>#${call.call_id.slice(0, 8)}</b> → <b>${hospObj.name}</b><br>
            Transit: <b>${p3.t_hospital} min</b> | Total: <b>${p3.t_total} min</b><br>
            Specialty: <b>${p3.specialty_match ? '✓ Matched' : '⚠ Mismatch'}</b>
          </div>`
        );
        upgradeRouteWithOSRM(line, patLL, hospLL, `h-${call.call_id}-${hospObj.id}`);
      }
    });

    // ── B. Hospital markers ───────────────────────────────────────────────
    hospitals.forEach((h) => {
      const ll      = h.lat ? [h.lat, h.lng] : kmToLatLng(h.x_km, h.y_km);
      const netBeds = Math.max(0, (h.open_beds ?? h.total_beds - h.occupied_baseline) - (h.new_ga_assigned || 0));
      const bedColor = netBeds === 0 ? '#DC2626' : '#1E3A8A';

      const icon = L.divIcon({
        className: '',
        iconSize: [42, 58],
        iconAnchor: [21, 50],
        html: `
          <div style="text-align:center;position:relative;width:42px">
            <div style="
              background:#1E3A8A;border:2px solid #fff;border-radius:9px;
              width:38px;height:38px;display:flex;align-items:center;justify-content:center;
              box-shadow:0 3px 10px rgba(0,0,0,0.35);margin:0 auto">
              <svg width="20" height="20" viewBox="0 0 24 24" fill="white">
                <path d="M19 10.5h-5.5V5h-3v5.5H5v3h5.5V19h3v-5.5H19v-3z"/>
              </svg>
            </div>
            <div style="
              margin-top:3px;white-space:nowrap;background:#fff;border:1px solid #CBD5E1;
              border-radius:999px;padding:1px 7px;font-size:9px;font-weight:800;
              color:${bedColor};box-shadow:0 1px 4px rgba(0,0,0,0.15);display:inline-block">
              ${netBeds}/${h.total_beds} beds
            </div>
          </div>`,
      });

      L.marker(ll, { icon })
        .bindTooltip(h.name, { permanent: false, direction: 'top', offset: [0, -50] })
        .bindPopup(`
          <div style="font-size:11px;line-height:1.5;min-width:180px">
            <b style="color:#1E3A8A;font-size:13px">${h.name}</b><br>
            <span style="color:#64748B">${h.landmark || 'Delhi'}</span><hr style="margin:4px 0;border:none;border-top:1px solid #E2E8F0">
            Beds available: <b>${netBeds}/${h.total_beds}</b>${h.new_ga_assigned ? ` (${h.new_ga_assigned} GA-assigned)` : ''}<br>
            Specialties: <b>${h.specialties?.join(', ')}</b>
          </div>`)
        .addTo(layer);
    });

    // ── C. Ambulance markers ──────────────────────────────────────────────
    ambulances.forEach((a) => {
      const ll   = a.lat ? [a.lat, a.lng] : kmToLatLng(a.x_km, a.y_km);
      const disp = a.status === 'DISPATCHED';

      const icon = L.divIcon({
        className: '',
        iconSize: [30, 30],
        iconAnchor: [15, 15],
        html: `
          <div style="text-align:center">
            <div style="
              background:${disp ? '#1D4ED8' : '#475569'};
              border:2px solid #fff;border-radius:50%;
              width:${disp ? 18 : 14}px;height:${disp ? 18 : 14}px;
              box-shadow:0 2px 6px rgba(0,0,0,0.3);
              margin:0 auto;display:flex;align-items:center;justify-content:center">
              <div style="width:5px;height:5px;border-radius:50%;background:${disp ? '#FDE047' : '#94A3B8'}"></div>
            </div>
            <div style="font-size:7.5px;font-weight:800;color:#1E293B;
              background:rgba(255,255,255,0.9);padding:0 2px;border-radius:3px;
              line-height:1.3;white-space:nowrap">${a.id}</div>
          </div>`,
      });

      L.marker(ll, { icon })
        .bindPopup(`
          <div style="font-size:11px;line-height:1.5">
            <b style="color:#1D4ED8">${a.id}</b><br>
            Status: <b style="color:${disp ? '#1D4ED8' : '#16A34A'}">${a.status}</b><br>
            ${a.patient_id ? `Dispatched to: <b>#${a.patient_id.slice(0, 8)}</b>` : 'Standby at sector depot'}
          </div>`)
        .addTo(layer);
    });

    // ── D. Patient / 911-call markers ─────────────────────────────────────
    calls.forEach((call) => {
      const ll    = call.lat ? [call.lat, call.lng] : kmToLatLng(call.x_km, call.y_km);
      const isSel = call.call_id === selectedCallId;
      const ktas  = call.phase2_result?.ktas_final;
      const color = ktas ? (KTAS_COLORS[ktas] || '#64748B') : '#64748B';
      const size  = isSel ? 24 : 20;

      const icon = L.divIcon({
        className: '',
        iconSize: [size + 6, size + 20],
        iconAnchor: [(size + 6) / 2, size + 20],
        html: `
          <div style="text-align:center;position:relative">
            ${isSel || ktas === 1 ? `
              <div style="
                position:absolute;top:${-(size / 2 + 6)}px;left:50%;transform:translateX(-50%);
                width:${size + 12}px;height:${size + 12}px;border-radius:50%;
                border:2px solid ${color};opacity:0.5;animation:leaflet-pulse 1.5s infinite">
              </div>` : ''}
            <div style="
              background:${color};border:2.5px solid #fff;border-radius:50%;
              width:${size}px;height:${size}px;color:#fff;
              font-size:${isSel ? 10 : 9}px;font-weight:900;
              display:flex;align-items:center;justify-content:center;
              box-shadow:0 3px 8px rgba(0,0,0,0.4);margin:0 auto;
              ${isSel ? 'outline:2px solid ' + color + ';outline-offset:2px' : ''}">
              ${ktas ? `T${ktas}` : '?'}
            </div>
            <div style="font-size:8px;font-weight:800;color:#0F172A;
              background:rgba(255,255,255,0.92);padding:0 3px;
              border-radius:3px;white-space:nowrap;margin-top:1px">
              #${call.call_id.slice(0, 6)}
            </div>
          </div>`,
      });

      L.marker(ll, { icon })
        .on('click', () => onSelectCall(call.call_id))
        .bindPopup(`
          <div style="font-size:11px;line-height:1.5;min-width:190px">
            <b style="color:${color};font-size:13px">911 Call — ${call.call_id}</b><br>
            <span style="color:#64748B">${call.location_name || 'Delhi Emergency Location'}</span>
            <hr style="margin:4px 0;border:none;border-top:1px solid #E2E8F0">
            Age: <b>${call.age_years} yrs</b> | Complaint: <b>${call.chief_complaint_tag || 'General'}</b><br>
            ${call.phase1_result ? `Fuzzy U_base: <b>${call.phase1_result.u_base}/100</b><br>` : ''}
            ${call.phase2_result ? `Rough Set Triage: <b>KTAS ${call.phase2_result.ktas_final}</b> (${call.phase2_result.region_type})<br>` : ''}
            ${call.phase3_result ? `
              <div style="margin-top:5px;padding:4px 6px;background:#F8FAFC;border-radius:5px;border:1px solid #E2E8F0">
                GA Dispatch: <b>${call.phase3_result.ambulance_id}</b> → <b>${call.phase3_result.hospital_name}</b><br>
                Total time: <b>${call.phase3_result.t_total} min</b>
              </div>` : ''}
          </div>`)
        .addTo(layer);
    });

  }, [calls, hospitals, ambulances, selectedCallId, mode, onSelectCall]);

  // ── 4. Invalidate map size when container becomes visible ─────────────────
  useEffect(() => {
    if (mode === 'leaflet' && mapRef.current) {
      setTimeout(() => mapRef.current?.invalidateSize(), 50);
    }
  }, [mode]);

  // ─── Render ───────────────────────────────────────────────────────────────
  return (
    <div className="bg-white border border-slate-200 rounded-xl shadow-sm flex flex-col overflow-hidden">

      {/* ── Toolbar ── */}
      <div className="flex items-center justify-between px-4 py-2.5 bg-white border-b border-slate-100 text-xs flex-shrink-0">
        <div className="flex items-center gap-2">
          <Navigation className="w-4 h-4 text-blue-600 flex-shrink-0" />
          <span className="font-bold text-slate-800">Delhi NCT Emergency Map</span>
          <span className="text-slate-300">|</span>
          <span className="text-slate-500 font-mono text-[11px]">OpenStreetMap • No API key required</span>
        </div>

        <div className="flex items-center bg-slate-100 p-0.5 rounded-lg border border-slate-200 text-[11px] flex-shrink-0">
          <button
            onClick={() => setMode('leaflet')}
            className={`px-2.5 py-1 rounded font-semibold transition ${
              mode === 'leaflet' ? 'bg-white text-blue-900 shadow-sm' : 'text-slate-500 hover:text-slate-800'
            }`}
          >
            🗺 Real Map
          </button>
          <button
            onClick={() => setMode('svg')}
            className={`px-2.5 py-1 rounded font-semibold transition ${
              mode === 'svg' ? 'bg-white text-blue-900 shadow-sm' : 'text-slate-500 hover:text-slate-800'
            }`}
          >
            📐 Grid Schema
          </button>
        </div>
      </div>

      {/* ── Map body — fixed 500 px tall, never overflows ── */}
      {mode === 'leaflet' ? (
        <div className="relative flex-shrink-0" style={{ height: '500px' }}>

          {/* The actual Leaflet mount point — MUST have explicit pixel height */}
          <div
            ref={mapDivRef}
            style={{ width: '100%', height: '500px', display: 'block' }}
          />

          {/* Ctrl+Scroll hint — fades in on hover */}
          <div className="absolute bottom-14 right-3 z-[1000] pointer-events-none">
            <div className="bg-black/50 text-white text-[10px] px-2 py-1 rounded-md font-medium">
              Ctrl + scroll to zoom
            </div>
          </div>

          {/* Legend */}
          {legend && (
            <div className="absolute bottom-3 left-3 z-[1000] bg-white/96 border border-slate-200 p-2.5 rounded-lg shadow-md text-[11px] space-y-1 w-56">
              <div className="flex justify-between items-center font-bold text-slate-700 pb-1 border-b border-slate-100">
                <span>Map Legend</span>
                <button onClick={() => setLegend(false)} className="text-slate-400 hover:text-slate-700 leading-none text-xs">✕</button>
              </div>
              <div className="grid grid-cols-2 gap-x-3 gap-y-0.5">
                {[
                  { dot: '#DC2626', label: 'KTAS 1 Resus' },
                  { dot: '#EA580C', label: 'KTAS 2 Emergent' },
                  { dot: '#D97706', label: 'KTAS 3 Urgent' },
                  { dot: '#2563EB', label: 'KTAS 4/5 Low' },
                  { dot: '#1E3A8A', label: 'Hospital', square: true },
                  { dot: '#475569', label: 'Ambulance' },
                ].map(({ dot, label, square }) => (
                  <div key={label} className="flex items-center gap-1.5">
                    <span
                      style={{ background: dot }}
                      className={`flex-shrink-0 w-2.5 h-2.5 ${square ? 'rounded-sm' : 'rounded-full'}`}
                    />
                    <span className="text-slate-600">{label}</span>
                  </div>
                ))}
              </div>
              <div className="text-[10px] text-slate-500 pt-1 border-t border-slate-100 leading-relaxed">
                <span className="font-semibold text-blue-600">Dashed blue</span> = Amb → Patient<br />
                <span className="font-semibold text-orange-500">Solid color</span> = Patient → Hospital
              </div>
            </div>
          )}
          {!legend && (
            <button
              onClick={() => setLegend(true)}
              className="absolute bottom-3 left-3 z-[1000] bg-white/90 border border-slate-200 px-2 py-1 rounded-md shadow text-[11px] font-semibold text-slate-600 hover:bg-white"
            >
              Legend
            </button>
          )}

          {/* Pin placement banner */}
          {isPinPlacing && (
            <div className="absolute top-3 left-1/2 -translate-x-1/2 z-[1000] bg-blue-900 text-white px-4 py-2 rounded-full shadow-lg text-xs font-semibold flex items-center gap-2 pointer-events-none">
              <MapPin className="w-3.5 h-3.5 text-amber-300" />
              Click anywhere on the map to drop caller location
            </div>
          )}
        </div>
      ) : (
        <CitySectorMapSVG
          hospitals={hospitals}
          ambulances={ambulances}
          calls={calls}
          selectedCallId={selectedCallId}
          onSelectCall={onSelectCall}
          onMapClickCoordinates={onMapClickCoordinates}
          isPinPlacing={isPinPlacing}
        />
      )}

      {/* ── Footer ── */}
      <div className="px-4 py-1.5 bg-slate-50 border-t border-slate-100 text-[11px] text-slate-400 flex justify-between items-center flex-shrink-0">
        <span>Click any patient pin to view their full Soft Computing proof in Tab 2</span>
        <span className="font-mono">© OpenStreetMap contributors</span>
      </div>
    </div>
  );
}
