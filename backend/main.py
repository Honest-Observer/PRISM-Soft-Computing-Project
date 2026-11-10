"""
main.py — PRISM-SC FastAPI backend
Pure REST API service for soft computing triage, rough sets, and GA dispatch.
API checkpoint at '/' and '/health'. No static frontend rendering.
"""
import uuid
import os
import json
from pathlib import Path
import numpy as np
from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from starlette.responses import JSONResponse

from schemas import BystanderCallInput, PresetScenarioRequest, PipelineRunRequest
from data_loader import load_ktas_dataset
from city_simulation import get_initial_city_state, build_scenario_calls, km_to_lat_lng
from phase1_mamdani_fis import run_mamdani_fis
from phase2_rough_set_engine import RoughSetEngine
from phase3_ga_dispatcher import run_ga_dispatcher
from benchmark_engine import run_nn_comparison, run_nurse_comparison


def numpy_default(obj):
    if isinstance(obj, (np.integer, np.int64, np.int32)):
        return int(obj)
    if isinstance(obj, (np.floating, np.float64, np.float32)):
        return float(obj)
    if isinstance(obj, np.ndarray):
        return obj.tolist()
    if isinstance(obj, (np.bool_, bool)):
        return bool(obj)
    raise TypeError(f"Object of type {type(obj)} is not JSON serializable")


class NumpyJSONResponse(JSONResponse):
    def render(self, content: any) -> bytes:
        return json.dumps(
            content,
            ensure_ascii=False,
            allow_nan=False,
            indent=None,
            separators=(",", ":"),
            default=numpy_default,
        ).encode("utf-8")


def to_jsonable(obj):
    if isinstance(obj, (np.integer, np.int64, np.int32)):
        return int(obj)
    if isinstance(obj, (np.floating, np.float64, np.float32)):
        return float(obj)
    if isinstance(obj, (np.bool_,)):
        return bool(obj)
    if isinstance(obj, np.ndarray):
        return [to_jsonable(x) for x in obj]
    if isinstance(obj, dict):
        return {
            (str(k) if not isinstance(k, (int, float, str, bool, type(None))) else k): to_jsonable(v)
            for k, v in obj.items()
        }
    if isinstance(obj, (list, tuple, set)):
        return [to_jsonable(x) for x in obj]
    return obj


# ─── App initialization ────────────────────────────────────────────────────────

app = FastAPI(title="PRISM-SC API", version="1.0.0", default_response_class=NumpyJSONResponse)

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


# ─── Helpers ───────────────────────────────────────────────────────────────────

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
        "call_id": str(call["call_id"]),
        "x_km": float(call["x_km"]),
        "y_km": float(call["y_km"]),
        "ktas_final": int(p2["ktas_final"]),
        "composite_weight": float(p2["composite_weight"]),
        "required_specialty": str(p1["required_specialty"]),
    }


def _recalculate_city_allocations():
    """Recalculates ambulance dispatch statuses and hospital occupied beds from calls."""
    dispatched_amb_ids = {}
    for c in staged_calls:
        p3 = c.get("phase3_result")
        if p3 and c.get("status") == "PHASE3_DISPATCHED":
            dispatched_amb_ids[p3["ambulance_id"]] = {
                "patient_id": c["call_id"],
                "hospital_id": p3["hospital_id"],
            }

    for a in current_ambulances:
        if a["id"] in dispatched_amb_ids:
            a["status"] = "DISPATCHED"
            a["patient_id"] = dispatched_amb_ids[a["id"]]["patient_id"]
            a["hospital_id"] = dispatched_amb_ids[a["id"]]["hospital_id"]
        else:
            a["status"] = "IDLE"
            a.pop("patient_id", None)
            a.pop("hospital_id", None)

    hosp_loads = {h["id"]: 0 for h in current_hospitals}
    for c in staged_calls:
        p3 = c.get("phase3_result")
        if p3 and c.get("status") == "PHASE3_DISPATCHED":
            hid = p3["hospital_id"]
            if hid in hosp_loads:
                hosp_loads[hid] += 1

    for h in current_hospitals:
        h["new_ga_assigned"] = hosp_loads.get(h["id"], 0)


