/**
 * Spec refinement session state machine.
 *
 * States:
 * - idle: no active spec refinement
 * - collecting: asking questions and collecting answers
 * - ready: spec assembled, waiting to be consumed
 */

export type SpecState = "idle" | "collecting" | "ready";

interface SpecConfig {
	maxQuestions: number;
	maxRounds: number;
}

interface CollectedSpec {
	originalPrompt: string;
	questions: string[];
	answers: string[];
	round: number;
}

export class SpecSession {
	state: SpecState = "idle";
	private config: SpecConfig;
	private collected: CollectedSpec | null = null;
	private activeSpec: string | null = null;
	private questionIndex = 0;

	constructor(config: SpecConfig) {
		this.config = config;
	}

	start(originalPrompt: string): void {
		this.state = "collecting";
		this.collected = {
			originalPrompt,
			questions: [],
			answers: [],
			round: 1,
		};
		this.questionIndex = 0;
	}

	setQuestions(questions: string[]): void {
		if (!this.collected) return;
		this.collected.questions = questions;
	}

	addAnswer(text: string): void {
		if (!this.collected) return;
		this.collected.answers.push(text);
		this.questionIndex++;
	}

	isComplete(): boolean {
		if (!this.collected) return false;
		// Complete when all questions answered OR max rounds hit
		return (
			this.collected.answers.length >= this.collected.questions.length ||
			this.collected.round >= this.config.maxRounds
		);
	}

	getNextQuestions(): string[] {
		if (!this.collected) return [];
		const remaining = this.collected.questions.slice(this.questionIndex);
		return remaining.slice(0, 3); // Max 3 at a time
	}

	getOriginalPrompt(): string {
		return this.collected?.originalPrompt ?? "";
	}

	buildSpec(): { transformedPrompt: string } {
		if (!this.collected) {
			return { transformedPrompt: "" };
		}

		const { originalPrompt, questions, answers } = this.collected;

		// Build structured spec document
		const specLines = [
			"## Specification (refined from conversation)",
			"",
			"### Original Request",
			originalPrompt,
			"",
			"### Clarifications",
		];

		for (let i = 0; i < questions.length; i++) {
			specLines.push(`**Q:** ${questions[i]}`);
			specLines.push(`**A:** ${answers[i] ?? "(not answered)"}`);
			specLines.push("");
		}

		const spec = specLines.join("\n");
		this.activeSpec = spec;
		this.state = "ready";

		// Transform: original prompt + spec appended as context
		const transformedPrompt = [
			originalPrompt,
			"",
			"---",
			"",
			spec,
		].join("\n");

		return { transformedPrompt };
	}

	hasSpec(): boolean {
		return this.activeSpec !== null;
	}

	getActiveSpec(): string {
		return this.activeSpec ?? "";
	}

	reset(): void {
		this.state = "idle";
		this.collected = null;
		this.activeSpec = null;
		this.questionIndex = 0;
	}
}
