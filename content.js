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
  let wakeModeEnabled = true;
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
