"""
main.py — PRISM-SC FastAPI backend
Pure REST API service for soft computing triage, rough sets, and GA dispatch.
API checkpoint at '/' and '/health'. No static frontend rendering.
"""
import uuid
import os
from pathlib import Path
from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware

from schemas import BystanderCallInput, PresetScenarioRequest, PipelineRunRequest
from data_loader import load_ktas_dataset
from city_simulation import get_initial_city_state, build_scenario_calls
from phase1_mamdani_fis import run_mamdani_fis
from phase2_rough_set_engine import RoughSetEngine
from phase3_ga_dispatcher import run_ga_dispatcher
from benchmark_engine import run_nn_comparison, run_nurse_comparison

# ─── App initialization ────────────────────────────────────────────────────────

app = FastAPI(title="PRISM-SC API", version="1.0.0")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_methods=["*"],
    allow_headers=["*"],
)

# ─── Global state loaded at startup ───────────────────────────────────────────

print("[PRISM-SC] Loading KTAS dataset...")
df_granules, DATASET_SOURCE = load_ktas_dataset()
print(f"[PRISM-SC] Dataset loaded: {DATASET_SOURCE} ({len(df_granules)} records)")

print("[PRISM-SC] Building Rough Set engine (computing equivalence granules)...")
rough_engine = RoughSetEngine(df_granules)
rs_metrics = rough_engine.compute_global_metrics()
print(f"[PRISM-SC] Rough Set ready: γ(D)={rs_metrics['dependency_degree']}, "
      f"{rs_metrics['n_granules']} granules")

# City state: deep-copied on each reset
_hospitals_template, _ambulances_template = get_initial_city_state()

# Mutable city state
staged_calls: list = []
current_hospitals: list = []
current_ambulances: list = []
_traffic_multiplier: float = 1.0
_benchmark_cache: dict = {}


def _reset_city():
    global staged_calls, current_hospitals, current_ambulances
    staged_calls = []
    current_hospitals = [dict(h) for h in _hospitals_template]
    current_ambulances = [dict(a) for a in _ambulances_template]


_reset_city()


# ─── Helper ────────────────────────────────────────────────────────────────────

def _get_call(call_id: str):
    for c in staged_calls:
        if c["call_id"] == call_id:
            return c
    return None


def _get_triaged_patients():
    """Returns all calls that have completed Phase 2 (have KTAS)."""
    return [c for c in staged_calls if c.get("phase2_result")]


def _build_patient_for_ga(call: dict) -> dict:
    p2 = call["phase2_result"]
    p1 = call["phase1_result"]
    return {
        "call_id": call["call_id"],
        "x_km": call["x_km"],
        "y_km": call["y_km"],
        "ktas_final": p2["ktas_final"],
        "composite_weight": p2["composite_weight"],
        "required_specialty": p1["required_specialty"],
    }


# ─── Endpoints ────────────────────────────────────────────────────────────────

@app.get("/api/system-status")
def system_status():
    return {
        "dataset_source": DATASET_SOURCE,
        "dataset_records": len(df_granules),
        "rough_set_metrics": rs_metrics,
        "hospitals": current_hospitals,
        "ambulances": current_ambulances,
        "staged_calls": staged_calls,
        "traffic_multiplier": _traffic_multiplier,
    }


@app.post("/api/calls/stage")
def stage_call(body: BystanderCallInput):
    call_id = body.call_id or f"C-{uuid.uuid4().hex[:6].upper()}"
    new_call = {
        "call_id": call_id,
        "x_km": body.x_km,
        "y_km": body.y_km,
        "age_years": body.age_years,
        "breathing_score": body.breathing_score,
        "consciousness_score": body.consciousness_score,
        "trauma_score": body.trauma_score,
        "chief_complaint_tag": body.chief_complaint_tag,
        "status": "STAGED",
        "phase1_result": None,
        "phase2_result": None,
        "phase3_result": None,
    }
    staged_calls.append(new_call)
    return {"success": True, "call": new_call}