def _compute_phase1_for_call(call: dict):
    result = run_mamdani_fis(
        x_resp=call["breathing_score"],
        x_mental=call["consciousness_score"],
        x_trauma=call["trauma_score"],
        x_age=call["age_years"],
        chief_tag=call["chief_complaint_tag"],
    )
    call["phase1_result"] = result
    call["status"] = "PHASE1_FUZZIFIED"
    return result


def _compute_phase2_for_call(call: dict):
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

    if not call.get("phase1_result"):
        _compute_phase1_for_call(call)

    u_base = call["phase1_result"]["u_base"]
    age_g    = _map_age(call["age_years"])
    mental_g = _map_mental(call["consciousness_score"])
    trauma_g = _map_trauma(call["trauma_score"])
    resp_g   = _map_resp(call["breathing_score"])

    result = rough_engine.classify(age_g, mental_g, trauma_g, resp_g, u_base)
    call["phase2_result"] = result
    call["status"] = "PHASE2_TRIAGED"
    return result


# ─── Endpoints ────────────────────────────────────────────────────────────────

@app.get("/")
def root():
    return {
        "service": "PRISM-SC Backend Soft Computing Engine",
        "status": "online",
        "mode": "api_only",
        "description": "Pre-hospital Soft Computing Emergency Dispatch System",
        "endpoints": [
            "/api/system-status",
            "/api/calls/stage",
            "/api/calls/preset",
            "/api/calls/reset",
            "/api/pipeline/run-phase1",
            "/api/pipeline/run-phase2",
            "/api/pipeline/run-phase3",
            "/api/pipeline/execute-all",
            "/api/benchmarks/viva-suite",
        ],
    }

api_root = root


@app.get("/health")
def health():
    return {"status": "healthy", "records_loaded": len(df_granules)}

health_check = health


@app.get("/api/system-status")
def system_status():
    return to_jsonable({
        "dataset_source": DATASET_SOURCE,
        "dataset_records": int(len(df_granules)),
        "rough_set_metrics": rs_metrics,
        "hospitals": current_hospitals,
        "ambulances": current_ambulances,
        "staged_calls": staged_calls,
        "traffic_multiplier": float(_traffic_multiplier),
    })


@app.post("/api/calls/stage")
def stage_call(body: BystanderCallInput):
    call_id = body.call_id or f"C-{uuid.uuid4().hex[:6].upper()}"
    lat, lng = km_to_lat_lng(body.x_km, body.y_km)
    new_call = {
        "call_id": str(call_id),
        "location_name": f"Delhi Sector ({body.x_km}km, {body.y_km}km)",
        "x_km": float(body.x_km),
        "y_km": float(body.y_km),
        "lat": float(lat),
        "lng": float(lng),
        "age_years": float(body.age_years),
        "breathing_score": float(body.breathing_score),
        "consciousness_score": float(body.consciousness_score),
        "trauma_score": float(body.trauma_score),
        "chief_complaint_tag": str(body.chief_complaint_tag).strip() or "GENERAL_ER",
        "status": "STAGED",
        "phase1_result": None,
        "phase2_result": None,
        "phase3_result": None,
    }
    staged_calls.append(new_call)
    return to_jsonable({"success": True, "call": new_call, "staged_calls": staged_calls})


@app.post("/api/calls/preset")
def stage_preset(body: PresetScenarioRequest):
    _reset_city()
    scenario_clean = str(body.scenario).strip().lower()
    if scenario_clean in ("clear", "none", "empty"):
        return to_jsonable({"success": True, "staged_count": 0, "calls": []})
    calls = build_scenario_calls(scenario_clean)
    if not calls:
        raise HTTPException(
            400,
            f"Unknown scenario: '{body.scenario}'. Available: ['highway_pileup', 'industrial_leak', 'monsoon_surge', 'clear']"
        )
    staged_calls.extend(calls)
    return to_jsonable({"success": True, "staged_count": len(calls), "calls": staged_calls})


@app.delete("/api/calls/{call_id}")
def remove_call(call_id: str):
    global staged_calls
    before = len(staged_calls)
    staged_calls = [c for c in staged_calls if c["call_id"] != call_id]
    if len(staged_calls) == before:
        raise HTTPException(404, "Call not found")
    _recalculate_city_allocations()
    return to_jsonable({
        "success": True,
        "calls": staged_calls,
        "hospitals": current_hospitals,
        "ambulances": current_ambulances,
    })


