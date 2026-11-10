"""
test_suite.py — Comprehensive Unit & Integration Tests for PRISM-SC.
Tests all Soft Computing engines, edge cases, and API endpoints.
"""
import sys
import unittest
import numpy as np
from pathlib import Path

# Add backend directory to sys.path
backend_dir = str(Path(__file__).resolve().parent)
if backend_dir not in sys.path:
    sys.path.insert(0, backend_dir)

import data_loader
import phase1_mamdani_fis as p1
from phase2_rough_set_engine import RoughSetEngine
import phase3_ga_dispatcher as p3
import city_simulation as sim
import benchmark_engine as bm
import schemas
import main


class TestPhase1MamdaniFIS(unittest.TestCase):
    def test_low_urgency(self):
        """Normal symptoms in an adult should defuzzify to low/non-urgent urgency."""
        res = p1.run_mamdani_fis(x_resp=1.0, x_mental=1.0, x_trauma=1.0, x_age=30.0)
        self.assertLess(res["u_base"], 35.0)
        self.assertIn(res["risk_label"], ["Non-Urgent", "Low-Urgent"])
        self.assertEqual(len(res["fired_rules"]), 27)

    def test_critical_urgency(self):
        """Gasping breathing, unresponsive, severe trauma should defuzzify to Critical Resus."""
        res = p1.run_mamdani_fis(x_resp=9.5, x_mental=9.0, x_trauma=9.0, x_age=75.0)
        self.assertGreaterEqual(res["u_base"], 80.0)
        self.assertEqual(res["risk_label"], "Critical Resus")

    def test_centroid_monotonicity(self):
        """Increasing symptom severity must monotonically increase or preserve U_base."""
        u1 = p1.run_mamdani_fis(x_resp=2.0, x_mental=2.0, x_trauma=2.0, x_age=40.0)["u_base"]
        u2 = p1.run_mamdani_fis(x_resp=5.0, x_mental=5.0, x_trauma=5.0, x_age=40.0)["u_base"]
        u3 = p1.run_mamdani_fis(x_resp=8.5, x_mental=8.5, x_trauma=8.5, x_age=40.0)["u_base"]
        self.assertLess(u1, u2)
        self.assertLess(u2, u3)

    def test_specialty_routing_tags(self):
        """Visible severe trauma must route to TRAUMA_SURGERY."""
        res_trauma = p1.run_mamdani_fis(x_resp=2.0, x_mental=2.0, x_trauma=8.5, x_age=30.0)
        self.assertEqual(res_trauma["required_specialty"], "TRAUMA_SURGERY")

        res_resp = p1.run_mamdani_fis(x_resp=8.5, x_mental=2.0, x_trauma=1.0, x_age=30.0)
        self.assertEqual(res_resp["required_specialty"], "CARDIAC_RESPIRATORY")


