
export const AI_MESSAGE_ROLES = {
  USER: "user",

  ASSISTANT: "assistant",
} as const;

// =====================================
// Supported Conversation Roles
// =====================================

export const AI_MESSAGE_ROLE_VALUES = [
  AI_MESSAGE_ROLES.USER,

  AI_MESSAGE_ROLES.ASSISTANT,
] as const;

// =====================================
// AI Assistant Configuration
// =====================================

export const AI_CONFIG = Object.freeze({
  MAX_MESSAGE_LENGTH: 2000,

  MAX_HISTORY_MESSAGES: 10,

  MAX_HISTORY_MESSAGE_LENGTH: 4000,

  MAX_TOTAL_INPUT_LENGTH: 12000,

  MAX_OUTPUT_TOKENS: 1024,

  MAX_RESPONSE_LENGTH: 4000,

  MAX_CONTEXT_CATEGORIES: 30,

  MAX_CATEGORY_DESCRIPTION_LENGTH: 500,

  MAX_CATEGORY_EXAMPLES: 10,

  MAX_CATEGORY_EXAMPLE_LENGTH: 150,

  TEMPERATURE: 0.3,

  RATE_LIMIT_WINDOW_MS: 60 * 1000,

  RATE_LIMIT_MAX_REQUESTS: 5,
});



// =====================================
// AI Domain Restriction Messages
// =====================================

export const AI_REFUSAL_MESSAGES = Object.freeze({
  ENGLISH:
    "I'm EcoLoop's dedicated waste management assistant. " +
    "I can only help with EcoLoop services, waste collection, " +
    "waste sorting, recycling, and responsible waste disposal.",

  BANGLA:
    "আমি EcoLoop-এর বর্জ্য ব্যবস্থাপনা সহকারী। " +
    "আমি শুধুমাত্র EcoLoop-এর সেবা, বর্জ্য সংগ্রহ, " +
    "বর্জ্য বাছাই, পুনর্ব্যবহার এবং নিরাপদ বর্জ্য " +
    "নিষ্পত্তি সম্পর্কে সহায়তা করতে পারি।",
});


// =====================================
// AI Domain Classification
// =====================================

export const AI_DOMAIN_CLASSIFICATIONS = {
  ALLOWED: "allowed",

  MIXED: "mixed",

  UNRELATED: "unrelated",

  RESTRICTED: "restricted",

  UNCERTAIN: "uncertain",
} as const;

// =====================================
// Supported Domain Classifications
// =====================================

export const AI_DOMAIN_CLASSIFICATION_VALUES = [
  AI_DOMAIN_CLASSIFICATIONS.ALLOWED,

  AI_DOMAIN_CLASSIFICATIONS.MIXED,

  AI_DOMAIN_CLASSIFICATIONS.UNRELATED,

  AI_DOMAIN_CLASSIFICATIONS.RESTRICTED,

  AI_DOMAIN_CLASSIFICATIONS.UNCERTAIN,
] as const;

// =====================================
// Domain Verification Configuration
// =====================================

export const AI_DOMAIN_CONFIG = Object.freeze({
  MAX_OUTPUT_TOKENS: 256,

  TEMPERATURE: 0,

  MAX_HISTORY_MESSAGES: 4,
});

// =====================================
// Domain Clarification Messages
// =====================================

export const AI_CLARIFICATION_MESSAGES = Object.freeze({
  ENGLISH:
    "Could you explain how your question relates to EcoLoop, " +
    "waste collection, sorting, recycling, or responsible waste disposal?",

  BANGLA:
    "আপনার প্রশ্নটি EcoLoop, বর্জ্য সংগ্রহ, বর্জ্য বাছাই, " +
    "পুনর্ব্যবহার অথবা নিরাপদ বর্জ্য নিষ্পত্তির সঙ্গে কীভাবে " +
    "সম্পর্কিত তা একটু ব্যাখ্যা করবেন?",
});


// =====================================
// AI Output Verification Classifications
// =====================================

export const AI_OUTPUT_CLASSIFICATIONS = {
  APPROVED: "approved",

  OFF_TOPIC: "off_topic",

  RESTRICTED: "restricted",

  UNSUPPORTED_CLAIM: "unsupported_claim",

  UNCERTAIN: "uncertain",
} as const;

// =====================================
// Supported Output Classifications
// =====================================

export const AI_OUTPUT_CLASSIFICATION_VALUES = [
  AI_OUTPUT_CLASSIFICATIONS.APPROVED,

  AI_OUTPUT_CLASSIFICATIONS.OFF_TOPIC,

  AI_OUTPUT_CLASSIFICATIONS.RESTRICTED,

  AI_OUTPUT_CLASSIFICATIONS.UNSUPPORTED_CLAIM,

  AI_OUTPUT_CLASSIFICATIONS.UNCERTAIN,
] as const;

// =====================================
// AI Output Verification Configuration
// =====================================

export const AI_OUTPUT_CONFIG = Object.freeze({
  MAX_OUTPUT_TOKENS: 256,

  TEMPERATURE: 0,

  MAX_HISTORY_MESSAGES: 4,
});

// =====================================
// AI Output Fallback Messages
// =====================================

export const AI_OUTPUT_FALLBACK_MESSAGES =
  Object.freeze({
    ENGLISH:
      "I couldn't provide a sufficiently reliable EcoLoop-related " +
      "answer to your question. Please rephrase your question about " +
      "EcoLoop, waste collection, sorting, or recycling.",

    BANGLA:
      "আমি আপনার প্রশ্নের যথেষ্ট নির্ভরযোগ্য EcoLoop-সম্পর্কিত " +
      "উত্তর দিতে পারিনি। অনুগ্রহ করে EcoLoop, বর্জ্য সংগ্রহ, " +
      "বর্জ্য বাছাই অথবা পুনর্ব্যবহার সম্পর্কে আপনার প্রশ্নটি " +
      "আবার লিখুন।",
  });
