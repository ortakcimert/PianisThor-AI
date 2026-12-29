const messagesEl = document.getElementById("messages");
const inputAreaEl = document.getElementById("input-area");
const inputEl = document.getElementById("input");
const settingsEl = document.getElementById("settings");
const keyInput = document.getElementById("key-input");
const modelInput = document.getElementById("model-input");
const statusEl = document.getElementById("status");

let chatHistory = [];
let settingsOpen = false;

function addMessage(role, text) {
  const div = document.createElement("div");
  div.className = `msg ${role}`;
  div.textContent = text;
  messagesEl.appendChild(div);
  messagesEl.scrollTop = messagesEl.scrollHeight;
  return div;
}

function showWelcome() {
  messagesEl.innerHTML = "";
  addMessage(
    "assistant",
    "Merhaba! Ben Pianisthor AI.\nTürkçe, Sosyal, Din, İngilizce, Matematik ve Fen sorularını doğrudan buraya yazabilirsin. Normal web sitelerinde ise Alt+S ile ekrandan soru seçebilirsin."
  );
}
showWelcome();

function setSettingsView(open) {
  settingsOpen = open;
  settingsEl.classList.toggle("open", open);
  messagesEl.style.display = open ? "none" : "flex";
  inputAreaEl.style.display = open ? "none" : "flex";
  if (open) {
    chrome.storage.local.get(["apiKey", "modelName"], (data) => {
      keyInput.value = data.apiKey || "";
      modelInput.value = data.modelName || "gemini-3.5-flash-lite";
    });
  }
}

document.getElementById("settings-btn").addEventListener("click", () => setSettingsView(!settingsOpen));
document.getElementById("back-btn").addEventListener("click", () => setSettingsView(false));
document.getElementById("clear-btn").addEventListener("click", () => {
  chatHistory = [];
  showWelcome();
});

document.getElementById("save-btn").addEventListener("click", () => {
  const apiKey = keyInput.value.trim();
  const modelName = modelInput.value.trim() || "gemini-3.5-flash-lite";
  chrome.storage.local.set({ apiKey, modelName }, () => {
    statusEl.textContent = "✓ Kaydedildi.";
    setTimeout(() => (statusEl.textContent = ""), 2000);
  });
});

function sendMessage() {
  const text = inputEl.value.trim();
  if (!text) return;
  inputEl.value = "";
  addMessage("user", text);
  chatHistory.push({ role: "user", text });

  const thinking = addMessage("assistant", "Düşünüyorum...");
  chrome.runtime.sendMessage({ action: "CHAT_REQUEST", history: chatHistory }, (res) => {
    if (chrome.runtime.lastError) {
      thinking.textContent = "Hata: " + chrome.runtime.lastError.message;
      return;
    }
    if (res?.success) {
      thinking.textContent = res.text;
      chatHistory.push({ role: "assistant", text: res.text });
    } else {
      thinking.textContent = "Hata: " + (res?.error || "Bilinmeyen hata.");
    }
  });
}

document.getElementById("send-btn").addEventListener("click", sendMessage);
inputEl.addEventListener("keydown", (e) => {
  if (e.key === "Enter" && !e.shiftKey) {
    e.preventDefault();
    sendMessage();
  }
});
