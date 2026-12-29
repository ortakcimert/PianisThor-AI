(() => {
  if (window.__pianisthorLoaded) return;
  window.__pianisthorLoaded = true;

  const ROOT_ID = "pianisthor-ai-root";
  const SpeechRec = window.SpeechRecognition || window.webkitSpeechRecognition;

  let chatHistory = [];
  let isSettingsOpen = false;
  let panelVisible = false;
  let voiceReplyEnabled = true;
  let pendingMedia = null;

  let liveModeActive = false;
  let liveRecognition = null;
  let singleRecognition = null;
  let wakeModeEnabled = true; // Varsayılan açık: HP tuşuna basmaya gerek yok
  let wakeRecognition = null;

  let snapStream = null;
  let snapAudioCtx = null;
  let snapRafId = null;
  let lastSnapAt = 0;

  let lastFinalText = "";
  let lastFinalAt = 0;
  let isSendingVoice = false;
  let isSpeakingNow = false;
  let lastSpeakEndAt = 0;

  const ICONS = {
    crop: `<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M6 2v14a2 2 0 0 0 2 2h14"/><path d="M18 22V8a2 2 0 0 0-2-2H2"/></svg>`,
    camera: `<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M14.5 4h-5L7 7H4a2 2 0 0 0-2 2v9a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2V9a2 2 0 0 0-2-2h-3l-2.5-3z"/><circle cx="12" cy="13" r="3"/></svg>`,
    mic: `<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M12 2a3 3 0 0 0-3 3v7a3 3 0 0 0 6 0V5a3 3 0 0 0-3-3z"/><path d="M19 10v2a7 7 0 0 1-14 0v-2"/><line x1="12" y1="19" x2="12" y2="22"/></svg>`,
    live: `<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round"><line x1="4" y1="10" x2="4" y2="14"/><line x1="8.5" y1="6" x2="8.5" y2="18"/><line x1="13" y1="9" x2="13" y2="15"/><line x1="17.5" y1="4" x2="17.5" y2="20"/><line x1="21" y1="10" x2="21" y2="14"/></svg>`,
    send: `<svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><line x1="12" y1="19" x2="12" y2="5"/><polyline points="5 12 12 5 19 12"/></svg>`,
    volumeOn: `<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"/><path d="M15.54 8.46a5 5 0 0 1 0 7.07"/><path d="M19.07 4.93a10 10 0 0 1 0 14.14"/></svg>`,
    volumeOff: `<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"/><line x1="23" y1="9" x2="17" y2="15"/><line x1="17" y1="9" x2="23" y2="15"/></svg>`,
    trash: `<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="3 6 5 6 21 6"/><path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6"/><path d="M10 11v6"/><path d="M14 11v6"/><path d="M9 6V4a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2"/></svg>`,
    settings: `<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9c.26.604.852.997 1.51 1H21a2 2 0 1 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z"/></svg>`,
    close: `<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>`
  };

  const styles = `
    #${ROOT_ID} {
      position: fixed;
      top: 70px;
      right: 22px;
      width: 390px;
      height: 560px;
      max-height: 86vh;
      max-width: 94vw;
      display: none;
      flex-direction: column;
      border-radius: 24px;
      background: linear-gradient(155deg, rgba(235, 247, 255, 0.94), rgba(205, 236, 253, 0.9), rgba(244, 250, 255, 0.95));
      backdrop-filter: blur(22px);
      -webkit-backdrop-filter: blur(22px);
      border: 1.5px solid rgba(255, 255, 255, 0.9);
      box-shadow: 0 24px 60px rgba(12, 74, 110, 0.24), 0 4px 14px rgba(14, 165, 233, 0.12);
      font-family: system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
      color: #0c4a6e;
      z-index: 2147483646;
      overflow: hidden;
      user-select: none;
    }
    #${ROOT_ID}.open {
      display: flex;
      animation: pianisthorPop 0.18s cubic-bezier(0.2, 0.8, 0.2, 1);
    }
    @keyframes pianisthorPop {
      from { opacity: 0; transform: translateY(-10px) scale(0.97); }
      to { opacity: 1; transform: translateY(0) scale(1); }
    }
    .ph-header {
      display: flex;
      align-items: center;
      justify-content: space-between;
      padding: 13px 15px;
      background: rgba(255, 255, 255, 0.42);
      border-bottom: 1px solid rgba(255, 255, 255, 0.72);
      cursor: grab;
    }
    .ph-header:active { cursor: grabbing; }
    .ph-brand { display: flex; flex-direction: column; }
    .ph-title { font-size: 15px; font-weight: 800; color: #0369a1; letter-spacing: -0.25px; line-height: 1.1; }
    .ph-author { font-size: 10px; font-weight: 600; color: #0284c7; opacity: 0.85; margin-top: 2px; }
    .ph-actions { display: flex; gap: 5px; }
    .ph-icon-btn {
      width: 31px; height: 31px; border-radius: 50%;
      border: 1px solid rgba(255, 255, 255, 0.85);
      background: rgba(255, 255, 255, 0.6); color: #0369a1;
      font-size: 11px; font-weight: 800;
      cursor: pointer; display: flex; align-items: center; justify-content: center;
      transition: background 0.15s, transform 0.1s;
    }
    .ph-icon-btn:hover { background: rgba(255, 255, 255, 0.95); }
    .ph-icon-btn:active { transform: scale(0.94); }
    .ph-icon-btn.active {
      background: #0284c7;
      color: #fff;
      border-color: #38bdf8;
    }
    .ph-messages {
      flex: 1; overflow-y: auto; padding: 14px;
      display: flex; flex-direction: column; gap: 10px; user-select: text;
    }
    .ph-msg {
      max-width: 88%; padding: 10px 14px; border-radius: 18px;
      font-size: 13.5px; line-height: 1.5; white-space: pre-wrap; word-break: break-word;
    }
    .ph-msg.user {
      align-self: flex-end;
      background: linear-gradient(135deg, #0284c7, #0ea5e9);
      color: #f8fafc; border-bottom-right-radius: 6px;
      box-shadow: 0 4px 12px rgba(2, 132, 199, 0.22);
    }
    .ph-msg.assistant {
      align-self: flex-start;
      background: rgba(255, 255, 255, 0.88); color: #0c4a6e;
      border: 1px solid rgba(255, 255, 255, 0.98); border-bottom-left-radius: 6px;
      box-shadow: 0 2px 10px rgba(14, 116, 144, 0.08);
    }
    .ph-quick { display: flex; gap: 6px; padding: 0 14px 8px; flex-wrap: wrap; }
    .ph-chip {
      font-size: 11px; font-weight: 600; padding: 5px 11px; border-radius: 999px;
      border: 1px solid rgba(2, 132, 199, 0.22); background: rgba(255, 255, 255, 0.72);
      color: #0369a1; cursor: pointer; display: inline-flex; align-items: center; gap: 5px;
    }
    .ph-chip:hover { background: #fff; }
    .ph-media-preview {
      display: none; align-items: center; justify-content: space-between;
      margin: 0 14px 6px; padding: 6px 12px; border-radius: 999px;
      background: rgba(255, 255, 255, 0.88); border: 1px solid rgba(2, 132, 199, 0.25);
      font-size: 11.5px; font-weight: 600; color: #0369a1;
    }
    .ph-media-preview.show { display: flex; }
    .ph-remove-media { background: none; border: none; color: #0369a1; cursor: pointer; display: flex; padding: 2px; }
    .ph-input-wrap { padding: 6px 12px 13px; }
    .ph-input-pill {
      display: flex; align-items: center; gap: 4px; padding: 6px 6px 6px 8px;
      border-radius: 999px; background: rgba(255, 255, 255, 0.96);
      border: 1px solid rgba(14, 165, 233, 0.28);
      box-shadow: 0 6px 18px rgba(12, 74, 110, 0.12), inset 0 1px 0 #fff;
    }
    .ph-input-pill:focus-within {
      border-color: #0284c7;
      box-shadow: 0 8px 22px rgba(2, 132, 199, 0.18), 0 0 0 3px rgba(56, 189, 248, 0.18);
    }
    .ph-pill-btn {
      width: 34px; height: 34px; border-radius: 50%; border: none;
      background: transparent; color: #0369a1; cursor: pointer;
      display: flex; align-items: center; justify-content: center; flex-shrink: 0;
    }
    .ph-pill-btn:hover { background: rgba(14, 165, 233, 0.12); }
    .ph-pill-btn.listening {
      background: #ef4444; color: #fff;
      animation: phPulse 1.2s infinite;
    }
    @keyframes phPulse {
      0%, 100% { box-shadow: 0 0 0 0 rgba(239, 68, 68, 0.45); }
      50% { box-shadow: 0 0 0 6px rgba(239, 68, 68, 0); }
    }
    .ph-input {
      flex: 1; min-width: 0; border: none; background: transparent;
      padding: 6px 6px; font-size: 13.5px; color: #0c4a6e; outline: none;
    }
    .ph-input::placeholder { color: #64748b; }
    .ph-live-btn {
      width: 34px; height: 34px; border-radius: 50%; border: none;
      background: linear-gradient(135deg, #0ea5e9, #38bdf8); color: #fff;
      cursor: pointer; display: flex; align-items: center; justify-content: center;
      flex-shrink: 0; box-shadow: 0 3px 10px rgba(14, 165, 233, 0.35);
    }
    .ph-live-btn:hover { opacity: 0.92; }
    .ph-send-btn {
      width: 34px; height: 34px; border-radius: 50%; border: none;
      background: linear-gradient(135deg, #0284c7, #0ea5e9); color: #fff;
      cursor: pointer; display: flex; align-items: center; justify-content: center;
      flex-shrink: 0; box-shadow: 0 3px 10px rgba(2, 132, 199, 0.3);
    }
    .ph-live-overlay {
      flex: 1; display: none; flex-direction: column; align-items: center;
      justify-content: space-between; padding: 26px 20px 24px;
      background: radial-gradient(circle at 50% 42%, rgba(56, 189, 248, 0.32), rgba(224, 242, 254, 0.92) 70%);
      text-align: center;
    }
    .ph-live-overlay.open { display: flex; }
    .ph-live-state {
      font-size: 13px; font-weight: 700; color: #0369a1;
      padding: 6px 14px; border-radius: 999px; background: rgba(255, 255, 255, 0.78);
    }
    .ph-orb-wrap { display: flex; align-items: center; justify-content: center; flex: 1; }
    .ph-orb {
      width: 124px; height: 124px; border-radius: 50%;
      background: radial-gradient(circle at 35% 30%, #e0f2fe, #38bdf8 48%, #0284c7 100%);
      box-shadow: 0 0 42px rgba(14, 165, 233, 0.45), inset 0 0 24px rgba(255, 255, 255, 0.55);
      transition: transform 0.25s ease, box-shadow 0.25s ease;
    }
    .ph-orb.listening { animation: orbListen 1.4s ease-in-out infinite; }
    .ph-orb.thinking { animation: orbThink 1s linear infinite; }
    .ph-orb.speaking { animation: orbSpeak 0.65s ease-in-out infinite alternate; }
    @keyframes orbListen {
      0%, 100% { transform: scale(1); box-shadow: 0 0 36px rgba(14, 165, 233, 0.45); }
      50% { transform: scale(1.1); box-shadow: 0 0 60px rgba(2, 132, 199, 0.65); }
    }
    @keyframes orbThink {
      0%, 100% { transform: scale(0.95); opacity: 0.85; }
      50% { transform: scale(1.03); opacity: 1; }
    }
    @keyframes orbSpeak {
      from { transform: scale(1); box-shadow: 0 0 40px rgba(56, 189, 248, 0.5); }
      to { transform: scale(1.15); box-shadow: 0 0 72px rgba(2, 132, 199, 0.78); }
    }
    .ph-live-caption {
      font-size: 13px; color: #0c4a6e; min-height: 40px; max-height: 82px;
      overflow-y: auto; line-height: 1.45; margin-bottom: 14px; padding: 0 6px;
    }
    .ph-live-end-btn {
      display: inline-flex; align-items: center; gap: 7px;
      padding: 10px 22px; border-radius: 999px; border: none;
      background: #ef4444; color: #fff; font-size: 13px; font-weight: 700;
      cursor: pointer; box-shadow: 0 6px 18px rgba(239, 68, 68, 0.3);
    }
    .ph-settings {
      flex: 1; padding: 18px; display: none; flex-direction: column; gap: 12px;
      background: rgba(240, 249, 255, 0.72);
    }
    .ph-settings.open { display: flex; }
    .ph-label { font-size: 12px; font-weight: 700; color: #0369a1; margin-bottom: 4px; display: block; }
    .ph-settings-input {
      width: 100%; box-sizing: border-box; border-radius: 14px;
      border: 1px solid rgba(14, 165, 233, 0.35); background: #fff;
      padding: 10px 12px; font-size: 13px; color: #0c4a6e; outline: none;
    }
    .ph-primary-btn {
      width: 100%; padding: 11px; border-radius: 999px; border: none;
      background: linear-gradient(135deg, #0369a1, #0284c7); color: #fff;
      font-weight: 700; font-size: 13px; cursor: pointer;
    }
    .ph-status { font-size: 11.5px; font-weight: 600; color: #0369a1; min-height: 16px; }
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
        <button class="ph-icon-btn active" id="ph-wake-toggle" title="Otomatik Uyandırma Modu (Aç/Kapat)">HP</button>
        <button class="ph-icon-btn" id="ph-voice-toggle" title="Sesli Okumayı Aç/Kapat">${ICONS.volumeOn}</button>
        <button class="ph-icon-btn" id="ph-capture-icon" title="Ekrandan Soru Seç (Alt+S)">${ICONS.crop}</button>
        <button class="ph-icon-btn" id="ph-clear-btn" title="Sohbeti Temizle">${ICONS.trash}</button>
        <button class="ph-icon-btn" id="ph-settings-btn" title="Ayarlar">${ICONS.settings}</button>
        <button class="ph-icon-btn" id="ph-close-btn" title="Kapat">${ICONS.close}</button>
      </div>
    </div>

    <div class="ph-messages" id="ph-messages"></div>

    <div class="ph-quick" id="ph-quick">
      <button class="ph-chip" id="ph-quick-shot">${ICONS.crop} Ekrandan Çöz</button>
      <button class="ph-chip" data-prompt="Bugün gündemde neler var?">Gündem</button>
      <button class="ph-chip" data-prompt="Benzer bir pratik soru sorar mısın?">Pratik Soru</button>
    </div>

    <div class="ph-media-preview" id="ph-media-preview">
      <span id="ph-media-name"></span>
      <button class="ph-remove-media" id="ph-remove-media" title="Kaldır">${ICONS.close}</button>
    </div>

    <div class="ph-input-wrap" id="ph-input-wrap">
      <div class="ph-input-pill">
        <input type="file" id="ph-media-input" accept="image/*,video/*" style="display:none" />
        <button class="ph-pill-btn" id="ph-media-btn" title="Fotoğraf veya Video Yükle">${ICONS.camera}</button>
        <input class="ph-input" id="ph-input" type="text" placeholder="Pianisthor AI'a sor..." />
        <button class="ph-pill-btn" id="ph-mic-btn" title="Sesle Yaz">${ICONS.mic}</button>
        <button class="ph-live-btn" id="ph-live-btn" title="Canlı Sesli Sohbet (Eller Serbest)">${ICONS.live}</button>
        <button class="ph-send-btn" id="ph-send" title="Gönder">${ICONS.send}</button>
      </div>
    </div>

    <div class="ph-live-overlay" id="ph-live-overlay">
      <div class="ph-live-state" id="ph-live-state">Dinliyorum...</div>
      <div class="ph-orb-wrap"><div class="ph-orb listening" id="ph-orb"></div></div>
      <div>
        <div class="ph-live-caption" id="ph-live-caption">Konuşmaya başla, sözün bitince yanıtlayıp tekrar dinleyeceğim.</div>
        <button class="ph-live-end-btn" id="ph-live-end">${ICONS.close} Bitir</button>
      </div>
    </div>

    <div class="ph-settings" id="ph-settings">
      <div>
        <label class="ph-label" for="ph-key-input">Bağlantı Anahtarı</label>
        <input class="ph-settings-input" id="ph-key-input" type="password" placeholder="AIza..." />
      </div>
      <div>
        <label class="ph-label" for="ph-model-input">Motor Modeli</label>
        <input class="ph-settings-input" id="ph-model-input" type="text" placeholder="gemini-3.5-flash-lite" />
      </div>
      <button class="ph-primary-btn" id="ph-save-settings">Ayarları Kaydet</button>
      <button class="ph-chip" id="ph-back-chat" style="justify-content:center;padding:9px;">← Sohbete Dön</button>
      <div class="ph-status" id="ph-settings-status"></div>
    </div>
  `;
  document.body.appendChild(root);

  const messagesEl = root.querySelector("#ph-messages");
  const quickEl = root.querySelector("#ph-quick");
  const inputWrapEl = root.querySelector("#ph-input-wrap");
  const inputEl = root.querySelector("#ph-input");
  const mediaInput = root.querySelector("#ph-media-input");
  const mediaPreviewEl = root.querySelector("#ph-media-preview");
  const mediaNameEl = root.querySelector("#ph-media-name");
  const micBtn = root.querySelector("#ph-mic-btn");
  const liveBtn = root.querySelector("#ph-live-btn");
  const liveOverlay = root.querySelector("#ph-live-overlay");
  const liveStateEl = root.querySelector("#ph-live-state");
  const liveCaptionEl = root.querySelector("#ph-live-caption");
  const orbEl = root.querySelector("#ph-orb");
  const voiceToggleBtn = root.querySelector("#ph-voice-toggle");
  const wakeToggleBtn = root.querySelector("#ph-wake-toggle");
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

  function speakText(text, onEndCallback) {
    if (!("speechSynthesis" in window)) {
      if (onEndCallback) onEndCallback();
      return;
    }
    isSpeakingNow = true;
    window.speechSynthesis.cancel();

    const utter = new SpeechSynthesisUtterance(text);
    utter.lang = "tr-TR";
    utter.rate = 1.05;

    let finished = false;
    const finish = () => {
      if (finished) return;
      finished = true;
      isSpeakingNow = false;
      lastSpeakEndAt = Date.now();
      if (onEndCallback) onEndCallback();
    };

    utter.onend = finish;
    utter.onerror = finish;
    window.speechSynthesis.speak(utter);
  }

  function isDuplicateSpeech(text) {
    const clean = (text || "")
      .toLowerCase()
      .replace(/[.,!?;:"'()]/g, "")
      .replace(/\s+/g, " ")
      .trim();
    const now = Date.now();
    if (!clean) return true;
    if (clean === lastFinalText && now - lastFinalAt < 3200) {
      return true;
    }
    lastFinalText = clean;
    lastFinalAt = now;
    return false;
  }

  function extractFinalTranscript(event) {
    let finalChunk = "";
    for (let i = event.resultIndex; i < event.results.length; i++) {
      if (event.results[i].isFinal) {
        finalChunk += event.results[i][0].transcript + " ";
      }
    }
    return finalChunk.trim();
  }

  // Genişletilmiş uyandırma kelimesi kontrolü
  function hasWakeWord(text) {
    const t = (text || "").toLowerCase().trim();
    return (
      t.includes("pianisthor") ||
      t.includes("piyanistor") ||
      t.includes("piyanistör") ||
      t.includes("pianistor") ||
      t.includes("pianist") ||
      t.includes("piyanist") ||
      t.includes("hey pianist") ||
      t.includes("hey piyanist") ||
      t.includes("ey pianist") ||
      t.includes("ey piyanist")
    );
  }

  function showWelcome() {
    messagesEl.innerHTML = "";
    addMessage(
      "assistant",
      "Selam! Ben Pianisthor AI.\nOtomatik uyandırma açık: \"Pianisthor\" / \"Hey Pianist\" de ya da iki kere el şaklat, hemen geleyim."
    );
  }
  showWelcome();

  function openPanel() { panelVisible = true; root.classList.add("open"); }
  function togglePanel() { panelVisible = !panelVisible; root.classList.toggle("open", panelVisible); }

  function clearPendingMedia() {
    pendingMedia = null;
    mediaPreviewEl.classList.remove("show");
    mediaNameEl.textContent = "";
    mediaInput.value = "";
  }

  function setSettingsView(open) {
    if (open && liveModeActive) stopLiveMode();
    isSettingsOpen = open;
    settingsEl.classList.toggle("open", open);
    messagesEl.style.display = open ? "none" : "flex";
    quickEl.style.display = open ? "none" : "flex";
    inputWrapEl.style.display = open ? "none" : "block";
    if (open) {
      mediaPreviewEl.classList.remove("show");
      chrome.storage.local.get(["apiKey", "modelName"], (data) => {
        keyInput.value = data.apiKey || "";
        modelInput.value = data.modelName || "gemini-3.5-flash-lite";
      });
    } else if (pendingMedia) {
      mediaPreviewEl.classList.add("show");
    }
  }

  // Sürükleme
  const dragHandle = root.querySelector("#ph-drag-handle");
  let dragging = false, offsetX = 0, offsetY = 0;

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

  window.addEventListener("mouseup", () => { dragging = false; });

  // Üst butonlar
  root.querySelector("#ph-close-btn").addEventListener("click", () => {
    if (liveModeActive) stopLiveMode();
    panelVisible = false;
    root.classList.remove("open");
  });
  voiceToggleBtn.addEventListener("click", () => {
    voiceReplyEnabled = !voiceReplyEnabled;
    voiceToggleBtn.innerHTML = voiceReplyEnabled ? ICONS.volumeOn : ICONS.volumeOff;
    if (!voiceReplyEnabled && "speechSynthesis" in window) {
      window.speechSynthesis.cancel();
      isSpeakingNow = false;
    }
  });
  root.querySelector("#ph-settings-btn").addEventListener("click", () => setSettingsView(!isSettingsOpen));
  root.querySelector("#ph-back-chat").addEventListener("click", () => setSettingsView(false));
  root.querySelector("#ph-clear-btn").addEventListener("click", () => {
    chatHistory = [];
    if ("speechSynthesis" in window) window.speechSynthesis.cancel();
    isSpeakingNow = false;
    showWelcome();
  });
  root.querySelector("#ph-save-settings").addEventListener("click", () => {
    const apiKey = keyInput.value.trim();
    const modelName = modelInput.value.trim() || "gemini-3.5-flash-lite";
    chrome.storage.local.set({ apiKey, modelName }, () => {
      statusEl.textContent = "✓ Kaydedildi.";
      setTimeout(() => (statusEl.textContent = ""), 2000);
    });
  });

  // Medya yükleme (Fotoğraf / Video)
  root.querySelector("#ph-media-btn").addEventListener("click", () => mediaInput.click());
  root.querySelector("#ph-remove-media").addEventListener("click", clearPendingMedia);
  mediaInput.addEventListener("change", (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 15 * 1024 * 1024) {
      addMessage("assistant", "Dosya çok büyük (en fazla 15 MB). Daha kısa bir video veya küçük bir fotoğraf seç.");
      mediaInput.value = "";
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      const base64 = reader.result.split(",")[1];
      pendingMedia = { mimeType: file.type, data: base64, name: file.name };
      mediaNameEl.textContent = file.name;
      mediaPreviewEl.classList.add("show");
    };
    reader.readAsDataURL(file);
  });

  // Mesaj gönderme
  function sendChatMessage(rawText) {
    const text = (rawText || "").trim();
    if (!text && !pendingMedia) return;
    setSettingsView(false);
    inputEl.value = "";

    const mediaToSend = pendingMedia;
    const displayText = mediaToSend ? `${text || "Bu dosyayı incele ve çöz."} [${mediaToSend.name}]` : text;
    clearPendingMedia();

    addMessage("user", displayText);
    chatHistory.push({ role: "user", text: text || "Bu görseli/videoyu incele ve açıkla." });

    const thinkingBubble = addMessage("assistant", "Düşünüyorum...");
    chrome.runtime.sendMessage({ action: "CHAT_REQUEST", history: chatHistory, media: mediaToSend }, (res) => {
      if (chrome.runtime.lastError) {
        thinkingBubble.textContent = "Hata: " + chrome.runtime.lastError.message;
        return;
      }
      if (res?.success) {
        thinkingBubble.textContent = res.text;
        chatHistory.push({ role: "assistant", text: res.text });
        if (voiceReplyEnabled) speakText(res.text);
      } else {
        thinkingBubble.textContent = "Hata: " + (res?.error || "Bilinmeyen hata.");
      }
    });
  }

  root.querySelector("#ph-send").addEventListener("click", () => sendChatMessage(inputEl.value));
  inputEl.addEventListener("keydown", (e) => {
    if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); sendChatMessage(inputEl.value); }
  });
  root.querySelectorAll(".ph-chip[data-prompt]").forEach((btn) => {
    btn.addEventListener("click", () => sendChatMessage(btn.getAttribute("data-prompt")));
  });

  // Yüksek hassasiyetli çift şaklatma / alkış algılayıcı
  async function startSnapDetection() {
    if (!wakeModeEnabled || liveModeActive || snapStream) return;
    try {
      snapStream = await navigator.mediaDevices.getUserMedia({
        audio: {
          echoCancellation: true,
          noiseSuppression: false, // Şaklatma ve alkışı bastırmaması için kapalı!
          autoGainControl: true    // Kısık sesleri otomatik yükseltir
        }
      });
      snapAudioCtx = new (window.AudioContext || window.webkitAudioContext)();
      if (snapAudioCtx.state === "suspended") {
        await snapAudioCtx.resume().catch(() => {});
      }
      const source = snapAudioCtx.createMediaStreamSource(snapStream);
      const analyser = snapAudioCtx.createAnalyser();
      analyser.fftSize = 256;
      analyser.smoothingTimeConstant = 0.2;
      source.connect(analyser);

      const data = new Uint8Array(analyser.frequencyBinCount);
      let wasLoud = false;
      let firstSnapTime = 0;

      const checkVolume = () => {
        if (!wakeModeEnabled || liveModeActive || !snapStream) return;

        if (!isSpeakingNow) {
          analyser.getByteFrequencyData(data);

          // Hem orta (alkış) hem tiz (parmak şaklatma) bantlardaki enerjiyi ölç
          let energySum = 0;
          let peak = 0;
          const startBin = 8;
          const endBin = Math.min(96, data.length);
          for (let i = startBin; i < endBin; i++) {
            const v = data[i];
            energySum += v;
            if (v > peak) peak = v;
          }
          const avgEnergy = energySum / (endBin - startBin);
          const score = avgEnergy * 0.6 + peak * 0.4;

          const now = Date.now();
          const THRESHOLD = 45; // Hassas algılama (çok sık yanlış tetiklenirse 60 yap, hâlâ zorsa 35 yap)

          if (score > THRESHOLD && !wasLoud) {
            wasLoud = true;
            if (now - lastSnapAt > 120) {
              if (firstSnapTime > 0 && now - firstSnapTime >= 140 && now - firstSnapTime <= 1100) {
                firstSnapTime = 0;
                lastSnapAt = now;
                stopWakeListening();
                openPanel();
                setSettingsView(false);
                startLiveMode("Şaklattın geldim, ne var ne yok?");
                return;
              } else {
                firstSnapTime = now;
                lastSnapAt = now;
              }
            }
          } else if (score < THRESHOLD * 0.55) {
            wasLoud = false;
          }

          if (firstSnapTime > 0 && now - firstSnapTime > 1150) {
            firstSnapTime = 0;
          }
        }

        snapRafId = requestAnimationFrame(checkVolume);
      };

      snapRafId = requestAnimationFrame(checkVolume);
    } catch (e) {
      console.warn("Şaklatma mikrofonu açılamadı:", e.message);
    }
  }

  function stopSnapDetection() {
    if (snapRafId) {
      cancelAnimationFrame(snapRafId);
      snapRafId = null;
    }
    if (snapStream) {
      snapStream.getTracks().forEach((t) => t.stop());
      snapStream = null;
    }
    if (snapAudioCtx) {
      snapAudioCtx.close().catch(() => {});
      snapAudioCtx = null;
    }
  }

  // Sürekli Uyandırma Modu ("Pianisthor" / "Hey Pianist" + Çift Şaklatma)
  function startWakeListening() {
    if (!wakeModeEnabled || liveModeActive) return;

    if (SpeechRec) {
      if (!wakeRecognition) {
        wakeRecognition = new SpeechRec();
        wakeRecognition.lang = "tr-TR";
        wakeRecognition.continuous = true;
        wakeRecognition.interimResults = true;
        wakeRecognition.maxAlternatives = 3;

        wakeRecognition.onresult = (event) => {
          if (!wakeModeEnabled || liveModeActive || isSpeakingNow) return;
          let combined = "";
          for (let i = event.resultIndex; i < event.results.length; i++) {
            for (let j = 0; j < event.results[i].length; j++) {
              combined += event.results[i][j].transcript + " ";
            }
          }
          if (hasWakeWord(combined)) {
            stopWakeListening();
            openPanel();
            setSettingsView(false);
            startLiveMode("Dinliyorum, dökül bakalım.");
          }
        };

        wakeRecognition.onend = () => {
          if (wakeModeEnabled && !liveModeActive) {
            setTimeout(() => {
              if (wakeModeEnabled && !liveModeActive) {
                try { wakeRecognition.start(); } catch {}
              }
            }, 250);
          }
        };

        wakeRecognition.onerror = () => {};
      }
      try { wakeRecognition.start(); } catch {}
    }

    startSnapDetection();
  }

  function stopWakeListening() {
    if (wakeRecognition) {
      try { wakeRecognition.abort(); } catch {}
    }
    stopSnapDetection();
  }

  wakeToggleBtn.addEventListener("click", () => {
    wakeModeEnabled = !wakeModeEnabled;
    wakeToggleBtn.classList.toggle("active", wakeModeEnabled);
    if (wakeModeEnabled) {
      addMessage("assistant", "Otomatik uyandırma açık! \"Pianisthor\" de ya da iki kere el şaklat.");
      startWakeListening();
    } else {
      stopWakeListening();
      addMessage("assistant", "Uyandırma modu kapatıldı.");
    }
  });

  // Tek seferlik mikrofon (yazma kutusu için)
  if (SpeechRec) {
    singleRecognition = new SpeechRec();
    singleRecognition.lang = "tr-TR";
    singleRecognition.interimResults = false;
    singleRecognition.continuous = false;
    singleRecognition.maxAlternatives = 1;

    micBtn.addEventListener("click", () => {
      if (liveModeActive) stopLiveMode();
      stopWakeListening();
      if ("speechSynthesis" in window) window.speechSynthesis.cancel();
      isSpeakingNow = false;
      if (micBtn.classList.contains("listening")) {
        singleRecognition.stop();
      } else {
        try { singleRecognition.start(); } catch {}
      }
    });

    singleRecognition.onstart = () => micBtn.classList.add("listening");
    singleRecognition.onresult = (event) => {
      const transcript = extractFinalTranscript(event);
      if (isDuplicateSpeech(transcript)) return;
      inputEl.value = transcript;
      sendChatMessage(transcript);
    };
    singleRecognition.onerror = () => micBtn.classList.remove("listening");
    singleRecognition.onend = () => {
      micBtn.classList.remove("listening");
      if (wakeModeEnabled && !liveModeActive) startWakeListening();
    };
  }

  // CANLI SESLİ SOHBET (Tekrarsız, Yankı Kilitli, Eller Serbest)
  function setOrbState(state, label, caption) {
    orbEl.className = `ph-orb ${state}`;
    liveStateEl.textContent = label;
    if (caption !== undefined) liveCaptionEl.textContent = caption;
  }

  function startLiveListening() {
    if (!liveModeActive || !liveRecognition || isSendingVoice || isSpeakingNow) return;
    if (Date.now() - lastSpeakEndAt < 800) {
      setTimeout(startLiveListening, 250);
      return;
    }
    setOrbState("listening", "Dinliyorum...");
    try { liveRecognition.start(); } catch {}
  }

  function startLiveMode(initialText) {
    if (!SpeechRec) {
      addMessage("assistant", "Bu tarayıcı canlı ses tanımayı desteklemiyor.");
      return;
    }
    stopWakeListening();
    setSettingsView(false);
    liveModeActive = true;
    isSendingVoice = false;
    messagesEl.style.display = "none";
    quickEl.style.display = "none";
    inputWrapEl.style.display = "none";
    mediaPreviewEl.classList.remove("show");
    liveOverlay.classList.add("open");

    if (!liveRecognition) {
      liveRecognition = new SpeechRec();
      liveRecognition.lang = "tr-TR";
      liveRecognition.interimResults = false;
      liveRecognition.continuous = false;
      liveRecognition.maxAlternatives = 1;

      liveRecognition.onresult = (event) => {
        if (!liveModeActive || isSendingVoice || isSpeakingNow) return;
        const transcript = extractFinalTranscript(event);
        if (!transcript || isDuplicateSpeech(transcript)) return;

        isSendingVoice = true;
        try { liveRecognition.abort(); } catch {}

        setOrbState("thinking", "Düşünüyorum...", `Sen: "${transcript}"`);
        addMessage("user", transcript);
        chatHistory.push({ role: "user", text: transcript });

        chrome.runtime.sendMessage({ action: "CHAT_REQUEST", history: chatHistory }, (res) => {
          if (!liveModeActive) { isSendingVoice = false; return; }
          const reply = res?.success ? res.text : `Hata: ${res?.error || "Yanıt alınamadı."}`;
          addMessage("assistant", reply);
          if (res?.success) chatHistory.push({ role: "assistant", text: reply });

          setOrbState("speaking", "Konuşuyorum...", reply);
          speakText(reply, () => {
            isSendingVoice = false;
            if (liveModeActive) {
              setTimeout(startLiveListening, 300);
            }
          });
        });
      };

      liveRecognition.onerror = () => {
        if (liveModeActive && !isSendingVoice && !isSpeakingNow) {
          setTimeout(startLiveListening, 450);
        }
      };

      liveRecognition.onend = () => {
        if (liveModeActive && !isSendingVoice && !isSpeakingNow) {
          setTimeout(startLiveListening, 350);
        }
      };
    }

    if (initialText) {
      setOrbState("speaking", "Dinliyorum...", initialText);
      speakText(initialText, () => {
        if (liveModeActive) startLiveListening();
      });
    } else {
      startLiveListening();
    }
  }

  function stopLiveMode() {
    liveModeActive = false;
    isSendingVoice = false;
    isSpeakingNow = false;
    if (liveRecognition) { try { liveRecognition.abort(); } catch {} }
    if ("speechSynthesis" in window) window.speechSynthesis.cancel();
    liveOverlay.classList.remove("open");
    messagesEl.style.display = "flex";
    quickEl.style.display = "flex";
    inputWrapEl.style.display = "block";
    if (pendingMedia) mediaPreviewEl.classList.add("show");
    if (wakeModeEnabled) startWakeListening();
  }

  liveBtn.addEventListener("click", () => startLiveMode());
  root.querySelector("#ph-live-end").addEventListener("click", stopLiveMode);

  // Ekrandan soru seçme (Alt+S)
  function startScreenCapture() {
    if (document.getElementById("pianisthor-overlay")) return;
    if (liveModeActive) stopLiveMode();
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
    const cleanup = () => { overlay.remove(); window.removeEventListener("keydown", onEsc); };
    const onEsc = (e) => { if (e.key === "Escape") { cleanup(); if (wasVisible) root.classList.add("open"); } };
    window.addEventListener("keydown", onEsc);

    overlay.addEventListener("mousedown", (e) => {
      selecting = true; startX = e.clientX; startY = e.clientY;
      box.style.left = `${startX}px`; box.style.top = `${startY}px`;
      box.style.width = "0px"; box.style.height = "0px"; box.style.display = "block";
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
      const left = Math.min(startX, e.clientX), top = Math.min(startY, e.clientY);
      const width = Math.abs(e.clientX - startX), height = Math.abs(e.clientY - startY);
      cleanup();
      if (width < 12 || height < 12) { if (wasVisible) root.classList.add("open"); return; }

      openPanel(); setSettingsView(false);
      addMessage("user", "Ekrandan bir soru seçtim.");
      const thinkingBubble = addMessage("assistant", "Soruyu inceliyorum...");
      setTimeout(() => {
        chrome.runtime.sendMessage({
          action: "CAPTURE_AREA",
          area: { left, top, width, height, devicePixelRatio: window.devicePixelRatio || 1 },
          history: chatHistory
        }, (res) => {
          if (chrome.runtime.lastError) {
            thinkingBubble.textContent = "Hata: " + chrome.runtime.lastError.message;
            return;
          }
          if (res?.success) {
            thinkingBubble.textContent = res.text;
            chatHistory.push({ role: "user", text: "[Ekran görüntüsü ile soru soruldu]" });
            chatHistory.push({ role: "assistant", text: res.text });
            if (voiceReplyEnabled) speakText(res.text);
          } else {
            thinkingBubble.textContent = "Hata: " + (res?.error || "Bilinmeyen hata.");
          }
        });
      }, 60);
    });
  }

  root.querySelector("#ph-capture-icon").addEventListener("click", startScreenCapture);
  root.querySelector("#ph-quick-shot").addEventListener("click", startScreenCapture);

  chrome.runtime.onMessage.addListener((message) => {
    if (message.action === "TOGGLE_PANEL") togglePanel();
    if (message.action === "START_CAPTURE") startScreenCapture();
  });

  // HP butonuna basmadan otomatik uyandırma modunu başlat
  startWakeListening();

  // Tarayıcı ilk tıklama/tuş öncesinde AudioContext/mikrofonu askıda tutarsa otomatik devreye sok
  const unlockWakeOnGesture = () => {
    if (wakeModeEnabled && !liveModeActive) {
      if (snapAudioCtx && snapAudioCtx.state === "suspended") {
        snapAudioCtx.resume().catch(() => {});
      }
      startWakeListening();
    }
  };
  document.addEventListener("click", unlockWakeOnGesture, { once: true });
  document.addEventListener("keydown", unlockWakeOnGesture, { once: true });
})();
