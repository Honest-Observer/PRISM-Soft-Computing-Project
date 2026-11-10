"""
phase3_ga_dispatcher.py
Constrained Elitist Genetic Algorithm for city-wide ambulance dispatch.

Chromosome encoding:
  A: Ambulance gene array — duplicate-free permutation of N ambulance IDs
  B: Hospital gene array  — each gene h_p ∈ {0, …, H-1}

Fitness = 10000 / (100 + J(C))   [higher is better]
Cost J(C) includes:
  - Urgency-weighted travel time (pickup + hospital legs)
  - Hard penalty: hospital bed overflow (5000 per bed)
  - Hard penalty: specialty mismatch (1500 per mismatch; 2x for KTAS 1-2)
  - Golden-hour violation for KTAS 1-2 (800 per extra minute beyond 45 min)

Also computes a Greedy Nearest-Ambulance FCFS baseline for Tab 3 comparison.
"""
import numpy as np
from typing import Optional


AMBULANCE_SPEED_KPH = 40.0  # km/h average urban speed
GOLDEN_HOUR_LIMIT   = 45.0  # minutes for KTAS 1-2 patients

PENALTY_BED_OVERFLOW      = 5000.0
PENALTY_SPECIALTY_MISMATCH = 1500.0
PENALTY_SPECIALTY_CRITICAL_MULT = 2.0
PENALTY_GOLDEN_HOUR_PER_MIN    = 800.0


def _euclidean_time(x1, y1, x2, y2, traffic_mult):
    """Travel time in minutes between two (km) coordinates."""
    dist = np.sqrt((x2 - x1)**2 + (y2 - y1)**2)
    return traffic_mult * (dist / AMBULANCE_SPEED_KPH) * 60.0


def _compute_cost(chromosome_A, chromosome_B, patients, ambulances, hospitals,
                  traffic_mult):
    """
    Compute total cost J(C) for one chromosome.
    chromosome_A: list of ambulance indices (0-based into ambulances list)
    chromosome_B: list of hospital indices (0-based into hospitals list)
    """
    n = len(patients)
    total_cost = 0.0
    hospital_loads = np.zeros(len(hospitals), dtype=int)

    for p in range(n):
        amb_idx = chromosome_A[p]
        hosp_idx = chromosome_B[p]
        pat = patients[p]
        amb = ambulances[amb_idx]
        hosp = hospitals[hosp_idx]

        t_pickup = _euclidean_time(amb["x_km"], amb["y_km"],
                                   pat["x_km"], pat["y_km"], traffic_mult)
        t_hospital = _euclidean_time(pat["x_km"], pat["y_km"],
                                     hosp["x_km"], hosp["y_km"], traffic_mult)
        t_total = t_pickup + t_hospital

        w_p = pat["composite_weight"] / 100.0
        ktas = pat["ktas_final"]

        # Urgency-weighted time (1.5x weight on pickup leg — fast reach matters most)
        total_cost += w_p * (1.5 * t_pickup + t_hospital)

        # Golden-hour penalty for KTAS 1 or 2
        if ktas <= 2 and t_total > GOLDEN_HOUR_LIMIT:
            total_cost += PENALTY_GOLDEN_HOUR_PER_MIN * (t_total - GOLDEN_HOUR_LIMIT)

        # Specialty mismatch penalty
        required_spec = pat.get("required_specialty", "GENERAL_ER")
        if required_spec not in hosp.get("specialties", []):
            mult = PENALTY_SPECIALTY_CRITICAL_MULT if ktas <= 2 else 1.0
            total_cost += PENALTY_SPECIALTY_MISMATCH * mult

        hospital_loads[hosp_idx] += 1

    # Bed overflow penalty
    for h_idx, hosp in enumerate(hospitals):
        open_beds = hosp.get("open_beds", hosp.get("total_beds", 5) - hosp.get("occupied_baseline", 0))
        overflow = max(0, hospital_loads[h_idx] - open_beds)
        total_cost += PENALTY_BED_OVERFLOW * overflow

    return total_cost, hospital_loads


