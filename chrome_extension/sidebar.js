// ──────────────────────────────────────────
// STATE
// ──────────────────────────────────────────

const speakers = {};

const speakerTranscriptArchive = {};

let currentSpeechType = "table_topics";
let activeSpeaker = null;

let meetingSecs = 0;
let speakerSecs = 0;

let meetingInterval = null;
let speakerInterval = null;

let meetingStarted = false;

const LIMITS = {
  table_topics: {
    greenStart: 60,
    greenEnd: 90,
    yellowEnd: 120,
  },

  prepared_speech: {
    greenStart: 300,
    greenEnd: 360,
    yellowEnd: 420,
  },

  ice_breaker: {
    greenStart: 240,
    greenEnd: 300,
    yellowEnd: 360,
  },
};

const TYPE_LABEL = {
  table_topics: "Table Topics",
  prepared_speech: "Prepared Speech",
  ice_breaker: "Ice Breaker",
};

const EVAL_FOCUS = {
  table_topics:
    "Focus on spontaneity, confidence, quick thinking, structure under pressure, creativity, and clarity.",

  prepared_speech:
    "Focus on structure, storytelling, vocal variety, transitions, and speech objective.",

  ice_breaker:
    "Focus on personal storytelling, clarity, warmth, and opening structure.",
};

// ──────────────────────────────────────────
// DOM READY
// ──────────────────────────────────────────

document.addEventListener("DOMContentLoaded", () => {
  // AUTO START MEETING TIMER
  if (!meetingStarted) {
    meetingStarted = true;

    window.parent.postMessage(
      {
        action: "sidebarStartMeeting",
      },
      "*",
    );

    startMeetingTimer();
  }

  // START SPEAKER
  document.getElementById("start-sp-btn").addEventListener("click", () => {
    startSpeakerFromInputs();
  });

  // NEXT SPEAKER
  document.getElementById("next-sp-btn").addEventListener("click", () => {
    startSpeakerFromInputs();
  });

  // END SPEAKER
  document.getElementById("end-sp-btn").addEventListener("click", () => {
    window.parent.postMessage(
      {
        action: "sidebarEndSpeaker",
      },
      "*",
    );
  });

  // END MEETING
  document.getElementById("stop-btn").addEventListener("click", () => {
    stopMeeting();
  });

  // ENTER KEY
  document.getElementById("sp-name").addEventListener("keypress", (e) => {
    if (e.key === "Enter") {
      startSpeakerFromInputs();
    }
  });

  // PROMPT
  document.getElementById("sp-name").addEventListener("input", updatePrompt);

  document.getElementById("sp-type").addEventListener("change", () => {
    updatePrompt();
    toggleTableTopicField();
  });

  const wordInput = document.getElementById("word-of-day");

  wordInput.addEventListener("input", () => {
    if (wordInput.value.trim()) {
      wordInput.dataset.userEdited = "true";
    } else {
      delete wordInput.dataset.userEdited;
    }
  });

  // MODAL CLOSE
  // MODAL CLOSE
  const modalX = document.getElementById("modal-x");

  if (modalX) {
    modalX.addEventListener("click", () => {
      const modalOv = document.getElementById("modal-ov");

      if (modalOv) {
        modalOv.classList.remove("open");
      }
    });
  }

  // PRINT
  // PRINT
  const printBtn = document.getElementById("print-btn");

  if (printBtn) {
    printBtn.addEventListener("click", () => {
      window.print();
    });
  }
  /* ───────────────────────────── */
  /* WINDOW BUTTONS */
  /* ───────────────────────────── */

  // CLOSE SIDEBAR
  /* ───────────────────────────── */
  /* WINDOW BUTTONS */
  /* ───────────────────────────── */

  // CLOSE SIDEBAR
  const closeBtn = document.getElementById("close-btn");

  if (closeBtn) {
    closeBtn.addEventListener("click", () => {
      window.parent.postMessage(
        {
          action: "closeSidebar",
        },
        "*",
      );
    });
  }

  updatePrompt();
  toggleTableTopicField();
});

// ──────────────────────────────────────────
// STOP MEETING
// ──────────────────────────────────────────

