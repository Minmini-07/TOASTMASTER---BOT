// Prevent duplicate injection
if (window.toastmasterInitialized) {
  console.log("Toastmaster already initialized");
} else {
  window.toastmasterInitialized = true;

  // ─────────────────────────────────────────────
  // GLOBAL VARIABLES
  // ─────────────────────────────────────────────

  let sidebar = null;

  let captionInterval = null;
  let silenceTimer = null;
  let timerInterval = null;

  let meetingStartTime = null;
  let speakerStartTime = null;

  let elapsedSeconds = 0;

  let currentSpeakerName = null;

  let currentTranscript = "";
  let globalMeetingTranscript = "";

  // SPEAKER SESSIONS
  let speakerSessions = {};
  let currentSession = null;

  // WORD OF DAY
  let wordOfDay = "unknown";

  // SPEECH TYPE
  let speechType = "table_topics";

  // TRANSCRIPT SYSTEM
  let stableTranscript = "";
  let liveCaptionBuffer = "";
  let unchangedCaptionCount = 0;
  let lastProcessedCaption = "";
  let lastSentTranscript = "";

  // DUPLICATE PREVENTION
  let processedTranscriptHashes = new Set();

  // BASELINE SNAPSHOT
  let baselineCaptionSnapshot = "";

  const SILENCE_THRESHOLD = 5000;

  // ─────────────────────────────────────────────
  // SIDEBAR
  // ─────────────────────────────────────────────

  function injectSidebar() {
    if (document.getElementById("toastmaster-sidebar-container")) return;

    const container = document.createElement("div");

    container.id = "toastmaster-sidebar-container";
container.style.cssText = `
  position: fixed;

  top: 70px;
  right: 20px;

  width: 380px;
  height: 85vh;

  min-width: 320px;
  min-height: 500px;

  max-width: 1000px;
  max-height: 95vh;

  z-index: 999999;

  border-radius: 18px;

  resize: both;
  overflow: auto;

  pointer-events: auto;

  cursor: default;

  background: rgba(10,14,26,0.92);

  backdrop-filter: blur(16px);

  box-shadow:
    0 24px 70px rgba(0,0,0,0.45);

  border:
    1px solid rgba(255,255,255,0.08);
`;
    const iframe = document.createElement("iframe");

    iframe.id = "toastmaster-sidebar";

    iframe.src = chrome.runtime.getURL("sidebar.html");

  iframe.style.cssText = `
  width: 100%;
  height: 100%;

  border: none;

  background: transparent;

  display: block;
`;

    container.appendChild(iframe);
    container.style.overflow = "auto";

    document.body.appendChild(container);

    sidebar = iframe;
    // WAIT FOR SIDEBAR TO LOAD
    // DRAGGABLE SIDEBAR

    // DRAG SIDEBAR
    // ================================
    // DRAGGABLE SIDEBAR
    // ================================

    let isDragging = false;

    let startX = 0;
    let startY = 0;

    let startLeft = 0;
    let startTop = 0;

    // CREATE DRAG HANDLE
    const dragHandle = document.createElement("div");
dragHandle.style.cssText = `
  position: absolute;

  top: 0;
  left: 0;

  width: calc(100% - 80px);
  height: 60px;

  z-index: 9999999;

  cursor: move;

  background: transparent;
`;

    container.appendChild(dragHandle);

    // MOUSE DOWN
    dragHandle.addEventListener("mousedown", (e) => {
      isDragging = true;

      startX = e.clientX;
      startY = e.clientY;

      const rect = container.getBoundingClientRect();

      startLeft = rect.left;
      startTop = rect.top;

      // IMPORTANT
      iframe.style.pointerEvents = "none";

      document.body.style.userSelect = "none";
    });

    // MOVE
    document.addEventListener("mousemove", (e) => {
      if (!isDragging) return;

      const dx = e.clientX - startX;
      const dy = e.clientY - startY;

      container.style.left = `${startLeft + dx}px`;

      container.style.top = `${startTop + dy}px`;

      container.style.right = "auto";
    });

    // UP
    document.addEventListener("mouseup", () => {
      if (!isDragging) return;

      isDragging = false;

      iframe.style.pointerEvents = "auto";

      document.body.style.userSelect = "auto";
    });
    // DRAG SIDEBAR

    window.addEventListener("message", handleSidebarMessages);

    console.log("Toastmaster sidebar injected");
  }

  function removeSidebar() {
    const container = document.getElementById("toastmaster-sidebar-container");

    if (container) {
      container.remove();
    }

    window.removeEventListener("message", handleSidebarMessages);

    sidebar = null;
  }

  // ─────────────────────────────────────────────
  // SIDEBAR MESSAGE HANDLER
  // ─────────────────────────────────────────────

  function handleSidebarMessages(event) {
    const msg = event.data;

    if (!msg || !msg.action) return;
    // CLOSE SIDEBAR
    if (msg.action === "closeSidebar") {
      removeSidebar();

      return;
    }

    if (msg.action === "sidebarStartMeeting") {
      meetingStartTime = Date.now();

      startCaptionCapture();

      sendToSidebar({
        action: "meetingStarted",
      });
    }

    if (msg.action === "sidebarNextSpeaker") {
      if (msg.wordOfDay?.trim()) {
        wordOfDay = msg.wordOfDay.trim().toLowerCase();

        console.log("✅ Manual Word Of Day:", wordOfDay);
      }

      handleNextSpeaker(msg.speakerName, msg.speechType, msg.tableTopic);
    }

    if (msg.action === "sidebarEndSpeaker") {
      handleEndSpeaker();
    }

    if (msg.action === "sidebarStopMeeting") {
      stopCaptionCapture();
      stopTimer();

      setTimeout(() => {
        removeSidebar();
      }, 300);
    }
  }

  // ─────────────────────────────────────────────
  // NEXT SPEAKER
  // ─────────────────────────────────────────────

  function handleNextSpeaker(speakerName, spType,tableTopic) {
    const cleanName = speakerName.trim();

    if (!cleanName) return;

    // AUTO END PREVIOUS SPEAKER
    if (currentSpeakerName) {
      handleEndSpeaker();
    }

    console.log("==================================");
    console.log("NEW SPEAKER:", cleanName);
    console.log("==================================");

    currentSpeakerName = cleanName;

    speechType = spType || "table_topics";

    // HARD RESET
    currentTranscript = "";
    stableTranscript = "";
    liveCaptionBuffer = "";
    unchangedCaptionCount = 0;
    lastSentTranscript = "";

    processedTranscriptHashes.clear();

    speakerStartTime = null;
    elapsedSeconds = 0;

    // SNAPSHOT CURRENT CAPTIONS
    // THIS PREVENTS OLD CONTENT FROM ENTERING NEW SPEAKER
    const existingCaptions = document.querySelectorAll(".ygicle.VbkSUe");

    baselineCaptionSnapshot = Array.from(existingCaptions)
      .map((el) => el.innerText)
      .join(" ")
      .replace(/\n/g, " ")
      .replace(/\s+/g, " ")
      .trim();

    lastProcessedCaption = baselineCaptionSnapshot;

    // NEW SESSION
    currentSession = {
      speakerName: cleanName,
      speechType,

      tableTopic: tableTopic || "",

      transcript: "",
      startedAt: Date.now(),
      endedAt: null,
      duration: 0,
      chunks: [],
    };

    speakerSessions[cleanName] = currentSession;

    sendToSidebar({
      action: "speakerChanged",
      speakerName: cleanName,
      speechType,
      timestamp: new Date().toLocaleTimeString(),
    });

    console.log("Speaker session created:", cleanName);
  }

  // ─────────────────────────────────────────────
  // END SPEAKER
  // ─────────────────────────────────────────────

  function handleEndSpeaker() {
    if (!currentSpeakerName || !currentSession) {
      console.log("No active speaker");
      return;
    }

    stopTimer();

    const activeName = currentSpeakerName;

    const finalTranscript = currentTranscript.trim();

    currentSession.transcript = finalTranscript;
    currentSession.endedAt = Date.now();
    currentSession.duration = elapsedSeconds;

    console.log("==================================");
    console.log("SPEAKER ENDED:", activeName);
    console.log("FINAL TRANSCRIPT:");
    console.log(finalTranscript);
    console.log("==================================");

    // SAVE SESSION
    speakerSessions[activeName] = {
      ...currentSession,
    };

    // SAVE TO SIDEBAR
    sendToSidebar({
      action: "saveSpeakerTranscript",
      speakerName: activeName,
      transcript: finalTranscript,
      duration: elapsedSeconds,
      speechType,
    });

    // EVALUATE
    if (finalTranscript.length > 20) {
     chrome.runtime.sendMessage({
       action: "evaluateSpeaker",
       speakerName: activeName,
       transcript: finalTranscript,
       duration: elapsedSeconds,
       wordOfDay,
       speechType,

       tableTopic: currentSession?.tableTopic || "",
     });
    }

    sendToSidebar({
      action: "speakerEnded",
      speakerName: activeName,
    });

    // HARD RESET
    currentSpeakerName = null;
    currentSession = null;

    currentTranscript = "";
    stableTranscript = "";
    liveCaptionBuffer = "";
    unchangedCaptionCount = 0;
    lastSentTranscript = "";

    processedTranscriptHashes.clear();

    speakerStartTime = null;
    elapsedSeconds = 0;

    // CLEAR LIVE TRANSCRIPT WINDOW
    sendToSidebar({
      action: "clearTranscript",
    });
  }

  // ─────────────────────────────────────────────
  // SIDEBAR COMMUNICATION
  // ─────────────────────────────────────────────

  function sendToSidebar(data) {
    const iframe = document.getElementById("toastmaster-sidebar");

    if (!iframe) return;

    iframe.contentWindow.postMessage(data, "*");
  }

  // ─────────────────────────────────────────────
  // TIMER
  // ─────────────────────────────────────────────

 function startTimer() {
   clearInterval(timerInterval);

   timerInterval = setInterval(() => {
     if (!speakerStartTime) return;

     elapsedSeconds = Math.floor((Date.now() - speakerStartTime) / 1000);

     sendToSidebar({
       action: "timerUpdate",
       seconds: elapsedSeconds,
     });
   }, 1000);
 }

  function stopTimer() {
    clearInterval(timerInterval);
  }

  // ─────────────────────────────────────────────
  // WORD OF DAY DETECTION
  // ─────────────────────────────────────────────

  function detectWordOfDay(text) {
    // MANUAL WORD HAS PRIORITY
    if (wordOfDay && wordOfDay !== "unknown" && wordOfDay !== "detecting") {
      return;
    }

    const patterns = [
      /word of the day is\s+([a-zA-Z\s]+)/i,

      /today'?s word is\s+([a-zA-Z\s]+)/i,

      /our word of the day is\s+([a-zA-Z\s]+)/i,

      /the word is\s+([a-zA-Z\s]+)/i,

      /word for today is\s+([a-zA-Z\s]+)/i,
    ];

    for (const pattern of patterns) {
      const match = text.match(pattern);

      if (match && match[1]) {
        let detected = match[1]

          // KEEP SPACES
          .replace(/[^a-zA-Z\s]/g, "")

          .trim()

          // MAX 3 WORDS
          .split(" ")
          .slice(0, 3)
          .join(" ")

          .toLowerCase();

        // IGNORE VERY SHORT WORDS
        if (detected.length < 4) {
          continue;
        }

        wordOfDay = detected;

        sendToSidebar({
          action: "wordOfDayDetected",
          word: wordOfDay,
        });

        console.log("✅ Word of Day Detected:", wordOfDay);

        break;
      }
    }
  }
  // ─────────────────────────────────────────────
  // SPEECH TYPE DETECTION
  // ─────────────────────────────────────────────

  function detectSpeechType(text) {
    const lower = text.toLowerCase();

    if (lower.includes("table topic") || lower.includes("table topics")) {
      speechType = "table_topics";
    } else if (
      lower.includes("prepared speech") ||
      lower.includes("ice breaker")
    ) {
      speechType = lower.includes("ice breaker")
        ? "ice_breaker"
        : "prepared_speech";
    }

    sendToSidebar({
      action: "speechTypeDetected",
      speechType,
    });
  }

  // ─────────────────────────────────────────────
  // SILENCE TIMER
  // ─────────────────────────────────────────────

  function resetSilenceTimer() {
    clearTimeout(silenceTimer);

    silenceTimer = setTimeout(() => {
      sendToSidebar({
        action: "silenceDetected",
      });
    }, SILENCE_THRESHOLD);
  }

  // ─────────────────────────────────────────────
  // STOP CAPTURE
  // ─────────────────────────────────────────────

  function stopCaptionCapture() {
    clearInterval(captionInterval);
  }

  // ─────────────────────────────────────────────
  // START CAPTION CAPTURE
  // ─────────────────────────────────────────────

  function startCaptionCapture() {
    if (captionInterval) {
      clearInterval(captionInterval);
    }

    captionInterval = setInterval(() => {
      const captionElements = document.querySelectorAll(".ygicle.VbkSUe");

      if (!captionElements.length) return;

      let captionText = Array.from(captionElements)
        .map((el) => el.innerText)
        .join(" ")
        .replace(/\n/g, " ")
        .replace(/\s+/g, " ")
        .trim();

      if (!captionText) return;

      // DETECT GLOBALS
      detectWordOfDay(captionText);
      detectSpeechType(captionText);

      // NO ACTIVE SPEAKER
      if (!currentSpeakerName) return;

      // SAME CAPTION
      if (captionText === lastProcessedCaption) {
        return;
      }

      let newContent = captionText;

      // REMOVE OLD SPEAKER CONTENT
      if (
        baselineCaptionSnapshot &&
        captionText.startsWith(baselineCaptionSnapshot)
      ) {
        newContent = captionText.replace(baselineCaptionSnapshot, "").trim();
      }

      if (!newContent) {
        return;
      }

      lastProcessedCaption = captionText;

      captionText = newContent;

      // IGNORE SMALL GARBAGE
      // FIRST SPEECH DETECTION
      // START TIMER IMMEDIATELY ON FIRST REAL CAPTION

      if (!speakerStartTime) {
        const cleanWords = captionText
          .trim()
          .split(/\s+/)
          .filter((w) => w.length > 1);

        // IGNORE RANDOM NOISE
        if (cleanWords.length >= 2) {
          speakerStartTime = Date.now();

          elapsedSeconds = 0;

          startTimer();

          console.log("🎤 REAL speech started");

          sendToSidebar({
            action: "speechStarted",
            speakerName: currentSpeakerName,
          });
        }
      }

      // IGNORE SMALL GARBAGE
      if (captionText.split(" ").length < 2) return;

      // LIVE BUFFER
      if (captionText !== liveCaptionBuffer) {
        liveCaptionBuffer = captionText;

        unchangedCaptionCount = 0;

        sendToSidebar({
          action: "liveTranscript",
          final: stableTranscript,
          interim: liveCaptionBuffer,
          speaker: currentSpeakerName,
        });
      } else {
        unchangedCaptionCount++;
      }

      // FINALIZATION
      const sentenceCompleted =
        captionText.endsWith(".") ||
        captionText.endsWith("?") ||
        captionText.endsWith("!");

      if (
        liveCaptionBuffer &&
        (sentenceCompleted || unchangedCaptionCount >= 3)
      ) {
        stableTranscript = liveCaptionBuffer.trim();

        const hash = stableTranscript;

        if (!processedTranscriptHashes.has(hash)) {
          processedTranscriptHashes.add(hash);

          currentTranscript = stableTranscript;

          if (currentSession) {
            currentSession.transcript = currentTranscript;

            currentSession.chunks.push({
              text: stableTranscript,
              timestamp: Date.now(),
            });
          }
        }

        liveCaptionBuffer = "";
        unchangedCaptionCount = 0;

        if (currentTranscript !== lastSentTranscript) {
          lastSentTranscript = currentTranscript;

          sendToSidebar({
            action: "liveTranscript",
            final: currentTranscript,
            interim: "",
            speaker: currentSpeakerName,
          });
        }
      }

      resetSilenceTimer();
    }, 1000);

    console.log("Toastmaster stable caption capture started");
  }

  // ─────────────────────────────────────────────
  // CHROME MESSAGE LISTENER
  // ─────────────────────────────────────────────

  chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
    // START
    if (message.action === "startMeeting") {
      meetingStartTime = Date.now();

      injectSidebar();

      startCaptionCapture();

      sendToSidebar({
        action: "meetingStarted",
      });

      sendResponse({
        success: true,
      });

      return true;
    }

    // STOP
    if (message.action === "stopMeeting") {
      stopCaptionCapture();

      stopTimer();

      setTimeout(() => {
        removeSidebar();
      }, 300);

      sendResponse({
        success: true,
      });

      return true;
    }

    // NEXT SPEAKER
    if (message.action === "nextSpeaker") {
      handleNextSpeaker(message.speakerName, message.speechType);

      sendResponse({
        success: true,
      });

      return true;
    }

    // END SPEAKER
    if (message.action === "endSpeaker") {
      handleEndSpeaker();

      sendResponse({
        success: true,
      });

      return true;
    }

    // GET SESSIONS
    if (message.action === "getSpeakerSessions") {
      sendResponse({
        success: true,
        sessions: speakerSessions,
      });

      return true;
    }
    if (message.action === "evaluationComplete") {
      console.log("Forwarding evaluationComplete to sidebar");

      sendToSidebar({
        action: "evaluationComplete",

        speakerName: message.speakerName,

        data: {
          ...message.data.report,

          pdfFileName: message.data.pdfFileName,
        },
      });

      sendResponse({
        success: true,
      });

      return true;
    }
  });

  console.log("Toastmaster content.js initialized");
}
