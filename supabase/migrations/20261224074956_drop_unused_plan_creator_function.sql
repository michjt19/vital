-- Cleanup 2026-12-23: private.keep_plan_creator() was the trigger function of training_plans and training_lanes. Both tables
-- went with 20261213083307_remove_trainer_features.sql and the function stayed behind. Checked before dropping: no trigger,
-- policy, function or other object uses it. RESTRICT (the default) refuses the drop if anything ever does.
drop function if exists private.keep_plan_creator();
