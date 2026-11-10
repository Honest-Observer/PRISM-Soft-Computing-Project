/**
 * CitySectorMap.jsx
 * Interactive map of Delhi (NCT) using Leaflet + OpenStreetMap tiles (no API key).
 * - Ctrl + scroll zooms; plain scroll scrolls the page.
 * - Route geometry: arterial approximation first, upgraded via OSRM when reachable.
 * - Street map is the only map view.
 */
import React, { useEffect, useRef } from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { MapPin } from 'lucide-react';
import { KTAS, UNTRIAGED_HEX, ROUTE_AMBULANCE_HEX, ROUTE_FALLBACK_HEX } from '../constants';

// ─── Coordinate system: 20 km × 20 km NCT Delhi bounding box ────────────────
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

const ktasHex = (ktas, fallback) => KTAS[ktas]?.hex || fallback;

// ─── Route cache ────────────────────────────────────────────────────────────
const routeCache = new Map();

/** Curved arterial-road approximation between two [lat, lng] points (renders instantly). */
function arterialPath(a, b) {
  const [lat1, lng1] = a;
  const [lat2, lng2] = b;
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

/** Async OSRM upgrade: swaps in real driving geometry if the public API is reachable. */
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
    .catch(() => {/* offline or rate-limited: keep the arterial approximation */});
}

// ─── Popup fragments ────────────────────────────────────────────────────────
const POPUP = 'font-size:12px;line-height:1.55;color:#16202E';
const POPUP_MUTED = 'color:#566174';
const POPUP_RULE = 'margin:5px 0;border:none;border-top:1px solid #E2E5EA';

const LEGEND = [
  ...[1, 2, 3, 4, 5].map((k) => ({ color: KTAS[k].hex, label: `KTAS ${k}` })),
  { color: UNTRIAGED_HEX, label: 'Untriaged' },
  { color: ROUTE_AMBULANCE_HEX, label: 'Hospital', square: true },
  { color: '#16202E', label: 'Ambulance' },
];

