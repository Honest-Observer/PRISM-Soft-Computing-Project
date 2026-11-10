"""
city_simulation.py
Defines the fixed city geography: 6 Delhi-archetype hospitals, 18 ambulance stations,
and realistic emergency hotspot cluster presets for the 20km × 20km metropolitan grid.
All coordinates map directly to real National Capital Territory (NCT) Delhi landmarks.
"""
import uuid

# Real Delhi geographic bounding box calibration:
# Latitude:  28.5100° N (Saket / South Delhi) to 28.6700° N (Civil Lines / North Delhi) -> 17.8 km span
# Longitude: 77.1300° E (Janakpuri / West Delhi) to 77.3100° E (Okhla / East Delhi)     -> 17.5 km span
LAT_MIN = 28.5100
LAT_MAX = 28.6700
LNG_MIN = 77.1300
LNG_MAX = 77.3100

def km_to_lat_lng(x_km: float, y_km: float) -> tuple:
    """Maps grid (x_km, y_km) in [0, 20] to real Delhi (lat, lng)."""
    lat = round(LAT_MIN + (y_km / 20.0) * (LAT_MAX - LAT_MIN), 6)
    lng = round(LNG_MIN + (x_km / 20.0) * (LNG_MAX - LNG_MIN), 6)
    return lat, lng

def lat_lng_to_km(lat: float, lng: float) -> tuple:
    """Maps Delhi (lat, lng) to grid (x_km, y_km) in [0, 20]."""
    x_km = round(max(0.0, min(20.0, ((lng - LNG_MIN) / (LNG_MAX - LNG_MIN)) * 20.0)), 2)
    y_km = round(max(0.0, min(20.0, ((lat - LAT_MIN) / (LAT_MAX - LAT_MIN)) * 20.0)), 2)
    return x_km, y_km

# 6 Real Delhi Tertiary Care Hospitals
HOSPITALS = [
    {
        "id": "H1",
        "name": "AIIMS Apex Trauma Center",
        "landmark": "Safdarjung Enclave / Ring Road",
        "lat": 28.5672,
        "lng": 77.2100,
        "x_km": 8.9,
        "y_km": 7.2,
        "total_beds": 5,
        "occupied_baseline": 2,
        "specialties": ["TRAUMA_SURGERY", "CARDIAC_RESPIRATORY", "GENERAL_ER"],
    },
    {
        "id": "H2",
        "name": "Safdarjung Cardiac & Burn Institute",
        "landmark": "Ring Road opposite AIIMS",
        "lat": 28.5684,
        "lng": 77.2064,
        "x_km": 8.5,
        "y_km": 7.3,
        "total_beds": 4,
        "occupied_baseline": 2,
        "specialties": ["CARDIAC_RESPIRATORY", "TRAUMA_SURGERY", "GENERAL_ER"],
    },
    {
        "id": "H3",
        "name": "Max Super Specialty Hospital",
        "landmark": "Saket District Centre",
        "lat": 28.5283,
        "lng": 77.2120,
        "x_km": 9.1,
        "y_km": 2.3,
        "total_beds": 4,
        "occupied_baseline": 0,
        "specialties": ["NEURO_STROKE", "CARDIAC_RESPIRATORY", "GENERAL_ER"],
    },
    {
        "id": "H4",
        "name": "Lok Nayak (LNJP) General Hospital",
        "landmark": "Delhi Gate / JLN Marg",
        "lat": 28.6369,
        "lng": 77.2415,
        "x_km": 12.4,
        "y_km": 15.9,
        "total_beds": 6,
        "occupied_baseline": 1,
        "specialties": ["GENERAL_ER", "TRAUMA_SURGERY"],
    },
    {
        "id": "H5",
        "name": "Indraprastha Apollo Neuro Hospital",
        "landmark": "Mathura Road / Sarita Vihar",
        "lat": 28.5397,
        "lng": 77.2842,
        "x_km": 17.1,
        "y_km": 3.7,
        "total_beds": 4,
        "occupied_baseline": 1,
        "specialties": ["NEURO_STROKE", "CARDIAC_RESPIRATORY", "GENERAL_ER"],
    },
    {
        "id": "H6",
        "name": "Dr. Ram Manohar Lohia (RML) Hospital",
        "landmark": "Baba Kharak Singh Marg / Connaught Place",
        "lat": 28.6245,
        "lng": 77.2015,
        "x_km": 7.9,
        "y_km": 14.3,
        "total_beds": 5,
        "occupied_baseline": 1,
        "specialties": ["GENERAL_ER", "CARDIAC_RESPIRATORY", "TRAUMA_SURGERY"],
    },
]

