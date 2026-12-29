(() => {
  if (window.__pianisthorLoaded) return;
  window.__pianisthorLoaded = true;

  const ROOT_ID = "pianisthor-ai-root";
  let chatHistory = [];
  let isSettingsOpen = false;
  let panelVisible = false;

  const styles = `
    #${ROOT_ID} {
      position: fixed;
      top: 72px;
      right: 24px;
      width: 370px;
      height: 510px;
      max-height: 85vh;
      max-width: 92vw;
      display: none;
      flex-direction: column;
      border-radius: 18px;
      background: linear-gradient(145deg, rgba(224, 244, 255, 0.88), rgba(186, 230, 253, 0.82), rgba(240, 249, 255, 0.88));
      backdrop-filter: blur(18px);
      -webkit-backdrop-filter: blur(18px);
      border: 1.5px solid rgba(255, 255, 255, 0.85);
      box-shadow: 0 20px 50px rgba(14, 116, 144, 0.25), inset 0 1px 0 rgba(255, 255, 255, 0.9);
      font-family: system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif;
      color: #0c4a6e;
      z-index: 2147483646;
      overflow: hidden;
      user-select: none;
    }
    #${ROOT_ID}.open {
      display: flex;
      animation: pianisthorFade 0.18s ease-out;
    }
    @keyframes pianisthorFade {
      from { opacity: 0; transform: translateY(-8px) scale(0.98); }
      to { opacity: 1; transform: translateY(0) scale(1); }
    }
    .ph-header {
      display: flex;
      align-items: center;
      justify-content: space-between;
      padding: 12px 14px;
      background: linear-gradient(90deg, rgba(125, 211, 252, 0.45), rgba(186, 230, 253, 0.35));
      border-bottom: 1px solid rgba(255, 255, 255, 0.65);
      cursor: grab;
    }
    .ph-header:active { cursor: grabbing; }
    .ph-brand { display: flex; flex-direction: column; }
    .ph-title {
      font-size: 15px;
      font-weight: 800;
      color: #0369a1;
      letter-spacing: -0.2px;
      line-height: 1.1;
    }
    .ph-author {
      font-size: 10px;
      font-weight: 600;
      color: #0284c7;
      opacity: 0.85;
      margin-top: 2px;
    }
    .ph-actions { display: flex; gap: 6px; }
    .ph-icon-btn {
      width: 28px;
      height: 28px;
      border-radius: 8px;
      border: 1px solid rgba(255, 255, 255, 0.8);
      background: rgba(255, 255, 255, 0.55);
      color: #0369a1;
      cursor: pointer;
      display: flex;
      align-items: center;
      justify-content: center;
      font-size: 13px;
      transition: background 0.15s, transform 0.1s;
    }
    .ph-icon-btn:hover { background: rgba(255, 255, 255, 0.9); }
    .ph-messages {
      flex: 1;
      overflow-y: auto;
      padding: 12px;
      display: flex;
      flex-direction: column;
      gap: 9px;
      user-select: text;
    }
    .ph-msg {
      max-width: 88%;
      padding: 9px 12px;
      border-radius: 13px;
      font-size: 13px;
      line-height: 1.48;
      white-space: pre-wrap;
      word-break: break-word;
    }
    .ph-msg.user {
      align-self: flex-end;
      background: linear-gradient(135deg, #0284c7, #0ea5e9);
      color: #f0f9ff;
      border-bottom-right-radius: 4px;
      box-shadow: 0 3px 10px rgba(2, 132, 199, 0.22);
    }
    .ph-msg.assistant {
      align-self: flex-start;
      background: rgba(255, 255, 255, 0.78);
      color: #0c4a6e;
      border: 1px solid rgba(255, 255, 255, 0.95);
      border-bottom-left-radius: 4px;
      box-shadow: 0 2px 8px rgba(14, 116, 144, 0.08);
    }
    .ph-quick {
      display: flex;
      gap: 6px;
      padding: 0 12px 8px;
      flex-wrap: wrap;
    }
    .ph-chip {
      font-size: 11px;
      font-weight: 600;
      padding: 5px 10px;
      border-radius: 999px;
      border: 1px solid rgba(2, 132, 199, 0.25);
      background: rgba(255, 255, 255, 0.6);
      color: #0369a1;
      cursor: pointer;
    }
    .ph-chip:hover { background: rgba(255, 255, 255, 0.95); }
    .ph-input-area {
      display: flex;
      gap: 6px;
      padding: 10px 12px 12px;
      border-top: 1px solid rgba(255, 255, 255, 0.65);
      background: rgba(255, 255, 255, 0.35);
    }
    .ph-input {
      flex: 1;
      border: 1px solid rgba(14, 165, 233, 0.35);
      background: rgba(255, 255, 255, 0.85);
      border-radius: 10px;
      padding: 8px 10px;
      font-size: 13px;
      color: #0c4a6e;
      outline: none;
    }
    .ph-input:focus { border-color: #0284c7; }
    .ph-send-btn {
      padding: 0 13px;
      border-radius: 10px;
      border: none;
      background: linear-gradient(135deg, #0284c7, #0ea5e9);
      color: #ffffff;
      font-weight: 700;
      font-size: 12px;
      cursor: pointer;
    }
    .ph-send-btn:hover { opacity: 0.92; }
    .ph-settings {
      flex: 1;
      padding: 16px;
      display: none;
      flex-direction: column;
      gap: 10px;
      background: rgba(240, 249, 255, 0.72);
    }
    .ph-settings.open { display: flex; }
    .ph-label {
      font-size: 12px;
      font-weight: 700;
      color: #0369a1;
      margin-bottom: 2px;
      display: block;
    }
    .ph-status {
      font-size: 11px;
      font-weight: 600;
      color: #0369a1;
      min-height: 16px;
    }
    .ph-capture-btn {
      width: 100%;
      padding: 9px;
      border-radius: 10px;
      border: 1px solid rgba(255, 255, 255, 0.9);
      background: linear-gradient(135deg, #0369a1, #0284c7);
      color: #fff;
      font-weight: 700;
      font-size: 12px;
      cursor: pointer;
      margin-top: 2px;
    }
  `;

  const styleEl = document.createElement("style");
  styleEl.textContent = styles;
  document.head.appendChild(styleEl);

  const root = document.createElement("div");
  root.id = ROOT_ID;
  root.innerHTML = `
    <div class="ph-header" id="ph-drag-handle">
      <div class="ph-brand">
        <span class="ph-title">Pianisthor AI</span>
        <span class="ph-author">by Mert Ortakcı</span>
      </div>
      <div class="ph-actions">
        <button class="ph-icon-btn" id="ph-capture-icon" title="Ekrandan Soru Seç (Alt+S)">📷</button>
        <button class="ph-icon-btn" id="ph-clear-btn" title="Sohbeti Temizle">🗑️</button>
        <button class="ph-icon-btn" id="ph-settings-btn" title="Ayarlar">⚙️</button>
        <button class="ph-icon-btn" id="ph-close-btn" title="Kapat">✕</button>
      </div>
    </div>

    <div class="ph-messages" id="ph-messages"></div>

    <div class="ph-quick" id="ph-quick">
      <button class="ph-chip" id="ph-quick-shot">📷 Ekrandan Çöz (Alt+S)</button>
      <button class="ph-chip" data-prompt="Bunu daha basit ve kısa anlatır mısın?">Basit Anlat</button>
      <button class="ph-chip" data-prompt="Benzer bir pratik soru sorar mısın?">Pratik Soru</button>
    </div>

    <div class="ph-input-area" id="ph-input-area">
      <input class="ph-input" id="ph-input" type="text" placeholder="Soru sor veya sohbet et..." />
      <button class="ph-send-btn" id="ph-send">Gönder</button>
    </div>

    <div class="ph-settings" id="ph-settings">
      <div>
        <label class="ph-label" for="ph-key-input">Bağlantı Anahtarı</label>
        <input class="ph-input" id="ph-key-input" type="password" placeholder="AIza..." style="width:100%;box-sizing:border-box;" />
      </div>
      <div>
        <label class="ph-label" for="ph-model-input">Motor Modeli</label>
        <input class="ph-input" id="ph-model-input" type="text" placeholder="gemini-3.5-flash-lite" style="width:100%;box-sizing:border-box;" />
      </div>
      <button class="ph-capture-btn" id="ph-save-settings">Ayarları Kaydet</button>
      <button class="ph-chip" id="ph-back-chat" style="text-align:center;border-radius:10px;padding:8px;">← Sohbete Dön</button>
      <div class="ph-status" id="ph-settings-status"></div>
    </div>
  `;
  document.body.appendChild(root);

  const messagesEl = root.querySelector("#ph-messages");
  const quickEl = root.querySelector("#ph-quick");
  const inputAreaEl = root.querySelector("#ph-input-area");
  const inputEl = root.querySelector("#ph-input");
  const settingsEl = root.querySelector("#ph-settings");
  const keyInput = root.querySelector("#ph-key-input");
  const modelInput = root.querySelector("#ph-model-input");
  const statusEl = root.querySelector("#ph-settings-status");

  function addMessage(role, text) {
    const div = document.createElement("div");
    div.className = `ph-msg ${role}`;
    div.textContent = text;
    messagesEl.appendChild(div);
    messagesEl.scrollTop = messagesEl.scrollHeight;
    return div;
  }

  function showWelcome() {
    messagesEl.innerHTML = "";
    addMessage(
      "assistant",
      "Merhaba! Ben Pianisthor AI.\nTürkçe, Sosyal, Din, İngilizce, Matematik ve Fen sorularını yazabilir ya da 📷 butonuyla (Alt+S) ekrandan seçip hemen çözdürebilirsin."
    );
  }
  showWelcome();

  function openPanel() {
    panelVisible = true;
    root.classList.add("open");
  }

  function togglePanel() {
    panelVisible = !panelVisible;
    root.classList.toggle("open", panelVisible);
  }

  function setSettingsView(open) {
    isSettingsOpen = open;
    settingsEl.classList.toggle("open", open);
    messagesEl.style.display = open ? "none" : "flex";
    quickEl.style.display = open ? "none" : "flex";
    inputAreaEl.style.display = open ? "none" : "flex";
    if (open)
if (open) {
      chrome.storage.local.get(["apiKey", "modelName"], (data) => {
        keyInput.value = data.apiKey || "";
        modelInput.value = data.modelName || "gemini-3.5-flash-lite";
      });
    }
  }

  // Sürükleme (Draggable Floating Menu)
  const dragHandle = root.querySelector("#ph-drag-handle");
  let dragging = false;
  let offsetX = 0;
  let offsetY = 0;

  dragHandle.addEventListener("mousedown", (e) => {
    if (e.target.closest("button")) return;
    dragging = true;
    const rect = root.getBoundingClientRect();
    offsetX = e.clientX - rect.left;
    offsetY = e.clientY - rect.top;
    root.style.right = "auto";
    root.style.left = `${rect.left}px`;
    root.style.top = `${rect.top}px`;
  });

  window.addEventListener("mousemove", (e) => {
    if (!dragging) return;
    const left = Math.max(0, Math.min(window.innerWidth - root.offsetWidth, e.clientX - offsetX));
    const top = Math.max(0, Math.min(window.innerHeight - 60, e.clientY - offsetY));
    root.style.left = `${left}px`;
    root.style.top = `${top}px`;
  });

  window.addEventListener("mouseup", () => {
    dragging = false;
  });

  // Buton olayları
  root.querySelector("#ph-close-btn").addEventListener("click", () => {
    panelVisible = false;
    root.classList.remove("open");
  });

  root.querySelector("#ph-settings-btn").addEventListener("click", () => {
    setSettingsView(!isSettingsOpen);
  });

  root.querySelector("#ph-back-chat").addEventListener("click", () => {
    setSettingsView(false);
  });

  root.querySelector("#ph-clear-btn").addEventListener("click", () => {
    chatHistory = [];
    showWelcome();
  });

  root.querySelector("#ph-save-settings").addEventListener("click", () => {
    const apiKey = keyInput.value.trim();
    const modelName = modelInput.value.trim() || "gemini-3.5-flash-lite";
    chrome.storage.local.set({ apiKey, modelName }, () => {
      statusEl.textContent = "✓ Kaydedildi.";
      setTimeout(() => { statusEl.textContent = ""; }, 2000);
    });
  });

  root.querySelector("#ph-capture-icon").addEventListener("click", startScreenCapture);
  root.querySelector("#ph-quick-shot").addEventListener("click", startScreenCapture);

  root.querySelectorAll(".ph-chip[data-prompt]").forEach((btn) => {
    btn.addEventListener("click", () => sendChatMessage(btn.getAttribute("data-prompt")));
  });

  root.querySelector("#ph-send").addEventListener("click", () => sendChatMessage(inputEl.value));
  inputEl.addEventListener("keydown", (e) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      sendChatMessage(inputEl.value);
    }
  });

  function sendChatMessage(rawText) {
    const text = (rawText || "").trim();
    if (!text) return;
    setSettingsView(false);
    inputEl.value = "";
    addMessage("user", text);
    chatHistory.push({ role: "user", text });

    const thinkingBubble = addMessage("assistant", "Düşünüyorum...");
    chrome.runtime.sendMessage({ action: "CHAT_REQUEST", history: chatHistory }, (response) => {
      if (chrome.runtime.lastError) {
        thinkingBubble.textContent = "Hata: " + chrome.runtime.lastError.message;
        return;
      }
      if (response?.success) {
        thinkingBubble.textContent = response.text;
        chatHistory.push({ role: "assistant", text: response.text });
      } else {
        thinkingBubble.textContent = "Hata: " + (response?.error || "Bilinmeyen hata.");
      }
    });
  }

  function startScreenCapture() {
    if (document.getElementById("pianisthor-overlay")) return;
    const wasVisible = panelVisible;
    if (wasVisible) root.classList.remove("open");

    const overlay = document.createElement("div");
    overlay.id = "pianisthor-overlay";
    Object.assign(overlay.style, {
      position: "fixed", inset: "0", background: "rgba(12, 74, 110, 0.28)",
      cursor: "crosshair", zIndex: "2147483647"
    });

    const box = document.createElement("div");
    Object.assign(box.style, {
      position: "fixed", border: "2px solid #38bdf8", background: "rgba(186, 230, 253, 0.25)",
      borderRadius: "6px", pointerEvents: "none", display: "none", zIndex: "2147483647"
    });

    overlay.appendChild(box);
    document.body.appendChild(overlay);

    let startX = 0, startY = 0, selecting = false;
    const cleanup = () => {
      overlay.remove();
      window.removeEventListener("keydown", onEsc);
    };
    const onEsc = (e) => {
      if (e.key === "Escape") { cleanup(); if (wasVisible) root.classList.add("open"); }
    };
    window.addEventListener("keydown", onEsc);

    overlay.addEventListener("mousedown", (e) => {
      selecting = true;
      startX = e.clientX;
      startY = e.clientY;
      box.style.left = `${startX}px`;
      box.style.top = `${startY}px`;
      box.style.width = "0px";
      box.style.height = "0px";
      box.style.display = "block";
    });

    overlay.addEventListener("mousemove", (e) => {
      if (!selecting) return;
      box.style.left = `${Math.min(startX, e.clientX)}px`;
      box.style.top = `${Math.min(startY, e.clientY)}px`;
      box.style.width = `${Math.abs(e.clientX - startX)}px`;
      box.style.height = `${Math.abs(e.clientY - startY)}px`;
    });

    overlay.addEventListener("mouseup", (e) => {
      if (!selecting) return;
      selecting = false;
      const left = Math.min(startX, e.clientX);
      const top = Math.min(startY, e.clientY);
      const width = Math.abs(e.clientX - startX);
      const height = Math.abs(e.clientY - startY);
      cleanup();
      if (width < 12 || height < 12) {
        if (wasVisible) root.classList.add("open");
        return;
      }

      openPanel();
      setSettingsView(false);
      addMessage("user", "📷 Ekrandan bir soru seçtim.");
      const thinkingBubble = addMessage("assistant", "Soruyu inceliyorum...");

      setTimeout(() => {
        chrome.runtime.sendMessage({
          action: "CAPTURE_AREA",
          area: { left, top, width, height, devicePixelRatio: window.devicePixelRatio || 1 },
          history: chatHistory
        }, (response) => {
          if (chrome.runtime.lastError) {
            thinkingBubble.textContent = "Hata: " + chrome.runtime.lastError.message;
            return;
          }
          if (response?.success) {
            thinkingBubble.textContent = response.text;
            chatHistory.push({ role: "user", text: "[Ekran görüntüsü ile soru soruldu]" });
            chatHistory.push({ role: "assistant", text: response.text });
          } else {
            thinkingBubble.textContent = "Hata: " + (response?.error || "Bilinmeyen hata.");
          }
        });
      }, 60);
    });
  }

  chrome.runtime.onMessage.addListener((message) => {
    if (message.action === "TOGGLE_PANEL") togglePanel();
    if (message.action === "START_CAPTURE") startScreenCapture();
  });
})();
