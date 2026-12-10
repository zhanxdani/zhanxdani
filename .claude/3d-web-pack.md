# 3D Web Pack

The six agents in `agents/` and the four skills in `skills/` come from
[skinnye/3d-web-pack](https://github.com/skinnye/3d-web-pack) at commit `cabd221`,
copied unchanged under its MIT licence (`3d-web-pack.LICENSE`).

They are project-scoped: Claude Code loads them for sessions started in this repository.

| Agents | Skills |
| --- | --- |
| `threejs-architect`, `r3f-engineer`, `shader-artist`, `motion-choreographer`, `webgl-perf-auditor`, `asset-pipeline-engineer` | `/scaffold-3d-site`, `/optimize-3d-assets`, `/add-postprocessing`, `/scroll-3d-scene` |

The pack is prompts only. It contains no MCP server and no executable code.