def _fitness(cost):
    return 10000.0 / (100.0 + cost)


# ─── Crossover & Mutation ─────────────────────────────────────────────────────

def _ox1_crossover(parent_a, parent_b, m_ambulances=18):
    """Order-Preserving (OX1) crossover for permutation arrays."""
    parent_a = list(parent_a)
    parent_b = list(parent_b)
    n = len(parent_a)
    if n <= 1:
        return list(parent_a)
    c1, c2 = sorted(np.random.choice(n, 2, replace=False))
    child = [-1] * n
    child[c1:c2+1] = parent_a[c1:c2+1]
    in_child = set(child[c1:c2+1])
    fill = [x for x in parent_b if x not in in_child]
    needed = n - (c2 - c1 + 1)
    if len(fill) < needed:
        unused = [a for a in range(m_ambulances) if a not in in_child and a not in fill]
        fill.extend(unused)
    j = 0
    for i in list(range(c2+1, n)) + list(range(0, c1)):
        if j < len(fill):
            child[i] = fill[j]
            j += 1
        else:
            avail = [a for a in range(m_ambulances) if a not in set(child)]
            child[i] = avail[0] if avail else (i % m_ambulances)
    return child


def _uniform_crossover_b(parent_a, parent_b, rate=0.5):
    """Uniform crossover for hospital assignment arrays."""
    parent_a = list(parent_a)
    parent_b = list(parent_b)
    n = len(parent_a)
    mask = np.random.rand(n) < rate
    child = np.where(mask, parent_a, parent_b)
    return child.tolist()


def _swap_mutation_a(arr, m_ambulances=18):
    """Swap two positions in the ambulance permutation or swap with an idle standby unit."""
    arr = list(arr)
    n = len(arr)
    if n <= 1:
        return arr
    if np.random.rand() < 0.5 and n < m_ambulances:
        idle = list(set(range(m_ambulances)) - set(arr))
        if idle:
            idx = np.random.randint(n)
            arr[idx] = int(np.random.choice(idle))
            return arr
    if n >= 2:
        i, j = np.random.choice(n, 2, replace=False)
        arr[i], arr[j] = arr[j], arr[i]
    return arr


def _capacity_mutation_b(arr, hospitals, hospital_loads):
    """Reassign one gene to the least loaded hospital."""
    arr = list(arr)
    if len(arr) == 0 or len(hospitals) == 0:
        return arr
    idx = np.random.randint(len(arr))
    # Pick hospital with most available beds
    best_h = int(np.argmax([
        h.get("open_beds", h.get("total_beds", 5) - h.get("occupied_baseline", 0)) - (hospital_loads[i] if i < len(hospital_loads) else 0)
        for i, h in enumerate(hospitals)
    ]))
    arr[idx] = best_h
    return arr


# ─── Greedy FCFS baseline ─────────────────────────────────────────────────────

