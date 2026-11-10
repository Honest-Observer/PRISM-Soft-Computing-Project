"""
city_simulation.py
Defines the fixed city geography: 6 Delhi-archetype hospitals, 18 ambulance stations,
and realistic emergency hotspot cluster presets for the 20km × 20km metropolitan grid.
"""
import numpy as np
import uuid

HOSPITALS = [
    {
        "id": "H1",
        "name": "AIIMS Trauma Center",
        "x_km": 10.0,
        "y_km": 10.5,
        "total_beds": 5,
        "occupied_baseline": 2,
        "specialties": ["TRAUMA_SURGERY", "CARDIAC_RESPIRATORY", "GENERAL_ER"],
    },
    {
        "id": "H2",
        "name": "Safdarjung Cardiac & Burn",
        "x_km": 8.5,
        "y_km": 9.0,
        "total_beds": 4,
        "occupied_baseline": 2,
        "specialties": ["CARDIAC_RESPIRATORY", "TRAUMA_SURGERY", "GENERAL_ER"],
    },
    {
        "id": "H3",
        "name": "Max Super Specialty",
        "x_km": 14.0,
        "y_km": 13.0,
        "total_beds": 4,
        "occupied_baseline": 0,
        "specialties": ["NEURO_STROKE", "CARDIAC_RESPIRATORY", "GENERAL_ER"],
    },
    {
        "id": "H4",
        "name": "LNJP General ER",
        "x_km": 7.0,
        "y_km": 13.5,
        "total_beds": 6,
        "occupied_baseline": 1,
        "specialties": ["GENERAL_ER", "TRAUMA_SURGERY"],
    },
    {
        "id": "H5",
        "name": "Apollo Neuro Institute",
        "x_km": 15.5,
        "y_km": 7.5,
        "total_beds": 3,
        "occupied_baseline": 0,
        "specialties": ["NEURO_STROKE", "GENERAL_ER"],
    },
    {
        "id": "H6",
        "name": "RML Central Hospital",
        "x_km": 11.5,
        "y_km": 6.0,
        "total_beds": 5,
        "occupied_baseline": 1,
        "specialties": ["GENERAL_ER", "CARDIAC_RESPIRATORY", "TRAUMA_SURGERY"],
    },
]

# 18 Ambulance stations spread across the 20km grid
AMBULANCES = [
    {"id": f"AMB-{i+1:02d}", "x_km": x, "y_km": y}
    for i, (x, y) in enumerate([
        (2.0, 3.0), (5.0, 2.5), (9.0, 2.0), (13.0, 2.5), (17.0, 3.0),
        (2.5, 8.0), (6.0, 7.5), (11.0, 7.0), (15.0, 7.0), (18.0, 8.0),
        (3.0, 13.0), (7.0, 12.0), (10.5, 12.5), (14.5, 12.0), (18.5, 13.0),
        (4.0, 17.5), (10.0, 18.0), (16.0, 17.0),
    ])
]

