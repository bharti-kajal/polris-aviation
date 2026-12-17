CREATE DATABASE IF NOT EXISTS polaris_aviation;
USE polaris_aviation;

CREATE TABLE IF NOT EXISTS planning_runs (
  id BIGINT AUTO_INCREMENT PRIMARY KEY,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS run_legs (
  id BIGINT AUTO_INCREMENT PRIMARY KEY,
  run_id BIGINT NOT NULL,
  leg_id VARCHAR(64) NOT NULL,
  origin VARCHAR(32) NOT NULL,
  destination VARCHAR(32) NOT NULL,
  depart_min INT NOT NULL,
  arrive_min INT NOT NULL,
  FOREIGN KEY (run_id) REFERENCES planning_runs(id) ON DELETE CASCADE,
  UNIQUE KEY uq_run_leg (run_id, leg_id)
);

CREATE TABLE IF NOT EXISTS run_proposals (
  id BIGINT AUTO_INCREMENT PRIMARY KEY,
  run_id BIGINT NOT NULL,
  duty_id VARCHAR(64) NOT NULL,
  leg_ids JSON NOT NULL,
  FOREIGN KEY (run_id) REFERENCES planning_runs(id) ON DELETE CASCADE,
  UNIQUE KEY uq_run_duty (run_id, duty_id)
);

CREATE TABLE IF NOT EXISTS run_updates (
  id BIGINT AUTO_INCREMENT PRIMARY KEY,
  run_id BIGINT NOT NULL,
  seq_order INT NOT NULL,
  snapshot_name VARCHAR(64) NOT NULL,
  leg_id VARCHAR(64) NOT NULL,
  depart_min INT NOT NULL,
  arrive_min INT NOT NULL,
  FOREIGN KEY (run_id) REFERENCES planning_runs(id) ON DELETE CASCADE,
  UNIQUE KEY uq_run_snapshot (run_id, snapshot_name)
);

CREATE TABLE IF NOT EXISTS run_plans (
  id BIGINT AUTO_INCREMENT PRIMARY KEY,
  run_id BIGINT NOT NULL,
  seq_order INT NOT NULL,
  snapshot_name VARCHAR(64) NOT NULL,
  selected JSON NOT NULL,
  uncovered JSON NOT NULL,
  status ENUM('COMPLETE', 'PARTIAL') NOT NULL,
  FOREIGN KEY (run_id) REFERENCES planning_runs(id) ON DELETE CASCADE
);
