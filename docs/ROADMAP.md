# oh-my-opennewma Roadmap

## v0.1.0-mvp — Blueprint Foundation **(current)**

- [x] `oh-my-opennewma` brand (package, binary, configs)
- [x] CLI: `install`, `doctor` subcommands
- [x] Zod schema + validation with 中文 error messages
- [x] Bilingual agents (zh-CN + en)
- [x] Codegraph dependency self-check
- [x] Run tracking (`run.json` + `events.jsonl` in `.oh-my-opennewma/runs/`)
- [x] Legacy omo-slim config detection + migration hints
- [x] Minimal plugin bootstrap

**MVP boundary:** Single product blueprint • manual agent config • local run tracking

---

## Phase 2: Workflow Runtime

**Change:** `add-workflow-runtime`

- [ ] Training task lifecycle management
- [ ] Model checkpoints + artifact storage
- [ ] Template-based task scaffolding
- [ ] Workflow presets (fine-tune / eval / inference)
- [ ] Resource quota and scheduling hints

---

## Phase 3: Observability + Review

**Change:** `add-observability-and-review`

- [ ] Run dashboard (TUI sidebar)
- [ ] Real-time metrics streaming
- [ ] Event timeline visualization
- [ ] Review annotations + scoring
- [ ] Export reports (JSON/Markdown/PDF)

---

## Phase 4: Learning Loop

**Change:** `add-learning-loop`

- [ ] Feedback collection from review scores
- [ ] Prompt optimization suggestions
- [ ] Agent performance analytics
- [ ] A/B config comparison
- [ ] Automated improvement proposals