# Realistic hotspot cluster presets
SCENARIO_PRESETS = {
    "highway_pileup": [
        # Multi-vehicle pileup on Ring Road Flyover area (~12km, 4km)
        {"x_km": 12.0, "y_km": 4.0, "age_years": 35, "breathing_score": 7.5, "consciousness_score": 6.0, "trauma_score": 8.5, "chief_complaint_tag": "TRAUMA_SURGERY"},
        {"x_km": 12.3, "y_km": 4.2, "age_years": 55, "breathing_score": 5.0, "consciousness_score": 7.0, "trauma_score": 7.0, "chief_complaint_tag": "TRAUMA_SURGERY"},
        {"x_km": 11.8, "y_km": 3.8, "age_years": 28, "breathing_score": 2.0, "consciousness_score": 2.0, "trauma_score": 4.0, "chief_complaint_tag": "GENERAL_ER"},
        {"x_km": 12.5, "y_km": 4.5, "age_years": 70, "breathing_score": 8.0, "consciousness_score": 7.5, "trauma_score": 9.0, "chief_complaint_tag": "TRAUMA_SURGERY"},
        {"x_km": 11.5, "y_km": 3.5, "age_years": 42, "breathing_score": 6.0, "consciousness_score": 5.5, "trauma_score": 6.5, "chief_complaint_tag": "TRAUMA_SURGERY"},
        {"x_km": 12.8, "y_km": 4.1, "age_years": 8,  "breathing_score": 7.0, "consciousness_score": 6.5, "trauma_score": 5.5, "chief_complaint_tag": "TRAUMA_SURGERY"},
        {"x_km": 11.2, "y_km": 4.6, "age_years": 60, "breathing_score": 4.5, "consciousness_score": 4.0, "trauma_score": 5.0, "chief_complaint_tag": "CARDIAC_RESPIRATORY"},
        {"x_km": 12.1, "y_km": 3.6, "age_years": 32, "breathing_score": 1.5, "consciousness_score": 1.0, "trauma_score": 2.5, "chief_complaint_tag": "GENERAL_ER"},
    ],
    "industrial_leak": [
        # Industrial Sector chemical/gas leak (Okhla Industrial ~16km, 15km area)
        {"x_km": 16.0, "y_km": 15.0, "age_years": 45, "breathing_score": 8.5, "consciousness_score": 7.0, "trauma_score": 3.0, "chief_complaint_tag": "CARDIAC_RESPIRATORY"},
        {"x_km": 16.3, "y_km": 15.4, "age_years": 38, "breathing_score": 9.0, "consciousness_score": 8.0, "trauma_score": 2.5, "chief_complaint_tag": "CARDIAC_RESPIRATORY"},
        {"x_km": 15.7, "y_km": 14.8, "age_years": 52, "breathing_score": 7.5, "consciousness_score": 6.5, "trauma_score": 2.0, "chief_complaint_tag": "CARDIAC_RESPIRATORY"},
        {"x_km": 16.5, "y_km": 15.2, "age_years": 65, "breathing_score": 9.5, "consciousness_score": 9.0, "trauma_score": 3.5, "chief_complaint_tag": "CARDIAC_RESPIRATORY"},
        {"x_km": 15.5, "y_km": 15.5, "age_years": 29, "breathing_score": 6.5, "consciousness_score": 5.0, "trauma_score": 1.5, "chief_complaint_tag": "GENERAL_ER"},
        {"x_km": 16.8, "y_km": 14.6, "age_years": 72, "breathing_score": 9.0, "consciousness_score": 8.5, "trauma_score": 4.0, "chief_complaint_tag": "CARDIAC_RESPIRATORY"},
        {"x_km": 15.2, "y_km": 15.8, "age_years": 48, "breathing_score": 7.0, "consciousness_score": 6.0, "trauma_score": 2.0, "chief_complaint_tag": "CARDIAC_RESPIRATORY"},
        {"x_km": 16.2, "y_km": 16.0, "age_years": 35, "breathing_score": 5.5, "consciousness_score": 4.5, "trauma_score": 1.0, "chief_complaint_tag": "GENERAL_ER"},
        {"x_km": 15.8, "y_km": 14.3, "age_years": 58, "breathing_score": 8.0, "consciousness_score": 7.5, "trauma_score": 3.0, "chief_complaint_tag": "CARDIAC_RESPIRATORY"},
        {"x_km": 16.6, "y_km": 15.7, "age_years": 41, "breathing_score": 6.0, "consciousness_score": 5.5, "trauma_score": 2.5, "chief_complaint_tag": "GENERAL_ER"},
        {"x_km": 15.3, "y_km": 16.2, "age_years": 67, "breathing_score": 9.5, "consciousness_score": 9.5, "trauma_score": 4.5, "chief_complaint_tag": "CARDIAC_RESPIRATORY"},
        {"x_km": 16.9, "y_km": 14.9, "age_years": 33, "breathing_score": 5.0, "consciousness_score": 4.0, "trauma_score": 1.5, "chief_complaint_tag": "GENERAL_ER"},
    ],
    "monsoon_surge": [
        # City-wide monsoon flood surge - 15 calls spread across the city
        {"x_km": 5.0, "y_km": 5.0, "age_years": 75, "breathing_score": 7.0, "consciousness_score": 6.0, "trauma_score": 5.0, "chief_complaint_tag": "GENERAL_ER"},
        {"x_km": 8.0, "y_km": 16.0, "age_years": 12, "breathing_score": 8.0, "consciousness_score": 7.5, "trauma_score": 4.0, "chief_complaint_tag": "GENERAL_ER"},
        {"x_km": 14.0, "y_km": 5.0, "age_years": 55, "breathing_score": 6.5, "consciousness_score": 7.0, "trauma_score": 6.0, "chief_complaint_tag": "TRAUMA_SURGERY"},
        {"x_km": 3.0, "y_km": 11.0, "age_years": 68, "breathing_score": 9.0, "consciousness_score": 8.0, "trauma_score": 3.0, "chief_complaint_tag": "CARDIAC_RESPIRATORY"},
        {"x_km": 17.0, "y_km": 10.0, "age_years": 40, "breathing_score": 5.0, "consciousness_score": 4.5, "trauma_score": 7.0, "chief_complaint_tag": "TRAUMA_SURGERY"},
        {"x_km": 10.0, "y_km": 3.0, "age_years": 82, "breathing_score": 8.5, "consciousness_score": 9.0, "trauma_score": 2.0, "chief_complaint_tag": "CARDIAC_RESPIRATORY"},
        {"x_km": 6.0, "y_km": 17.0, "age_years": 7,  "breathing_score": 7.5, "consciousness_score": 6.5, "trauma_score": 5.5, "chief_complaint_tag": "TRAUMA_SURGERY"},
        {"x_km": 13.0, "y_km": 17.5, "age_years": 45, "breathing_score": 4.5, "consciousness_score": 5.0, "trauma_score": 8.5, "chief_complaint_tag": "TRAUMA_SURGERY"},
        {"x_km": 2.0, "y_km": 6.0, "age_years": 60, "breathing_score": 6.0, "consciousness_score": 5.5, "trauma_score": 4.5, "chief_complaint_tag": "GENERAL_ER"},
        {"x_km": 18.0, "y_km": 16.0, "age_years": 35, "breathing_score": 3.0, "consciousness_score": 3.0, "trauma_score": 7.5, "chief_complaint_tag": "TRAUMA_SURGERY"},
        {"x_km": 9.0, "y_km": 9.0, "age_years": 70, "breathing_score": 9.5, "consciousness_score": 9.0, "trauma_score": 2.5, "chief_complaint_tag": "CARDIAC_RESPIRATORY"},
        {"x_km": 15.0, "y_km": 3.5, "age_years": 28, "breathing_score": 2.0, "consciousness_score": 1.5, "trauma_score": 9.0, "chief_complaint_tag": "TRAUMA_SURGERY"},
        {"x_km": 4.0, "y_km": 15.0, "age_years": 55, "breathing_score": 7.0, "consciousness_score": 6.0, "trauma_score": 5.0, "chief_complaint_tag": "GENERAL_ER"},
        {"x_km": 11.0, "y_km": 16.5, "age_years": 80, "breathing_score": 8.0, "consciousness_score": 8.5, "trauma_score": 3.5, "chief_complaint_tag": "CARDIAC_RESPIRATORY"},
        {"x_km": 7.5, "y_km": 7.5, "age_years": 48, "breathing_score": 5.5, "consciousness_score": 6.0, "trauma_score": 6.5, "chief_complaint_tag": "TRAUMA_SURGERY"},
    ],
}


def get_initial_city_state():
    """Returns a fresh copy of hospitals and ambulances."""
    hospitals = []
    for h in HOSPITALS:
        hospitals.append({**h, "open_beds": h["total_beds"] - h["occupied_baseline"],
                          "new_ga_assigned": 0})
    ambulances = [{**a, "status": "IDLE"} for a in AMBULANCES]
    return hospitals, ambulances


def build_scenario_calls(scenario_name: str) -> list:
    """Returns a list of staged call dicts for a given preset scenario."""
    preset = SCENARIO_PRESETS.get(scenario_name, [])
    calls = []
    for i, p in enumerate(preset):
        calls.append({
            "call_id": f"{scenario_name[:3].upper()}-{i+1:02d}-{uuid.uuid4().hex[:4].upper()}",
            "x_km": p["x_km"],
            "y_km": p["y_km"],
            "age_years": p["age_years"],
            "breathing_score": p["breathing_score"],
            "consciousness_score": p["consciousness_score"],
            "trauma_score": p["trauma_score"],
            "chief_complaint_tag": p.get("chief_complaint_tag", "GENERAL_ER"),
            "status": "STAGED",
            "phase1_result": None,
            "phase2_result": None,
            "phase3_result": None,
        })
    return calls

