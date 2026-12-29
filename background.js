const DEFAULT_MODEL = "gemini-2.5-flash";

const SYSTEM_INSTRUCTION = `Sen Pianisthor AI'sın. Günlük hayatta iş bitiren, hızlı, net ve pratik bir kişisel asistansın.
Kurallar:
- Gereksiz giriş cümleleri kurma; doğrudan cevabı ve çözümü ver.
- Günlük işler (mesaj yazma, plan yapma, özetleme, karşılaştırma) istendiğinde kısa ve kullanıma hazır maddeler sun.
- Web sayfası metni gelirse 3-5 net maddede özetle, önemli tarih/sayı/uyarıları belirt.
- Matematik ve Fen sorularında işlemleri adım adım ve hatasız çöz; çoktan seçmeli sorularda en sonda "Cevap: X" yaz.
- Güncel bilgi sorulduğunda web araması bilgisini kullanıp sade bir dille özetle.
- Doğal, samimi ama ölçülü Türkçe kullan.`;

chrome.action.onClicked.addListener(async (tab) => {
  if (!tab?.id) return;
  await sendOrInject(tab.id, { action: "TOGGLE_PANEL" });
});

chrome.commands.onCommand.addListener(async (command) => {
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  if (!tab?.id) return;
  if (command === "start-capture") {
    await sendOrInject(tab.id, { action: "START_CAPTURE" });
  } else if (command === "toggle-panel") {
    await sendOrInject(tab.id, { action: "TOGGLE_PANEL" });
  }
});

async function sendOrInject(tabId, payload) {
  try {
    await chrome.tabs.sendMessage(tabId, payload);
  } catch {
    try {
      await chrome.scripting.executeScript({
        target: { tabId },
        files: ["content.js"]
      });
      await new Promise((r) => setTimeout(r, 150));
      await chrome.tabs.sendMessage(tabId, payload);
    } catch (e) {
      console.warn("Bu sayfada (chrome:// veya mağaza) uzantı açılamaz:", e.message);
    }
  }
}

chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  if (message.action === "CHAT_REQUEST") {
    handleChat(message.history, message.media)
      .then((text) => sendResponse({ success: true, text }))
      .catch((err) => sendResponse({ success: false, error: err.message }));
    return true;
  }

  if (message.action === "CAPTURE_AREA") {
    if (!sender.tab?.id) {
      sendResponse({ success: false, error: "Aktif sekme bulunamadı." });
      return false;
    }
    handleCaptureAndSolve(sender.tab.id, sender.tab.windowId, message.area, message.history)
      .then((result) => sendResponse({ success: true, text: result.text, preview: result.preview }))
      .catch((err) => sendResponse({ success: false, error: err.message }));
    return true;
  }
});

async function getConfig() {
  const { apiKey, modelName } = await chrome.storage.local.get(["apiKey", "modelName"]);
  if (!apiKey || !apiKey.trim()) {
    throw new Error("Önce sağ üstteki Ayarlar simgesinden API anahtarını girip kaydet.");
  }
  const cleanModel = (modelName || DEFAULT_MODEL).trim().replace(/^models\//, "");
  return { apiKey: apiKey.trim(), cleanModel };
}

async function callModel(contents, useSearch = true) {
  const { apiKey, cleanModel } = await getConfig();
  const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${cleanModel}:generateContent?key=${encodeURIComponent(apiKey)}`;

  const body = {
    system_instruction: {
      parts: [{ text: SYSTEM_INSTRUCTION }]
    },
    contents,
    generationConfig: {
      temperature: 0.5,
      maxOutputTokens: 1400
    }
  };
  if (useSearch) {
    body.tools = [{ google_search: {} }];
  }

  const response = await fetch(endpoint, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body)
  });

  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    const errMsg = data?.error?.message || `Bağlantı hatası (${response.status}).`;
    if (useSearch && /tool|search|grounding|supported/i.test(errMsg)) {
      return await callModel(contents, false);
    }
    throw new Error(errMsg);
  }

  const parts = data?.candidates?.[0]?.content?.parts || [];
  const text = parts.map((p) => p.text || "").join("").trim();
  return text || "Yanıt alınamadı.";
}

async function handleChat(history, media) {
  const contents = (history || [])
    .slice(-12)
    .filter((msg) => msg && typeof msg.text === "string" && msg.text.trim().length > 0)
    .map((msg) => ({
      role: msg.role === "assistant" ? "model" : "user",
      parts: [{ text: msg.text }]
    }));

  if (media?.data && media?.mimeType) {
    if (contents.length === 0 || contents[contents.length - 1].role !== "user") {
      contents.push({
        role: "user",
        parts: [{ text: "Bu görseli dikkatlice incele ve açıkla." }]
      });
    }
    contents[contents.length - 1].parts.push({
      inline_data: {
        mime_type: media.mimeType,
        data: media.data
      }
    });
  }

  const hasMedia = Boolean(media?.data);
  return await callModel(contents, !hasMedia);
}

async function handleCaptureAndSolve(tabId, windowId, area, history) {
  const dataUrl = await chrome.tabs.captureVisibleTab(windowId, { format: "jpeg", quality: 88 });

  const execRes = await chrome.scripting.executeScript({
    target: { tabId },
    func: (imgUrl, rect) => {
      return new Promise((resolve, reject) => {
        const img = new Image();
        img.onload = () => {
          const dpr = rect.devicePixelRatio || 1;
          const sx = Math.max(0, Math.min(img.width - 1, Math.round(rect.left * dpr)));
          const sy = Math.max(0, Math.min(img.height - 1, Math.round(rect.top * dpr)));
          const sw = Math.max(1, Math.min(img.width - sx, Math.round(rect.width * dpr)));
          const sh = Math.max(1, Math.min(img.height - sy, Math.round(rect.height * dpr)));

          let targetW = sw;
          let targetH = sh;
          const maxDim = 1280;
          if (targetW > maxDim || targetH > maxDim) {
            const scale = maxDim / Math.max(targetW, targetH);
            targetW = Math.max(1, Math.round(targetW * scale));
            targetH = Math.max(1, Math.round(targetH * scale));
          }

          const canvas = document.createElement("canvas");
          canvas.width = targetW;
          canvas.height = targetH;
          const ctx = canvas.getContext("2d");
          ctx.drawImage(img, sx, sy, sw, sh, 0, 0, targetW, targetH);
          const outDataUrl = canvas.toDataURL("image/jpeg", 0.86);
          resolve({
            dataUrl: outDataUrl,
            base64: outDataUrl.split(",")[1]
          });
        };
        img.onerror = () => reject(new Error("Ekran görüntüsü işlenemedi."));
        img.src = imgUrl;
      });
    },
    args: [dataUrl, area]
  });

  const cropped = execRes?.[0]?.result;
  if (!cropped?.base64) {
    throw new Error("Seçilen alan kırpılamadı.");
  }

  const recentContents = (history || [])
    .slice(-4)
    .filter((msg) => msg && msg.text)
    .map((msg) => ({
      role: msg.role === "assistant" ? "model" : "user",
      parts: [{ text: msg.text }]
    }));

  recentContents.push({
    role: "user",
    parts: [
      {
        text: "Bu görseldeki içeriği/soruyu dikkatlice oku. Soruysa adım adım çözüp en sonda net cevabı yaz; metinse kısaca özetleyip açıkla."
      },
      {
        inline_data: {
          mime_type: "image/jpeg",
          data: cropped.base64
        }
      }
    ]
  });

  const text = await callModel(recentContents, false);
  return { text, preview: cropped.dataUrl };
}
