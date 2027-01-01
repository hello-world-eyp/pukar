## graphify

This project has a knowledge graph at graphify-out/ with god nodes, community structure, and cross-file relationships.

Rules:
- When graphify-out/graph.json exists, run `graphify query "<question>"` before your first grep, search or source-file read for a codebase question, and put this rule in every subagent prompt that explores code. Read raw files only for lines the graph or an earlier read already located. Use `graphify path "<A>" "<B>"` for relationships and `graphify explain "<concept>"` for focused concepts. These return a scoped subgraph, usually much smaller than GRAPH_REPORT.md or raw grep output.
- If graphify-out/wiki/index.md exists, use it for broad navigation instead of raw source browsing.
- Read graphify-out/GRAPH_REPORT.md only for broad architecture review or when query/path/explain do not surface enough context.
- After modifying code, run `graphify update .` to keep the graph current (AST-only, no API cost).
- A committed graphify-out/graph.json is rewritten whole on every build, so a large diff to it in a pull request is expected. Do not flag it as churn or suggest skipping the graph rebuild or its hooks.

## Development Workflow & Quality Standards

Rules:
- **Superpowers by default:** Always invoke `using-superpowers` and the relevant Superpowers skills (e.g., `brainstorming` for features, `systematic-debugging` for bugs, `test-driven-development` before implementation, `verification-before-completion` before claiming completion) on coding tasks.
- **UI/UX design:** Use the `ui-ux-pro-max` skill whenever creating or modifying UI components, layouts, or styling.
- **TDD & comprehensive testing:** Prefer test-driven development (write failing tests first, implement, then refactor) and maintain comprehensive tests covering unit, integration, edge-case, and regression scenarios.
- **Dependency security:** Whenever adding, updating, or using libraries/dependencies, check for known security issues (e.g., `npm audit`) and patch vulnerabilities.
- **Pre-push verification:** Before pushing to `main`, verify that the implementation matches the initial requirements and that tests and the production build pass (`npx vitest run` / relevant suite and `npm run build`).
- **Pair-programming review on major upgrades:** Whenever doing a major upgrade or significant change, spawn a dedicated subagent to perform a code quality review and suggest improvements. The primary agent then applies the agreed improvements, re-runs verification (tests + build), and only then pushes to `main`.
