/**
 * pi-spec-gate — Interactive specification refinement extension for op-pi.
 *
 * Flow:
 * 1. User sends a message (input event)
 * 2. Extension checks if the request is "spec-worthy" (non-trivial implementation/refactor)
 * 3. If yes → enters spec-refinement mode, asks clarifying questions
 * 4. User answers → extension collects answers, builds structured spec
 * 5. Once spec is complete → injects spec into system prompt + transforms original input
 * 6. op-pi executes with full context
 *
 * The extension uses the LLM itself (via a tool call to itself) to:
 * - Classify whether input needs spec refinement
 * - Generate clarifying questions
 * - Synthesize answers into a structured spec
 */

import type { ExtensionAPI } from "@code-yeongyu/op-pi/sdk";
import { SpecSession, type SpecState } from "./session.js";
import { SPEC_GATE_PROMPT_SECTION } from "./prompt.js";
import { QUESTIONS_SCHEMA, type SpecQuestions } from "./schema.js";

// --- Configuration ---

interface SpecGateConfig {
	/** Minimum word count to trigger spec gate (shorter = trivial, skip) */
	minWords: number;
	/** Maximum clarifying questions per round */
	maxQuestions: number;
	/** Maximum rounds of clarification before forcing execution */
	maxRounds: number;
	/** Skip spec gate for these prefixes (e.g. "fix typo", "rename") */
	skipPrefixes: string[];
}

const DEFAULT_CONFIG: SpecGateConfig = {
	minWords: 5,
	maxQuestions: 5,
	maxRounds: 3,
	skipPrefixes: ["fix typo", "rename", "delete", "remove", "revert"],
};

// --- Extension Entry ---

export default function specGateExtension(pi: ExtensionAPI): void {
	const config = { ...DEFAULT_CONFIG };
	const sessions = new Map<string, SpecSession>();

	// Get or create spec session for current context
	function getSession(sessionId: string): SpecSession {
		let session = sessions.get(sessionId);
		if (!session) {
			session = new SpecSession(config);
			sessions.set(sessionId, session);
		}
		return session;
	}

	// --- Input Event: Intercept user input ---
	pi.on("input", async (event, ctx) => {
		const sessionId = ctx.sessionManager.getSessionId();
		const session = getSession(sessionId);

		// If we're in spec-refinement mode, treat input as answer to questions
		if (session.state === "collecting") {
			session.addAnswer(event.text);

			if (session.isComplete()) {
				// Spec is ready — transform input to include spec
				const spec = session.buildSpec();
				session.reset();
				return {
					action: "transform" as const,
					text: spec.transformedPrompt,
				};
			}

			// Need more answers — ask next question(s)
			const nextQuestions = session.getNextQuestions();
			pi.sendMessage({
				customType: "spec-gate-question",
				content: nextQuestions.map((q, i) => `**${i + 1}.** ${q}`).join("\n"),
				display: "inline",
			});
			return { action: "handled" as const };
		}

		// First message — should we gate this?
		if (!shouldGate(event.text, config)) {
			return { action: "continue" as const };
		}

		// Start spec refinement
		session.start(event.text);

		// Generate initial questions using the LLM (via system message)
		const questions = generateQuestions(event.text, config);
		session.setQuestions(questions);

		pi.sendMessage({
			customType: "spec-gate-start",
			content: [
				"🔍 **Spec Gate** — I need a few details before starting:",
				"",
				...questions.map((q, i) => `**${i + 1}.** ${q}`),
				"",
				"_Answer inline, or type `/skip-spec` to proceed without._",
			].join("\n"),
			display: "inline",
		});

		return { action: "handled" as const };
	});

	// --- before_agent_start: inject spec into system prompt ---
	pi.on("before_agent_start", async (event, ctx) => {
		const sessionId = ctx.sessionManager.getSessionId();
		const session = getSession(sessionId);

		if (session.hasSpec()) {
			const spec = session.getActiveSpec();
			return {
				systemPrompt: `${event.systemPrompt}\n\n${SPEC_GATE_PROMPT_SECTION}\n\n## Active Specification\n\n${spec}`,
			};
		}

		return {};
	});

	// --- /skip-spec command ---
	pi.registerCommand("skip-spec", {
		description: "Skip spec refinement and proceed with the original request",
		handler: async (args, ctx) => {
			const sessionId = ctx.sessionManager.getSessionId();
			const session = getSession(sessionId);

			if (session.state === "collecting") {
				const original = session.getOriginalPrompt();
				session.reset();
				pi.sendUserMessage(original);
			}
		},
	});

	// --- /spec command: show current spec ---
	pi.registerCommand("spec", {
		description: "Show the current active specification",
		handler: async (args, ctx) => {
			const sessionId = ctx.sessionManager.getSessionId();
			const session = getSession(sessionId);

			if (session.hasSpec()) {
				pi.sendMessage({
					customType: "spec-gate-display",
					content: session.getActiveSpec(),
					display: "inline",
				});
			} else {
				pi.sendMessage({
					customType: "spec-gate-display",
					content: "_No active specification._",
					display: "inline",
				});
			}
		},
	});
}

// --- Helpers ---

function shouldGate(text: string, config: SpecGateConfig): boolean {
	const lower = text.toLowerCase().trim();

	// Too short — probably trivial
	if (lower.split(/\s+/).length < config.minWords) return false;

	// Starts with skip prefix
	for (const prefix of config.skipPrefixes) {
		if (lower.startsWith(prefix)) return false;
	}

	// Contains implementation signals
	const implSignals = [
		"implement", "create", "build", "add", "refactor",
		"redesign", "migrate", "integrate", "만들어", "구현",
		"추가", "리팩토링", "설계",
	];

	return implSignals.some((signal) => lower.includes(signal));
}

function generateQuestions(prompt: string, config: SpecGateConfig): string[] {
	// Static question generation based on heuristics
	// In v2 this will use LLM classification
	const questions: string[] = [];

	// Always ask about scope
	questions.push("What files/modules should this touch? Any areas to avoid?");

	// Always ask about done criteria
	questions.push("What does 'done' look like? How will we verify it works?");

	// If implementation-like, ask about constraints
	if (/implement|create|build|add|만들어|구현|추가/.test(prompt.toLowerCase())) {
		questions.push("Any constraints or patterns to follow? (existing conventions, dependencies, etc.)");
	}

	// If refactor-like, ask about what to preserve
	if (/refactor|redesign|migrate|리팩토링/.test(prompt.toLowerCase())) {
		questions.push("What behavior must be preserved? Any breaking changes allowed?");
	}

	// If integration-like, ask about external dependencies
	if (/integrate|connect|hook|연동/.test(prompt.toLowerCase())) {
		questions.push("What's the external system/API? Any auth or rate limits to consider?");
	}

	return questions.slice(0, config.maxQuestions);
}
