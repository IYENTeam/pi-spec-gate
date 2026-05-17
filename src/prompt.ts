/**
 * System prompt section injected when an active spec exists.
 */

export const SPEC_GATE_PROMPT_SECTION = `## Spec Gate (active)

A specification was collaboratively refined with the user before this turn.
The spec is appended below. Use it as your primary guidance:

- Follow the scope boundaries defined in the spec
- Meet the verification criteria specified
- Respect constraints and preservation requirements
- If the spec conflicts with the original request, the spec takes priority (it's the refined version)
- Report back against the spec's done criteria when complete`;
