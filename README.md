# PRISM-SC: Pre-Hospital Rough-Fuzzy Inference & Spatial Metaheuristic Command System

**An Academic White-Box Soft Computing Framework for Information-Sparse 911 Emergency Dispatch & City-Wide Ambulance Routing**

---

## 1. Problem Statement & The Telemetry Paradox

When a mass casualty incident or medical emergency occurs, 911 dispatchers must assign an ambulance and reserve a specialized hospital bed within a **30-to-45-second phone call**. Standard clinical triage frameworks—such as the **Korean Triage and Acuity Scale (KTAS)**—rely on 17 to 24 hospital-grade measurements (SpO₂, systolic/diastolic blood pressure, pulse rate, body temperature) recorded only *after* paramedics reach the patient or after emergency room intake.

Expecting continuous float vitals prior to dispatching creates a **circular telemetry paradox**: the system demands data that can only be measured after the dispatch decision has already been executed.

Furthermore, panicked bystanders can only provide 3 to 4 imprecise, qualitative observations. Classical Machine Learning models (such as Multi-Layer Perceptrons) fail because:
1. When 13+ hospital vitals are missing, standard median/mean imputation fabricates "normal" vitals for critically crashing patients, causing **severe under-triage**.
2. Neural networks are uninterpretable black boxes that cannot provide legal or clinical auditability for why one patient was prioritized over another.

---

## 2. The Three Soft Computing Pillars

PRISM-SC chains three complementary Soft Computing paradigms, where each pillar resolves a **distinct, mathematically orthogonal uncertainty**:

```
+─────────────────────────────────────────────────────────────────────────────+
|                                911 CALL INTAKE                              |
|           4 Observable Pre-Hospital Cues: Age, Resp, Mental, Trauma         |
+──────────────────────────────────────┬──────────────────────────────────────+
                                       │
                                       ▼
+─────────────────────────────────────────────────────────────────────────────+
| PHASE 1: MAMDANI FUZZY INFERENCE SYSTEM (Handling Linguistic Vagueness)     |
| • Fuzzification: Piecewise linear triangular & trapezoidal curves           |
| • 27-Rule Mamdani Matrix with Min T-Norm firing strength                    |
| • Demographic Escalation: Shift for Pediatric / Elderly vulnerabilities     |
| • Max S-Norm Aggregation & Centroid of Area (COA) Defuzzification          |
| ➔ OUTPUT: Continuous Base Urgency Score U_base ∈ [0, 100]                   |
+──────────────────────────────────────┬──────────────────────────────────────+
                                       │
                                       ▼
+─────────────────────────────────────────────────────────────────────────────+
| PHASE 2: PAWLAK & VPRS ROUGH SET ENGINE (Handling Incomplete Information)   |
| • Indiscernibility Relation IND(C_obs) partitions 1,267 KTAS ER records    |
| • Computes Rough Membership μ_Rough(x, D_k) for KTAS tiers 1 to 5          |
| • Lower Approximation (β = 0.75): Deterministic triage classification       |
| • Boundary Region: Hidden vitals caused historical split                   |
|   ➔ Fuzzy Tie-Breaker: U_base ≥ 70.0 escalates to worst plausible class     |
| ➔ OUTPUT: KTAS_final ∈ {1,2,3,4,5} & Priority Weight W_p ∈ [0, 100]         |
+──────────────────────────────────────┬──────────────────────────────────────+
                                       │
                                       ▼
+─────────────────────────────────────────────────────────────────────────────+
| PHASE 3: CONSTRAINED ELITIST GENETIC ALGORITHM (Spatial Optimization)       |
| • Chromosome: Permutation A (Ambulance IDs) + Array B (Hospital IDs)       |
| • Zero Ambulance Double-Booking guaranteed via OX1 Crossover                |
| • Hard Penalty Fitness: Bed Overflows (5000), Specialty Mismatches (1500)   |
| • Monotonic Convergence via 5% Elitism across 60 generations                |
| ➔ OUTPUT: Optimal City-Wide Dispatch Manifest (Ambulance ➔ Patient ➔ Hosp)  |
+─────────────────────────────────────────────────────────────────────────────+
```

---

## 3. Mathematical Specifications

