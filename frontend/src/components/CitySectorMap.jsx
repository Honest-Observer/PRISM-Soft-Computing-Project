import React, { useEffect, useRef, useState } from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import CitySectorMapSVG from './CitySectorMapSVG';
import { Layers, MapPin, Navigation, Info, Shield, Radio } from 'lucide-react';

// Geographic bounds for the 20km × 20km National Capital Territory Delhi region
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

const KTAS_COLORS = {
  1: '#DC2626', // Resuscitation (Red)
  2: '#EA580C', // Emergent (Orange)
  3: '#D97706', // Urgent (Amber)
  4: '#2563EB', // Less Urgent (Blue)
  5: '#16A34A', // Non-Urgent (Green)
};

// Route cache to avoid redundant OSRM network requests
const routeCache = new Map();

// Generate realistic street pathway along Delhi arterial corridors as immediate zero-latency route
function generateArterialPath(start, end) {
  const [lat1, lng1] = start;
  const [lat2, lng2] = end;

  // Major Delhi Ring Road & Radial Corridors
  // Central ring hub: ~28.5800, 77.2200
  // When travelling between two points, city vehicles take primary avenues with street turns
  const midLat = (lat1 + lat2) / 2;
  const midLng = (lng1 + lng2) / 2;

  // Offset waypoint towards the nearest arterial corridor
  const arterialLat = midLat + (midLat > 28.58 ? 0.004 : -0.004);
  const arterialLng = midLng + (midLng > 77.22 ? 0.005 : -0.005);

  return [
    [lat1, lng1],
    [lat1 * 0.7 + arterialLat * 0.3, lng1 * 0.8 + arterialLng * 0.2],
    [arterialLat, arterialLng],
    [lat2 * 0.7 + arterialLat * 0.3, lng2 * 0.8 + arterialLng * 0.2],
    [lat2, lng2],
  ];
}