@app.post("/api/calls/preset")
def stage_preset(body: PresetScenarioRequest):
    if body.scenario == "clear":
        _reset_city()
        return {"success": True, "staged_count": 0}
    calls = build_scenario_calls(body.scenario)
    if not calls:
        raise HTTPException(400, f"Unknown scenario: {body.scenario}")
    # Only add calls to current list (don't wipe existing)
    staged_calls.extend(calls)
    return {"success": True, "staged_count": len(calls), "calls": calls}


@app.delete("/api/calls/{call_id}")
def remove_call(call_id: str):
    global staged_calls
    before = len(staged_calls)
    staged_calls = [c for c in staged_calls if c["call_id"] != call_id]
    if len(staged_calls) == before:
        raise HTTPException(404, "Call not found")
    return {"success": True}


@app.post("/api/calls/reset")
def reset_board():
    _reset_city()
    global _benchmark_cache
    _benchmark_cache = {}
    return {"success": True}


@app.post("/api/pipeline/run-phase1")
def run_phase1():
    """Execute Phase 1 (Mamdani FIS) on all STAGED calls."""
    updated = []
    for call in staged_calls:
        if call["status"] == "STAGED":
            result = run_mamdani_fis(
                x_resp=call["breathing_score"],
                x_mental=call["consciousness_score"],
                x_trauma=call["trauma_score"],
                x_age=call["age_years"],
                chief_tag=call["chief_complaint_tag"],
            )
            call["phase1_result"] = result
            call["status"] = "PHASE1_FUZZIFIED"
            updated.append(call["call_id"])
    return {"success": True, "updated_calls": updated,
            "calls": staged_calls}


@app.post("/api/pipeline/run-phase2")
def run_phase2():
    """Execute Phase 2 (Rough Set) on all PHASE1_FUZZIFIED calls."""
    from data_loader import (AGE_GRANULES, MENTAL_GRANULES,
                              TRAUMA_GRANULES, RESP_GRANULES)

    def _map_age(age):
        if age < 16:   return "PEDIATRIC"
        if age <= 64:  return "ADULT"
        return "ELDERLY"

    def _map_resp(x):
        if x <= 3.5:   return "NORMAL_BREATHING"
        if x <= 7.0:   return "LABORED_FAST"
        return "GASPING_CRITICAL"

    def _map_mental(x):
        if x <= 3.5:   return "ALERT"
        if x <= 7.0:   return "VERBAL_DROWSY"
        return "PAIN_UNRESPONSIVE"

    def _map_trauma(x):
        if x <= 3.5:   return "NONE_MINOR"
        if x <= 7.0:   return "MODERATE_INJURY"
        return "SEVERE_TRAUMA_HEMORRHAGE"

    updated = []
    for call in staged_calls:
        if call["status"] == "PHASE1_FUZZIFIED":
            u_base = call["phase1_result"]["u_base"]
            age_g    = _map_age(call["age_years"])
            mental_g = _map_mental(call["consciousness_score"])
            trauma_g = _map_trauma(call["trauma_score"])
            resp_g   = _map_resp(call["breathing_score"])

            result = rough_engine.classify(age_g, mental_g, trauma_g, resp_g, u_base)
            call["phase2_result"] = result
            call["status"] = "PHASE2_TRIAGED"
            updated.append(call["call_id"])
    return {"success": True, "updated_calls": updated,
            "calls": staged_calls}