async function stopMeeting() {
  stopMeetingTimer();

  stopSpeakerTimer();

  window.parent.postMessage(
    {
      action: "sidebarStopMeeting",
    },
    "*",
  );

  try {
    const response = await fetch("http://localhost:3001/meeting-report");

    const data = await response.json();

    console.log("📘 Meeting report response:", data);

    if (data.pdfFileName) {
      const pdfUrl = `http://localhost:3001/reports/${data.pdfFileName}`;

      const a = document.createElement("a");

      a.href = pdfUrl;
      a.download = data.pdfFileName;

      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
    }

    alert("Meeting report generated successfully.");
  } catch (err) {
    console.error("Meeting report error:", err);

    alert("Failed to generate meeting report.");
  }

  meetingStarted = false;
}

// ──────────────────────────────────────────
// MEETING TIMER
// ──────────────────────────────────────────

function startMeetingTimer() {
  if (meetingInterval) return;

  meetingInterval = setInterval(() => {
    meetingSecs++;

    updateMeetingTimer(meetingSecs);
  }, 1000);
}

function stopMeetingTimer() {
  if (meetingInterval) {
    clearInterval(meetingInterval);

    meetingInterval = null;
  }
}

function updateMeetingTimer(s) {
  const m = Math.floor(s / 60);

  const sec = s % 60;

  document.getElementById("meeting-timer").textContent =
    String(m).padStart(2, "0") + ":" + String(sec).padStart(2, "0");
}

// ──────────────────────────────────────────
// SPEAKER TIMER
// ──────────────────────────────────────────

function startSpeakerTimer() {
  if (speakerInterval) return;

  speakerInterval = setInterval(() => {
    speakerSecs++;

    updateSpeakerTimer(speakerSecs);
  }, 1000);
}

function stopSpeakerTimer() {
  if (speakerInterval) {
    clearInterval(speakerInterval);

    speakerInterval = null;
  }
}

function resetSpeakerTimer() {
  speakerSecs = 0;

  updateSpeakerTimer(0);
}

function updateSpeakerTimer(s) {
  const m = Math.floor(s / 60);

  const sec = s % 60;

  const timerVal =
    String(m).padStart(2, "0") + ":" + String(sec).padStart(2, "0");

  document.getElementById("speaker-timer").textContent = timerVal;

  const ringValue = document.getElementById("ring-value");

  if (ringValue) {
    ringValue.textContent = timerVal;
  }

  const lim = LIMITS[currentSpeechType] || LIMITS.table_topics;

  const pct = Math.min((s / lim.yellowEnd) * 100, 100);

  let color = "#27f7a9";

  if (s < lim.greenStart) {
    color = "#54a6ff";
  } else if (s <= lim.greenEnd) {
    color = "#27f7a9";
  } else if (s <= lim.yellowEnd) {
    color = "#f7c948";
  } else {
    color = "#ff4d6d";
  }
  const speakerCard = document.getElementById("speaker-card");

  if (speakerCard) {
    speakerCard.classList.remove("timer-green", "timer-yellow", "timer-red");

    if (s >= lim.greenStart && s <= lim.greenEnd) {
      speakerCard.classList.add("timer-green");
    } else if (s > lim.greenEnd && s <= lim.yellowEnd) {
      speakerCard.classList.add("timer-yellow");
    } else if (s > lim.yellowEnd) {
      speakerCard.classList.add("timer-red");
    }
  }

  const ring = document.getElementById("timer-ring");

  if (ring) {
    ring.style.setProperty("--timer-color", color);
    ring.style.setProperty("--timer-progress", pct.toFixed(2));
  }

  const fill = document.getElementById("timer-fill");

  if (fill) {
    fill.style.width = pct + "%";
    fill.style.background = color;
  }
}

// ──────────────────────────────────────────
// WINDOW MESSAGE LISTENER
// ──────────────────────────────────────────