def greedy_fcfs_baseline(patients, ambulances, hospitals, traffic_mult=1.0):
    """
    Naive First-Come-First-Served Nearest-Ambulance assignment:
    For each patient (in order of arrival), assign the nearest idle ambulance
    and the nearest hospital with an open bed and matching specialty.
    """
    n = len(patients)
    H = len(hospitals)
    idle_ambs = list(range(len(ambulances)))
    hosp_loads = [0] * H
    assignments = []
    total_cost = 0.0
    golden_violations = 0
    specialty_mismatches = 0
    bed_overflows = 0
    critical_times = []

    for p_idx, pat in enumerate(patients):
        # Find nearest idle ambulance
        if not idle_ambs:
            # Reuse any ambulance if all busy
            idle_ambs = list(range(len(ambulances)))
        nearest_amb = min(idle_ambs,
                          key=lambda a: np.sqrt((ambulances[a]["x_km"] - pat["x_km"])**2 +
                                                (ambulances[a]["y_km"] - pat["y_km"])**2))
        idle_ambs.remove(nearest_amb)

        # Find nearest hospital with matching specialty and open bed
        required = pat.get("required_specialty", "GENERAL_ER")
        def hosp_score(h_idx):
            h = hospitals[h_idx]
            spec_ok = required in h.get("specialties", [])
            open_beds = h.get("open_beds", h.get("total_beds", 5) - h.get("occupied_baseline", 0))
            has_bed = hosp_loads[h_idx] < open_beds
            dist = np.sqrt((h["x_km"] - pat["x_km"])**2 + (h["y_km"] - pat["y_km"])**2)
            return dist + (0 if (spec_ok and has_bed) else 999)

        best_hosp = min(range(H), key=hosp_score)
        hosp_loads[best_hosp] += 1

        amb = ambulances[nearest_amb]
        hosp = hospitals[best_hosp]
        t_pickup = _euclidean_time(amb["x_km"], amb["y_km"],
                                   pat["x_km"], pat["y_km"], traffic_mult)
        t_hosp = _euclidean_time(pat["x_km"], pat["y_km"],
                                 hosp["x_km"], hosp["y_km"], traffic_mult)
        t_total = round(t_pickup + t_hosp, 2)

        ktas = pat["ktas_final"]
        if ktas <= 2:
            critical_times.append(t_total)
            if t_total > GOLDEN_HOUR_LIMIT:
                golden_violations += 1

        if required not in hosp.get("specialties", []):
            specialty_mismatches += 1
        open_beds = hosp.get("open_beds", hosp.get("total_beds", 5) - hosp.get("occupied_baseline", 0))
        if hosp_loads[best_hosp] > open_beds:
            bed_overflows += 1

        total_cost += (pat["composite_weight"] / 100.0) * (1.5 * t_pickup + t_hosp)

        assignments.append({
            "patient_id": pat["call_id"],
            "ambulance_id": ambulances[nearest_amb]["id"],
            "hospital_id": hosp["id"],
            "hospital_name": hosp["name"],
            "t_pickup": float(round(t_pickup, 2)),
            "t_hospital": float(round(t_hosp, 2)),
            "t_total": float(t_total),
            "ktas_final": int(ktas),
        })

    golden_compliance = (
        float(round(100.0 * (1 - golden_violations / max(1, len(critical_times))), 1))
        if critical_times else 100.0
    )
    avg_critical = float(round(float(np.mean(critical_times)), 2)) if critical_times else 0.0

    return {
        "assignments": assignments,
        "golden_compliance_pct": float(golden_compliance),
        "bed_overflows": int(bed_overflows),
        "specialty_mismatches": int(specialty_mismatches),
        "avg_critical_time_min": float(avg_critical),
        "total_cost": float(round(total_cost, 2)),
    }


# ─── Main GA dispatcher ───────────────────────────────────────────────────────