@app.post("/api/pipeline/run-phase3")
def run_phase3(body: PipelineRunRequest = PipelineRunRequest()):
    """Execute Phase 3 (Genetic Algorithm) on all PHASE2_TRIAGED calls."""
    global _traffic_multiplier
    _traffic_multiplier = body.traffic_multiplier

    triaged = _get_triaged_patients()
    if not triaged:
        raise HTTPException(400, "No triaged calls available. Run Phase 1 & 2 first.")

    patients = [_build_patient_for_ga(c) for c in triaged]
    result = run_ga_dispatcher(
        patients=patients,
        ambulances=current_ambulances,
        hospitals=current_hospitals,
        traffic_mult=body.traffic_multiplier,
        pop_size=body.pop_size,
        generations=body.generations,
        crossover_rate=body.crossover_rate,
        mutation_rate=body.mutation_rate,
    )

    # Update hospital open_beds and ambulance statuses
    for h in current_hospitals:
        assigned = result["hospital_loads"].get(h["id"], 0)
        h["new_ga_assigned"] = assigned

    for asgn in result["assignments"]:
        for a in current_ambulances:
            if a["id"] == asgn["ambulance_id"]:
                a["status"] = "DISPATCHED"
                a["patient_id"] = asgn["patient_id"]
                a["hospital_id"] = asgn["hospital_id"]

    # Attach assignment to each call
    for asgn in result["assignments"]:
        call = _get_call(asgn["patient_id"])
        if call:
            call["phase3_result"] = asgn
            call["status"] = "PHASE3_DISPATCHED"

    return {"success": True, "ga_result": result,
            "hospitals": current_hospitals,
            "ambulances": current_ambulances,
            "calls": staged_calls}


@app.post("/api/pipeline/execute-all")
def execute_all(body: PipelineRunRequest = PipelineRunRequest()):
    """Convenience: runs Phase 1 → Phase 2 → Phase 3 in sequence."""
    run_phase1()
    run_phase2()
    return run_phase3(body)


@app.get("/api/benchmarks/viva-suite")
def viva_benchmarks():
    """Runs (and caches) all three Tab 3 experiments."""
    global _benchmark_cache
    if _benchmark_cache:
        return _benchmark_cache

    nn_result = run_nn_comparison(df_granules, rough_engine)
    nurse_result = run_nurse_comparison(df_granules, rough_engine)

    # GA vs Greedy: use latest Phase 3 results if available, else run on demo cohort
    triaged = _get_triaged_patients()
    if triaged:
        patients = [_build_patient_for_ga(c) for c in triaged]
        ga_res = run_ga_dispatcher(patients, current_ambulances,
                                   [dict(h) for h in _hospitals_template])
        ga_vs_greedy = {
            "ga": ga_res["penalty_detail"],
            "greedy": ga_res["greedy_comparison"],
            "patients_count": len(patients),
        }
    else:
        ga_vs_greedy = {"message": "Stage and execute calls to populate GA vs. Greedy comparison."}

    _benchmark_cache = {
        "nn_comparison": nn_result,
        "nurse_comparison": nurse_result,
        "ga_vs_greedy": ga_vs_greedy,
    }
    return _benchmark_cache


# ─── API Checkpoint & Health Endpoints (Pure API Mode) ─────────────────────────

@app.get("/")
@app.get("/api")
def api_root():
    """API health and discovery checkpoint. Pure API mode (no HTML frontend)."""
    return {
        "status": "online",
        "service": "PRISM-SC Backend Soft Computing Engine",
        "version": "1.0.0",
        "mode": "api_only",
        "dataset_source": DATASET_SOURCE,
        "dataset_records": len(df_granules),
        "docs_url": "/docs",
        "endpoints": {
            "system_status": "GET /api/system-status",
            "stage_call": "POST /api/calls/stage",
            "preset_scenario": "POST /api/calls/preset",
            "delete_call": "DELETE /api/calls/{call_id}",
            "reset_board": "POST /api/calls/reset",
            "run_phase1": "POST /api/pipeline/run-phase1",
            "run_phase2": "POST /api/pipeline/run-phase2",
            "run_phase3": "POST /api/pipeline/run-phase3",
            "execute_all": "POST /api/pipeline/execute-all",
            "viva_benchmarks": "GET /api/benchmarks/viva-suite",
        },
    }


@app.get("/health")
def health_check():
    """Lightweight uptime checkpoint."""
    return {
        "status": "healthy",
        "service": "PRISM-SC API",
        "records": len(df_granules),
    }


if __name__ == "__main__":
    import uvicorn
    port = int(os.environ.get("PORT", 8000))
    uvicorn.run("main:app", host="0.0.0.0", port=port)