window.addEventListener("message", (event) => {
  const msg = event.data;

  if (!msg || !msg.action) return;

  switch (msg.action) {
    case "wordOfDayDetected": {
      const input = document.getElementById("word-of-day");

      // ONLY AUTO-FILL IF USER HAS NOT TYPED
      if (!input.dataset.userEdited) {
        input.value = msg.word;
      }

      break;
    }

    case "speechTypeDetected":
      document.getElementById("speech-type-disp").textContent =
        TYPE_LABEL[msg.speechType];

      break;

    case "speakerChanged":
      handleSpeakerChanged(msg.speakerName, msg.speechType);

      break;

    case "speechStarted":
      startSpeakerTimer();

      break;

    case "liveTranscript":
      updateTranscript(msg.final, msg.interim, msg.speaker);

      break;

    case "saveSpeakerTranscript":
      speakerTranscriptArchive[msg.speakerName] = {
        transcript: msg.transcript,
        duration: msg.duration,
        speechType: msg.speechType,
      };

      if (speakers[msg.speakerName]) {
        speakers[msg.speakerName].transcript = msg.transcript;
      }

      break;

    case "speakerEnded":
      stopSpeakerTimer();

      resetSpeakerTimer();

      setBadge(msg.speakerName, "evaluating");

      break;

    case "clearTranscript":
      document.getElementById("trans-body").innerHTML = `<span class="t-im">
          Waiting for next speaker...
        </span>`;

      break;

    case "evaluationComplete":
      if (speakers[msg.speakerName]) {
        // UPDATE STATUS
        speakers[msg.speakerName].status = "done";

        // SAVE REPORT
        speakers[msg.speakerName].report = msg.data;
        speakers[msg.speakerName].pdfFileName = msg.data.pdfFileName;

        // FORCE RE-RENDER
        setTimeout(() => {
          renderCard(msg.speakerName);
        }, 100);

        console.log("✅ Evaluation completed for:", msg.speakerName);
      }

      break;
  }
});

// ──────────────────────────────────────────
// SPEAKER CHANGED
// ──────────────────────────────────────────

function handleSpeakerChanged(name, type) {
  currentSpeechType = type || "table_topics";

  activeSpeaker = name;

  speakers[name] = {
    name,
    speechType: currentSpeechType,
    status: "speaking",
    report: null,
    transcript: "",
  };

  const trans = document.getElementById("trans-body");

  trans.innerHTML = `<span class="t-im">
      Listening to ${name}...
    </span>`;

  trans.setAttribute("data-speaker", name);

  stopSpeakerTimer();

  resetSpeakerTimer();

  renderCard(name);

  updatePrompt();
}

// ──────────────────────────────────────────
// TRANSCRIPT
// ──────────────────────────────────────────

function updateTranscript(finalText, interimText, speaker) {
  const el = document.getElementById("trans-body");

  if (!el) return;

  const currentSpeakerEl = el.getAttribute("data-speaker");

  if (speaker && currentSpeakerEl !== speaker) {
    el.innerHTML = "";

    el.setAttribute("data-speaker", speaker);
  }

  if (finalText) {
    let finalDiv = el.querySelector(".t-final");

    if (!finalDiv) {
      finalDiv = document.createElement("div");

      finalDiv.className = "t-line t-final";

      finalDiv.innerHTML = `
        <span class="t-sp">${speaker}:</span>
        <span class="t-txt"></span>
      `;

      el.innerHTML = "";

      el.appendChild(finalDiv);
    }

    finalDiv.querySelector(".t-txt").textContent = finalText;
  }

  let interimDiv = el.querySelector(".im-live");

  if (interimText) {
    if (!interimDiv) {
      interimDiv = document.createElement("div");

      interimDiv.className = "t-im im-live";

      el.appendChild(interimDiv);
    }

    interimDiv.textContent = interimText;
  } else if (interimDiv) {
    interimDiv.remove();
  }

  el.scrollTop = el.scrollHeight;
}

// ──────────────────────────────────────────
// SPEAKER CARDS
// ──────────────────────────────────────────

function setBadge(name, status) {
  if (speakers[name]) {
    speakers[name].status = status;
  }

  renderCard(name);
}

