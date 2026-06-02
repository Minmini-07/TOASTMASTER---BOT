let isMeetingActive = false;
let wordOfDay = null;

async function checkMeetingPage() {
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });

  const meetingUrls = ["meet.google.com", "teams.microsoft.com", "zoom.us"];

  const isMeetingPage = meetingUrls.some(
    (url) => tab.url && tab.url.includes(url),
  );

  if (!isMeetingPage) {
    document.getElementById("not-meeting-page").classList.remove("hidden");
    document.getElementById("main-content").classList.add("hidden");
  }

  return { isMeetingPage, tab };
}

async function startMeeting() {
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });

  const meetingUrls = ["meet.google.com", "teams.microsoft.com", "zoom.us"];

  const isMeetingPage = meetingUrls.some(
    (url) => tab.url && tab.url.includes(url),
  );

  if (!isMeetingPage) {
    document.getElementById("not-meeting-page").classList.remove("hidden");
    document.getElementById("main-content").classList.add("hidden");
    return;
  }

  await new Promise((resolve) => setTimeout(resolve, 300));

  try {
    await chrome.tabs.sendMessage(tab.id, { action: "startMeeting" });

    isMeetingActive = true;

    document.getElementById("status-dot").classList.add("active");
    document.getElementById("status-text").textContent =
      "Meeting active — sidebar open";
    document.getElementById("start-section").classList.add("hidden");
    document.getElementById("stop-section").classList.remove("hidden");

    chrome.storage.local.set({ isMeetingActive: true });
  } catch (error) {
    document.getElementById("status-text").textContent =
      "Error: " + error.message;
  }
}

async function stopMeeting() {
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });

  try {
    await chrome.tabs.sendMessage(tab.id, { action: "stopMeeting" });
  } catch (e) {
    console.log("Stop note:", e.message);
  }

  isMeetingActive = false;

  document.getElementById("status-dot").classList.remove("active");
  document.getElementById("status-dot").classList.add("stopped");
  document.getElementById("status-text").textContent = "Meeting stopped";
  document.getElementById("start-section").classList.remove("hidden");
  document.getElementById("stop-section").classList.add("hidden");

  chrome.storage.local.set({ isMeetingActive: false });
}

// Listen for word of day updates
chrome.runtime.onMessage.addListener((message) => {
  if (message.action === "wordOfDayDetected") {
    wordOfDay = message.word;
    const el = document.getElementById("word-display");
    el.className = "wod-word";
    el.textContent = message.word;
  }
});

document.addEventListener("DOMContentLoaded", () => {
  checkMeetingPage();

  document.getElementById("start-btn").addEventListener("click", startMeeting);
  document.getElementById("stop-btn").addEventListener("click", stopMeeting);

  // Restore state
  // RESET UI EVERY TIME POPUP OPENS
  isMeetingActive = false;

  chrome.storage.local.set({
    isMeetingActive: false,
  });

  document.getElementById("status-dot").classList.remove("active");

  document.getElementById("status-dot").classList.remove("stopped");

  document.getElementById("status-text").textContent = "Ready to start";

  document.getElementById("start-section").classList.remove("hidden");

  document.getElementById("stop-section").classList.add("hidden");
});