# 18 Ambulance Dispatch Depots positioned across Delhi metropolitan sectors
_AMB_POSITIONS = [
    # South-West Sector
    (2.5, 3.0), (5.0, 2.5),
    # South-Central Sector
    (9.0, 2.5), (11.0, 4.0),
    # South-East Sector
    (15.5, 3.5), (18.0, 4.0),
    # West Sector
    (3.0, 8.5), (5.5, 9.0),
    # Central-South Sector
    (9.0, 7.5), (12.5, 7.5),
    # East Sector
    (16.0, 8.5), (18.5, 9.5),
    # Central-North Sector
    (7.5, 13.5), (10.5, 12.5),
    # North-East Sector
    (13.0, 15.0), (16.5, 14.5),
    # North-West Sector
    (4.0, 16.5), (8.0, 17.5),
]

AMBULANCES = []
for i, (x, y) in enumerate(_AMB_POSITIONS):
    lat, lng = km_to_lat_lng(x, y)
    AMBULANCES.append({
        "id": f"AMB-{i+1:02d}",
        "x_km": x,
        "y_km": y,
        "lat": lat,
        "lng": lng,
    })

# Realistic Hotspot Cluster Scenarios with diversified locations & clinical specialties
SCENARIO_PRESETS = {
    "highway_pileup": [
        # Scenario A: Arterial Ring Road & Barapullah Elevated Highway Mass Collision (8 calls)
        # Dispersed across South & Central Delhi arterial corridors with diverse emergency needs
        {
            "name": "Ring Road IIT Flyover Collision",
            "x_km": 8.5, "y_km": 5.8,
            "age_years": 34, "breathing_score": 8.5, "consciousness_score": 7.0, "trauma_score": 9.0,
            "chief_complaint_tag": "TRAUMA_SURGERY"
        },
        {
            "name": "Barapullah Elevated Rd Crash",
            "x_km": 11.2, "y_km": 8.0,
            "age_years": 58, "breathing_score": 8.0, "consciousness_score": 7.5, "trauma_score": 7.0,
            "chief_complaint_tag": "CARDIAC_RESPIRATORY"
        },
        {
            "name": "Mathura Rd Flyover Impact",
            "x_km": 15.0, "y_km": 6.2,
            "age_years": 45, "breathing_score": 6.0, "consciousness_score": 8.5, "trauma_score": 5.0,
            "chief_complaint_tag": "NEURO_STROKE"
        },
        {
            "name": "Moolchand Underpass Pileup",
            "x_km": 12.5, "y_km": 7.0,
            "age_years": 29, "breathing_score": 7.0, "consciousness_score": 6.0, "trauma_score": 8.0,
            "chief_complaint_tag": "TRAUMA_SURGERY"
        },
        {
            "name": "Dhaula Kuan Arterial Merge",
            "x_km": 5.5, "y_km": 9.5,
            "age_years": 67, "breathing_score": 9.0, "consciousness_score": 8.0, "trauma_score": 3.0,
            "chief_complaint_tag": "CARDIAC_RESPIRATORY"
        },
        {
            "name": "Press Enclave Intersection",
            "x_km": 9.5, "y_km": 3.2,
            "age_years": 72, "breathing_score": 5.0, "consciousness_score": 9.0, "trauma_score": 2.0,
            "chief_complaint_tag": "NEURO_STROKE"
        },
        {
            "name": "JLN Marg Central Corridor",
            "x_km": 11.8, "y_km": 14.5,
            "age_years": 22, "breathing_score": 2.5, "consciousness_score": 2.0, "trauma_score": 3.5,
            "chief_complaint_tag": "GENERAL_ER"
        },
        {
            "name": "Sarai Kale Khan Ring Transit",
            "x_km": 14.2, "y_km": 9.8,
            "age_years": 41, "breathing_score": 6.5, "consciousness_score": 5.5, "trauma_score": 7.5,
            "chief_complaint_tag": "TRAUMA_SURGERY"
        },
    ],
    "industrial_leak": [
        # Scenario B: Okhla & Mayapuri Industrial Chemical & Toxic Gas Exposure (12 calls)
        {
            "name": "Okhla Phase-II Chemical Warehouse",
            "x_km": 16.5, "y_km": 4.5, "age_years": 48, "breathing_score": 9.2, "consciousness_score": 7.5, "trauma_score": 2.0,
            "chief_complaint_tag": "CARDIAC_RESPIRATORY"
        },
        {
            "name": "Okhla Phase-III Processing Plant",
            "x_km": 16.8, "y_km": 5.0, "age_years": 38, "breathing_score": 8.8, "consciousness_score": 8.0, "trauma_score": 2.5,
            "chief_complaint_tag": "CARDIAC_RESPIRATORY"
        },
        {
            "name": "Jasola Tech Park Spill Border",
            "x_km": 17.5, "y_km": 4.0, "age_years": 62, "breathing_score": 9.5, "consciousness_score": 9.0, "trauma_score": 3.0,
            "chief_complaint_tag": "CARDIAC_RESPIRATORY"
        },
        {
            "name": "Mathura Road Logistics Yard",
            "x_km": 15.8, "y_km": 6.0, "age_years": 54, "breathing_score": 7.0, "consciousness_score": 8.5, "trauma_score": 2.0,
            "chief_complaint_tag": "NEURO_STROKE"
        },
        {
            "name": "Kalkaji Transit Depots",
            "x_km": 14.0, "y_km": 5.5, "age_years": 29, "breathing_score": 6.5, "consciousness_score": 5.0, "trauma_score": 1.5,
            "chief_complaint_tag": "GENERAL_ER"
        },
        {
            "name": "Nehru Place Office Complex",
            "x_km": 13.0, "y_km": 5.0, "age_years": 71, "breathing_score": 9.0, "consciousness_score": 8.5, "trauma_score": 4.0,
            "chief_complaint_tag": "CARDIAC_RESPIRATORY"
        },
        {
            "name": "Govindpuri Settlement Perimeter",
            "x_km": 14.8, "y_km": 4.8, "age_years": 47, "breathing_score": 7.5, "consciousness_score": 6.0, "trauma_score": 2.0,
            "chief_complaint_tag": "CARDIAC_RESPIRATORY"
        },
        {
            "name": "Badarpur Power Grid Boundary",
            "x_km": 18.2, "y_km": 2.8, "age_years": 35, "breathing_score": 5.5, "consciousness_score": 4.5, "trauma_score": 1.0,
            "chief_complaint_tag": "GENERAL_ER"
        },
        {
            "name": "Mayapuri Metal Works (West)",
            "x_km": 4.5, "y_km": 10.0, "age_years": 52, "breathing_score": 8.0, "consciousness_score": 7.0, "trauma_score": 6.5,
            "chief_complaint_tag": "TRAUMA_SURGERY"
        },
        {
            "name": "Kirti Nagar Industrial Zone",
            "x_km": 5.8, "y_km": 11.5, "age_years": 41, "breathing_score": 6.0, "consciousness_score": 5.5, "trauma_score": 2.5,
            "chief_complaint_tag": "GENERAL_ER"
        },
        {
            "name": "Sarita Vihar Residential Inflow",
            "x_km": 17.0, "y_km": 3.5, "age_years": 67, "breathing_score": 9.5, "consciousness_score": 9.5, "trauma_score": 4.5,
            "chief_complaint_tag": "CARDIAC_RESPIRATORY"
        },
        {
            "name": "Madanpur Khadar Outskirts",
            "x_km": 18.5, "y_km": 3.0, "age_years": 33, "breathing_score": 4.5, "consciousness_score": 4.0, "trauma_score": 1.5,
            "chief_complaint_tag": "GENERAL_ER"
        },
    ],
    "monsoon_surge": [
        # Scenario C: Severe Monsoon Flood Inundation & Structural Collapses (15 calls across all Delhi sectors)
        {"name": "Yamuna Floodplain Bela Estate", "x_km": 13.5, "y_km": 16.0, "age_years": 75, "breathing_score": 7.0, "consciousness_score": 6.0, "trauma_score": 5.0, "chief_complaint_tag": "GENERAL_ER"},
        {"name": "Civil Lines Wall Collapse", "x_km": 9.5, "y_km": 17.5, "age_years": 12, "breathing_score": 8.0, "consciousness_score": 7.5, "trauma_score": 8.0, "chief_complaint_tag": "TRAUMA_SURGERY"},
        {"name": "Lajpat Nagar Submerged Underpass", "x_km": 12.0, "y_km": 6.5, "age_years": 55, "breathing_score": 6.5, "consciousness_score": 7.0, "trauma_score": 6.0, "chief_complaint_tag": "TRAUMA_SURGERY"},
        {"name": "Janakpuri West Waterlogging", "x_km": 3.5, "y_km": 9.0, "age_years": 68, "breathing_score": 9.0, "consciousness_score": 8.0, "trauma_score": 3.0, "chief_complaint_tag": "CARDIAC_RESPIRATORY"},
        {"name": "Mayur Vihar Bridge Barrier Rupture", "x_km": 17.0, "y_km": 10.0, "age_years": 40, "breathing_score": 5.0, "consciousness_score": 4.5, "trauma_score": 8.5, "chief_complaint_tag": "TRAUMA_SURGERY"},
        {"name": "Saket G Block Senior Inundation", "x_km": 9.0, "y_km": 2.2, "age_years": 82, "breathing_score": 8.5, "consciousness_score": 9.0, "trauma_score": 2.0, "chief_complaint_tag": "CARDIAC_RESPIRATORY"},
        {"name": "Karol Bagh Market Roof Cave-in", "x_km": 7.0, "y_km": 13.8, "age_years": 9,  "breathing_score": 7.5, "consciousness_score": 6.5, "trauma_score": 7.5, "chief_complaint_tag": "TRAUMA_SURGERY"},
        {"name": "Old Delhi Chawri Bazar Collapse", "x_km": 11.5, "y_km": 15.2, "age_years": 45, "breathing_score": 4.5, "consciousness_score": 5.0, "trauma_score": 8.5, "chief_complaint_tag": "TRAUMA_SURGERY"},
        {"name": "Dwarka Expressway Water Hazard", "x_km": 2.0, "y_km": 5.5, "age_years": 60, "breathing_score": 6.0, "consciousness_score": 5.5, "trauma_score": 4.5, "chief_complaint_tag": "GENERAL_ER"},
        {"name": "Anand Vihar Transport Inundation", "x_km": 18.0, "y_km": 14.0, "age_years": 35, "breathing_score": 3.0, "consciousness_score": 3.0, "trauma_score": 7.5, "chief_complaint_tag": "TRAUMA_SURGERY"},
        {"name": "South Extension Hypothermia Distress", "x_km": 10.2, "y_km": 6.8, "age_years": 70, "breathing_score": 9.5, "consciousness_score": 9.0, "trauma_score": 2.5, "chief_complaint_tag": "CARDIAC_RESPIRATORY"},
        {"name": "Hauz Khas Village Pedestrian Fall", "x_km": 8.5, "y_km": 4.5, "age_years": 28, "breathing_score": 3.0, "consciousness_score": 2.5, "trauma_score": 8.5, "chief_complaint_tag": "TRAUMA_SURGERY"},
        {"name": "Rajouri Garden Electrical Hazard", "x_km": 4.2, "y_km": 11.0, "age_years": 55, "breathing_score": 7.0, "consciousness_score": 6.0, "trauma_score": 5.0, "chief_complaint_tag": "GENERAL_ER"},
        {"name": "Connaught Place Radial Evacuation", "x_km": 8.8, "y_km": 13.5, "age_years": 78, "breathing_score": 8.0, "consciousness_score": 8.5, "trauma_score": 3.5, "chief_complaint_tag": "NEURO_STROKE"},
        {"name": "Jasola Apollo Perimeter Tree Fall", "x_km": 16.8, "y_km": 4.2, "age_years": 48, "breathing_score": 6.0, "consciousness_score": 6.0, "trauma_score": 6.5, "chief_complaint_tag": "TRAUMA_SURGERY"},
    ],
}

