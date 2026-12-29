
import type {
  AI_MESSAGE_ROLE_VALUES,
} from "../constants/ai.js";

// =====================================
// Conversation Message Role
// =====================================

export type AIMessageRole =
  (typeof AI_MESSAGE_ROLE_VALUES)[number];

// =====================================
// Conversation Message
// =====================================

export interface IAIMessage {
  role: AIMessageRole;

  content: string;
}

// =====================================
// AI Chat Request
// =====================================

export interface IAIChatRequest {
  message: string;

  history: IAIMessage[];
}

// =====================================
// Waste Category Context
// =====================================

export interface IAIWasteCategoryContext {
  name: string;

  slug: string;

  description: string;

  examples: string[];
}

// =====================================
// AI Token Usage Metadata
// =====================================

export interface IAIUsageMetadata {
  inputTokens: number;

  outputTokens: number;

  totalTokens: number;
}

// =====================================
// AI Assistant Response
// =====================================

export interface IAIChatResponse {
  message: {
    role: "assistant";

    content: string;
  };

  model: string;

  usage: IAIUsageMetadata | null;

  createdAt: string;
}



// =====================================
// AI Domain Classification Type
// =====================================

export type AIDomainClassification =
  | "allowed"
  | "mixed"
  | "unrelated"
  | "restricted"
  | "uncertain";

// =====================================
// AI Domain Response Language
// =====================================

export type AIDomainLanguage =
  | "en"
  | "bn"
  | "other";

// =====================================
// AI Domain Verification Result
// =====================================

export interface IAIDomainResult {
  classification: AIDomainClassification;

  language: AIDomainLanguage;
}



// =====================================
// AI Knowledge Context Result
// =====================================

export interface IAIKnowledgeContext {
  categories: IAIWasteCategoryContext[];

  isComplete: boolean;
}


// =====================================
// AI Output Verification Classification
// =====================================

export type AIOutputClassification =
  | "approved"
  | "off_topic"
  | "restricted"
  | "unsupported_claim"
  | "uncertain";

// =====================================
// AI Output Verification Result
// =====================================

export interface IAIOutputVerificationResult {
  classification: AIOutputClassification;
}
