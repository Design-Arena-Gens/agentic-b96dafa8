export interface ConversationMessage {
  role: "user" | "assistant";
  content: string;
  timestamp: number;
}

interface AssistantMemory {
  focusTopic?: string;
  tonePreference?: "concise" | "detailed";
  clarificationPending?: string;
  lastSummary?: string;
}

const STRESS_KEYWORDS = [
  "overwhelmed",
  "stressed",
  "anxious",
  "nervous",
  "worried",
  "panic",
];

const CONFIDENCE_FLAG = ["i think", "maybe", "not sure", "i guess", "unsure"];

const CLARITY_TRIGGER = ["what do you mean", "i don't get", "confused", "lost"];

const PREFERENCE_MARKER = /i (?:prefer|like|want) ([^\.\!\?]+)/i;

function detectStress(input: string) {
  const lower = input.toLowerCase();
  return STRESS_KEYWORDS.some((word) => lower.includes(word));
}

function detectLowConfidence(input: string) {
  const lower = input.toLowerCase();
  return CONFIDENCE_FLAG.some((phrase) => lower.includes(phrase));
}

function detectConfusion(input: string) {
  const lower = input.toLowerCase();
  return CLARITY_TRIGGER.some((phrase) => lower.includes(phrase));
}

function extractPreference(input: string) {
  const match = input.match(PREFERENCE_MARKER);
  if (!match) return undefined;
  const raw = match[1].trim();
  if (!raw) return undefined;
  if (/short|brief|concise/i.test(raw)) return "concise" as const;
  if (/detail|thorough|long/i.test(raw)) return "detailed" as const;
  return undefined;
}

function findFocusTopic(input: string) {
  const phrases = ["about", "around", "regarding", "on"];
  const lower = input.toLowerCase();
  for (const phrase of phrases) {
    const idx = lower.indexOf(`${phrase} `);
    if (idx !== -1) {
      const topic = input.slice(idx + phrase.length + 1).trim();
      if (topic.length > 0) {
        return topic
          .replace(/\.+$/, "")
          .replace(/\s+/g, " ")
          .trim();
      }
    }
  }
  return undefined;
}

function needsClarification(input: string) {
  const lower = input.toLowerCase();
  const vagueTerms = ["something", "stuff", "things", "maybe", "kinda", "sort of", "idk"];
  const short = input.trim().split(/\s+/).length < 4;
  const hasVague = vagueTerms.some((term) => lower.includes(term));
  return short || hasVague;
}

function buildClarifyingQuestion(memory: AssistantMemory, input: string) {
  if (memory.clarificationPending) {
    return memory.clarificationPending;
  }
  const questionTemplates = [
    "What specific outcome would feel like a win here?",
    "Which part feels most uncertain to you?",
    "What would help you move forward right now?",
  ];
  const topic = memory.focusTopic || findFocusTopic(input);
  if (topic) {
    return `What's the most important thing about ${topic} for you right now?`;
  }
  return questionTemplates[Math.floor(Math.random() * questionTemplates.length)];
}

function summarizeKeyPoints(history: ConversationMessage[]) {
  const recent = history.filter((m) => m.role === "user").slice(-3);
  if (recent.length === 0) return undefined;
  const themes = recent.map((msg) => msg.content.trim());
  if (themes.some((item) => item.length === 0)) return undefined;
  return themes.join(" • ");
}

export interface AssistantReply {
  message: string;
  question?: string;
  memory: AssistantMemory;
}

export function generateAssistantReply(
  history: ConversationMessage[],
  memory: AssistantMemory,
  input: string,
): AssistantReply {
  const trimmed = input.trim();
  const lower = trimmed.toLowerCase();
  let nextMemory: AssistantMemory = { ...memory };
  let body = "";
  let followUp: string | undefined;

  const preference = extractPreference(trimmed);
  if (preference) {
    nextMemory.tonePreference = preference;
  }

  const topic = findFocusTopic(trimmed);
  if (topic) {
    nextMemory.focusTopic = topic;
  }

  const stressed = detectStress(trimmed);
  const lowConfidence = detectLowConfidence(trimmed);
  const confusion = detectConfusion(trimmed);
  const wantsClarification = needsClarification(trimmed);

  if (stressed) {
    body =
      "I hear how heavy that feels. Let's slow it down. Take a breath, and notice what's steady around you while we sort this out.";
  }

  if (!body && lowConfidence) {
    body =
      "It's okay to sit with the uncertainty. Let's unpack the pieces so we can see them clearly.";
  }

  if (!body && confusion) {
    body =
      "Thanks for flagging that. Let's tackle the part that's fuzzy and rebuild the path step by step.";
  }

  const isQuestion = /\?$/.test(trimmed) || /(should|how|what|why|where|when)\b/i.test(lower);
  const wantsDecision = /(should|decide|choice|option)/i.test(lower);

  if (!body && isQuestion) {
    const summary = summarizeKeyPoints(history);
    if (wantsDecision) {
      body =
        "Let's look at the decision in three beats. First, name the goal. Second, list two solid options. Third, pick the next tiny step that tests the option you like most.";
    } else {
      body =
        "Here's how I'd approach this. Break it into the facts you know, the gaps you see, and one action to shrink the gap.";
    }
    if (summary) {
      body += ` From what you've shared, the anchors are: ${summary}.`;
    }
    followUp = "Which of those pieces feels most useful to tackle first?";
  }

  if (!body && wantsClarification) {
    followUp = buildClarifyingQuestion(nextMemory, trimmed);
    nextMemory.clarificationPending = followUp;
    body = "I want to make sure I'm targeting the right piece before we dive in.";
  }

  if (!body && trimmed.length > 0) {
    const summary = summarizeKeyPoints(history);
    body =
      "Got it. Let's map out what matters here, then design a small experiment so you can test your thinking quickly.";
    if (summary) {
      body += ` I'm hearing: ${summary}.`;
    }
    followUp = followUp || "What's the best outcome you hope for?";
  }

  if (!body) {
    body = "I'm here. What's on your mind right now?";
  }

  if (followUp) {
    nextMemory.clarificationPending = followUp;
  } else {
    nextMemory.clarificationPending = undefined;
  }

  nextMemory.lastSummary = summarizeKeyPoints(history) || nextMemory.lastSummary;

  if (nextMemory.tonePreference === "concise") {
    body = body.replace(/\s{2,}/g, " ");
    if (followUp) {
      followUp = followUp.replace(/\s{2,}/g, " ");
    }
  }

  return {
    message: body,
    question: followUp,
    memory: nextMemory,
  };
}