### Phase 1: Mamdani Fuzzy Inference
- **Triangular MF:** $\text{trimf}(x; [a, b, c]) = \max\left(0, \min\left(\frac{x - a}{b - a}, \frac{c - x}{c - b}\right)\right)$
- **Trapezoidal MF:** $\text{trapmf}(x; [a, b, c, d]) = \max\left(0, \min\left(\frac{x - a}{b - a}, 1, \frac{d - x}{d - c}\right)\right)$
- **Rule Firing Strength (Min T-Norm):** $\alpha_r = \min\left(\mu_{\text{resp}, i}, \mu_{\text{mental}, j}, \mu_{\text{trauma}, k}\right)$
- **Consequent Clipping & Aggregation (Max S-Norm):**
  $$\mu_{\text{agg}}(u) = \max_{r=1..27} \min\left(\alpha_r, \mu_{\text{cons}, r}(u)\right), \quad u \in [0, 100]$$
- **Centroid Defuzzification (COA):**
  $$U_{\text{base}} = \frac{\sum_{m=0}^{200} u_m \cdot \mu_{\text{agg}}(u_m)}{\sum_{m=0}^{200} \mu_{\text{agg}}(u_m)}$$

### Phase 2: Pawlak & Variable-Precision Rough Sets (VPRS)
- **Indiscernibility Relation:**
  $$\text{IND}(C_{\text{obs}}) = \{ (x, y) \in U \times U : \forall c \in C_{\text{obs}}, c(x) = c(y) \}$$
- **Rough Membership Degree:**
  $$\mu_{\text{Rough}}(x, D_k) = \frac{|[x]_{C_{\text{obs}}} \cap D_k|}{|[x]_{C_{\text{obs}}}|}$$
- **Variable-Precision Lower Approximation ($\beta = 0.75$):**
  $$\underline{R}_\beta(D_k) = \bigcup \{ [x] : \mu_{\text{Rough}}(x, D_k) \ge 0.75 \}$$
- **Boundary Region Resolution:**
  $$\text{If } \max_k \mu_{\text{Rough}}(x, D_k) < 0.75 \implies \begin{cases} \text{KTAS}_{\text{final}} = \min(K_{\text{plausible}}), & \text{if } U_{\text{base}} \ge 70.0 \\ \text{KTAS}_{\text{final}} = \text{argmax}_k \mu_{\text{Rough}}(x, D_k), & \text{otherwise} \end{cases}$$
- **Composite Priority Weight:**
  $$W_p = 0.60 \cdot U_{\text{base}} + 0.40 \cdot \left(100 - 20 \cdot (\text{KTAS}_{\text{final}} - 1)\right)$$

### Phase 3: Constrained Elitist Genetic Algorithm
- **Total Chromosome Penalty Cost:**
  $$J(C) = \sum_{p=1}^N \frac{W_p}{100} \left(1.5 \cdot T_{\text{pickup}}(p) + T_{\text{hospital}}(p)\right) + P_{\text{bed}}(C) + P_{\text{spec}}(C) + P_{\text{golden}}(C)$$
- **Penalties:**
  - $P_{\text{bed}} = \sum_{h=1}^H 5000 \cdot \max(0, \text{Load}(h) - \text{Beds}_{\text{avail}}(h))$
  - $P_{\text{spec}} = 1500$ per specialty mismatch ($\times 2.0$ for KTAS 1–2)
  - $P_{\text{golden}} = 800 \cdot (T_{\text{total}} - 45.0 \text{ min})$ for critical patients
- **Normalized Fitness:**
  $$\text{Fitness}(C) = \frac{10000}{100 + J(C)}$$

---

## 4. Running Through Terminal

Open two terminal windows:

### Terminal 1 — Backend (FastAPI & Soft Computing Engines)
```bash
cd prism-sc/backend
python -m uvicorn main:app --reload --port 8000
```
Backend API will be running on `http://localhost:8000`.

### Terminal 2 — Frontend (React Vite Workbench)
```bash
cd prism-sc/frontend
npm run dev
```
Open your browser at `http://localhost:5173`.

> **Note:** The backend is a pure REST API service with zero frontend rendering. Opening `http://localhost:8000/` returns the API checkpoint JSON and `http://localhost:8000/docs` opens the interactive Swagger documentation. The interactive UI runs independently via Vite on `http://localhost:5173`.

---