def run_ga_dispatcher(patients: list, ambulances: list, hospitals: list,
                      traffic_mult: float = 1.0,
                      pop_size: int = 80,
                      generations: int = 60,
                      crossover_rate: float = 0.85,
                      mutation_rate: float = 0.15) -> dict:
    """
    Runs the Constrained Elitist Genetic Algorithm.
    Returns full result dict for the API and UI.
    """
    M = len(ambulances)
    H = len(hospitals)
    if len(patients) > M:
        patients = sorted(patients, key=lambda p: p.get("composite_weight", 0), reverse=True)[:M]
    n = len(patients)

    if n == 0 or M == 0 or H == 0:
        return {
            "assignments": [],
            "best_fitness": 0.0,
            "min_cost": 0.0,
            "generations_history": [],
            "penalty_detail": {
                "bed_overflows": 0,
                "specialty_mismatches": 0,
                "golden_hour_violations": 0,
                "avg_critical_time_min": 0.0,
                "golden_compliance_pct": 100.0,
            },
            "hospital_loads": {str(h["id"]): 0 for h in hospitals},
            "greedy_comparison": {
                "assignments": [],
                "golden_compliance_pct": 100.0,
                "bed_overflows": 0,
                "specialty_mismatches": 0,
                "avg_critical_time_min": 0.0,
                "total_cost": 0.0,
            },
            "gene_map": {
                "ambulance_genes": [],
                "hospital_genes": [],
            },
        }

    n_elite = max(1, int(0.05 * pop_size))

    # ─── Initialize population ────────────────────────────────────────────
    rng = np.random.default_rng()

    def random_chromosome():
        A = list(rng.choice(M, n, replace=False))
        B = rng.integers(0, H, n).tolist()
        return A, B

    def heuristic_chromosome():
        """10% of initial population seeded with nearest-ambulance heuristic."""
        A = []
        used = set()
        for p_idx, pat in enumerate(patients):
            dists = [np.sqrt((ambulances[a]["x_km"] - pat["x_km"])**2 +
                             (ambulances[a]["y_km"] - pat["y_km"])**2)
                     if a not in used else 1e9 for a in range(M)]
            best = int(np.argmin(dists))
            A.append(best)
            used.add(best)
        B = []
        for p_idx, pat in enumerate(patients):
            req = pat.get("required_specialty", "GENERAL_ER")
            dists = [np.sqrt((hospitals[h]["x_km"] - pat["x_km"])**2 +
                             (hospitals[h]["y_km"] - pat["y_km"])**2) +
                     (0 if req in hospitals[h].get("specialties", []) else 500)
                     for h in range(H)]
            B.append(int(np.argmin(dists)))
        return A, B

    n_heuristic = max(1, pop_size // 10)
    population = []
    for _ in range(n_heuristic):
        population.append(heuristic_chromosome())
    for _ in range(pop_size - n_heuristic):
        population.append(random_chromosome())

    generations_history = []
    best_overall_A, best_overall_B = population[0]
    best_overall_cost, _ = _compute_cost(best_overall_A, best_overall_B,
                                         patients, ambulances, hospitals, traffic_mult)

    # ─── Evolution loop ────────────────────────────────────────────────────
    for gen in range(generations):
        # Evaluate fitness
        costs = []
        loads_list = []
        for A, B in population:
            c, ld = _compute_cost(A, B, patients, ambulances, hospitals, traffic_mult)
            costs.append(c)
            loads_list.append(ld)
        fitnesses = [_fitness(c) for c in costs]

        best_idx = int(np.argmin(costs))
        gen_best_cost = costs[best_idx]
        gen_mean_fitness = float(np.mean(fitnesses))
        gen_best_fitness = _fitness(gen_best_cost)

        if gen_best_cost < best_overall_cost:
            best_overall_cost = gen_best_cost
            best_overall_A = list(population[best_idx][0])
            best_overall_B = list(population[best_idx][1])

        generations_history.append({
            "generation": int(gen + 1),
            "best_fitness": float(round(float(gen_best_fitness), 4)),
            "mean_fitness": float(round(float(gen_mean_fitness), 4)),
            "best_cost": float(round(float(gen_best_cost), 2)),
        })

        # Elitism: keep top n_elite
        sorted_idxs = np.argsort(costs)
        new_pop = [population[i] for i in sorted_idxs[:n_elite]]

        # Tournament selection + crossover + mutation
        while len(new_pop) < pop_size:
            # Tournament selection
            def tournament():
                competitors = rng.integers(0, pop_size, 4).tolist()
                return population[min(competitors, key=lambda i: costs[i])]

            p1_A, p1_B = tournament()
            p2_A, p2_B = tournament()

            # Crossover
            if rng.random() < crossover_rate:
                c_A = _ox1_crossover(p1_A, p2_A, M)
                c_B = _uniform_crossover_b(np.array(p1_B), np.array(p2_B))
            else:
                c_A = list(p1_A)
                c_B = list(p1_B)

            # Mutation
            if rng.random() < mutation_rate:
                c_A = _swap_mutation_a(c_A, M)
            if rng.random() < mutation_rate:
                # Pick the hospital loads from the best chromosome to guide mutation
                best_loads = loads_list[best_idx]
                c_B = _capacity_mutation_b(c_B, hospitals, best_loads)

            new_pop.append((c_A, c_B))

        population = new_pop

    # ─── Final evaluation of best chromosome ──────────────────────────────
    best_cost, best_loads = _compute_cost(best_overall_A, best_overall_B,
                                           patients, ambulances, hospitals, traffic_mult)
    best_fitness = _fitness(best_cost)

    assignments = []
    golden_violations = 0
    specialty_mismatches = 0
    critical_times = []
    for p_idx, pat in enumerate(patients):
        amb_idx = best_overall_A[p_idx]
        h_idx   = best_overall_B[p_idx]
        amb  = ambulances[amb_idx]
        hosp = hospitals[h_idx]
        t_pickup = _euclidean_time(amb["x_km"], amb["y_km"],
                                   pat["x_km"], pat["y_km"], traffic_mult)
        t_hosp   = _euclidean_time(pat["x_km"], pat["y_km"],
                                   hosp["x_km"], hosp["y_km"], traffic_mult)
        t_total  = round(t_pickup + t_hosp, 2)
        ktas = pat["ktas_final"]
        required = pat.get("required_specialty", "GENERAL_ER")
        spec_ok = required in hosp.get("specialties", [])
        if ktas <= 2:
            critical_times.append(t_total)
            if t_total > GOLDEN_HOUR_LIMIT:
                golden_violations += 1
        if not spec_ok:
            specialty_mismatches += 1

        assignments.append({
            "patient_id": str(pat["call_id"]),
            "ambulance_id": str(amb["id"]),
            "ambulance_idx": int(amb_idx),
            "hospital_id": str(hosp["id"]),
            "hospital_name": str(hosp["name"]),
            "hospital_idx": int(h_idx),
            "t_pickup": float(round(t_pickup, 2)),
            "t_hospital": float(round(t_hosp, 2)),
            "t_total": float(t_total),
            "ktas_final": int(ktas),
            "specialty_match": bool(spec_ok),
            "required_specialty": str(required),
        })

    bed_overflows = int(sum(max(0, best_loads[h] - hospitals[h].get("open_beds", hospitals[h].get("total_beds", 5) - hospitals[h].get("occupied_baseline", 0)))
                            for h in range(H)))
    golden_compliance = (
        float(round(100.0 * (1 - golden_violations / max(1, len(critical_times))), 1))
        if critical_times else 100.0
    )
    avg_critical = float(round(float(np.mean(critical_times)), 2)) if critical_times else 0.0

    # Build hospital_loads dict for the UI
    hospital_loads = {
        str(hospitals[h]["id"]): int(best_loads[h]) for h in range(H)
    }

    # Greedy FCFS baseline for comparison
    greedy = greedy_fcfs_baseline(patients, ambulances, hospitals, traffic_mult)

    # Penalty breakdown for best chromosome
    penalty_detail = {
        "bed_overflows": int(bed_overflows),
        "specialty_mismatches": int(specialty_mismatches),
        "golden_hour_violations": int(golden_violations),
        "avg_critical_time_min": float(avg_critical),
        "golden_compliance_pct": float(golden_compliance),
    }

    return {
        "assignments": assignments,
        "best_fitness": float(round(float(best_fitness), 4)),
        "min_cost": float(round(float(best_cost), 2)),
        "generations_history": generations_history,
        "penalty_detail": penalty_detail,
        "hospital_loads": hospital_loads,
        "greedy_comparison": greedy,
        "gene_map": {
            "ambulance_genes": [int(x) for x in best_overall_A],
            "hospital_genes": [int(x) for x in best_overall_B],
        },
    }

