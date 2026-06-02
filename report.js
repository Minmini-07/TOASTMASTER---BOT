// ─────────────────────────────────────────────
// GENERATE INDIVIDUAL SPEAKER REPORT
// ─────────────────────────────────────────────

function generateReport(
  grammarResult,
  ahCountResult,
  timerResult,
  wordOfDayResult,
  speakerName,
  speechType,
  structureResult,
  transcript = ""
) {
  const report = {
    speakerName: speakerName || "Speaker",

    speechType:
      speechType || "table_topics",

    generatedAt:
      new Date().toLocaleString(),

    transcript,

    summary: {
      grammarScore:
        grammarResult
          .overallGrammarScore || "N/A",

      totalFillers:
        ahCountResult
          .totalFillerCount || 0,

      timeSignal:
        timerResult.signalEmoji +
        " " +
        timerResult.signal,

      timeTaken:
        timerResult.timeFormatted,

      usedWordOfDay:
        wordOfDayResult.used
          ? "✅ Yes"
          : "❌ No",

      structureScore:
        structureResult
          ? structureResult
              .overallStructureScore ||
            "N/A"
          : null,

      speechTopic:
        structureResult
          ? structureResult
              .speechTopic || "N/A"
          : null,
    },

    details: {
      grammarian: grammarResult,

      ahCounter: ahCountResult,

      timer: timerResult,

      wordOfDay: wordOfDayResult,

      structure: structureResult,
    },
  };

  return report;
}

// ─────────────────────────────────────────────
// FORMAT INDIVIDUAL REPORT
// ─────────────────────────────────────────────

function formatReportAsText(report) {
  let text = `
╔════════════════════════════════════════╗
║     TOASTMASTER EVALUATION REPORT     ║
╚════════════════════════════════════════╝

👤 Speaker: ${report.speakerName}

📋 Speech Type:
${
  report.speechType === "prepared_speech"
    ? "Prepared Speech"
    : report.speechType === "ice_breaker"
      ? "Ice Breaker"
      : "Table Topics"
}

🕐 Generated:
${report.generatedAt}

━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
                  SUMMARY
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

📝 Grammar Score:
${report.summary.grammarScore}/10

🗣️ Total Fillers:
${report.summary.totalFillers}

⏱️ Time Signal:
${report.summary.timeSignal}

⌛ Time Taken:
${report.summary.timeTaken}

💡 Word of Day Used:
${report.summary.usedWordOfDay}
`;

  if (
    report.speechType === "prepared_speech" &&
    report.summary.structureScore
  ) {
    text += `
🏗️ Structure Score:
${report.summary.structureScore}/10

🎯 Speech Topic:
${report.summary.speechTopic}
`;
  }

  // ─────────────────────────────────────────
  // TRANSCRIPT
  // ─────────────────────────────────────────

  if (report.transcript) {
    text += `
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
               TRANSCRIPT
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

${report.transcript}
`;
  }

  // ─────────────────────────────────────────
  // GRAMMARIAN
  // ─────────────────────────────────────────

  text += `
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
              GRAMMARIAN REPORT
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

${formatGrammarReport(report.details.grammarian)}
`;

  // ─────────────────────────────────────────
  // AH COUNTER
  // ─────────────────────────────────────────

  text += `
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
              AH COUNTER REPORT
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

${formatAhCountReport(report.details.ahCounter)}
`;

  // ─────────────────────────────────────────
  // TIMER
  // ─────────────────────────────────────────

  text += `
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
                TIMER REPORT
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

${formatTimerReport(report.details.timer)}
`;

  // ─────────────────────────────────────────
  // WORD OF DAY
  // ─────────────────────────────────────────

  text += `
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
             WORD OF DAY REPORT
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

${formatWordOfDayReport(report.details.wordOfDay)}
`;

  if (report.speechType === "table_topics" && report.tableTopicsEvaluation) {
    text += `
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
        TABLE TOPICS EVALUATION
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

${formatTableTopicsReport(report.tableTopicsEvaluation)}
`;
  }

  // ─────────────────────────────────────────
  // STRUCTURE
  // ─────────────────────────────────────────

  // ─────────────────────────────────────────
  // STRUCTURE
  // ─────────────────────────────────────────

  if (report.speechType !== "table_topics" && report.details.structure) {
    text += `
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
             STRUCTURE REPORT
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

${formatStructureReport(report.details.structure)}
`;
  }
  return text;
}

// ─────────────────────────────────────────────
// OVERALL MEETING REPORT
// ─────────────────────────────────────────────

function generateMeetingReport({
  meetingDuration = "00:00",
  wordOfDay = "N/A",
  speakers = [],
}) {
  let text = `
╔══════════════════════════════════════════════╗
║        TOASTMASTER MEETING REPORT           ║
╚══════════════════════════════════════════════╝

🕐 Meeting Duration:
${meetingDuration}

💡 Word of the Day:
${wordOfDay}

👥 Total Speakers:
${speakers.length}

━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
                SPEAKER SUMMARY
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
`;

  speakers.forEach((sp, idx) => {
    text += `

${idx + 1}. ${sp.speakerName}

   📋 Speech Type:
   ${sp.speechType}

   ⏱️ Time Taken:
   ${sp.summary.timeTaken}

   📝 Grammar Score:
   ${sp.summary.grammarScore}/10

   🗣️ Fillers:
   ${sp.summary.totalFillers}

   💡 Word of Day:
   ${sp.summary.usedWordOfDay}
`;
  });

  text += `
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
             DETAILED REPORTS
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
`;

  speakers.forEach((sp) => {
    text += `

${formatReportAsText(sp)}

━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
`;
  });

  return text;
}