class TestPhase2RoughSets(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.df, cls.src = data_loader.load_ktas_dataset()
        cls.re = RoughSetEngine(cls.df)

    def test_dataset_source(self):
        self.assertEqual(self.src, "Kaggle KTAS")
        self.assertEqual(len(self.df), 1267)

    def test_granules_and_approximations(self):
        # Classify an obvious healthy granule
        res_mild = self.re.classify("ADULT", "ALERT", "NONE_MINOR", "NORMAL_BREATHING", u_base=15.0)
        self.assertIn(res_mild["ktas_final"], [4, 5])
        self.assertIn(res_mild["region_type"], ["LOWER_APPROX", "BOUNDARY_REGION"])
        self.assertGreaterEqual(res_mild["matched_count"], 5)

        # Classify a severe granule
        res_crit = self.re.classify("ELDERLY", "PAIN_UNRESPONSIVE", "SEVERE_TRAUMA_HEMORRHAGE", "GASPING_CRITICAL", u_base=92.0)
        self.assertIn(res_crit["ktas_final"], [1, 2])

    def test_fuzzy_boundary_tie_breaking(self):
        """In a boundary region, high U_base (>= 70) must escalate cautiously to worst plausible."""
        # Find a granule with multiple classes
        res_low_u = self.re.classify("ADULT", "VERBAL_DROWSY", "MODERATE_INJURY", "LABORED_FAST", u_base=45.0)
        res_high_u = self.re.classify("ADULT", "VERBAL_DROWSY", "MODERATE_INJURY", "LABORED_FAST", u_base=85.0)
        if res_low_u["region_type"] == "BOUNDARY_REGION":
            self.assertLessEqual(res_high_u["ktas_final"], res_low_u["ktas_final"])

    def test_composite_priority_weight(self):
        res = self.re.classify("ADULT", "ALERT", "NONE_MINOR", "NORMAL_BREATHING", u_base=20.0)
        w_p = res["composite_weight"]
        self.assertGreaterEqual(w_p, 0.0)
        self.assertLessEqual(w_p, 100.0)


class TestPhase3GeneticAlgorithm(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.hospitals, cls.ambulances = sim.get_initial_city_state()

    def test_single_patient_dispatch(self):
        """Tests N=1 edge case without tuple/copy errors."""
        patients = [{
            "call_id": "CALL-001", "x_km": 10.0, "y_km": 10.0,
            "ktas_final": 1, "composite_weight": 95.0,
            "required_specialty": "TRAUMA_SURGERY"
        }]
        res = p3.run_ga_dispatcher(patients, self.ambulances, self.hospitals, pop_size=40, generations=20)
        self.assertEqual(len(res["assignments"]), 1)
        self.assertGreater(res["best_fitness"], 0)

    def test_zero_ambulance_double_booking(self):
        """Ensures that no ambulance is ever assigned twice (duplicate-free permutation constraint)."""
        patients = [
            {"call_id": f"C-{i}", "x_km": 2.0 + i*1.2, "y_km": 3.0 + i*0.8,
             "ktas_final": (i % 5) + 1, "composite_weight": 80.0 - i*3,
             "required_specialty": "GENERAL_ER"}
            for i in range(12)
        ]
        res = p3.run_ga_dispatcher(patients, self.ambulances, self.hospitals, pop_size=60, generations=30)
        assigned_ambs = [a["ambulance_id"] for a in res["assignments"]]
        self.assertEqual(len(assigned_ambs), len(set(assigned_ambs)), "Ambulance collision detected!")

    def test_monotonic_best_fitness(self):
        """Elitism must guarantee that best fitness across generations is non-decreasing."""
        patients = [
            {"call_id": f"C-{i}", "x_km": 5.0 + i*1.5, "y_km": 5.0 + i*1.2,
             "ktas_final": 2, "composite_weight": 85.0,
             "required_specialty": "TRAUMA_SURGERY"}
            for i in range(6)
        ]
        res = p3.run_ga_dispatcher(patients, self.ambulances, self.hospitals, pop_size=50, generations=30)
        history = res["generations_history"]
        best_fits = [h["best_fitness"] for h in history]
        for i in range(1, len(best_fits)):
            self.assertGreaterEqual(best_fits[i], best_fits[i-1] - 1e-6,
                                     f"Monotonic fitness violation at gen {i}: {best_fits[i]} < {best_fits[i-1]}")

    def test_over_subscription_handling(self):
        """When N > M (20 patients > 18 ambulances), it must dispatch top 18 without crashing."""
        patients = [
            {"call_id": f"C-{i}", "x_km": 1.0 + i*0.8, "y_km": 1.0 + i*0.8,
             "ktas_final": 3, "composite_weight": float(100 - i),
             "required_specialty": "GENERAL_ER"}
            for i in range(22)
        ]
        res = p3.run_ga_dispatcher(patients, self.ambulances, self.hospitals, pop_size=40, generations=15)
        self.assertEqual(len(res["assignments"]), len(self.ambulances))


class TestAPIEndpoints(unittest.TestCase):
    def setUp(self):
        main.reset_board()

    def test_api_checkpoint(self):
        root = main.api_root()
        self.assertEqual(root["status"], "online")
        self.assertEqual(root["service"], "PRISM-SC Backend Soft Computing Engine")
        self.assertEqual(root["mode"], "api_only")
        self.assertIn("endpoints", root)
        health = main.health_check()
        self.assertEqual(health["status"], "healthy")

    def test_system_status(self):
        status = main.system_status()
        self.assertEqual(status["dataset_source"], "Kaggle KTAS")
        self.assertEqual(status["dataset_records"], 1267)
        self.assertEqual(len(status["hospitals"]), 6)
        self.assertEqual(len(status["ambulances"]), 18)

    def test_full_pipeline_execution(self):
        # Stage Highway Pileup preset (8 calls)
        res_stg = main.stage_preset(schemas.PresetScenarioRequest(scenario="highway_pileup"))
        self.assertEqual(res_stg["staged_count"], 8)

        # Execute full pipeline
        res_exec = main.execute_all(schemas.PipelineRunRequest(pop_size=40, generations=20))
        self.assertEqual(len(res_exec["ga_result"]["assignments"]), 8)

        # Check hospital bed allocations updated
        total_assigned = sum(h["new_ga_assigned"] for h in res_exec["hospitals"])
        self.assertEqual(total_assigned, 8)

    def test_step_by_step_and_rerun_resilience(self):
        """Step-by-step Viva Voce execution and re-execution must not lock or fail."""
        main.reset_board()
        main.stage_preset(schemas.PresetScenarioRequest(scenario="highway_pileup"))
        
        # Step 1: Fuzzy FIS
        r1 = main.run_phase1()
        self.assertTrue(all(c["status"] == "PHASE1_FUZZIFIED" for c in r1["calls"]))
        
        # Step 2: Rough Set
        r2 = main.run_phase2()
        self.assertTrue(all(c["status"] == "PHASE2_TRIAGED" for c in r2["calls"]))
        
        # Step 3: GA Route
        r3 = main.run_phase3(schemas.PipelineRunRequest(pop_size=30, generations=10))
        self.assertTrue(all(c["status"] == "PHASE3_DISPATCHED" for c in r3["calls"]))
        
        # Re-running Step 1 on dispatched calls must safely reset downstream state
        r_rerun = main.run_phase1()
        self.assertTrue(all(c["status"] == "PHASE1_FUZZIFIED" for c in r_rerun["calls"]))
        self.assertTrue(all(a["status"] == "IDLE" for a in r_rerun["ambulances"]))
        self.assertTrue(all(h["new_ga_assigned"] == 0 for h in r_rerun["hospitals"]))

    def test_call_deletion_releases_allocations(self):
        """Deleting a dispatched call must free its assigned ambulance and hospital bed."""
        main.reset_board()
        main.stage_preset(schemas.PresetScenarioRequest(scenario="highway_pileup"))
        main.execute_all(schemas.PipelineRunRequest(pop_size=30, generations=10))
        
        dispatched_call = main.staged_calls[0]
        call_id = dispatched_call["call_id"]
        amb_id = dispatched_call["phase3_result"]["ambulance_id"]
        hosp_id = dispatched_call["phase3_result"]["hospital_id"]
        
        # Verify ambulance was dispatched
        amb = next(a for a in main.current_ambulances if a["id"] == amb_id)
        self.assertEqual(amb["status"], "DISPATCHED")
        
        # Delete call
        res_del = main.remove_call(call_id)
        self.assertEqual(len(res_del["calls"]), 7)
        
        # Ambulance must now be IDLE
        amb_after = next(a for a in res_del["ambulances"] if a["id"] == amb_id)
        self.assertEqual(amb_after["status"], "IDLE")

    def test_empty_queue_safety(self):
        """Pipeline endpoints must handle an empty queue gracefully without crashing."""
        main.reset_board()
        self.assertEqual(len(main.staged_calls), 0)
        
        r1 = main.run_phase1()
        self.assertTrue(r1["success"])
        
        r2 = main.run_phase2()
        self.assertTrue(r2["success"])
        
        r3 = main.run_phase3()
        self.assertTrue(r3["success"])
        
        r_all = main.execute_all()
        self.assertTrue(r_all["success"])

    def test_viva_benchmark_suite(self):
        benchmarks = main.viva_benchmarks()
        self.assertIn("nn_comparison", benchmarks)
        self.assertIn("nurse_comparison", benchmarks)
        self.assertIn("ga_vs_greedy", benchmarks)
        # Ensure MLP under-triage metric is present
        self.assertGreater(benchmarks["nn_comparison"]["mlp_imputed"]["critical_undertriage_rate_pct"], 0)

    def test_jsonable_encoder_compatibility_all_scenarios(self):
        """Destructive check: ensure zero NumPy serialization exceptions across all scenarios."""
        from fastapi.encoders import jsonable_encoder
        
        # Test system status serialization
        status = main.system_status()
        enc_status = jsonable_encoder(status)
        self.assertIsInstance(enc_status, dict)

        for scn in ["highway_pileup", "industrial_leak", "monsoon_surge"]:
            stg = main.stage_preset(schemas.PresetScenarioRequest(scenario=scn))
            enc_stg = jsonable_encoder(stg)
            self.assertTrue(enc_stg["success"])
            
            res = main.execute_all(schemas.PipelineRunRequest(pop_size=30, generations=10))
            enc_res = jsonable_encoder(res)
            self.assertTrue(enc_res["success"])
            self.assertIn("assignments", enc_res["ga_result"])
            self.assertIn("penalty_detail", enc_res["ga_result"])
            self.assertIn("gene_map", enc_res["ga_result"])

    def test_extreme_inputs_and_bounds_checking(self):
        """Verify boundary clinical cues and coordinates are handled safely."""
        from fastapi.encoders import jsonable_encoder

        main.reset_board()
        # Infant patient with minimum vitals
        call_infant = main.stage_call(schemas.BystanderCallInput(
            x_km=0.0, y_km=0.0, age_years=0.5, breathing_score=0.0,
            consciousness_score=0.0, trauma_score=0.0, chief_complaint_tag="GENERAL_ER"
        ))
        self.assertTrue(call_infant["success"])

        # Centenarian patient with maximum trauma
        call_elderly = main.stage_call(schemas.BystanderCallInput(
            x_km=20.0, y_km=20.0, age_years=115.0, breathing_score=10.0,
            consciousness_score=10.0, trauma_score=10.0, chief_complaint_tag="TRAUMA_SURGERY"
        ))
        self.assertTrue(call_elderly["success"])

        res = main.execute_all(schemas.PipelineRunRequest(pop_size=20, generations=5))
        enc = jsonable_encoder(res)
        self.assertEqual(len(enc["ga_result"]["assignments"]), 2)

    def test_empty_ga_direct_call_contract(self):
        """Directly calling run_ga_dispatcher with 0 patients must return all required keys."""
        res = p3.run_ga_dispatcher([], sim.AMBULANCES, sim.HOSPITALS)
        for key in ["assignments", "best_fitness", "min_cost", "generations_history",
                    "penalty_detail", "hospital_loads", "greedy_comparison", "gene_map"]:
            self.assertIn(key, res, f"Missing key '{key}' in empty GA result")


if __name__ == "__main__":
    unittest.main(verbosity=2)

