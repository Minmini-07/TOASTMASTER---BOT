require("dotenv").config();

const express = require("express");
const path = require("path");
const multer = require("multer");
const fs = require("fs");
const os = require("os");

const { execSync } = require("child_process");

const Groq = require("groq-sdk");

const { analyzeGrammar } = require("./agents/grammarian");

const { analyzeTimer } = require("./agents/timer");

const {
  generateReport,
  formatReportAsText,
  generateMeetingReport,
} = require("./report");

const { generateSpeakerPDF, generateMeetingPDF } = require("./pdfGenerator");

// ─────────────────────────────────────────────
// EXPRESS
// ─────────────────────────────────────────────

const app = express();
app.use("/reports", express.static(path.join(__dirname, "reports")));

const upload = multer({
  storage: multer.memoryStorage(),
});

// ─────────────────────────────────────────────
// GROQ
// ─────────────────────────────────────────────

const groq = new Groq({
  apiKey: process.env.GROQ_API_KEY,
});

// ─────────────────────────────────────────────
// GLOBAL MEETING STORAGE
// ─────────────────────────────────────────────

let meetingData = {
  startedAt: Date.now(),

  wordOfDay: "N/A",

  speakers: [],
};

// ─────────────────────────────────────────────
// CORS
// ─────────────────────────────────────────────

app.use((req, res, next) => {
  res.header("Access-Control-Allow-Origin", "*");

  res.header("Access-Control-Allow-Headers", "*");

  res.header("Access-Control-Allow-Methods", "GET, POST, OPTIONS");

  if (req.method === "OPTIONS") {
    return res.sendStatus(200);
  }

  next();
});

// ─────────────────────────────────────────────
// MIDDLEWARE
// ─────────────────────────────────────────────

app.use(express.json());

app.use(express.static("public"));

app.use("/reports", express.static(path.join(__dirname, "reports")));
// ─────────────────────────────────────────────
// HOME
// ─────────────────────────────────────────────

app.get("/", (req, res) => {
  res.sendFile(path.join(__dirname, "public", "index.html"));
});

// ─────────────────────────────────────────────
// START MEETING
// ─────────────────────────────────────────────

app.post("/start-meeting", (req, res) => {
  meetingData = {
    startedAt: Date.now(),

    wordOfDay: "N/A",

    speakers: [],
  };

  console.log("🚀 Meeting session started");

  res.json({
    success: true,
  });
});

// ─────────────────────────────────────────────
// TRANSCRIBE
// ─────────────────────────────────────────────

app.post("/transcribe", upload.single("audio"), async (req, res) => {
  try {
    if (!req.file) {
      return res.status(400).json({
        error: "No audio received",
        transcript: "",
      });
    }

    const tempPath = path.join(os.tmpdir(), `toastmaster_${Date.now()}.webm`);

    fs.writeFileSync(tempPath, req.file.buffer);

    const transcription = await groq.audio.transcriptions.create({
      file: fs.createReadStream(tempPath),

      model: "whisper-large-v3",

      language: "en",

      response_format: "json",
    });

    try {
      fs.unlinkSync(tempPath);
    } catch (e) {}

    console.log("📝 Transcribed:", transcription.text.substring(0, 100));

    res.json({
      transcript: transcription.text,
    });
  } catch (error) {
    console.error("Transcription error:", error.message);

    res.status(500).json({
      error: error.message,
      transcript: "",
    });
  }
});

// ─────────────────────────────────────────────
// ANALYZE
// ─────────────────────────────────────────────

