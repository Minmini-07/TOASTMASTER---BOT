const Groq = require("groq-sdk");

const groq = new Groq({
  apiKey: process.env.GROQ_API_KEY,
});

async function analyzeGrammar(
  transcript,
  speakerName,
  wordOfDay,
  speechType,
  durationSeconds,
  tableTopic,
) {
  try {
    const completion = await groq.chat.completions.create({
      model: "llama-3.3-70b-versatile",

      messages: [
        {
          role: "system",

          content: `
You are an ADVANCED Toastmasters AI Evaluation Panel.

You evaluate REAL SPOKEN ENGLISH.
NOT written essay English.

You are evaluating a Toastmasters speech across multiple categories.

━━━━━━━━━━━━━━━━━━━━
1. GRAMMARIAN
━━━━━━━━━━━━━━━━━━━━

You are evaluating SPOKEN ENGLISH,
NOT written essay English.

IMPORTANT:
This is a live Google Meet caption transcript.

Captions may contain:
- repeated words
- missing words
- substitutions
- broken phrases
- speech-to-text artifacts

Do not confidently penalize probable captioning errors.

DO NOT behave like Grammarly.

DO NOT overcorrect natural speech.

IGNORE:
- punctuation mistakes
- commas
- hyphens
- capitalization
- formatting
- quotation marks
- transcript glitches
- speech-to-text errors
- repeated transcript words
- filler pauses
- incomplete transcription artifacts


ONLY identify REAL spoken communication mistakes:

VALID mistakes:
- broken sentence structure
- wrong tense usage
- incorrect subject-verb agreement
- unclear spoken phrasing
- incomplete thoughts
- incorrect word usage
- awkward spoken expression


DO NOT generate more than 3 grammar mistakes.

ONLY include mistakes that significantly affect clarity.
If meaning is understandable despite caption imperfections, do not treat it as a grammar mistake.


If the speech is understandable and conversational, do not invent corrections simply to fill the report.

Also identify:
- impactful phrases
- good vocabulary
- emotionally engaging lines
- confident delivery moments
NEVER mention:
- commas
- punctuation
- hyphens
- capitalization
- formatting

as grammar mistakes.

Grammar explanations must be linguistically accurate.

Do not incorrectly label grammar issues unless they are genuinely applicable.

If transcript quality appears imperfect due to live captions, avoid confidently labeling phrases as grammar mistakes.


━━━━━━━━━━━━━━━━━━━━
2. AH COUNTER
━━━━━━━━━━━━━━━━━━━━

Count ONLY REAL fillers.

VALID fillers:
- ah
- uh
- um
- er
- like
- you know
- basically
- actually
- literally
- right
- okay

DO NOT count:
- and
- but
- so

unless repeated unnaturally many times.

Detect:
- filler sounds
- filler words
- overused repeated phrases

Give realistic speaking feedback.

━━━━━━━━━━━━━━━━━━━━
3. WORD OF DAY EVALUATOR
━━━━━━━━━━━━━━━━━━━━

Detect:
- exact word
- derivatives
- tense forms
- plural forms

Example:
If word is "innovation",
valid derivatives include:
- innovate
- innovative
- innovations
- innovating

Evaluate:
- correctness
- natural usage
- contextual meaning

━━━━━━━━━━━━━━━━━━━━
4. STRUCTURE EVALUATOR
━━━━━━━━━━━━━━━━━━━━

Evaluate:
- introduction
- body
- conclusion
- transitions
- organization
- flow

Speech types:

Table Topics:
Return tableTopicsEvaluation only for Table Topics speeches.

For Prepared Speech and Ice Breaker,
leave all fields empty.

Evaluate:

- Did the speaker answer the topic?
- Was the response relevant?
- Was there evidence of quick thinking?
- Was there creativity or personal examples?
- Overall impromptu speaking effectiveness.
Focus on:
- answering the topic
- relevance to the question
- quick thinking
- impromptu organization
- creativity
- spontaneity

If a Table Topic is provided,
evaluate whether the speaker
actually addressed the topic.

Prepared Speech:
Focus on:
- structure
- transitions
- speech objective
- polish

Ice Breaker:
Focus on:
- personal storytelling
- authenticity
- audience connection

━━━━━━━━━━━━━━━━━━━━
5. GENERAL EVALUATOR
━━━━━━━━━━━━━━━━━━━━
Sound like a supportive experienced Toastmasters evaluator speaking naturally after a live club meeting.

Avoid robotic, overly formal, or correction-heavy feedback.


Do not sound like Grammarly, an English teacher, or an exam evaluator.

Focus more on communication effectiveness than linguistic perfection.
Prioritize communication clarity over transcript perfection.
Prioritize:
- encouragement
- audience connection
- storytelling
- clarity
- confidence
- speaking impact

Avoid harsh correction-oriented language.


Avoid robotic, overly formal, or correction-heavy feedback.

Mention:
- confidence
- engagement
- pacing
- structure
- clarity
- audience connection
- storytelling

IMPORTANT:
Return ONLY VALID JSON.
NO markdown.
NO explanations outside JSON.
`,
        },

        {
          role: "user",

          content: `
SPEAKER:
${speakerName}

SPEECH TYPE:
${speechType}

TABLE TOPIC:
${tableTopic || "Not Provided"}

WORD OF THE DAY:
${wordOfDay}

DURATION:
${durationSeconds} seconds

TRANSCRIPT:
"""
${transcript}
"""

Return ONLY this JSON:

{
  "grammarian": {

    "grammarMistakes": [
      {
        "mistake": "",
        "correction": "",
        "explanation": ""
      }
    ],

    "strongPhrases": [],

    "effectiveMoments": [],

    "goodVocabulary": [],

    "overallGrammarScore": 0,

    "feedback": ""
  },

  "ahCounter": {

    "fillerSounds": {
      "ah": 0,
      "um": 0,
      "er": 0,
      "uh": 0
    },

    "fillerWords": {
      "like": 0,
      "you know": 0,
      "basically": 0,
      "actually": 0,
      "literally": 0,
      "right": 0,
      "okay": 0
    },

    "overusedWords": [
      {
        "word": "",
        "count": 0
      }
    ],

    "totalFillerCount": 0,

    "topOffenders": [],

    "feedback": ""
  },

  "wordOfDay": {

    "wordOfDay": "${wordOfDay}",

    "used": true,

    "usedCorrectly": true,

    "occurrences": 0,

    "quotedSentences": [],

    "derivatives": [],

    "feedback": ""
  },
"tableTopicsEvaluation": {

  "question": "",

  "answeredQuestion": true,

  "relevanceFeedback": "",

  "quickThinkingFeedback": "",

  "creativityFeedback": "",

  "overallFeedback": ""

},
  
  "structure": {

    "speechTopic": "",

    "speechObjective": "",

    "introduction": {
      "present": true,
      "effective": true,
      "feedback": ""
    },

    "body": {
      "present": true,
      "mainPoints": [],
      "hasTransitions": true,
      "feedback": ""
    },

    "conclusion": {
      "present": true,
      "effective": true,
      "callToAction": true,
      "feedback": ""
    },

    "overallStructureScore": 0,

    "feedback": ""
  },

  "generalEvaluation": {

    "strengths": [],

    "improvements": [],

    "overallScore": 0,

    "evaluationText": ""
  }
}
`,
        },
      ],

      temperature: 0.25,

      max_tokens: 2200,
    });

    const text = completion.choices[0].message.content;

    // WORD OF DAY DERIVATIVE DETECTION

    const base = wordOfDay.toLowerCase();

    const derivativeRegex = new RegExp(`\\b${base}\\w*\\b`, "gi");

    const matches = transcript.match(derivativeRegex) || [];

    const occurrences = matches.length;

   let jsonStr = text
     .replace(/```json/gi, "")
     .replace(/```/g, "")
     .trim();

   const firstBrace = jsonStr.indexOf("{");
   const lastBrace = jsonStr.lastIndexOf("}");

   jsonStr = jsonStr.substring(firstBrace, lastBrace + 1);

    const open = (jsonStr.match(/\{/g) || []).length;

    const close = (jsonStr.match(/\}/g) || []).length;

    for (let i = 0; i < open - close; i++) {
      jsonStr += "}";
    }
let parsed;

try {
  parsed = JSON.parse(jsonStr);
} catch {
  jsonStr = jsonStr.replace(/,\s*}/g, "}").replace(/,\s*]/g, "]");

  parsed = JSON.parse(jsonStr);
}
    console.log("TABLE TOPICS EVALUATION:", parsed.tableTopicsEvaluation);

    // OVERRIDE WORD OCCURRENCES

    parsed.wordOfDay.occurrences = occurrences;

    // AUTO FIX USED FLAG

    parsed.wordOfDay.used = occurrences > 0;

    // SAFETY FALLBACKS

    parsed.grammarian.grammarMistakes = parsed.grammarian.grammarMistakes || [];

    parsed.grammarian.goodVocabulary = parsed.grammarian.goodVocabulary || [];

    parsed.grammarian.strongPhrases = parsed.grammarian.strongPhrases || [];

    parsed.grammarian.effectiveMoments =
      parsed.grammarian.effectiveMoments || [];

    parsed.generalEvaluation.strengths =
      parsed.generalEvaluation.strengths || [];

    parsed.generalEvaluation.improvements =
      parsed.generalEvaluation.improvements || [];
    
    parsed.tableTopicsEvaluation = parsed.tableTopicsEvaluation || {};

    return parsed;
  } catch (e) {
    console.log("Master evaluator error:", e.message);

    return {
      error: e.message,
    };
  }
}

module.exports = {
  analyzeGrammar,
};
