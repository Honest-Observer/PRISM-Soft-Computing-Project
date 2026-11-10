/**
 * api.js — API client for PRISM-SC backend
 * Works seamlessly locally (relative '/api') and in cloud deployment
 * (Vercel -> Render) via VITE_API_URL environment variable.
 */

const rawUrl = import.meta.env.VITE_API_URL || '';
const API_BASE = rawUrl
  ? rawUrl.replace(/\/$/, '') + (rawUrl.replace(/\/$/, '').endsWith('/api') ? '' : '/api')
  : '/api';

export async function fetchSystemStatus() {
  const res = await fetch(`${API_BASE}/system-status`);
  if (!res.ok) throw new Error(`Failed to fetch system status: ${res.statusText}`);
  return res.json();
}

export async function stageCall(callData) {
  const res = await fetch(`${API_BASE}/calls/stage`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(callData),
  });
  if (!res.ok) throw new Error(`Failed to stage call: ${res.statusText}`);
  return res.json();
}

export async function stagePresetScenario(scenario) {
  const res = await fetch(`${API_BASE}/calls/preset`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ scenario }),
  });
  if (!res.ok) throw new Error(`Failed to load preset: ${res.statusText}`);
  return res.json();
}

export async function removeCall(callId) {
  const res = await fetch(`${API_BASE}/calls/${callId}`, {
    method: 'DELETE',
  });
  if (!res.ok) throw new Error(`Failed to delete call: ${res.statusText}`);
  return res.json();
}

export async function resetBoard() {
  const res = await fetch(`${API_BASE}/calls/reset`, {
    method: 'POST',
  });
  if (!res.ok) throw new Error(`Failed to reset board: ${res.statusText}`);
  return res.json();
}

export async function runPhase1() {
  const res = await fetch(`${API_BASE}/pipeline/run-phase1`, {
    method: 'POST',
  });
  if (!res.ok) throw new Error(`Phase 1 execution failed: ${res.statusText}`);
  return res.json();
}

export async function runPhase2() {
  const res = await fetch(`${API_BASE}/pipeline/run-phase2`, {
    method: 'POST',
  });
  if (!res.ok) throw new Error(`Phase 2 execution failed: ${res.statusText}`);
  return res.json();
}

export async function runPhase3(params = {}) {
  const res = await fetch(`${API_BASE}/pipeline/run-phase3`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(params),
  });
  if (!res.ok) {
    const errData = await res.json().catch(() => ({}));
    throw new Error(errData.detail || `Phase 3 execution failed: ${res.statusText}`);
  }
  return res.json();
}

export async function executeAllPipeline(params = {}) {
  const res = await fetch(`${API_BASE}/pipeline/execute-all`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(params),
  });
  if (!res.ok) {
    const errData = await res.json().catch(() => ({}));
    throw new Error(errData.detail || `Pipeline execution failed: ${res.statusText}`);
  }
  return res.json();
}

export async function fetchVivaBenchmarks() {
  const res = await fetch(`${API_BASE}/benchmarks/viva-suite`);
  if (!res.ok) throw new Error(`Failed to fetch benchmarks: ${res.statusText}`);
  return res.json();
}