function renderCard(name) {
  const sp = speakers[name];

  if (!sp) return;

  const list = document.getElementById("speakers-list");

  const oldId = "sc-" + name.replace(/\s+/g, "-");

  const old = document.getElementById(oldId);

  if (old) old.remove();

  const card = document.createElement("div");

  card.id = oldId;

  card.className = "sp-card " + (sp.status === "done" ? "done" : "");

  const badgeText =
    {
      speaking: "Speaking",
      evaluating: "Evaluating",
      done: "Completed",
      error: "Error",
    }[sp.status] || "Completed";

  card.innerHTML = `
    <div class="sp-row">
      <div>
        <div class="sp-name">${name}</div>
        <div class="sp-type">
          ${TYPE_LABEL[sp.speechType]}
        </div>
      </div>

     <span class="badge ${
       sp.status === "done"
         ? "badge-done"
         : sp.status === "evaluating"
           ? "badge-eval"
           : "badge-speaking"
     }">
  ${badgeText}
</span>
    </div>

    ${
      sp.status === "done"
        ? `
      <div class="card-actions">
       <button class="view-btn"
  data-name="${name}">
  View Report
</button>

<button class="download-btn"
  data-name="${name}">
  Download PDF
</button>
      </div>
    `
        : ""
    }
  `;

  list.prepend(card);
  // VIEW REPORT BUTTON
  const viewBtn = card.querySelector(".view-btn");

  if (viewBtn) {
    viewBtn.addEventListener("click", () => {
      openReport(viewBtn.dataset.name);
    });
  }

  // DOWNLOAD PDF BUTTON
  const downloadBtn = card.querySelector(".download-btn");

  if (downloadBtn) {
    downloadBtn.addEventListener("click", () => {
      downloadReport(downloadBtn.dataset.name);
    });
  }
}

// ──────────────────────────────────────────
// REPORT MODAL
// ──────────────────────────────────────────

function openReport(name) {
  const sp = speakers[name];

  if (!sp || !sp.pdfFileName) {
    alert("PDF not available");

    return;
  }

  const pdfUrl = `http://localhost:3001/reports/${sp.pdfFileName}`;

  window.open(pdfUrl, "_blank");
}
// ──────────────────────────────────────────
// DOWNLOAD PDF
// ──────────────────────────────────────────

function downloadReport(name) {
  const sp = speakers[name];

  if (!sp || !sp.pdfFileName) {
    alert("PDF not available");

    return;
  }

  const pdfUrl = `http://localhost:3001/reports/${sp.pdfFileName}`;

  const a = document.createElement("a");

  a.href = pdfUrl;

  a.download = sp.pdfFileName;

  document.body.appendChild(a);

  a.click();

  document.body.removeChild(a);
}

// ──────────────────────────────────────────
// OVERALL REPORT
// ──────────────────────────────────────────

// ──────────────────────────────────────────
// UPDATE PROMPT
// ──────────────────────────────────────────

function updatePrompt() {
  const name =
    document.getElementById("sp-name").value.trim() ||
    activeSpeaker ||
    "the speaker";

  const type = document.getElementById("sp-type").value || currentSpeechType;

  const prompt = `${name}: ${EVAL_FOCUS[type]}`;

  document.getElementById("eval-prompt").textContent = prompt;
}
function toggleTableTopicField() {
  const speechType = document.getElementById("sp-type").value;

  const section = document.getElementById("table-topic-section");

  if (!section) return;

  section.style.display = speechType === "table_topics" ? "block" : "none";
}

// ──────────────────────────────────────────
// START SPEAKER
// ──────────────────────────────────────────

function startSpeakerFromInputs() {
  const name = document.getElementById("sp-name").value.trim();

  const type = document.getElementById("sp-type").value;

  const tableTopic = document.getElementById("table-topic")?.value.trim() || "";
  if (!name) {
    alert("Enter speaker name");
    return;
  }

  // UPDATE CURRENT TYPEa
  currentSpeechType = type;

  // UPDATE UI
  document.getElementById("speech-type-disp").textContent = TYPE_LABEL[type];

  window.parent.postMessage(
    {
      action: "sidebarNextSpeaker",
      speakerName: name,
      speechType: type,

      tableTopic: tableTopic,

      wordOfDay: document.getElementById("word-of-day").value.trim(),
    },
    "*",
  );
}
