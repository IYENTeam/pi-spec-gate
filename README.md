# pi-spec-gate

> Interactive specification refinement gate for op-pi.

Before op-pi starts coding, `spec-gate` asks the right questions to turn a vague request into a precise specification.

## Why

"Add a feature to do X" → op-pi codes something → wrong direction → waste.

With spec-gate:
"Add a feature to do X" → spec-gate asks 2-3 questions → structured spec → op-pi codes the right thing.

## Install

```bash
op-pi install git:github.com/IYENTeam/pi-spec-gate
```

## How It Works

```
User: "implement a caching layer for the API"
                    ↓
        [spec-gate intercepts]
                    ↓
🔍 Spec Gate — I need a few details:
1. What files/modules should this touch? Any areas to avoid?
2. What does 'done' look like? How will we verify it works?
3. Any constraints or patterns to follow?
                    ↓
User: "Only touch src/api/. Redis. Must pass existing tests."
                    ↓
        [spec assembled + injected]
                    ↓
op-pi executes with full spec context
```

## Triggers

Spec gate activates when:
- Message is ≥5 words (short = trivial, skip)
- Contains implementation signals: `implement`, `create`, `build`, `add`, `refactor`, `redesign`, `migrate`, `integrate`, `만들어`, `구현`, `추가`, `리팩토링`, `설계`

Skips when:
- Starts with: `fix typo`, `rename`, `delete`, `remove`, `revert`
- Message is a simple question or investigation

## Commands

| Command | Description |
|---------|-------------|
| `/skip-spec` | Skip refinement, proceed with original request |
| `/spec` | Show the current active specification |

## Configuration

In `~/.op-pi/agent/settings.json`:

```json
{
  "extensions": {
    "spec-gate": {
      "minWords": 5,
      "maxQuestions": 5,
      "maxRounds": 3,
      "skipPrefixes": ["fix typo", "rename", "delete", "remove", "revert"]
    }
  }
}
```

## Structured Spec Output

The refined spec is injected into the system prompt and appended to the user's transformed input:

```markdown
## Specification (refined from conversation)

### Original Request
implement a caching layer for the API

### Clarifications
**Q:** What files/modules should this touch? Any areas to avoid?
**A:** Only touch src/api/. Don't change the database layer.

**Q:** What does 'done' look like? How will we verify it works?
**A:** Redis caching for GET endpoints. Must pass existing test suite + new cache hit/miss tests.

**Q:** Any constraints or patterns to follow?
**A:** Use ioredis. Follow existing middleware pattern in src/api/middleware/.
```

## Roadmap

- **v0.1** (current): Heuristic-based question generation
- **v0.2**: LLM-based question generation (use the model to ask better questions)
- **v0.3**: Spec templates per project type (web, CLI, library)
- **v0.4**: Spec history + re-use for similar requests
- **v1.0**: Full loop — spec → execute → verify against spec → report

## License

MIT