// ─────────────────────────────────────────────
// GRAMMAR REPORT
// ─────────────────────────────────────────────

function formatGrammarReport(data) {
  if (data.error)
    return `Error: ${data.error}`;

  let text = "";

  if (
    data.grammarMistakes &&
    data.grammarMistakes.length > 0
  ) {
    text += `Grammar Mistakes (${data.grammarMistakes.length}):\n`;

    data.grammarMistakes.forEach(
      (m, i) => {
        text += `
${i + 1}. ❌ "${m.mistake}"

   ✅ "${m.correction}"

   💡 ${m.explanation}
`;
      }
    );
  } else {
    text +=
      "✅ No grammar mistakes found!\n";
  }

  if (
    data.goodVocabulary &&
    data.goodVocabulary.length > 0
  ) {
    text += `

Good Vocabulary:
${data.goodVocabulary.join(", ")}
`;
  }

  text += `

Feedback:
${data.feedback}
`;

  return text;
}

// ─────────────────────────────────────────────
// AH COUNTER
// ─────────────────────────────────────────────

function formatAhCountReport(data) {
  if (data.error)
    return `Error: ${data.error}`;

  let text = "";

  text += "Filler Sounds:\n";

  Object.entries(
    data.fillerSounds || {}
  ).forEach(([word, count]) => {
    if (count > 0) {
      text += `  "${word}" : ${count}\n`;
    }
  });

  text += "\nFiller Words:\n";

  Object.entries(
    data.fillerWords || {}
  ).forEach(([word, count]) => {
    if (count > 0) {
      text += `  "${word}" : ${count}\n`;
    }
  });

  if (
    data.overusedWords &&
    data.overusedWords.length > 0
  ) {
    text +=
      "\nOverused Words:\n";

    data.overusedWords.forEach((w) => {
      text += `  "${w.word}" : ${w.count}\n`;
    });
  }

  text += `

Top Offenders:
${(
  data.topOffenders || []
).join(", ")}

Feedback:
${data.feedback}
`;

  return text;
}

// ─────────────────────────────────────────────
// TIMER REPORT
// ─────────────────────────────────────────────

function formatTimerReport(data) {
  return `
Signal:
${data.signalEmoji} ${data.signal}

Time Taken:
${data.timeFormatted}

Status:
${data.timeStatus}

Word Count:
${data.wordCount}

Speaking Pace:
${data.wordsPerMinute} words/min

Pace Analysis:
${data.paceAnalysis}

Speech Type:
${
  data.speechType ===
  "prepared_speech"
    ? "Prepared Speech (5-7 mins)"
    : data.speechType ===
      "ice_breaker"
    ? "Ice Breaker (4-6 mins)"
    : "Table Topics (1-2 mins)"
}

Timing Rules:

🟢 Green:
${data.timingRules.green}

🟡 Yellow:
${data.timingRules.yellow}

🔴 Red:
${data.timingRules.red}

Feedback:
${data.feedback}
`;
}

// ─────────────────────────────────────────────
// WORD OF DAY REPORT
// ─────────────────────────────────────────────

function formatWordOfDayReport(data) {
  if (data.error)
    return `Error: ${data.error}`;

  let text = `
Word of Day:
"${data.wordOfDay}"

Used:
${data.used ? "✅ Yes" : "❌ No"}
`;

  if (data.used) {
    text += `
Used Correctly:
${
  data.usedCorrectly
    ? "✅ Yes"
    : "❌ No"
}

Occurrences:
${data.occurrences}
`;

    if (
      data.quotedSentences &&
      data.quotedSentences.length > 0
    ) {
      text += `
Used In:
"${data.quotedSentences[0]}"
`;
    }
  }

  text += `

Feedback:
${data.feedback}
`;

  return text;
}

// ─────────────────────────────────────────────
// STRUCTURE REPORT
// ─────────────────────────────────────────────

function formatTableTopicsReport(data) {
  if (!data) return "N/A";

  return `
Question:
${data.question}

Answered Topic:
${data.answeredQuestion ? "✅ Yes" : "❌ No"}

Relevance:
${data.relevanceFeedback}

Quick Thinking:
${data.quickThinkingFeedback}

Creativity:
${data.creativityFeedback}

Overall:
${data.overallFeedback}
`;
}
function formatStructureReport(data) {
  if (!data) return "N/A";

  let text = `
Speech Topic:
${data.speechTopic}

Speech Objective:
${data.speechObjective}

Introduction:
${
  data.introduction?.present
    ? "✅ Present"
    : "❌ Missing"
}

Feedback:
${data.introduction?.feedback}

Body:
${
  data.body?.present
    ? "✅ Present"
    : "❌ Missing"
}
`;

  if (
    data.body?.mainPoints &&
    data.body.mainPoints.length > 0
  ) {
    text += "\nMain Points:\n";

    data.body.mainPoints.forEach(
      (point, i) => {
        text += `${i + 1}. ${point}\n`;
      }
    );
  }

  text += `
Transitions:
${
  data.body?.hasTransitions
    ? "✅ Yes"
    : "❌ No"
}

Feedback:
${data.body?.feedback}

Conclusion:
${
  data.conclusion?.present
    ? "✅ Present"
    : "❌ Missing"
}

Call To Action:
${
  data.conclusion?.callToAction
    ? "✅ Yes"
    : "❌ No"
}

Feedback:
${data.conclusion?.feedback}

Structure Score:
${data.overallStructureScore}/10

Overall Feedback:
${data.feedback}
`;

  return text;
}

// ─────────────────────────────────────────────
// EXPORTS
// ─────────────────────────────────────────────

module.exports = {
  generateReport,
  formatReportAsText,
  generateMeetingReport,
};