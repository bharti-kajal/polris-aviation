#!/usr/bin/env node
"use strict";

const fs = require("node:fs");
const path = require("node:path");
const { planSchedule } = require("./planner");

function readInput(fileArg) {
  if (fileArg) {
    const resolved = path.resolve(process.cwd(), fileArg);
    return fs.readFileSync(resolved, "utf8");
  }
  return fs.readFileSync(0, "utf8");
}

function main() {
  const args = process.argv.slice(2);
  if (args.includes("--help") || args.includes("-h")) {
    console.log("Usage: node src/cli.js <input.json>");
    console.log("   or: cat input.json | node src/cli.js");
    process.exit(0);
  }

  const raw = readInput(args[0]);
  const parsed = JSON.parse(raw);
  const result = planSchedule(parsed);
  console.log(JSON.stringify(result, null, 2));
}

if (require.main === module) {
  main();
}