@app.post("/api/calls/reset")
def reset_board():
    _reset_city()
    global _benchmark_cache
    _benchmark_cache = {}
    return to_jsonable({
        "success": True,
        "calls": staged_calls,
        "hospitals": current_hospitals,
        "ambulances": current_ambulances,
    })


@app.post("/api/pipeline/run-phase1")
def run_phase1():
    """Execute Phase 1 (Mamdani FIS) on all staged calls."""
    try:
        if not staged_calls:
            return to_jsonable({"success": True, "updated_calls": [], "calls": []})

        updated = []
        for call in staged_calls:
            _compute_phase1_for_call(call)
            call["phase2_result"] = None
            call["phase3_result"] = None
            updated.append(call["call_id"])

        _recalculate_city_allocations()
        return to_jsonable({
            "success": True,
            "updated_calls": updated,
            "calls": staged_calls,
            "hospitals": current_hospitals,
            "ambulances": current_ambulances,
        })
    except Exception as e:
        import traceback
        traceback.print_exc()
        raise HTTPException(status_code=500, detail=f"Phase 1 Mamdani FIS error: {str(e)}")


@app.post("/api/pipeline/run-phase2")
def run_phase2():
    """Execute Phase 2 (Rough Set) on all calls."""
    try:
        if not staged_calls:
            return to_jsonable({"success": True, "updated_calls": [], "calls": []})

        updated = []
        for call in staged_calls:
            _compute_phase2_for_call(call)
            call["phase3_result"] = None
            updated.append(call["call_id"])

        _recalculate_city_allocations()
        return to_jsonable({
            "success": True,
            "updated_calls": updated,
            "calls": staged_calls,
            "hospitals": current_hospitals,
            "ambulances": current_ambulances,
        })
    except Exception as e:
        import traceback
        traceback.print_exc()
        raise HTTPException(status_code=500, detail=f"Phase 2 Rough Set error: {str(e)}")


@app.post("/api/pipeline/run-phase3")
def run_phase3(body: PipelineRunRequest = PipelineRunRequest()):
    """Execute Phase 3 (Genetic Algorithm) on all triaged calls."""
    try:
        global _traffic_multiplier
        _traffic_multiplier = float(body.traffic_multiplier)

        if not staged_calls:
            return to_jsonable({
                "success": True,
                "ga_result": None,
                "hospitals": current_hospitals,
                "ambulances": current_ambulances,
                "calls": [],
            })

        # Ensure all calls have Phase 1 and 2 completed
        for call in staged_calls:
            if not call.get("phase2_result"):
                _compute_phase2_for_call(call)

        # Cleanly reset ambulances and hospital new allocations before GA
        for a in current_ambulances:
            a["status"] = "IDLE"
            a.pop("patient_id", None)
            a.pop("hospital_id", None)
        for h in current_hospitals:
            h["new_ga_assigned"] = 0

        triaged = _get_triaged_patients()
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
            h["new_ga_assigned"] = int(assigned)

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

        return to_jsonable({
            "success": True,
            "ga_result": result,
            "hospitals": current_hospitals,
            "ambulances": current_ambulances,
            "calls": staged_calls,
        })
    except Exception as e:
        import traceback
        traceback.print_exc()
        raise HTTPException(status_code=500, detail=f"Phase 3 GA Dispatcher error: {str(e)}")


@app.post("/api/pipeline/execute-all")
def execute_all(body: PipelineRunRequest = PipelineRunRequest()):
    """Convenience: runs Phase 1 → Phase 2 → Phase 3 in sequence."""
    try:
        if not staged_calls:
            return to_jsonable({
                "success": True,
                "ga_result": None,
                "hospitals": current_hospitals,
                "ambulances": current_ambulances,
                "calls": [],
            })
        run_phase1()
        run_phase2()
        return run_phase3(body)
    except Exception as e:
        import traceback
        traceback.print_exc()
        raise HTTPException(status_code=500, detail=f"Pipeline execution error: {str(e)}")


@app.get("/api/benchmarks/viva-suite")
def viva_benchmarks():
    """Runs (and caches) all three Tab 3 experiments."""
    global _benchmark_cache
    if _benchmark_cache:
        return to_jsonable(_benchmark_cache)

    nn_result = run_nn_comparison(df_granules, rough_engine)
    nurse_result = run_nurse_comparison(df_granules, rough_engine)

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
        "dataset_records_evaluated": len(df_granules),
    }
    return to_jsonable(_benchmark_cache)