## 5. Cloud Deployment Guide (Render + Vercel)

### Step 1: Deploy Backend on Render
1. Push this repository to GitHub.
2. Go to [Render Dashboard](https://dashboard.render.com/) and click **New +** &rarr; **Web Service**.
3. Select your GitHub repository.
4. Fill in the service configuration:
   - **Name:** `prism-sc-backend`
   - **Root Directory:** `backend`
   - **Environment:** `Python 3`
   - **Build Command:** `pip install -r requirements.txt`
   - **Start Command:** `uvicorn main:app --host 0.0.0.0 --port $PORT`
5. Click **Create Web Service**. Once deployed, copy your Render service URL (e.g. `https://prism-sc-backend.onrender.com`).

### Step 2: Deploy Frontend on Vercel
1. Go to [Vercel Dashboard](https://vercel.com/) and click **Add New...** &rarr; **Project**.
2. Import your GitHub repository.
3. Configure the project settings:
   - **Root Directory:** Edit and set to `frontend` (or leave default if using root `vercel.json`).
   - **Framework Preset:** `Vite`
4. Expand **Environment Variables** and add:
   - **Key:** `VITE_API_URL`
   - **Value:** `https://prism-sc-backend.onrender.com` (your Render URL from Step 1)
5. Click **Deploy**. Vercel will build and give you your live production URL (e.g. `https://prism-sc.vercel.app`)!

---

## 6. Viva Voce Defense Matrix (Quick Reference)

| Question | Examiner's Focus | Your Mathematical & Engineering Defense |
|---|---|---|
| **Q1** | Why both Fuzzy Logic AND Rough Sets? Aren't both for uncertainty? | Fuzzy Logic and Rough Sets handle **mathematically orthogonal** uncertainties. Fuzzy Logic models **linguistic vagueness** in continuous human observations. Rough Sets model **indiscernibility and coarseness** caused by missing attributes (16+ unobserved clinical vitals). Neither can substitute the other. |
| **Q2** | Why not train an MLP Neural Network? | An MLP trained with median imputation on 13 missing features fabricates "normal" vitals for critical patients, causing dangerous **under-triage** (proven live in Tab 3). Furthermore, Rough Sets output 100% human-auditable IF-THEN rules, whereas an MLP is an opaque black box. |
| **Q3** | Why Mamdani instead of Takagi-Sugeno? | Takagi-Sugeno uses linear equations in the consequent, designed for closed-loop PID control. In medical dispatch, clinical tiers are linguistic (Non-Urgent to Critical Resus). Mamdani maintains interpretability in both antecedents and consequents. |
| **Q4** | Why Centroid of Area (COA) Defuzzification? | Mean-of-Maximum (MoM) only checks the single highest peak, causing sudden discontinuous jumps when symptom sliders change slightly. Centroid of Area integrates over the entire polygon for smooth monotonic urgency transitions. |
| **Q5** | Why VPRS ($\beta = 0.75$) instead of strict Pawlak? | In strict Pawlak Rough Sets, a single noisy recording out of 50 patients drops the entire granule into the Boundary Region. Ziarko's VPRS with $\beta = 0.75$ absorbs clinical recording noise while retaining statistical rigor. |
| **Q6** | How does the GA prevent duplicate ambulance assignments? | Structural chromosome constraint: array $A$ is encoded as a duplicate-free permutation subset of available ambulance IDs. Order-Preserving Crossover (OX1) and Swap Mutation preserve uniqueness, making double-booking mathematically impossible. |

---

## 7. Project Invariants Verified

- [x] **Zero Telemetry Paradox:** Intake UI only takes 4 bystander cues; post-arrival vitals remain unobserved.
- [x] **Explicit Two-Stage Workflow:** Staging a call never alters hospital bed bars or ambulance routes until the pipeline is executed.
- [x] **Step-by-Step Viva Execution:** 3 dedicated step buttons for Phase 1 $\to$ Phase 2 $\to$ Phase 3 demonstration.
- [x] **Real Interactive Map + Offline Fallback:** Real NCT Delhi coordinates using OpenStreetMap (zero API key) and emergency arterial corridors, with seamless offline SVG fallback.
- [x] **Strict Progressive Disclosure:** High-contrast light academic theme, mathematical modals on demand, no formula walls.

