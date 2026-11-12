# PRISM-SC
### Pre-Hospital Rough-Fuzzy Inference & Spatial Metaheuristic Command System

<p align="center">
  <strong>An intelligent emergency triage and ambulance dispatch system powered by Soft Computing.</strong>
</p>

<p align="center">
  <a href="https://prism-ten-brown.vercel.app/">
    <img src="https://img.shields.io/badge/LIVE_DEMO-Visit_PRISM--SC-16A085?style=for-the-badge" alt="Live Demo">
  </a>
</p>

<p align="center">
  <img src="https://img.shields.io/badge/React-20232A?style=flat&logo=react&logoColor=61DAFB">
  <img src="https://img.shields.io/badge/Vite-646CFF?style=flat&logo=vite&logoColor=white">
  <img src="https://img.shields.io/badge/Tailwind_CSS-06B6D4?style=flat&logo=tailwindcss&logoColor=white">
  <img src="https://img.shields.io/badge/Python-3776AB?style=flat&logo=python&logoColor=white">
  <img src="https://img.shields.io/badge/FastAPI-009688?style=flat&logo=fastapi&logoColor=white">
</p>

---

## The Problem

During an emergency call, dispatchers often have only a few seconds and limited information to assess a patient's condition.

Traditional hospital triage systems depend on detailed clinical measurements that are generally unavailable during the initial emergency call.

**PRISM-SC bridges this gap by converting limited bystander observations into an intelligent triage and dispatch decision.**

## How It Works

The system follows three computational stages:

### <span style="color:#3B82F6">01. Fuzzy Logic — Understanding Emergency Severity</span>

A Mamdani Fuzzy Inference System evaluates qualitative emergency inputs using membership functions and a 27-rule knowledge base.

- Triangular and trapezoidal membership functions
- Min T-norm for rule evaluation
- Max S-norm for aggregation
- Centroid defuzzification
- Demographic escalation

**Output:** A continuous urgency score (`U_base`) between 0 and 100.

### <span style="color:#8B5CF6">02. Rough Set Theory — Determining Triage Priority</span>

Pawlak Rough Set Theory and Variable Precision Rough Sets (VPRS) analyse historical KTAS records to determine the appropriate triage category.

- Indiscernibility relations
- Rough membership calculation
- Lower approximation with β = 0.75
- Boundary-region resolution using fuzzy urgency

**Output:** Final KTAS tier and priority weight (`W_p`).

### <span style="color:#10B981">03. Genetic Algorithm — Optimising Ambulance Dispatch</span>

A constrained Genetic Algorithm determines suitable ambulance-hospital assignments while considering operational constraints.

- Order 1 (OX1) crossover
- Elitism-based selection
- Duplicate ambulance prevention
- Hospital bed capacity constraints
- Specialty matching
- Golden-time considerations

**Output:** An optimised ambulance dispatch manifest.

## System Architecture

```text
          Emergency Call Inputs
                   |
                   v
          Mamdani Fuzzy System
                   |
                   v
            Urgency Score
                   |
                   v
           Rough Set Analysis
                   |
                   v
           Final KTAS Tier
                   |
                   v
          Genetic Algorithm
                   |
                   v
        Optimised Dispatch Plan
                   |
                   v
          Map & Dispatch Results
```

## Mathematical Foundation

The project combines three Soft Computing techniques.

**Fuzzy Rule Aggregation**

```text
mu_agg(x) = max(min(mu_A(x), mu_B(x)))
```

**Centroid Defuzzification**

```text
U_base = integral(x * mu(x)) / integral(mu(x))
```

**Rough Membership**

```text
mu_X(x) = |[x] intersection X| / |[x]|
```

**Composite Priority Weight**

```text
W_p = f(U_base, KTAS_tier)
```

**Genetic Algorithm Objective**

```text
Fitness = 1 / (1 + Total_Cost)
```

The total cost considers travel time, hospital capacity, specialty mismatch, and golden-time violations.

## Key Features

- Emergency severity assessment from limited observations.
- Fuzzy-based urgency calculation.
- Rough-set-based triage classification.
- Constraint-aware ambulance and hospital allocation.
- Interactive geographical map using Leaflet and OpenStreetMap.
- Visualisation of ambulance assignments and hospital capacity.
- Step-by-step execution of the triage and dispatch pipeline.

## Technology Stack

| Component | Technologies |
|---|---|
| Frontend | React, Vite, Tailwind CSS |
| Backend | Python, FastAPI |
| Mapping | Leaflet, OpenStreetMap |
| Soft Computing | Fuzzy Logic, Rough Sets, Genetic Algorithms |
| Deployment | Vercel, Render |

## Run Locally

**Backend**

```bash
cd prism-sc/backend
pip install -r requirements.txt
python -m uvicorn main:app --reload --port 8000
```

Backend API documentation:

`http://localhost:8000/docs`

**Frontend**

```bash
cd prism-sc/frontend
npm install
npm run dev
```

Configure the frontend API URL using the `VITE_API_URL` environment variable.

## Why These Algorithms?

| Technique | Purpose |
|---|---|
| Fuzzy Logic | Handles uncertainty in qualitative emergency observations. |
| Rough Sets | Classifies patients using historical decision patterns. |
| Genetic Algorithm | Optimises ambulance-hospital assignments under constraints. |

Using these techniques together allows PRISM-SC to handle uncertainty, classification, and resource allocation within a single pipeline.

---

<p align="center">
  <strong>PRISM-SC</strong><br>
  <em>Turning uncertainty into intelligent emergency response decisions.</em>
</p>

<p align="center">
  <sub>Academic decision-support prototype. Not a replacement for professional medical assessment or emergency services.</sub>
</p>