// ─── Map component ──────────────────────────────────────────────────────────
export default function CitySectorMap({
  hospitals = [],
  ambulances = [],
  calls = [],
  selectedCallId = null,
  onSelectCall = () => {},
  onMapClickCoordinates = null,
  isPinPlacing = false,
}) {
  const mapDivRef = useRef(null);   // the <div> Leaflet mounts into
  const mapRef = useRef(null);      // the L.Map instance
  const layerRef = useRef(null);    // L.LayerGroup for markers and routes

  // ── 1. Create the street map once and clean it up on unmount ──────────────
  useEffect(() => {
    if (!mapDivRef.current) return undefined;

    const container = mapDivRef.current;
    const map = L.map(container, {
      center: [28.590, 77.219],
      zoom: 12,
      minZoom: 10,
      maxZoom: 18,
      scrollWheelZoom: false, // enabled only while Ctrl is held
      inertia: true,
      inertiaDeceleration: 2500,
      inertiaMaxSpeed: 1200,
      zoomControl: false,
      attributionControl: true,
    });

    L.control.zoom({ position: 'topright' }).addTo(map);

    L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
      maxZoom: 19,
      attribution: '© <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors',
    }).addTo(map);

    // Operational boundary
    L.rectangle([[LAT_MIN, LNG_MIN], [LAT_MAX, LNG_MAX]], {
      color: ROUTE_AMBULANCE_HEX,
      weight: 1.5,
      dashArray: '6 5',
      fill: false,
      opacity: 0.6,
    }).addTo(map);

    // Ctrl + scroll zooms; plain scroll keeps scrolling the page
    const onWheel = (e) => {
      if (e.ctrlKey) {
        e.preventDefault();
        map.scrollWheelZoom.enable();
      } else {
        map.scrollWheelZoom.disable();
      }
    };
    container.addEventListener('wheel', onWheel, { passive: false });

    layerRef.current = L.layerGroup().addTo(map);
    mapRef.current = map;

    // Keep tiles filling the container when the layout changes
    const observer = new ResizeObserver(() => map.invalidateSize());
    observer.observe(container);
    const timer = setTimeout(() => map.invalidateSize(), 100);

    return () => {
      clearTimeout(timer);
      observer.disconnect();
      container.removeEventListener('wheel', onWheel);
      map.remove();
      mapRef.current = null;
      layerRef.current = null;
    };
  }, []);

  // ── 2. Click handler (pin placement) ──────────────────────────────────────
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return undefined;

    const handleClick = (e) => {
      if (!onMapClickCoordinates || !isPinPlacing) return;
      const { lat, lng } = e.latlng;
      const { x_km, y_km } = latLngToKm(lat, lng);
      onMapClickCoordinates({ x_km, y_km, lat, lng });
    };

    map.on('click', handleClick);
    return () => map.off('click', handleClick);
  }, [onMapClickCoordinates, isPinPlacing]);

  // ── 3. Draw routes and markers whenever data changes ──────────────────────
  useEffect(() => {
    const map = mapRef.current;
    const layer = layerRef.current;
    if (!map || !layer) return;

    layer.clearLayers();

    // A. Route polylines (after GA dispatch)
    calls.forEach((call) => {
      const p3 = call.phase3_result;
      if (!p3) return;

      const patLL = call.lat ? [call.lat, call.lng] : kmToLatLng(call.x_km, call.y_km);
      const ambObj = ambulances.find((a) => a.id === p3.ambulance_id);
      const hospObj = hospitals.find((h) => h.id === p3.hospital_id);
      const isSel = call.call_id === selectedCallId;
      const kColor = ktasHex(p3.ktas_final, ROUTE_FALLBACK_HEX);

      // Leg 1: ambulance → patient (dashed)
      if (ambObj) {
        const ambLL = ambObj.lat ? [ambObj.lat, ambObj.lng] : kmToLatLng(ambObj.x_km, ambObj.y_km);
        const line = L.polyline(arterialPath(ambLL, patLL), {
          color: ROUTE_AMBULANCE_HEX,
          weight: isSel ? 4 : 2.5,
          dashArray: '7 6',
          opacity: isSel ? 0.95 : 0.65,
        }).addTo(layer);
        line.bindPopup(
          `<div style="${POPUP}">
            <b>Ambulance dispatch</b><br>
            <b>${ambObj.id}</b> → patient <b>#${call.call_id.slice(0, 8)}</b><br>
            Pickup time: <b>${p3.t_pickup} min</b>
          </div>`
        );
        upgradeRouteWithOSRM(line, ambLL, patLL, `a-${ambObj.id}-${call.call_id}`);
      }

      // Leg 2: patient → hospital (solid, KTAS colour)
      if (hospObj) {
        const hospLL = hospObj.lat ? [hospObj.lat, hospObj.lng] : kmToLatLng(hospObj.x_km, hospObj.y_km);
        const pts = arterialPath(patLL, hospLL);
        if (isSel) {
          L.polyline(pts, { color: kColor, weight: 11, opacity: 0.22 }).addTo(layer);
        }
        const line = L.polyline(pts, {
          color: kColor,
          weight: isSel ? 5 : 3.5,
          opacity: isSel ? 1 : 0.85,
        }).addTo(layer);
        line.bindPopup(
          `<div style="${POPUP}">
            <b style="color:${kColor}">Hospital transit</b><br>
            Patient <b>#${call.call_id.slice(0, 8)}</b> → <b>${hospObj.name}</b><br>
            Transit: <b>${p3.t_hospital} min</b> · Total: <b>${p3.t_total} min</b><br>
            Specialty: <b>${p3.specialty_match ? 'Matched' : 'Mismatch'}</b>
          </div>`
        );
        upgradeRouteWithOSRM(line, patLL, hospLL, `h-${call.call_id}-${hospObj.id}`);
      }
    });

    // B. Hospital markers
    hospitals.forEach((h) => {
      const ll = h.lat ? [h.lat, h.lng] : kmToLatLng(h.x_km, h.y_km);
      const netBeds = Math.max(0, (h.open_beds ?? h.total_beds - h.occupied_baseline) - (h.new_ga_assigned || 0));
      const bedColor = netBeds === 0 ? '#B3261E' : '#16202E';

      const icon = L.divIcon({
        className: '',
        iconSize: [60, 58],
        iconAnchor: [30, 46],
        html: `
          <div style="text-align:center;width:60px">
            <div style="background:${ROUTE_AMBULANCE_HEX};border:2px solid #fff;border-radius:6px;
              width:32px;height:32px;display:flex;align-items:center;justify-content:center;
              box-shadow:0 1px 4px rgba(0,0,0,0.3);margin:0 auto">
              <svg width="18" height="18" viewBox="0 0 24 24" fill="white" aria-hidden="true">
                <path d="M19 10.5h-5.5V5h-3v5.5H5v3h5.5V19h3v-5.5H19v-3z"/>
              </svg>
            </div>
            <div style="margin-top:3px;white-space:nowrap;background:#fff;border:1px solid #CBD1DA;
              border-radius:4px;padding:0 5px;font-size:11px;font-weight:600;line-height:16px;
              color:${bedColor};display:inline-block">${netBeds}/${h.total_beds}</div>
          </div>`,
      });

      L.marker(ll, { icon })
        .bindTooltip(h.name, { permanent: false, direction: 'top', offset: [0, -40] })
        .bindPopup(`
          <div style="${POPUP};min-width:190px">
            <b style="font-size:13px">${h.name}</b><br>
            <span style="${POPUP_MUTED}">${h.landmark || 'Delhi'}</span>
            <hr style="${POPUP_RULE}">
            Beds available: <b>${netBeds}/${h.total_beds}</b>${h.new_ga_assigned ? ` (${h.new_ga_assigned} GA-assigned)` : ''}<br>
            Specialties: <b>${h.specialties?.join(', ')}</b>
          </div>`)
        .addTo(layer);
    });

    // C. Ambulance markers
    ambulances.forEach((a) => {
      const ll = a.lat ? [a.lat, a.lng] : kmToLatLng(a.x_km, a.y_km);
      const disp = a.status === 'DISPATCHED';

      const icon = L.divIcon({
        className: '',
        iconSize: [36, 30],
        iconAnchor: [18, 12],
        html: `
          <div style="text-align:center">
            <div style="background:${disp ? ROUTE_AMBULANCE_HEX : '#16202E'};border:2px solid #fff;border-radius:50%;
              width:${disp ? 16 : 12}px;height:${disp ? 16 : 12}px;box-shadow:0 1px 3px rgba(0,0,0,0.35);margin:0 auto"></div>
            <div style="font-size:10px;font-weight:600;color:#16202E;background:rgba(255,255,255,0.92);
              padding:0 3px;border-radius:3px;line-height:13px;white-space:nowrap;display:inline-block;margin-top:1px">${a.id}</div>
          </div>`,
      });

      L.marker(ll, { icon })
        .bindPopup(`
          <div style="${POPUP}">
            <b>${a.id}</b><br>
            Status: <b style="color:${disp ? ROUTE_AMBULANCE_HEX : '#2A8060'}">${a.status}</b><br>
            ${a.patient_id ? `Dispatched to: <b>#${a.patient_id.slice(0, 8)}</b>` : 'Standby at sector depot'}
          </div>`)
        .addTo(layer);
    });

    // D. Patient / 911-call markers
    calls.forEach((call) => {
      const ll = call.lat ? [call.lat, call.lng] : kmToLatLng(call.x_km, call.y_km);
      const isSel = call.call_id === selectedCallId;
      const ktas = call.phase2_result?.ktas_final;
      const color = ktasHex(ktas, UNTRIAGED_HEX);
      const size = isSel ? 26 : 22;

      const icon = L.divIcon({
        className: '',
        iconSize: [size + 20, size + 22],
        iconAnchor: [(size + 20) / 2, size + 22],
        html: `
          <div style="text-align:center;position:relative">
            ${isSel || ktas === 1 ? `
              <div style="position:absolute;top:${-(size / 2 + 6)}px;left:50%;transform:translateX(-50%);
                width:${size + 12}px;height:${size + 12}px;border-radius:50%;
                border:2px solid ${color};opacity:0.5;animation:leaflet-pulse 1.6s infinite"></div>` : ''}
            <div style="background:${color};border:2px solid #fff;border-radius:50%;
              width:${size}px;height:${size}px;color:#fff;font-size:11px;font-weight:600;
              display:flex;align-items:center;justify-content:center;
              box-shadow:0 1px 4px rgba(0,0,0,0.35);margin:0 auto">
              ${ktas ? `T${ktas}` : '?'}
            </div>
            <div style="font-size:10px;font-weight:600;color:#16202E;background:rgba(255,255,255,0.92);
              padding:0 3px;border-radius:3px;line-height:13px;white-space:nowrap;display:inline-block;margin-top:1px">
              #${call.call_id.slice(0, 6)}
            </div>
          </div>`,
      });

      L.marker(ll, { icon })
        .on('click', () => onSelectCall(call.call_id))
        .bindPopup(`
          <div style="${POPUP};min-width:200px">
            <b style="color:${color};font-size:13px">911 call ${call.call_id}</b><br>
            <span style="${POPUP_MUTED}">${call.location_name || 'Delhi emergency location'}</span>
            <hr style="${POPUP_RULE}">
            Age: <b>${call.age_years} yrs</b> · Complaint: <b>${call.chief_complaint_tag || 'General'}</b><br>
            ${call.phase1_result ? `Fuzzy U_base: <b>${call.phase1_result.u_base}/100</b><br>` : ''}
            ${call.phase2_result ? `Rough-set triage: <b>KTAS ${call.phase2_result.ktas_final}</b> (${call.phase2_result.region_type})<br>` : ''}
            ${call.phase3_result ? `
              <div style="margin-top:6px;padding:5px 7px;background:#F4F5F7;border-radius:4px;border:1px solid #E2E5EA">
                GA dispatch: <b>${call.phase3_result.ambulance_id}</b> → <b>${call.phase3_result.hospital_name}</b><br>
                Total time: <b>${call.phase3_result.t_total} min</b>
              </div>` : ''}
          </div>`)
        .addTo(layer);
    });
  }, [calls, hospitals, ambulances, selectedCallId, onSelectCall]);

  // ─── Render ───────────────────────────────────────────────────────────────
  return (
    <section className="panel overflow-hidden">
      <header className="flex items-center justify-between gap-3 border-b border-line bg-white px-4 py-3">
        <div className="min-w-0">
          <h2 className="text-sm font-semibold">City map</h2>
          <p className="text-xs text-muted">Delhi NCT · 20 × 20 km operating area</p>
        </div>
      </header>

      {/* `isolate` keeps Leaflet's internal z-indexes below the sticky header */}
      <div className="relative isolate h-[380px] sm:h-[460px] lg:h-[520px]">
        <div ref={mapDivRef} className="h-full w-full" />

        {isPinPlacing && (
          <div className="pointer-events-none absolute left-1/2 top-3 z-[1000] flex max-w-[90%] -translate-x-1/2 items-center gap-2 rounded-md bg-ink px-3 py-2 text-[13px] font-medium text-white">
            <MapPin className="h-4 w-4 shrink-0" aria-hidden="true" />
            Click the map to set the caller location
          </div>
        )}
      </div>

      <footer className="flex flex-wrap items-center justify-between gap-x-6 gap-y-2 border-t border-line bg-canvas/70 px-4 py-2.5 text-xs text-muted">
        <ul className="flex flex-wrap items-center gap-x-4 gap-y-1">
          {LEGEND.map(({ color, label, square }) => (
            <li key={label} className="flex items-center gap-1.5">
              <span
                className={`h-2.5 w-2.5 ${square ? 'rounded-sm' : 'rounded-full'}`}
                style={{ backgroundColor: color }}
                aria-hidden="true"
              />
              {label}
            </li>
          ))}
          <li>Dashed: ambulance to patient. Solid: patient to hospital.</li>
        </ul>
        <span>Select a patient pin to open its inspector. Ctrl + scroll to zoom.</span>
      </footer>
    </section>
  );
}