export default function CitySectorMap({
  hospitals = [],
  ambulances = [],
  calls = [],
  selectedCallId = null,
  onSelectCall = () => {},
  onMapClickCoordinates = null,
  isPinPlacing = false,
}) {
  const mapContainerRef = useRef(null);
  const mapInstanceRef = useRef(null);
  const layersGroupRef = useRef(null);
  const [viewMode, setViewMode] = useState('leaflet'); // 'leaflet' | 'svg'
  const [activeLegend, setActiveLegend] = useState(true);

  // Initialize Leaflet Map
  useEffect(() => {
    if (viewMode !== 'leaflet' || !mapContainerRef.current) return;

    if (!mapInstanceRef.current) {
      const map = L.map(mapContainerRef.current, {
        center: [28.5850, 77.2180],
        zoom: 12,
        minZoom: 10,
        maxZoom: 18,
        zoomControl: true,
        attributionControl: false,
      });

      // CartoDB Voyager Tiles (clean, crisp, clinical GIS styling)
      L.tileLayer('https://{s}.basemaps.cartocdn.com/rastertiles/voyager/{z}/{x}/{y}{r}.png', {
        maxZoom: 19,
        subdomains: 'abcd',
      }).addTo(map);

      // Delhi 20km Metropolitan Area Boundary
      const bounds = [
        [LAT_MIN, LNG_MIN],
        [LAT_MAX, LNG_MAX],
      ];
      L.rectangle(bounds, {
        color: '#3B82F6',
        weight: 1.5,
        dashArray: '5, 5',
        fill: false,
        opacity: 0.6,
      }).addTo(map);

      const group = L.layerGroup().addTo(map);
      layersGroupRef.current = group;
      mapInstanceRef.current = map;
    }

    return () => {
      // Map instance preserved across renders for smooth tile caching
    };
  }, [viewMode]);

  // Click handler for Pin Placement
  useEffect(() => {
    const map = mapInstanceRef.current;
    if (!map) return;

    const handleMapClick = (e) => {
      if (!onMapClickCoordinates) return;
      const { lat, lng } = e.latlng;
      const { x_km, y_km } = latLngToKm(lat, lng);
      onMapClickCoordinates({ x_km, y_km, lat, lng });
    };

    map.on('click', handleMapClick);
    return () => {
      map.off('click', handleMapClick);
    };
  }, [onMapClickCoordinates, isPinPlacing]);

  // Render Entities & Road Pathways
  useEffect(() => {
    if (viewMode !== 'leaflet' || !mapInstanceRef.current || !layersGroupRef.current) return;
    const group = layersGroupRef.current;
    group.clearLayers();

    // 1. Render Dispatched Pathways (Ambulance -> Patient -> Hospital)
    calls.forEach((call) => {
      const p3 = call.phase3_result;
      if (!p3) return;

      const patLatLng = (call.lat && call.lng) ? [call.lat, call.lng] : kmToLatLng(call.x_km, call.y_km);
      const amb = ambulances.find((a) => a.id === p3.ambulance_id);
      const hosp = hospitals.find((h) => h.id === p3.hospital_id);
      const isSelected = call.call_id === selectedCallId;
      const ktasColor = KTAS_COLORS[p3.ktas_final] || '#EA580C';

      // Leg 1: Ambulance -> Patient (Blue emergency response line)
      if (amb) {
        const ambLatLng = (amb.lat && amb.lng) ? [amb.lat, amb.lng] : kmToLatLng(amb.x_km, amb.y_km);
        const polylinePoints = generateArterialPath(ambLatLng, patLatLng);

        const ambRouteLine = L.polyline(polylinePoints, {
          color: '#2563EB',
          weight: isSelected ? 4.5 : 2.8,
          dashArray: '6, 6',
          opacity: isSelected ? 0.95 : 0.75,
        });

        ambRouteLine.bindPopup(`
          <div style="font-family: sans-serif; font-size: 11px;">
            <strong style="color: #1D4ED8;">Leg 1: Ambulance Dispatch Route</strong><br/>
            <strong>${amb.id}</strong> &rarr; Patient <strong>#${call.call_id.slice(0, 7)}</strong><br/>
            Estimated Reach Time: <strong>${p3.t_pickup} min</strong>
          </div>
        `);
        group.addLayer(ambRouteLine);

        // Async OSRM enhancement if online
        const cacheKey = `amb-${amb.id}-${call.call_id}`;
        if (routeCache.has(cacheKey)) {
          ambRouteLine.setLatLngs(routeCache.get(cacheKey));
        } else {
          fetch(`https://router.project-osrm.org/route/v1/driving/${ambLatLng[1]},${ambLatLng[0]};${patLatLng[1]},${patLatLng[0]}?overview=full&geometries=geojson`)
            .then((res) => res.json())
            .then((data) => {
              if (data?.routes?.[0]?.geometry?.coordinates) {
                const pts = data.routes[0].geometry.coordinates.map((c) => [c[1], c[0]]);
                routeCache.set(cacheKey, pts);
                ambRouteLine.setLatLngs(pts);
              }
            })
            .catch(() => {});
        }
      }

      // Leg 2: Patient -> Hospital (KTAS-colored transit corridor)
      if (hosp) {
        const hospLatLng = (hosp.lat && hosp.lng) ? [hosp.lat, hosp.lng] : kmToLatLng(hosp.x_km, hosp.y_km);
        const polylinePoints = generateArterialPath(patLatLng, hospLatLng);

        // Highlight glow for selected call
        if (isSelected) {
          const glowLine = L.polyline(polylinePoints, {
            color: ktasColor,
            weight: 10,
            opacity: 0.35,
          });
          group.addLayer(glowLine);
        }

        const hospRouteLine = L.polyline(polylinePoints, {
          color: ktasColor,
          weight: isSelected ? 5.0 : 3.5,
          opacity: isSelected ? 1.0 : 0.85,
        });

        hospRouteLine.bindPopup(`
          <div style="font-family: sans-serif; font-size: 11px;">
            <strong style="color: ${ktasColor};">Leg 2: Emergency Hospital Transit</strong><br/>
            Patient <strong>#${call.call_id.slice(0, 7)}</strong> &rarr; <strong>${hosp.name}</strong><br/>
            Transit Time: <strong>${p3.t_hospital} min</strong> | Total: <strong>${p3.t_total} min</strong><br/>
            Specialty Status: <strong>${p3.specialty_match ? '✓ Matched' : '⚠ Mismatched'}</strong>
          </div>
        `);
        group.addLayer(hospRouteLine);

        // Async OSRM enhancement if online
        const cacheKey = `hosp-${call.call_id}-${hosp.id}`;
        if (routeCache.has(cacheKey)) {
          hospRouteLine.setLatLngs(routeCache.get(cacheKey));
        } else {
          fetch(`https://router.project-osrm.org/route/v1/driving/${patLatLng[1]},${patLatLng[0]};${hospLatLng[1]},${hospLatLng[0]}?overview=full&geometries=geojson`)
            .then((res) => res.json())
            .then((data) => {
              if (data?.routes?.[0]?.geometry?.coordinates) {
                const pts = data.routes[0].geometry.coordinates.map((c) => [c[1], c[0]]);
                routeCache.set(cacheKey, pts);
                hospRouteLine.setLatLngs(pts);
              }
            })
            .catch(() => {});
        }
      }
    });

    // 2. Render 6 Hospitals
    hospitals.forEach((hosp) => {
      const latLng = (hosp.lat && hosp.lng) ? [hosp.lat, hosp.lng] : kmToLatLng(hosp.x_km, hosp.y_km);
      const openBeds = hosp.open_beds ?? (hosp.total_beds - hosp.occupied_baseline);
      const assigned = hosp.new_ga_assigned || 0;
      const netBeds = Math.max(0, openBeds - assigned);

      const iconHtml = `
        <div style="transform: translate(-50%, -50%); position: relative; text-align: center; cursor: pointer;">
          <div style="
            background: #1E3A8A;
            border: 2px solid #FFFFFF;
            border-radius: 8px;
            width: 38px;
            height: 38px;
            display: flex;
            align-items: center;
            justify-content: center;
            box-shadow: 0 4px 10px rgba(0,0,0,0.3);
            margin: 0 auto;
          ">
            <svg width="20" height="20" viewBox="0 0 24 24" fill="white">
              <path d="M19 10.5h-5.5V5h-3v5.5H5v3h5.5V19h3v-5.5H19v-3z"/>
            </svg>
          </div>
          <div style="
            position: absolute;
            top: 32px;
            left: 50%;
            transform: translateX(-50%);
            white-space: nowrap;
            background: #FFFFFF;
            border: 1px solid #CBD5E1;
            border-radius: 9999px;
            padding: 1px 6px;
            font-size: 9px;
            font-weight: 800;
            color: ${netBeds === 0 ? '#DC2626' : '#1E3A8A'};
            box-shadow: 0 1px 3px rgba(0,0,0,0.2);
          ">
            Beds: ${netBeds}/${hosp.total_beds}
          </div>
          <div style="
            position: absolute;
            top: -16px;
            left: 50%;
            transform: translateX(-50%);
            white-space: nowrap;
            font-size: 10px;
            font-weight: 800;
            color: #0F172A;
            background: rgba(255,255,255,0.9);
            padding: 0 4px;
            border-radius: 4px;
            text-shadow: 0 1px 2px #fff;
          ">
            ${hosp.name.split(' ')[0]}
          </div>
        </div>
      `;

      const marker = L.marker(latLng, {
        icon: L.divIcon({
          html: iconHtml,
          className: 'custom-hosp-marker',
          iconSize: [40, 40],
        }),
      });

      marker.bindPopup(`
        <div style="font-family: sans-serif; font-size: 11px; line-height: 1.4;">
          <strong style="color: #1E3A8A; font-size: 13px;">${hosp.name}</strong><br/>
          <span style="color: #64748B;">Landmark: ${hosp.landmark || 'Delhi Sector'}</span><br/>
          <hr style="margin: 4px 0; border: none; border-top: 1px solid #E2E8F0;"/>
          <strong>Available Beds:</strong> ${netBeds} / ${hosp.total_beds} (${assigned} assigned by GA)<br/>
          <strong>Specialties:</strong> ${hosp.specialties?.join(', ') || 'General ER'}<br/>
          <span style="color: #94A3B8; font-size: 10px;">Coordinates: ${latLng[0]}, ${latLng[1]}</span>
        </div>
      `);
      group.addLayer(marker);
    });

    // 3. Render 18 Ambulances
    ambulances.forEach((amb) => {
      const latLng = (amb.lat && amb.lng) ? [amb.lat, amb.lng] : kmToLatLng(amb.x_km, amb.y_km);
      const isDispatched = amb.status === 'DISPATCHED';

      const iconHtml = `
        <div style="transform: translate(-50%, -50%); text-align: center; cursor: pointer;">
          <div style="
            background: ${isDispatched ? '#1D4ED8' : '#475569'};
            border: 1.5px solid #FFFFFF;
            border-radius: 9999px;
            width: ${isDispatched ? '18px' : '15px'};
            height: ${isDispatched ? '18px' : '15px'};
            box-shadow: 0 2px 5px rgba(0,0,0,0.25);
            margin: 0 auto;
            display: flex;
            align-items: center;
            justify-content: center;
          ">
            <span style="display: block; width: 5px; height: 5px; border-radius: 9999px; background: ${isDispatched ? '#FDE047' : '#94A3B8'};"></span>
          </div>
          <span style="
            font-size: 8px;
            font-weight: 700;
            color: #1E293B;
            background: rgba(255,255,255,0.85);
            padding: 0 3px;
            border-radius: 3px;
            white-space: nowrap;
          ">
            ${amb.id}
          </span>
        </div>
      `;

      const marker = L.marker(latLng, {
        icon: L.divIcon({
          html: iconHtml,
          className: 'custom-amb-marker',
          iconSize: [24, 24],
        }),
      });

      marker.bindPopup(`
        <div style="font-family: sans-serif; font-size: 11px;">
          <strong style="color: #1D4ED8;">Ambulance Unit: ${amb.id}</strong><br/>
          Status: <strong style="color: ${isDispatched ? '#1D4ED8' : '#16A34A'};">${amb.status}</strong><br/>
          Position: (${amb.x_km} km, ${amb.y_km} km)<br/>
          ${amb.patient_id ? `Assigned to Patient: <strong>#${amb.patient_id.slice(0, 7)}</strong>` : 'Standby at Sector Depot'}
        </div>
      `);
      group.addLayer(marker);
    });

    // 4. Render Patient Calls
    calls.forEach((call) => {
      const latLng = (call.lat && call.lng) ? [call.lat, call.lng] : kmToLatLng(call.x_km, call.y_km);
      const isSelected = call.call_id === selectedCallId;
      const ktas = call.phase2_result?.ktas_final;
      const color = ktas ? (KTAS_COLORS[ktas] || '#64748B') : '#64748B';

      const iconHtml = `
        <div style="transform: translate(-50%, -50%); position: relative; text-align: center; cursor: pointer;">
          ${(isSelected || ktas === 1) ? `
            <div style="
              position: absolute;
              top: -6px; left: -6px;
              width: 32px; height: 32px;
              border-radius: 9999px;
              border: 2px solid ${color};
              animation: ping 1.5s cubic-bezier(0, 0, 0.2, 1) infinite;
              opacity: 0.6;
            "></div>
          ` : ''}
          <div style="
            background: ${color};
            border: 2px solid #FFFFFF;
            border-radius: 9999px;
            width: ${isSelected ? '24px' : '20px'};
            height: ${isSelected ? '24px' : '20px'};
            color: #FFFFFF;
            font-size: ${isSelected ? '10px' : '9px'};
            font-weight: 800;
            display: flex;
            align-items: center;
            justify-content: center;
            box-shadow: 0 3px 8px rgba(0,0,0,0.35);
            margin: 0 auto;
          ">
            ${ktas ? `T${ktas}` : '?'}
          </div>
          <span style="
            font-size: 8px;
            font-weight: 800;
            color: #0F172A;
            background: rgba(255,255,255,0.9);
            padding: 0 3px;
            border-radius: 3px;
            white-space: nowrap;
          ">
            #${call.call_id.slice(0, 6)}
          </span>
        </div>
      `;

      const marker = L.marker(latLng, {
        icon: L.divIcon({
          html: iconHtml,
          className: 'custom-call-marker',
          iconSize: [26, 26],
        }),
      });

      marker.on('click', () => {
        onSelectCall(call.call_id);
      });

      marker.bindPopup(`
        <div style="font-family: sans-serif; font-size: 11px; line-height: 1.4;">
          <strong style="color: ${color}; font-size: 12px;">911 Call #${call.call_id}</strong><br/>
          <span style="color: #64748B;">${call.location_name || 'Delhi Emergency Location'}</span><br/>
          <hr style="margin: 4px 0; border: none; border-top: 1px solid #E2E8F0;"/>
          <strong>Age:</strong> ${call.age_years} yrs | <strong>Complaint:</strong> ${call.chief_complaint_tag || 'General'}<br/>
          ${call.phase1_result ? `<strong>Fuzzy Urgency U_base:</strong> ${call.phase1_result.u_base} / 100<br/>` : ''}
          ${call.phase2_result ? `<strong>Rough Set Triage:</strong> KTAS ${call.phase2_result.ktas_final} (${call.phase2_result.region_type})<br/>` : ''}
          ${call.phase3_result ? `
            <div style="margin-top: 4px; padding: 4px; background: #F8FAFC; border-radius: 4px; border: 1px solid #E2E8F0;">
              <strong>GA Dispatch:</strong> ${call.phase3_result.ambulance_id} &rarr; ${call.phase3_result.hospital_name}<br/>
              <strong>Total Time:</strong> ${call.phase3_result.t_total} min
            </div>
          ` : ''}
        </div>
      `);
      group.addLayer(marker);
    });

  }, [calls, hospitals, ambulances, selectedCallId, viewMode, onSelectCall]);

  return (
    <div className="relative bg-slate-50 border border-slate-200 rounded-xl overflow-hidden shadow-sm flex flex-col">
      {/* Top Map Toolbar */}
      <div className="flex items-center justify-between px-4 py-2.5 bg-white border-b border-slate-200 text-xs">
        <div className="flex items-center gap-3">
          <span className="font-bold text-slate-800 flex items-center gap-1.5">
            <Navigation className="w-4 h-4 text-blue-600" />
            National Capital Territory Metropolitan Map
          </span>
          <span className="text-slate-400">|</span>
          <span className="text-slate-500 font-mono text-[11px]">
            Real GIS Delhi Road Grid (28.51°N–28.67°N, 77.13°E–77.31°E)
          </span>
        </div>

        {/* View mode toggle: Real Leaflet vs Mathematical SVG */}
        <div className="flex items-center gap-2">
          <div className="flex items-center bg-slate-100 p-0.5 rounded-lg border border-slate-200 text-[11px]">
            <button
              onClick={() => setViewMode('leaflet')}
              className={`px-2.5 py-1 rounded font-semibold transition ${
                viewMode === 'leaflet'
                  ? 'bg-white text-blue-900 shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Real Map (Leaflet)
            </button>
            <button
              onClick={() => setViewMode('svg')}
              className={`px-2.5 py-1 rounded font-semibold transition ${
                viewMode === 'svg'
                  ? 'bg-white text-blue-900 shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Grid Schematic (SVG)
            </button>
          </div>
        </div>
      </div>

      {/* Main Map Body */}
      {viewMode === 'leaflet' ? (
        <div className="relative w-full h-[540px] bg-slate-100">
          <div
            ref={mapContainerRef}
            className={`w-full h-full ${isPinPlacing ? 'cursor-crosshair' : ''}`}
            style={{ minHeight: '540px' }}
          />

          {/* Floating Live Legend */}
          {activeLegend && (
            <div className="absolute bottom-4 left-4 z-[1000] bg-white/95 backdrop-blur-sm border border-slate-200 p-3 rounded-lg shadow-md text-xs space-y-1.5 max-w-[260px]">
              <div className="flex justify-between items-center font-bold text-slate-800 border-b border-slate-100 pb-1">
                <span>Map Symbology</span>
                <button
                  onClick={() => setActiveLegend(false)}
                  className="text-slate-400 hover:text-slate-600 text-[10px]"
                >
                  ✕
                </button>
              </div>
              <div className="grid grid-cols-2 gap-x-2 gap-y-1 text-[11px]">
                <div className="flex items-center gap-1.5">
                  <span className="w-3 h-3 rounded-full bg-red-600"></span>
                  <span>KTAS 1 Resus</span>
                </div>
                <div className="flex items-center gap-1.5">
                  <span className="w-3 h-3 rounded-full bg-orange-600"></span>
                  <span>KTAS 2 Emergent</span>
                </div>
                <div className="flex items-center gap-1.5">
                  <span className="w-3 h-3 rounded-full bg-amber-500"></span>
                  <span>KTAS 3 Urgent</span>
                </div>
                <div className="flex items-center gap-1.5">
                  <span className="w-3 h-3 rounded-full bg-blue-600"></span>
                  <span>KTAS 4/5 Non-Urg</span>
                </div>
                <div className="flex items-center gap-1.5">
                  <span className="w-3 h-3 bg-blue-900 rounded-sm"></span>
                  <span>Hospital Shield</span>
                </div>
                <div className="flex items-center gap-1.5">
                  <span className="w-2.5 h-2.5 rounded-full bg-slate-700"></span>
                  <span>Ambulance Unit</span>
                </div>
              </div>
              <div className="pt-1.5 border-t border-slate-100 text-[10px] text-slate-500">
                <span className="text-blue-600 font-semibold">Dashed Blue:</span> Amb &rarr; Patient Pickup<br/>
                <span className="text-orange-600 font-semibold">Solid Colored:</span> Patient &rarr; Hospital Transit
              </div>
            </div>
          )}

          {!activeLegend && (
            <button
              onClick={() => setActiveLegend(true)}
              className="absolute bottom-4 left-4 z-[1000] bg-white/90 border border-slate-200 px-2 py-1 rounded shadow text-xs font-semibold text-slate-700 hover:bg-white"
            >
              Show Legend
            </button>
          )}

          {/* Pin Placement Indicator Banner */}
          {isPinPlacing && (
            <div className="absolute top-4 left-1/2 -translate-x-1/2 z-[1000] bg-blue-900 text-white px-4 py-2 rounded-full shadow-lg text-xs font-semibold flex items-center gap-2 animate-bounce">
              <MapPin className="w-3.5 h-3.5 text-amber-300" />
              Click anywhere on Delhi streets to drop caller location pin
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

      {/* Helper Footer */}
      <div className="px-4 py-2 bg-slate-50 border-t border-slate-200 text-[11px] text-slate-500 flex justify-between items-center">
        <span>Click on any patient pin to inspect their full Soft Computing mathematical proof</span>
        <span className="font-mono text-slate-400">Leaflet GIS v1.9.4 | OpenStreetMap Arterial Network</span>
      </div>
    </div>
  );
}

