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

```text
+-----------------------------------------------------------------------------+
|                                911 CALL INTAKE                              |
|           4 Observable Pre-Hospital Cues: Age, Resp, Mental, Trauma         |
+--------------------------------------┬--------------------------------------+
                                       |
                                       v
+-----------------------------------------------------------------------------+
| PHASE 1: MAMDANI FUZZY INFERENCE SYSTEM (Handling Linguistic Vagueness)     |
| - Fuzzification: Piecewise linear triangular & trapezoidal curves           |
| - 27-Rule Mamdani Matrix with Min T-Norm firing strength                    |
| - Demographic Escalation: Shift for Pediatric / Elderly vulnerabilities     |
| - Max S-Norm Aggregation & Centroid of Area (COA) Defuzzification           |
| OUTPUT: Continuous Base Urgency Score U_base in [0, 100]                   |
+--------------------------------------┬--------------------------------------+
                                       |
                                       v
+-----------------------------------------------------------------------------+
| PHASE 2: PAWLAK & VPRS ROUGH SET ENGINE (Handling Incomplete Information)   |
| - Indiscernibility Relation IND(C_obs) partitions 1,267 KTAS ER records    |
| - Computes Rough Membership mu_Rough(x, D_k) for KTAS tiers 1 to 5         |
| - Lower Approximation (beta = 0.75): Deterministic triage classification   |
| - Boundary Region: Hidden vitals caused historical split                   |
|   Fuzzy Tie-Breaker: U_base >= 70.0 escalates to worst plausible class     |
| OUTPUT: KTAS_final in {1,2,3,4,5} & Priority Weight W_p in [0, 100]         |
+--------------------------------------┬--------------------------------------+
                                       |
                                       v
+-----------------------------------------------------------------------------+
| PHASE 3: CONSTRAINED ELITIST GENETIC ALGORITHM (Spatial Optimization)       |
| - Chromosome: Permutation A (Ambulance IDs) + Array B (Hospital IDs)       |
| - Zero Ambulance Double-Booking guaranteed via OX1 Crossover                |
| - Hard Penalty Fitness: Bed Overflows (5000), Specialty Mismatches (1500)   |
| - Monotonic Convergence via 5% Elitism across 60 generations                |
| OUTPUT: Optimal City-Wide Dispatch Manifest (Ambulance -> Patient -> Hosp) |
+-----------------------------------------------------------------------------+
```

---

## 3. Mathematical Specifications

### Phase 1 — Mamdani Fuzzy Inference

**Triangular Membership Function**

$$
\operatorname{trimf}(x;a,b,c)=
\max\left(0,\min\left(
\frac{x-a}{b-a},
\frac{c-x}{c-b}
\right)\right)
$$

**Trapezoidal Membership Function**

$$
\operatorname{trapmf}(x;a,b,c,d)=
\max\left(0,\min\left(
\frac{x-a}{b-a},
1,
\frac{d-x}{d-c}
\right)\right)
$$

**Rule Firing Strength (Min T-Norm)**

$$
\alpha_r =
\min\left(
\mu_{\mathrm{resp},i},
\mu_{\mathrm{mental},j},
\mu_{\mathrm{trauma},k}
\right)
$$

**Aggregation (Max S-Norm)**

$$
\mu_{\mathrm{agg}}(u)=
\max_{r=1,\ldots,27}
\left[
\min\left(
\alpha_r,
\mu_{\mathrm{cons},r}(u)
\right)
\right]
$$

**Centroid Defuzzification (COA)**

$$
U_{\mathrm{base}}=
\frac{
\displaystyle\sum_{m=0}^{200}u_m\mu_{\mathrm{agg}}(u_m)
}{
\displaystyle\sum_{m=0}^{200}\mu_{\mathrm{agg}}(u_m)
}
$$

**Output:** Base urgency score `U_base ∈ [0, 100]`.

---

### Phase 2 — Pawlak & Variable-Precision Rough Sets

**Indiscernibility Relation**

$$
\operatorname{IND}(C_{\mathrm{obs}})=
\left\{
(x,y)\in U\times U
\mid
\forall c\in C_{\mathrm{obs}},\ c(x)=c(y)
\right\}
$$

**Rough Membership Degree**

$$
\mu_{\mathrm{Rough}}(x,D_k)=
\frac{
\left|[x]_{C_{\mathrm{obs}}}\cap D_k\right|
}{
\left|[x]_{C_{\mathrm{obs}}}\right|
}
$$

**Lower Approximation (β = 0.75)**

$$
\underline{R}_{\beta}(D_k)=
\bigcup
\left\{
[x]_{C_{\mathrm{obs}}}
\mid
\mu_{\mathrm{Rough}}(x,D_k)\geq0.75
\right\}
$$

**Boundary Region Resolution**

If:

$$
\max_k\mu_{\mathrm{Rough}}(x,D_k)<0.75
$$

Then:

$$
KTAS_{\mathrm{final}}=
\begin{cases}
\min(K_{\mathrm{plausible}}),
& U_{\mathrm{base}}\geq70 \\[6pt]
\displaystyle\arg\max_k\mu_{\mathrm{Rough}}(x,D_k),
& U_{\mathrm{base}}<70
\end{cases}
$$

**Composite Priority Weight**

$$
W_p=
0.60U_{\mathrm{base}}
+
0.40\left(
100-20(KTAS_{\mathrm{final}}-1)
\right)
$$

**Output:** Final KTAS tier (1–5) and priority weight `W_p ∈ [0, 100]`.