def get_initial_city_state():
    """Returns a fresh copy of hospitals and ambulances with real lat/lng."""
    hospitals = []
    for h in HOSPITALS:
        lat, lng = km_to_lat_lng(h["x_km"], h["y_km"])
        hospitals.append({
            **h,
            "lat": h.get("lat", lat),
            "lng": h.get("lng", lng),
            "open_beds": h["total_beds"] - h["occupied_baseline"],
            "new_ga_assigned": 0,
        })
    ambulances = []
    for a in AMBULANCES:
        lat, lng = km_to_lat_lng(a["x_km"], a["y_km"])
        ambulances.append({
            **a,
            "lat": a.get("lat", lat),
            "lng": a.get("lng", lng),
            "status": "IDLE",
        })
    return hospitals, ambulances

def build_scenario_calls(scenario_name: str) -> list:
    """Returns a list of staged call dicts for a given preset scenario."""
    preset = SCENARIO_PRESETS.get(scenario_name, [])
    calls = []
    for i, p in enumerate(preset):
        lat, lng = km_to_lat_lng(p["x_km"], p["y_km"])
        calls.append({
            "call_id": f"{scenario_name[:3].upper()}-{i+1:02d}-{uuid.uuid4().hex[:4].upper()}",
            "location_name": p.get("name", f"Sector Call #{i+1}"),
            "x_km": p["x_km"],
            "y_km": p["y_km"],
            "lat": lat,
            "lng": lng,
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
