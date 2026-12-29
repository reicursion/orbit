# AGENTS.md — Helios Universal Repo Instructions

This repository is part of `reicursion`'s **Helios** AI Collaboration OS.

## Session Start (Read First)
1. Read `.helios/STATE.md` for this repo's architecture, commands, and current milestone.
2. Read `.helios/HANDOFF.md` for the latest explicit checkpoint left by the previous AI agent.

## Session End (Explicit Handoff)
When the user asks to **handoff**, **checkpoint**, or **wrap up** work in this repo:
1. Update `.helios/HANDOFF.md` with:
   - Date, Outgoing Agent, Session Goal
   - Completed work & exact files touched
   - Key decisions made
   - Open questions / blockers
   - Exact next step for the incoming agent
2. Update `.helios/STATE.md` only if architecture, stack, commands, or milestones changed.