---

### Phase 3 — Constrained Elitist Genetic Algorithm

**Total Chromosome Cost**

$$
J(C)=
\sum_{p=1}^{N}
\frac{W_p}{100}
\left(
1.5T_{\mathrm{pickup}}(p)
+
T_{\mathrm{hospital}}(p)
\right)
+
P_{\mathrm{bed}}(C)
+
P_{\mathrm{spec}}(C)
+
P_{\mathrm{golden}}(C)
$$

**Hospital Bed Penalty**

$$
P_{\mathrm{bed}}(C)=
\sum_{h=1}^{H}
5000\max\left(
0,
\operatorname{Load}(h)
-
\operatorname{Beds}_{\mathrm{avail}}(h)
\right)
$$

**Specialty Mismatch Penalty**

$$
P_{\mathrm{spec}}(C)=
1500\times
(\text{number of specialty mismatches})
$$

The penalty is doubled for KTAS 1–2 patients.

**Golden-Time Penalty**

$$
P_{\mathrm{golden}}(C)=
800(T_{\mathrm{total}}-45)
$$

Applied to critical patients exceeding the 45-minute threshold.

**Normalized Fitness**

$$
\operatorname{Fitness}(C)=
\frac{10000}{100+J(C)}
$$

**Output:** Optimized ambulance–patient–hospital assignments.

---

## 4. Running Through Terminal

Open two terminal windows.

### Terminal 1 — Backend (FastAPI & Soft Computing Engines)

```bash
cd prism-sc/backend
python -m uvicorn main:app --reload --port 8000
```

Backend API will be running at `http://localhost:8000`.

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
2. Go to [Render Dashboard](https://dashboard.render.com/) and click **New + → Web Service**.
3. Select your GitHub repository.
4. Fill in the service configuration:
   - **Name:** `prism-sc-backend`
   - **Root Directory:** `backend`
   - **Environment:** `Python 3`
   - **Build Command:** `pip install -r requirements.txt`
   - **Start Command:** `uvicorn main:app --host 0.0.0.0 --port $PORT`
5. Click **Create Web Service**. Once deployed, copy your Render service URL (e.g. `https://prism-sc-backend.onrender.com`).

### Step 2: Deploy Frontend on Vercel

1. Go to [Vercel Dashboard](https://vercel.com/) and click **Add New... → Project**.
2. Import your GitHub repository.
3. Configure the project settings:
   - **Root Directory:** Set to `frontend` (or leave default if using root `vercel.json`).
   - **Framework Preset:** `Vite`
4. Expand **Environment Variables** and add:
   - **Key:** `VITE_API_URL`
   - **Value:** `https://prism-sc-backend.onrender.com` (your Render URL from Step 1)
5. Click **Deploy**. Vercel will build and provide your live production URL (e.g. `https://prism-sc.vercel.app`).

---

## 6. Viva Voce Defense Matrix (Quick Reference)

| Question | Examiner's Focus | Your Mathematical & Engineering Defense |
|---|---|---|
| **Q1** | Why both Fuzzy Logic AND Rough Sets? Aren't both for uncertainty? | Fuzzy Logic and Rough Sets handle **mathematically orthogonal** uncertainties. Fuzzy Logic models **linguistic vagueness** in continuous human observations. Rough Sets model **indiscernibility and coarseness** caused by missing attributes (16+ unobserved clinical vitals). Neither can substitute the other. |
| **Q2** | Why not train an MLP Neural Network? | An MLP trained with median imputation on 13 missing features fabricates "normal" vitals for critical patients, causing dangerous **under-triage**. Rough Sets provide human-auditable IF-THEN rules, whereas an MLP is an opaque black box. |
| **Q3** | Why Mamdani instead of Takagi-Sugeno? | Takagi-Sugeno uses functional consequents. In medical dispatch, clinical tiers are linguistic (Non-Urgent to Critical Resus). Mamdani maintains interpretability in both antecedents and consequents. |
| **Q4** | Why Centroid of Area (COA) Defuzzification? | Mean-of-Maximum (MoM) only checks the highest peak. Centroid of Area integrates over the entire aggregated output for smoother urgency transitions. |
| **Q5** | Why VPRS (β = 0.75) instead of strict Pawlak? | Strict Pawlak Rough Sets can place an entire granule in the Boundary Region when records are inconsistent. VPRS with `β = 0.75` allows a defined degree of inconsistency while retaining a threshold for classification. |
| **Q6** | How does the GA prevent duplicate ambulance assignments? | Array `A` is encoded as a duplicate-free permutation subset of available ambulance IDs. Order-Preserving Crossover (OX1) and Swap Mutation preserve uniqueness, preventing ambulance double-booking. |

---

## 7. Project Invariants Verified

- [x] **Zero Telemetry Paradox:** Intake UI only takes 4 bystander cues; post-arrival vitals remain unobserved.
- [x] **Explicit Two-Stage Workflow:** Staging a call never alters hospital bed bars or ambulance routes until the pipeline is executed.
- [x] **Step-by-Step Viva Execution:** 3 dedicated step buttons for Phase 1 → Phase 2 → Phase 3 demonstration.
- [x] **Real Interactive Map + Offline Fallback:** Real NCT Delhi coordinates using OpenStreetMap (zero API key) and emergency arterial corridors, with seamless offline SVG fallback.
- [x] **Strict Progressive Disclosure:** High-contrast light academic theme, mathematical modals on demand, no formula walls.
