(() => {
  if (window.__pianisthorLoaded) return;
  window.__pianisthorLoaded = true;

  const ROOT_ID = "pianisthor-ai-root";
  const LAUNCHER_ID = "pianisthor-launcher";
  const SpeechRec = window.SpeechRecognition || window.webkitSpeechRecognition;

  let chatHistory = [];
  let isSettingsOpen = false;
  let panelVisible = false;
  let voiceReplyEnabled = true;
  let pendingMedia = null;

  let liveModeActive = false;
  let liveRecognition = null;
  let singleRecognition = null;

  let snapModeEnabled = true;
  let snapThreshold = 46;
  let wakeWordEnabled = false;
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
    crop: `<svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M6 2v14a2 2 0 0 0 2 2h14"/><path d="M18 22V8a2 2 0 0 0-2-2H2"/></svg>`,
    camera: `<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M14.5 4h-5L7 7H4a2 2 0 0 0-2 2v9a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2V9a2 2 0 0 0-2-2h-3l-2.5-3z"/><circle cx="12" cy="13" r="3"/></svg>`,
    mic: `<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M12 2a3 3 0 0 0-3 3v7a3 3 0 0 0 6 0V5a3 3 0 0 0-3-3z"/><path d="M19 10v2a7 7 0 0 1-14 0v-2"/><line x1="12" y1="19" x2="12" y2="22"/></svg>`,
    live: `<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round"><line x1="4" y1="10" x2="4" y2="14"/><line x1="8.5" y1="6" x2="8.5" y2="18"/><line x1="13" y1="9" x2="13" y2="15"/><line x1="17.5" y1="4" x2="17.5" y2="20"/><line x1="21" y1="10" x2="21" y2="14"/></svg>`,
    send: `<svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><line x1="12" y1="19" x2="12" y2="5"/><polyline points="5 12 12 5 19 12"/></svg>`,
    volumeOn: `<svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"/><path d="M15.54 8.46a5 5 0 0 1 0 7.07"/><path d="M19.07 4.93a10 10 0 0 1 0 14.14"/></svg>`,
    volumeOff: `<svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"/><line x1="23" y1="9" x2="17" y2="15"/><line x1="17" y1="9" x2="23" y2="15"/></svg>`,
    trash: `<svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="3 6 5 6 21 6"/><path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6"/><path d="M10 11v6"/><path d="M14 11v6"/><path d="M9 6V4a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2"/></svg>`,
    settings: `<svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9c.26.604.852.997 1.51 1H21a2 2 0 1 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z"/></svg>`,
    close: `<svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>`,
    sparkles: `<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3l1.9 5.8L20 10.7l-6.1 1.9L12 18.5l-1.9-5.9L4 10.7l6.1-1.9L12 3z"/></svg>`
  };

  // Büyük görselleri canvas ile küçültüp optimize et
  function compressImageFile(file) {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onerror = () => reject(new Error("Görsel okunamadı."));
      reader.onload = () => {
        const img = new Image();
        img.onerror = () => reject(new Error("Geçersiz görsel dosyası."));
        img.onload = () => {
          const maxDim = 1280;
          let w = img.width;
          let h = img.height;
          if (w > maxDim || h > maxDim) {
            const scale = maxDim / Math.max(w, h);
            w = Math.max(1, Math.round(w * scale));
            h = Math.max(1, Math.round(h * scale));
          }
          const canvas = document.createElement("canvas");
          canvas.width = w;
          canvas.height = h;
          const ctx = canvas.getContext("2d");
          ctx.drawImage(img, 0, 0, w, h);
          const dataUrl = canvas.toDataURL("image/jpeg", 0.85);
          resolve({
            mimeType: "image/jpeg",
            data: dataUrl.split(",")[1],
            previewUrl: dataUrl,
            name: file.name || "gorsel.jpg"
          });
        };
        img.src = reader.result;
      };
      reader.readAsDataURL(file);
    });
  }

  function init() {
    if (!document.body || document.getElementById(ROOT_ID)) return;

    const styles = `
      #${LAUNCHER_ID}, #${ROOT_ID}, #${ROOT_ID} * {
        box-sizing: border-box;
        font-family: system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
      }
      #${LAUNCHER_ID} {
        position: fixed;
        right: 20px;
        bottom: 20px;
        width: 50px;
        height: 50px;
        margin: 0;
        padding: 0;
        border-radius: 50%;
        border: 1.5px solid rgba(255, 255, 255, 0.92);
        background: linear-gradient(135deg, #0284c7, #38bdf8);
        color: #fff;
        box-shadow: 0 10px 26px rgba(2, 132, 199, 0.4);
        cursor: pointer;
        z-index: 2147483645;
        display: flex;
        align-items: center;
        justify-content: center;
        line-height: 1;
        transition: transform 0.15s ease, box-shadow 0.15s ease;
      }
      #${LAUNCHER_ID}:hover {
        transform: scale(1.07);
        box-shadow: 0 14px 30px rgba(2, 132, 199, 0.5);
      }
      #${LAUNCHER_ID}.listening::after {
        content: "";
        position: absolute;
        top: 2px;
        right: 2px;
        width: 11px;
        height: 11px;
        border-radius: 50%;
        background: #22c55e;
        border: 2px solid #fff;
      }
      #${ROOT_ID} {
        position: fixed;
        top: 56px;
        right: 22px;
        width: 400px;
        height: 600px;
        max-height: 86vh;
        max-width: 94vw;
        display: none;
        flex-direction: column;
        border-radius: 24px;
        background: linear-gradient(155deg, rgba(235, 247, 255, 0.97), rgba(208, 236, 253, 0.94), rgba(244, 250, 255, 0.98));
        backdrop-filter: blur(22px);
        -webkit-backdrop-filter: blur(22px);
        border: 1.5px solid rgba(255, 255, 255, 0.92);
        box-shadow: 0 24px 60px rgba(12, 74, 110, 0.25), 0 4px 14px rgba(14, 165, 233, 0.12);
        color: #0c4a6e;
        z-index: 2147483646;
        overflow: hidden;
        user-select: none;
        text-align: left;
        line-height: 1.45;
      }
      #${ROOT_ID}.open {
        display: flex;
        animation: pianisthorPop 0.18s cubic-bezier(0.2, 0.8, 0.2, 1);
      }
      @keyframes pianisthorPop {
        from { opacity: 0; transform: translateY(-8px) scale(0.97); }
        to { opacity: 1; transform: translateY(0) scale(1); }
      }
      .ph-header {
        display: flex; align-items: center; justify-content: space-between;
        padding: 12px 14px; background: rgba(255, 255, 255, 0.55);
        border-bottom: 1px solid rgba(255, 255, 255, 0.8); cursor: grab;
      }
      .ph-header:active { cursor: grabbing; }
      .ph-brand { display: flex; flex-direction: column; }
      .ph-title { font-size: 15px; font-weight: 800; color: #0369a1; line-height: 1.1; }
      .ph-author { font-size: 10px; font-weight: 600; color: #0284c7; margin-top: 2px; }
      .ph-actions { display: flex; gap: 5px; }
      .ph-icon-btn {
        width: 30px; height: 30px; padding: 0; margin: 0; border-radius: 50%;
        border: 1px solid rgba(255, 255, 255, 0.9);
        background: rgba(255, 255, 255, 0.72); color: #0369a1;
        font-size: 10.5px; font-weight: 800; cursor: pointer;
        display: flex; align-items: center; justify-content: center; line-height: 1;
      }
      .ph-icon-btn:hover { background: #fff; }
      .ph-icon-btn.active { background: #0284c7; color: #fff; border-color: #38bdf8; }
      .ph-messages {
        flex: 1; overflow-y: auto; padding: 14px;
        display: flex; flex-direction: column; gap: 10px; user-select: text;
      }
      .ph-msg {
        max-width: 90%; padding: 10px 14px; border-radius: 18px;
        font-size: 13.5px; line-height: 1.5; white-space: pre-wrap; word-break: break-word;
      }
      .ph-msg.user {
        align-self: flex-end; background: linear-gradient(135deg, #0284c7, #0ea5e9);
        color: #f8fafc; border-bottom-right-radius: 6px;
      }
      .ph-msg.assistant {
        align-self: flex-start; background: rgba(255, 255, 255, 0.94); color: #0c4a6e;
        border: 1px solid rgba(255, 255, 255, 0.98); border-bottom-left-radius: 6px;
      }
      .ph-msg-img {
        display: block; max-width: 100%; max-height: 170px;
        border-radius: 10px; margin-bottom: 6px; object-fit: cover;
      }
      .ph-quick { display: flex; gap: 6px; padding: 0 12px 8px; flex-wrap: wrap; }
      .ph-chip {
        font-size: 11px; font-weight: 600; padding: 5px 10px; margin: 0; border-radius: 999px;
        border: 1px solid rgba(2, 132, 199, 0.24); background: rgba(255, 255, 255, 0.82);
        color: #0369a1; cursor: pointer; display: inline-flex; align-items: center; gap: 4px; line-height: 1.2;
      }
      .ph-chip:hover { background: #fff; }
      .ph-media-preview {
        display: none; align-items: center; justify-content: space-between; gap: 8px;
        margin: 0 14px 6px; padding: 6px 10px; border-radius: 14px;
        background: rgba(255, 255, 255, 0.94); border: 1px solid rgba(2, 132, 199, 0.25);
        font-size: 11.5px; font-weight: 600; color: #0369a1;
      }
      .ph-media-preview.show { display: flex; }
      .ph-media-info { display: flex; align-items: center; gap: 8px; min-width: 0; }
      .ph-media-thumb {
        width: 34px; height: 34px; border-radius: 8px; object-fit: cover;
        border: 1px solid rgba(2, 132, 199, 0.2); flex-shrink: 0; display: none;
      }
      .ph-media-thumb.show { display: block; }
      .ph-media-name { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
      .ph-remove-media { background: none; border: none; color: #0369a1; cursor: pointer; display: flex; padding: 2px; }
      .ph-input-wrap { padding: 4px 12px 12px; }
      .ph-input-pill {
        display: flex; align-items: center; gap: 4px; padding: 5px 6px 5px 8px;
        border-radius: 999px; background: rgba(255, 255, 255, 0.98);
        border: 1px solid rgba(14, 165, 233, 0.3);
        box-shadow: 0 6px 18px rgba(12, 74, 110, 0.1);
      }
      .ph-pill-btn {
        width: 33px; height: 33px; padding: 0; margin: 0; border-radius: 50%; border: none;
        background: transparent; color: #0369a1; cursor: pointer;
        display: flex; align-items: center; justify-content: center; flex-shrink: 0;
      }
      .ph-pill-btn:hover { background: rgba(14, 165, 233, 0.12); }
      .ph-pill-btn.listening { background: #ef4444; color: #fff; }
      .ph-input {
        flex: 1; min-width: 0; border: none; background: transparent;
        padding: 6px; margin: 0; font-size: 13.5px; color: #0c4a6e; outline: none;
      }
      .ph-live-btn, .ph-send-btn {
        width: 33px; height: 33px; padding: 0; margin: 0; border-radius: 50%; border: none;
        color: #fff; cursor: pointer; display: flex; align-items: center;
        justify-content: center; flex-shrink: 0;
      }
      .ph-live-btn { background: linear-gradient(135deg, #0ea5e9, #38bdf8); }
      .ph-send-btn { background: linear-gradient(135deg, #0284c7, #0ea5e9); }
      .ph-live-overlay {
        flex: 1; display: none; flex-direction: column; align-items: center;
        justify-content: space-between; padding: 26px 20px;
        background: radial-gradient(circle at 50% 42%, rgba(56, 189, 248, 0.3), rgba(224, 242, 254, 0.94) 70%);
        text-align: center;
      }
      .ph-live-overlay.open { display: flex; }
      .ph-live-state {
        font-size: 13px; font-weight: 700; color: #0369a1;
        padding: 6px 14px; border-radius: 999px; background: rgba(255, 255, 255, 0.85);
      }
      .ph-orb-wrap { display: flex; align-items: center; justify-content: center; flex: 1; }
      .ph-orb {
        width: 120px; height: 120px; border-radius: 50%;
        background: radial-gradient(circle at 35% 30%, #e0f2fe, #38bdf8 48%, #0284c7 100%);
        box-shadow: 0 0 42px rgba(14, 165, 233, 0.45);
      }
      .ph-orb.listening { animation: orbListen 1.4s ease-in-out infinite; }
      .ph-orb.speaking { animation: orbSpeak 0.6s ease-in-out infinite alternate; }
      @keyframes orbListen {
        0%, 100% { transform: scale(1); }
        50% { transform: scale(1.1); }
      }
      @keyframes orbSpeak {
        from { transform: scale(1); }
        to { transform: scale(1.14); }
      }
      .ph-live-caption {
        font-size: 13px; color: #0c4a6e; min-height: 40px; max-height: 82px;
        overflow-y: auto; line-height: 1.45; margin-bottom: 14px;
      }
      .ph-live-end-btn {
        display: inline-flex; align-items: center; gap: 6px; padding: 10px 22px;
        border-radius: 999px; border: none; background: #ef4444; color: #fff;
        font-size: 13px; font-weight: 700; cursor: pointer;
      }
      .ph-settings {
        flex: 1; padding: 16px; display: none; flex-direction: column; gap: 11px;
        overflow-y: auto; background: rgba(240, 249, 255, 0.85);
      }
      .ph-settings.open { display: flex; }
      .ph-label { font-size: 11.5px; font-weight: 700; color: #0369a1; margin-bottom: 4px; display: block; }
      .ph-settings-input {
        width: 100%; border-radius: 12px;
        border: 1px solid rgba(14, 165, 233, 0.35); background: #fff;
        padding: 9px 11px; font-size: 12.5px; color: #0c4a6e; outline: none;
      }
      .ph-meter-box {
        background: rgba(255, 255, 255, 0.88); border-radius: 14px;
        padding: 10px 12px; border: 1px solid rgba(14, 165, 233, 0.25);
      }
      .ph-meter-track {
        position: relative; height: 10px; border-radius: 999px;
        background: #e2e8f0; overflow: hidden; margin: 6px 0;
      }
      .ph-meter-fill {
        height: 100%; width: 0%; background: linear-gradient(90deg, #38bdf8, #0284c7);
        transition: width 0.05s linear;
      }
      .ph-meter-line { position: absolute; top: 0; bottom: 0; width: 2px; background: #ef4444; }
      .ph-check-row { display: flex; align-items: center; gap: 8px; font-size: 12px; font-weight: 600; color: #0c4a6e; }
      .ph-primary-btn {
        width: 100%; padding: 10px; border-radius: 999px; border: none;
        background: linear-gradient(135deg, #0369a1, #0284c7); color: #fff;
        font-weight: 700; font-size: 13px; cursor: pointer;
      }
      .ph-status { font-size: 11.5px; font-weight: 600; color: #0369a1; min-height: 16px; }
    `;

    const styleEl = document.createElement("style");
    styleEl.textContent = styles;
    document.head.appendChild(styleEl);

    const launcher = document.createElement("button");
    launcher.id = LAUNCHER_ID;
    launcher.title = "Pianisthor AI (Alt+P)";
    launcher.innerHTML = ICONS.sparkles;
    document.body.appendChild(launcher);

    const root = document.createElement("div");
    root.id = ROOT_ID;
    root.innerHTML = `
      <div class="ph-header" id="ph-drag-handle">
        <div class="ph-brand">
          <span class="ph-title">Pianisthor AI</span>
          <span class="ph-author">Günlük Asistan • Alt+P</span>
        </div>
        <div class="ph-actions">
          <button class="ph-icon-btn active" id="ph-snap-toggle" title="Çift Şaklatma ile Açma">ŞK</button>
          <button class="ph-icon-btn" id="ph-voice-toggle" title="Sesli Okuma">${ICONS.volumeOn}</button>
          <button class="ph-icon-btn" id="ph-capture-icon" title="Ekrandan Seç (Alt+S)">${ICONS.crop}</button>
          <button class="ph-icon-btn" id="ph-clear-btn" title="Temizle">${ICONS.trash}</button>
          <button class="ph-icon-btn" id="ph-settings-btn" title="Ayarlar">${ICONS.settings}</button>
          <button class="ph-icon-btn" id="ph-close-btn" title="Kapat">${ICONS.close}</button>
        </div>
      </div>

      <div class="ph-messages" id="ph-messages"></div>

      <div class="ph-quick" id="ph-quick">
        <button class="ph-chip" id="ph-summarize-page">Sayfayı Özetle</button>
        <button class="ph-chip" id="ph-quick-shot">${ICONS.crop} Ekrandan Çöz</button>
        <button class="ph-chip" data-prompt="Bugünümü hızlıca planlamam için 5 maddelik sade bir taslak çıkar.">Plan Yap</button>
        <button class="ph-chip" data-prompt="Kısa, kibar ve net bir mesaj taslağı yaz: ">Mesaj Yaz</button>
        <button class="ph-chip" data-prompt="Bugün Türkiye ve dünyada öne çıkan önemli haberleri 5 maddede özetle.">Gündem</button>
      </div>

      <div class="ph-media-preview" id="ph-media-preview">
        <div class="ph-media-info">
          <img class="ph-media-thumb" id="ph-media-thumb" alt="Önizleme" />
          <span class="ph-media-name" id="ph-media-name"></span>
        </div>
        <button class="ph-remove-media" id="ph-remove-media" title="Kaldır">${ICONS.close}</button>
      </div>

      <div class="ph-input-wrap" id="ph-input-wrap">
        <div class="ph-input-pill">
          <input type="file" id="ph-media-input" accept="image/*,video/*" style="display:none" />
          <button class="ph-pill-btn" id="ph-media-btn" title="Fotoğraf veya Video">${ICONS.camera}</button>
          <input class="ph-input" id="ph-input" type="text" placeholder="Sor, görev ver veya Ctrl+V foto yapıştır..." />
          <button class="ph-pill-btn" id="ph-mic-btn" title="Sesle Yaz">${ICONS.mic}</button>
          <button class="ph-live-btn" id="ph-live-btn" title="Canlı Sesli Sohbet">${ICONS.live}</button>
          <button class="ph-send-btn" id="ph-send" title="Gönder">${ICONS.send}</button>
        </div>
      </div>

      <div class="ph-live-overlay" id="ph-live-overlay">
        <div class="ph-live-state" id="ph-live-state">Dinliyorum...</div>
        <div class="ph-orb-wrap"><div class="ph-orb listening" id="ph-orb"></div></div>
        <div>
          <div class="ph-live-caption" id="ph-live-caption">Konuşmaya başla...</div>
          <button class="ph-live-end-btn" id="ph-live-end">${ICONS.close} Bitir</button>
        </div>
      </div>

      <div class="ph-settings" id="ph-settings">
        <div>
          <label class="ph-label" for="ph-key-input">Gemini API Anahtarı</label>
          <input class="ph-settings-input" id="ph-key-input" type="password" placeholder="AIza..." />
        </div>
        <div>
          <label class="ph-label" for="ph-model-input">Model Adı</label>
          <input class="ph-settings-input" id="ph-model-input" type="text" placeholder="gemini-2.5-flash" />
        </div>
        <div class="ph-meter-box">
          <label class="ph-label">Şaklatma Eşiği: <span id="ph-thresh-val">46</span> (Canlı Ölçer)</label>
          <div class="ph-meter-track">
            <div class="ph-meter-fill" id="ph-meter-fill"></div>
            <div class="ph-meter-line" id="ph-meter-line" style="left:38%;"></div>
          </div>
          <input type="range" id="ph-thresh-slider" min="20" max="100" value="46" style="width:100%;" />
          <div style="font-size:10.5px;color:#0369a1;margin-top:2px;">
            Çizgiyi şaklatmada zıplayan mavi çubuğun biraz soluna getir.
          </div>
        </div>
        <label class="ph-check-row">
          <input type="checkbox" id="ph-wakeword-check" />
          "Pianisthor" deyince de açılsın
        </label>
        <button class="ph-primary-btn" id="ph-save-settings">Ayarları Kaydet</button>
        <button class="ph-chip" id="ph-back-chat" style="justify-content:center;padding:8px;">← Sohbete Dön</button>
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
    const mediaThumbEl = root.querySelector("#ph-media-thumb");
    const mediaNameEl = root.querySelector("#ph-media-name");
    const micBtn = root.querySelector("#ph-mic-btn");
    const liveOverlay = root.querySelector("#ph-live-overlay");
    const liveStateEl = root.querySelector("#ph-live-state");
    const liveCaptionEl = root.querySelector("#ph-live-caption");
    const orbEl = root.querySelector("#ph-orb");
    const voiceToggleBtn = root.querySelector("#ph-voice-toggle");
    const snapToggleBtn = root.querySelector("#ph-snap-toggle");
    const settingsEl = root.querySelector("#ph-settings");
    const keyInput = root.querySelector("#ph-key-input");
    const modelInput = root.querySelector("#ph-model-input");
    const threshSlider = root.querySelector("#ph-thresh-slider");
    const threshVal = root.querySelector("#ph-thresh-val");
    const meterFill = root.querySelector("#ph-meter-fill");
    const meterLine = root.querySelector("#ph-meter-line");
    const wakewordCheck = root.querySelector("#ph-wakeword-check");
    const statusEl = root.querySelector("#ph-settings-status");

    function saveHistory() {
      const clean = chatHistory.slice(-24).map((m) => ({
        role: m.role,
        text: m.text
      }));
      chrome.storage.local.set({ chatHistory: clean });
    }

    function addMessage(role, text, imageUrl) {
      const div = document.createElement("div");
      div.className = `ph-msg ${role}`;
      if (imageUrl) {
        const img = document.createElement("img");
        img.className = "ph-msg-img";
        img.src = imageUrl;
        img.alt = "Görsel";
        div.appendChild(img);
      }
      const span = document.createElement("span");
      span.textContent = text;
      div.appendChild(span);
      messagesEl.appendChild(div);
      messagesEl.scrollTop = messagesEl.scrollHeight;
      return span;
    }

    function showWelcome() {
      messagesEl.innerHTML = "";
      addMessage(
        "assistant",
        "Hazırım. Açık sayfayı özetletebilir, fotoğraf yükleyip/yapıştırıp çözdürebilir, ekrandan soru seçebilir ya da iki kez el şaklatarak sesli konuşmayı başlatabilirsin."
      );
    }

    function renderHistory() {
      messagesEl.innerHTML = "";
      if (!chatHistory.length) {
        showWelcome();
        return;
      }
      chatHistory.forEach((m) => addMessage(m.role, m.text));
    }

    function openPanel() {
      panelVisible = true;
      root.classList.add("open");
    }

    function togglePanel() {
      panelVisible = !panelVisible;
      root.classList.toggle("open", panelVisible);
      if (panelVisible) startWakeSystems();
    }

    function updateMeterLine() {
      const pct = Math.min(100, Math.round((snapThreshold / 120) * 100));
      meterLine.style.left = `${pct}%`;
      threshVal.textContent = String(snapThreshold);
      threshSlider.value = String(snapThreshold);
    }

    chrome.storage.local.get(
      ["chatHistory", "snapModeEnabled", "snapThreshold", "wakeWordEnabled", "apiKey", "modelName"],
      (data) => {
        if (Array.isArray(data.chatHistory) && data.chatHistory.length) {
          chatHistory = data.chatHistory;
        }
        renderHistory();
        if (typeof data.snapModeEnabled === "boolean") snapModeEnabled = data.snapModeEnabled;
        if (typeof data.snapThreshold === "number") snapThreshold = data.snapThreshold;
        if (typeof data.wakeWordEnabled === "boolean") wakeWordEnabled = data.wakeWordEnabled;
        keyInput.value = data.apiKey || "";
        modelInput.value = data.modelName || "gemini-2.5-flash";
        wakewordCheck.checked = wakeWordEnabled;
        snapToggleBtn.classList.toggle("active", snapModeEnabled);
        updateMeterLine();
      }
    );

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
      let done = false;
      const finish = () => {
        if (done) return;
        done = true;
        isSpeakingNow = false;
        lastSpeakEndAt = Date.now();
        if (onEndCallback) onEndCallback();
      };
      utter.onend = finish;
      utter.onerror = finish;
      window.speechSynthesis.speak(utter);
    }

    function isDuplicateSpeech(text) {
      const clean = (text || "").toLowerCase().replace(/[.,!?;:"'()]/g, "").replace(/\s+/g, " ").trim();
      const now = Date.now();
      if (!clean) return true;
      if (clean === lastFinalText && now - lastFinalAt < 3000) return true;
      lastFinalText = clean;
      lastFinalAt = now;
      return false;
    }

    function extractFinalTranscript(event) {
      let out = "";
      for (let i = event.resultIndex; i < event.results.length; i++) {
        if (event.results[i].isFinal) out += event.results[i][0].transcript + " ";
      }
      return out.trim();
    }

    function clearPendingMedia() {
      pendingMedia = null;
      mediaPreviewEl.classList.remove("show");
      mediaThumbEl.classList.remove("show");
      mediaThumbEl.removeAttribute("src");
      mediaNameEl.textContent = "";
      mediaInput.value = "";
    }

    async function attachFile(file) {
      if (!file) return;
      const isImage = file.type.startsWith("image/") || /\.(png|jpe?g|webp|gif)$/i.test(file.name || "");
      try {
        if (isImage) {
          const compressed = await compressImageFile(file);
          pendingMedia = compressed;
          mediaThumbEl.src = compressed.previewUrl;
          mediaThumbEl.classList.add("show");
          mediaNameEl.textContent = compressed.name;
          mediaPreviewEl.classList.add("show");
          openPanel();
          setSettingsView(false);
        } else {
          if (file.size > 15 * 1024 * 1024) {
            addMessage("assistant", "Video çok büyük (en fazla 15 MB).");
            return;
          }
          const reader = new FileReader();
          reader.onload = () => {
            pendingMedia = {
              mimeType: file.type || "video/mp4",
              data: reader.result.split(",")[1],
              previewUrl: null,
              name: file.name || "video.mp4"
            };
            mediaThumbEl.classList.remove("show");
            mediaNameEl.textContent = pendingMedia.name;
            mediaPreviewEl.classList.add("show");
          };
          reader.readAsDataURL(file);
        }
      } catch (err) {
        addMessage("assistant", "Dosya eklenemedi: " + err.message);
      }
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
        startSnapDetection();
      } else if (pendingMedia) {
        mediaPreviewEl.classList.add("show");
      }
    }

    launcher.addEventListener("click", () => {
      togglePanel();
      if (snapAudioCtx && snapAudioCtx.state === "suspended") {
        snapAudioCtx.resume().catch(() => {});
      }
    });

    // Panel sürükleme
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
      root.style.left = `${Math.max(0, Math.min(window.innerWidth - root.offsetWidth, e.clientX - offsetX))}px`;
      root.style.top = `${Math.max(0, Math.min(window.innerHeight - 60, e.clientY - offsetY))}px`;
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

    snapToggleBtn.addEventListener("click", () => {
      snapModeEnabled = !snapModeEnabled;
      snapToggleBtn.classList.toggle("active", snapModeEnabled);
      chrome.storage.local.set({ snapModeEnabled });
      if (snapModeEnabled) {
        startWakeSystems();
        addMessage("assistant", "Çift şaklatma açıldı. Gerekirse Ayarlar > Canlı Ölçer'den eşiği ayarla.");
      } else {
        stopSnapDetection();
        addMessage("assistant", "Şaklatma ile açma kapatıldı.");
      }
    });

    root.querySelector("#ph-settings-btn").addEventListener("click", () => setSettingsView(!isSettingsOpen));
    root.querySelector("#ph-back-chat").addEventListener("click", () => setSettingsView(false));

    root.querySelector("#ph-clear-btn").addEventListener("click", () => {
      chatHistory = [];
      saveHistory();
      if ("speechSynthesis" in window) window.speechSynthesis.cancel();
      isSpeakingNow = false;
      showWelcome();
    });

    threshSlider.addEventListener("input", () => {
      snapThreshold = Number(threshSlider.value);
      updateMeterLine();
    });

    root.querySelector("#ph-save-settings").addEventListener("click", () => {
      const apiKey = keyInput.value.trim();
      const modelName = modelInput.value.trim() || "gemini-2.5-flash";
      wakeWordEnabled = wakewordCheck.checked;
      chrome.storage.local.set({ apiKey, modelName, snapThreshold, wakeWordEnabled }, () => {
        statusEl.textContent = "✓ Kaydedildi.";
        if (wakeWordEnabled) startWakeWord();
        else stopWakeWord();
        setTimeout(() => (statusEl.textContent = ""), 2000);
      });
    });

    // Dosya seçme ve Ctrl+V yapıştırma
    root.querySelector("#ph-media-btn").addEventListener("click", () => mediaInput.click());
    root.querySelector("#ph-remove-media").addEventListener("click", clearPendingMedia);
    mediaInput.addEventListener("change", (e) => {
      const file = e.target.files?.[0];
      if (file) attachFile(file);
    });
    inputEl.addEventListener("paste", (e) => {
      const items = e.clipboardData?.items || [];
      for (const item of items) {
        if (item.type.startsWith("image/")) {
          const file = item.getAsFile();
          if (file) {
            e.preventDefault();
            attachFile(file);
            break;
          }
        }
      }
    });

    // Mesaj gönderme
    function sendChatMessage(rawText, displayOverride) {
      const text = (rawText || "").trim();
      if (!text && !pendingMedia) return;
      setSettingsView(false);
      inputEl.value = "";

      const mediaToSend = pendingMedia;
      const shown = displayOverride || text || "Bu görseli incele ve çöz.";
      const thumbUrl = mediaToSend?.previewUrl || null;
      clearPendingMedia();

      addMessage("user", shown, thumbUrl);
      chatHistory.push({ role: "user", text: text || "Bu görseli/videoyu incele ve açıkla." });
      saveHistory();

      const thinking = addMessage("assistant", "Düşünüyorum...");
      chrome.runtime.sendMessage(
        {
          action: "CHAT_REQUEST",
          history: chatHistory,
          media: mediaToSend ? { mimeType: mediaToSend.mimeType, data: mediaToSend.data } : null
        },
        (res) => {
          if (chrome.runtime.lastError) {
            thinking.textContent = "Hata: " + chrome.runtime.lastError.message;
            return;
          }
          if (res?.success) {
            thinking.textContent = res.text;
            chatHistory.push({ role: "assistant", text: res.text });
            saveHistory();
            if (voiceReplyEnabled) speakText(res.text);
          } else {
            thinking.textContent = "Hata: " + (res?.error || "Bilinmeyen hata.");
          }
        }
      );
    }

    root.querySelector("#ph-send").addEventListener("click", () => sendChatMessage(inputEl.value));
    inputEl.addEventListener("keydown", (e) => {
      if (e.key === "Enter" && !e.shiftKey) {
        e.preventDefault();
        sendChatMessage(inputEl.value);
      }
    });

    root.querySelectorAll(".ph-chip[data-prompt]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const p = btn.getAttribute("data-prompt");
        if (p.endsWith(": ")) {
          inputEl.value = p;
          inputEl.focus();
        } else {
          sendChatMessage(p);
        }
      });
    });

    root.querySelector("#ph-summarize-page").addEventListener("click", () => {
      const pageText = (document.body.innerText || "").replace(/\s+/g, " ").trim().slice(0, 12000);
      if (pageText.length < 40) {
        addMessage("assistant", "Bu sayfada özetlenecek yeterli metin bulunamadı.");
        return;
      }
      sendChatMessage(
        `Şu web sayfasının (${document.title}) içeriğini 4-5 net maddede özetle:\n\n${pageText}`,
        "Bu sayfayı özetle"
      );
    });

    // Kalibre edilebilir çift şaklatma algılayıcı
    async function startSnapDetection() {
      if (liveModeActive || snapStream || (!snapModeEnabled && !isSettingsOpen)) return;
      try {
        snapStream = await navigator.mediaDevices.getUserMedia({
          audio: {
            echoCancellation: false,
            noiseSuppression: false,
            autoGainControl: true
          }
        });
        snapAudioCtx = new (window.AudioContext || window.webkitAudioContext)();
        if (snapAudioCtx.state === "suspended") {
          await snapAudioCtx.resume().catch(() => {});
        }
        launcher.classList.add("listening");

        const source = snapAudioCtx.createMediaStreamSource(snapStream);
        const analyser = snapAudioCtx.createAnalyser();
        analyser.fftSize = 512;
        analyser.smoothingTimeConstant = 0.1;
        source.connect(analyser);

        const data = new Uint8Array(analyser.frequencyBinCount);
        const sampleRate = snapAudioCtx.sampleRate || 48000;
        const hzPerBin = sampleRate / analyser.fftSize;

        const lowStart = Math.max(1, Math.floor(100 / hzPerBin));
        const lowEnd = Math.min(data.length - 1, Math.ceil(900 / hzPerBin));
        const snapStart = Math.max(lowEnd + 1, Math.floor(1500 / hzPerBin));
        const snapEnd = Math.min(data.length - 1, Math.ceil(7000 / hzPerBin));

        let prevAvg = 0;
        let wasLoud = false;
        let validSnaps = [];

        const loop = () => {
          if (liveModeActive || !snapStream) return;
          analyser.getByteFrequencyData(data);

          let lowSum = 0;
          for (let i = lowStart; i <= lowEnd; i++) lowSum += data[i];
          const lowAvg = lowSum / Math.max(1, lowEnd - lowStart + 1);

          let highSum = 0;
          let highPeak = 0;
          for (let i = snapStart; i <= snapEnd; i++) {
            const v = data[i];
            highSum += v;
            if (v > highPeak) highPeak = v;
          }
          const highAvg = highSum / Math.max(1, snapEnd - snapStart + 1);
          const score = Math.round(highAvg * 0.4 + highPeak * 0.6);

          if (isSettingsOpen && meterFill) {
            meterFill.style.width = `${Math.min(100, Math.round((score / 120) * 100))}%`;
          }

          if (snapModeEnabled && !isSpeakingNow && !isSettingsOpen) {
            const now = Date.now();
            const isSharpJump = highPeak > prevAvg * 1.45 + 10;
            const isNotJustBass = highPeak >= lowAvg * 1.15 + 8;

            if (score >= snapThreshold && isSharpJump && isNotJustBass && !wasLoud) {
              wasLoud = true;
              if (now - lastSnapAt > 140) {
                lastSnapAt = now;
                validSnaps.push(now);
                validSnaps = validSnaps.filter((t) => now - t <= 1050);

                if (validSnaps.length >= 2) {
                  const gap = validSnaps[validSnaps.length - 1] - validSnaps[validSnaps.length - 2];
                  if (gap >= 150 && gap <= 950) {
                    validSnaps = [];
                    stopWakeSystems();
                    openPanel();
                    setSettingsView(false);
                    startLiveMode("Şaklattın geldim.");
                    return;
                  }
                }
              }
            } else if (score < snapThreshold * 0.62) {
              wasLoud = false;
            }
          }

          prevAvg = prevAvg * 0.6 + highAvg * 0.4;
          snapRafId = requestAnimationFrame(loop);
        };

        snapRafId = requestAnimationFrame(loop);
      } catch (e) {
        launcher.classList.remove("listening");
        console.warn("Mikrofon izni bekleniyor:", e.message);
      }
    }

    function stopSnapDetection() {
      launcher.classList.remove("listening");
      if (snapRafId) { cancelAnimationFrame(snapRafId); snapRafId = null; }
      if (snapStream) { snapStream.getTracks().forEach((t) => t.stop()); snapStream = null; }
      if (snapAudioCtx) { snapAudioCtx.close().catch(() => {}); snapAudioCtx = null; }
    }

    function startWakeWord() {
      if (!wakeWordEnabled || liveModeActive || !SpeechRec) return;
      if (!wakeRecognition) {
        wakeRecognition = new SpeechRec();
        wakeRecognition.lang = "tr-TR";
        wakeRecognition.continuous = true;
        wakeRecognition.interimResults = true;
        wakeRecognition.onresult = (event) => {
          if (!wakeWordEnabled || liveModeActive || isSpeakingNow) return;
          let txt = "";
          for (let i = event.resultIndex; i < event.results.length; i++) {
            txt += event.results[i][0].transcript.toLowerCase() + " ";
          }
          if (txt.includes("pianisthor") || txt.includes("piyanistor") || txt.includes("piyanist")) {
            stopWakeSystems();
            openPanel();
            setSettingsView(false);
            startLiveMode("Dinliyorum.");
          }
        };
        wakeRecognition.onend = () => {
          if (wakeWordEnabled && !liveModeActive) {
            setTimeout(() => { try { wakeRecognition.start(); } catch {} }, 300);
          }
        };
        wakeRecognition.onerror = () => {};
      }
      try { wakeRecognition.start(); } catch {}
    }

    function stopWakeWord() {
      if (wakeRecognition) { try { wakeRecognition.abort(); } catch {} }
    }

    function startWakeSystems() {
      if (snapModeEnabled) startSnapDetection();
      if (wakeWordEnabled) startWakeWord();
    }

    function stopWakeSystems() {
      stopWakeWord();
      stopSnapDetection();
    }

    if (SpeechRec) {
      singleRecognition = new SpeechRec();
      singleRecognition.lang = "tr-TR";
      singleRecognition.interimResults = false;
      singleRecognition.continuous = false;

      micBtn.addEventListener("click", () => {
        if (liveModeActive) stopLiveMode();
        stopWakeSystems();
        if ("speechSynthesis" in window) window.speechSynthesis.cancel();
        isSpeakingNow = false;
        if (micBtn.classList.contains("listening")) singleRecognition.stop();
        else { try { singleRecognition.start(); } catch {} }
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
        if (!liveModeActive) startWakeSystems();
      };
    }

    function setOrbState(state, label, caption) {
      orbEl.className = `ph-orb ${state}`;
      liveStateEl.textContent = label;
      if (caption !== undefined) liveCaptionEl.textContent = caption;
    }

    function startLiveListening() {
      if (!liveModeActive || !liveRecognition || isSendingVoice || isSpeakingNow) return;
      if (Date.now() - lastSpeakEndAt < 700) {
        setTimeout(startLiveListening, 250);
        return;
      }
      setOrbState("listening", "Dinliyorum...");
      try { liveRecognition.start(); } catch {}
    }

    function startLiveMode(initialText) {
      if (!SpeechRec) {
        addMessage("assistant", "Bu tarayıcı ses tanımayı desteklemiyor.");
        return;
      }
      stopWakeSystems();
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

        liveRecognition.onresult = (event) => {
          if (!liveModeActive || isSendingVoice || isSpeakingNow) return;
          const transcript = extractFinalTranscript(event);
          if (!transcript || isDuplicateSpeech(transcript)) return;

          isSendingVoice = true;
          try { liveRecognition.abort(); } catch {}
          setOrbState("thinking", "Düşünüyorum...", `Sen: "${transcript}"`);
          addMessage("user", transcript);
          chatHistory.push({ role: "user", text: transcript });
          saveHistory();

          chrome.runtime.sendMessage({ action: "CHAT_REQUEST", history: chatHistory }, (res) => {
            if (!liveModeActive) { isSendingVoice = false; return; }
            const reply = res?.success ? res.text : `Hata: ${res?.error || "Yanıt alınamadı."}`;
            addMessage("assistant", reply);
            if (res?.success) {
              chatHistory.push({ role: "assistant", text: reply });
              saveHistory();
            }
            setOrbState("speaking", "Konuşuyorum...", reply);
            speakText(reply, () => {
              isSendingVoice = false;
              if (liveModeActive) setTimeout(startLiveListening, 280);
            });
          });
        };
        liveRecognition.onerror = () => {
          if (liveModeActive && !isSendingVoice && !isSpeakingNow) setTimeout(startLiveListening, 450);
        };
        liveRecognition.onend = () => {
          if (liveModeActive && !isSendingVoice && !isSpeakingNow) setTimeout(startLiveListening, 350);
        };
      }

      if (initialText) {
        setOrbState("speaking", "Hazırım", initialText);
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
      startWakeSystems();
    }

    root.querySelector("#ph-live-btn").addEventListener("click", () => startLiveMode());
    root.querySelector("#ph-live-end").addEventListener("click", stopLiveMode);

    // Ekrandan alan seçme (panelin fotoğrafa girmesini önleyerek)
    function startScreenCapture() {
      if (document.getElementById("pianisthor-overlay")) return;
      if (liveModeActive) stopLiveMode();
      const wasVisible = panelVisible;
      if (wasVisible) root.classList.remove("open");
      launcher.style.display = "none";

      const overlay = document.createElement("div");
      overlay.id = "pianisthor-overlay";
      Object.assign(overlay.style, {
        position: "fixed", inset: "0", background: "rgba(12, 74, 110, 0.25)",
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
        launcher.style.display = "flex";
        window.removeEventListener("keydown", onEsc);
      };
      const onEsc = (e) => {
        if (e.key === "Escape") {
          cleanup();
          if (wasVisible) root.classList.add("open");
        }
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

        // Seçim katmanı ve panel tamamen kaybolduktan sonra ekran görüntüsü al
        launcher.style.display = "none";
        requestAnimationFrame(() => {
          requestAnimationFrame(() => {
            setTimeout(() => {
              chrome.runtime.sendMessage(
                {
                  action: "CAPTURE_AREA",
                  area: { left, top, width, height, devicePixelRatio: window.devicePixelRatio || 1 },
                  history: chatHistory
                },
                (res) => {
                  launcher.style.display = "flex";
                  openPanel();
                  setSettingsView(false);
                  if (chrome.runtime.lastError) {
                    addMessage("assistant", "Hata: " + chrome.runtime.lastError.message);
                    return;
                  }
                  if (res?.success) {
                    addMessage("user", "Ekrandan alan seçtim.", res.preview || null);
                    addMessage("assistant", res.text);
                    chatHistory.push({ role: "user", text: "[Ekran görüntüsü]" });
                    chatHistory.push({ role: "assistant", text: res.text });
                    saveHistory();
                    if (voiceReplyEnabled) speakText(res.text);
                  } else {
                    addMessage("assistant", "Hata: " + (res?.error || "Bilinmeyen hata."));
                  }
                }
              );
            }, 180);
          });
        });
      });
    }

    root.querySelector("#ph-capture-icon").addEventListener("click", startScreenCapture);
    root.querySelector("#ph-quick-shot").addEventListener("click", startScreenCapture);

    chrome.runtime.onMessage.addListener((message) => {
      if (message.action === "TOGGLE_PANEL") togglePanel();
      if (message.action === "START_CAPTURE") startScreenCapture();
    });

    const unlock = () => {
      if (snapAudioCtx && snapAudioCtx.state === "suspended") {
        snapAudioCtx.resume().catch(() => {});
      }
      startWakeSystems();
    };
    document.addEventListener("click", unlock, { once: true });
    document.addEventListener("keydown", unlock, { once: true });
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }
})();