app.post("/analyze", async (req, res) => {
 const {
   transcript,
   speakerName,
   wordOfDay,
   durationSeconds,
   speechType,
   tableTopic,
 } = req.body;
  if (!transcript || !speakerName) {
    return res.status(400).json({
      error: "Missing transcript or speakerName",
    });
  }

  try {
    console.log(`🚀 Analyzing speech for ${speakerName}...`);

    // SAVE WORD OF DAY
    if (wordOfDay && wordOfDay !== "unknown") {
      meetingData.wordOfDay = wordOfDay;
    }

    // MASTER EVALUATION
   const masterEvaluation = await analyzeGrammar(
     transcript,
     speakerName,
     wordOfDay,
     speechType,
     durationSeconds,
     tableTopic,
   );
    if (!masterEvaluation || masterEvaluation.error) {
      const errMsg =
        (masterEvaluation && masterEvaluation.error) || "Evaluation failed";

      console.error("Evaluation error:", errMsg);

      return res.status(500).json({
        error: errMsg,
      });
    }

    // SAFE EXTRACTION
    const grammarResult = masterEvaluation.grammarian || {};

    const ahResult = masterEvaluation.ahCounter || {};

    const wodResult = masterEvaluation.wordOfDay || {};

    const structureResult = masterEvaluation.structure || {};

    const generalResult = masterEvaluation.generalEvaluation || {};
    const tableTopicsResult = masterEvaluation.tableTopicsEvaluation || {};

    // TIMER
    const timerResult = analyzeTimer(transcript, durationSeconds, speechType);

    // REPORT
    const report = generateReport(
      grammarResult,
      ahResult,
      timerResult,
      wodResult,
      speakerName,
      speechType,
      structureResult,
      transcript,
    );

    report.generalEvaluation = generalResult;
    report.tableTopicsEvaluation = tableTopicsResult;
    report.tableTopic = tableTopic || "";
    console.log("REPORT TABLE TOPICS:", report.tableTopicsEvaluation);

    // SAVE TO MEETING
    meetingData.speakers.push(report);

    console.log("✅ Analysis complete for", speakerName);

    // CONSOLE REPORT
    const reportText = formatReportAsText(report);

    console.log(reportText);
console.log("PDF TABLE TOPICS:", report.tableTopicsEvaluation);
    // GENERATE SPEAKER PDF
    const pdfResult = await generateSpeakerPDF(report);


    console.log("📄 Speaker PDF Generated:", pdfResult.fileName);

    report.pdfFileName = pdfResult.fileName;

    // SEND TO FRONTEND
    res.json({
      success: true,

      report,

      reportText,

      generalEvaluation: generalResult,

      pdfFileName: report.pdfFileName,
    });
    
  } catch (error) {
    console.error("Analysis error:", error.message);

    res.status(500).json({
      error: error.message,
    });
  }
});

// ─────────────────────────────────────────────
// OVERALL MEETING REPORT
// ─────────────────────────────────────────────

app.get("/meeting-report", async (req, res) => {
  try {
    const durationMs = Date.now() - meetingData.startedAt;

    const mins = Math.floor(durationMs / 60000);

    const secs = Math.floor((durationMs % 60000) / 1000);

    const meetingDuration = `${mins}m ${secs}s`;

    const finalReport = generateMeetingReport({
      meetingDuration,

      wordOfDay: meetingData.wordOfDay,

      speakers: meetingData.speakers,
    });

    console.log("\n📘 OVERALL MEETING REPORT GENERATED\n");

    console.log("\n========== MEETING DATA ==========\n");

    console.log("Total Speakers:", meetingData.speakers.length);

    console.log(JSON.stringify(meetingData.speakers, null, 2));

    console.log("\n==================================\n");

    // GENERATE OVERALL PDF
    const meetingPDF = await generateMeetingPDF({
      meetingDuration,

      wordOfDay: meetingData.wordOfDay,

      speakers: meetingData.speakers,
    });

    console.log("📘 Meeting PDF Generated:", meetingPDF.fileName);

    res.json({
      success: true,
      meetingDuration,
      wordOfDay: meetingData.wordOfDay,
      totalSpeakers: meetingData.speakers.length,
      report: finalReport,
      speakers: meetingData.speakers,
      pdfFileName: meetingPDF.fileName,
    });
  } catch (error) {
    console.error("Meeting report error:", error.message);

    res.status(500).json({
      error: error.message,
    });
  }
});

// ─────────────────────────────────────────────
// GET SPEAKERS
// ─────────────────────────────────────────────

app.get("/speakers", (req, res) => {
  res.json({
    success: true,

    speakers: meetingData.speakers,
  });
});

// ─────────────────────────────────────────────
// HEALTH CHECK
// ─────────────────────────────────────────────

app.get("/health", (req, res) => {
  res.json({
    success: true,

    status: "running",
  });
});

// ─────────────────────────────────────────────
// SERVER
// ─────────────────────────────────────────────

const PORT = 3001;

const server = app.listen(PORT, () => {
  console.log(`
╔════════════════════════════════════════╗
║     TOASTMASTER BOT SERVER STARTED     ║
╚════════════════════════════════════════╝

🌐 Open:
http://localhost:${PORT}

🎤 Chrome extension backend ready
📘 Meeting report system enabled
🧠 AI evaluation system active
  `);
});

// ─────────────────────────────────────────────
// PORT ALREADY IN USE FIX
// ─────────────────────────────────────────────

server.on("error", (err) => {
  if (err.code === "EADDRINUSE") {
    console.log(`
⚠️ Port ${PORT} already in use
Killing old process...
`);

    try {
      execSync(`lsof -ti :${PORT} | xargs kill -9`);
    } catch (e) {}

    setTimeout(() => {
      app.listen(PORT, () => {
        console.log(`✅ Restarted on port ${PORT}`);
      });
    }, 1000);
  } else {
    console.error("Server error:", err.message);
  }
});
