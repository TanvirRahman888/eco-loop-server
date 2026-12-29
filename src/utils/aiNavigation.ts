
import {
  AI_ALLOWED_NAVIGATION_PATHS,
} from "../constants/aiPlatformKnowledge.js";

// =====================================
// Navigation Validation Types
// =====================================

export type AINavigationViolation =
  | "invalid_content"
  | "unsafe_character"
  | "html_content"
  | "markdown_image"
  | "unsupported_markdown_link"
  | "external_destination"
  | "privileged_destination"
  | "encoded_destination"
  | "invalid_destination";

export interface IAINavigationValidationResult {
  isValid: boolean;

  violation: AINavigationViolation | null;
}

// =====================================
// Approved Navigation Paths
// =====================================

const allowedPaths = new Set<string>(
  AI_ALLOWED_NAVIGATION_PATHS,
);

// =====================================
// Validation Result Builders
// =====================================

const validResult =
  (): IAINavigationValidationResult => ({
    isValid: true,

    violation: null,
  });

const invalidResult = (
  violation: AINavigationViolation,
): IAINavigationValidationResult => ({
  isValid: false,

  violation,
});

// =====================================
// Validate Individual Destination
// =====================================

const validateDestination = (
  destination: unknown,
): IAINavigationValidationResult => {
  if (
    typeof destination !== "string" ||
    destination.length === 0
  ) {
    return invalidResult(
      "invalid_destination",
    );
  }

  // Require exact, unmodified destinations.

  if (
    destination !== destination.trim() ||
    /[\s\\\u0000-\u001F\u007F]/u.test(
      destination,
    )
  ) {
    return invalidResult(
      "unsafe_character",
    );
  }

  // Reject encoded or entity-based destinations.

  if (
    destination.includes("%") ||
    destination.includes("&")
  ) {
    return invalidResult(
      "encoded_destination",
    );
  }

  // Reject external and protocol-relative URLs.

  if (
    /^[a-z][a-z0-9+.-]*:/i.test(
      destination,
    ) ||
    destination.startsWith("//") ||
    /^www\./i.test(destination)
  ) {
    return invalidResult(
      "external_destination",
    );
  }

  // Privileged application navigation is prohibited.

  if (
    /^\/(?:admin|operator)(?:\/|$|[?#])/i.test(
      destination,
    )
  ) {
    return invalidResult(
      "privileged_destination",
    );
  }

  // Only exact allowlisted relative paths are valid.

  if (
    !destination.startsWith("/") ||
    destination.includes("?") ||
    destination.includes("#") ||
    !allowedPaths.has(destination)
  ) {
    return invalidResult(
      "invalid_destination",
    );
  }

  return validResult();
};

// =====================================
// Validate Complete Assistant Response
// =====================================

const validateResponse = (
  content: unknown,
): IAINavigationValidationResult => {
  if (
    typeof content !== "string" ||
    content.trim().length === 0
  ) {
    return invalidResult(
      "invalid_content",
    );
  }

  // Reject control characters, bidirectional
  // controls, invisible formatting characters,
  // and Markdown escape characters.

  if (
    /[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F-\u009F\u200B-\u200F\u202A-\u202E\u2060-\u206F\uFEFF\\]/u.test(
      content,
    )
  ) {
    return invalidResult(
      "unsafe_character",
    );
  }

  // Raw HTML is not supported by the assistant.

  if (/[<>]/u.test(content)) {
    return invalidResult(
      "html_content",
    );
  }

  // Reject Markdown images.

  if (/!\s*\[/u.test(content)) {
    return invalidResult(
      "markdown_image",
    );
  }

  // Reject HTML entities that could obscure
  // characters or navigation destinations.

  if (
    /&(?:#[0-9]+|#x[0-9a-f]+|[a-z][a-z0-9]+);/iu.test(
      content,
    )
  ) {
    return invalidResult(
      "encoded_destination",
    );
  }

  // Reject encoded bytes anywhere in the output.
  // Ordinary percentages such as 50% remain valid.

  if (/%[0-9a-f]{2}/iu.test(content)) {
    return invalidResult(
      "encoded_destination",
    );
  }

  // =====================================
  // Validate Supported Markdown Links
  // =====================================

  const markdownLinkPattern =
    /\[([^\[\]\r\n]+)\]\(([^()\s]+)\)/gu;

  let invalidLink:
    IAINavigationValidationResult | null = null;

  const remainingContent = content.replace(
    markdownLinkPattern,

    (
      fullMatch: string,

      label: string,

      destination: string,
    ): string => {
      const result =
        validateDestination(destination);

      if (!result.isValid && !invalidLink) {
        invalidLink = result;
      }

      // Reject navigation syntax inside link labels.

      if (
        /[<>[\]()\\]/u.test(label) &&
        !invalidLink
      ) {
        invalidLink = invalidResult(
          "unsupported_markdown_link",
        );
      }

      // Keep the label for subsequent scanning.
      // Remove only the validated destination.

      return ` ${label} `;
    },
  );

  if (invalidLink) {
    return invalidLink;
  }

  // Any remaining square brackets may indicate
  // malformed, nested, or reference-style links.

  if (/[\[\]]/u.test(remainingContent)) {
    return invalidResult(
      "unsupported_markdown_link",
    );
  }

  // =====================================
  // Reject External URLs and URI Schemes
  // =====================================

  if (
    /(?:\b[a-z][a-z0-9+.-]*:\/\/|\bwww\.|\b(?:javascript|data|vbscript|file|mailto|tel|ftp|blob|sms):|\/\/[^\s/])/iu.test(
      remainingContent,
    )
  ) {
    return invalidResult(
      "external_destination",
    );
  }

  // Detect common bare website destinations.
  // This is deliberately conservative.

  if (
    /\b(?:[a-z0-9](?:[a-z0-9-]*[a-z0-9])?\.)+(?:com|net|org|io|app|dev|co|bd|info|biz|xyz|online|site|me|edu|gov)\b/iu.test(
      remainingContent,
    )
  ) {
    return invalidResult(
      "external_destination",
    );
  }

  // =====================================
  // Validate Plain-Text Internal Paths
  // =====================================

  const plainPathPattern =
    /(?:^|[\s`("'=:])((?:\/)[^\s`"'<>()[\],;]*)/gu;

  for (
    const match of remainingContent.matchAll(
      plainPathPattern,
    )
  ) {
    const rawDestination = match[1];

    if (!rawDestination) {
      continue;
    }

    // Allow sentence-ending punctuation in
    // plain-text navigation references.

    const destination =
      rawDestination.replace(
        /[.!।]+$/u,
        "",
      );

    const result =
      validateDestination(destination);

    if (!result.isValid) {
      return result;
    }
  }

  return validResult();
};

// =====================================
// Export AI Navigation Utility
// =====================================

export const AINavigation = Object.freeze({
  validateDestination,

  validateResponse,
});
