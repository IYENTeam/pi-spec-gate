/**
 * Schema types for spec gate questions and structured spec output.
 * Used for future LLM-based question generation (v2).
 */

export interface SpecQuestions {
	questions: Array<{
		id: string;
		text: string;
		category: "scope" | "constraint" | "verification" | "context" | "priority";
		required: boolean;
	}>;
}

export interface StructuredSpec {
	intent: "implementation" | "fix" | "investigation" | "refactor" | "integration";
	scope: {
		include: string[];
		exclude: string[];
	};
	constraints: string[];
	doneCriteria: string[];
	verificationTier: "V1" | "V2" | "V3";
	priority: "high" | "medium" | "low";
}

// JSON Schema for LLM-based question generation (future use)
export const QUESTIONS_SCHEMA = {
	type: "object",
	properties: {
		questions: {
			type: "array",
			items: {
				type: "object",
				properties: {
					id: { type: "string" },
					text: { type: "string" },
					category: {
						type: "string",
						enum: ["scope", "constraint", "verification", "context", "priority"],
					},
					required: { type: "boolean" },
				},
				required: ["id", "text", "category", "required"],
			},
			maxItems: 5,
		},
	},
	required: ["questions"],
} as const;
