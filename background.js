const DEFAULT_MODEL = "gemini-2.5-flash";

const SYSTEM_INSTRUCTION = `Sen Pianisthor AI'sın. Günlük hayatta iş bitiren, hızlı, net ve pratik bir kişisel asistansın.
Kurallar:
- Gereksiz giriş cümleleri ("Harika bir soru!", "Elbette yardımcı olayım") kurma. Doğrudan cevabı ve çözümü ver.
- Günlük işler (mesaj yazma, plan yapma, karar verme, özetleme, alışveriş karşılaştırma) istendiğinde hemen kullanılabilir, kopyalamaya hazır ve kısa maddeler sun.
- Kullanıcı bir web sayfası metni gönderirse ana noktaları 3-5 net maddede özetle, önemli tarih/sayı/uyarı varsa mutlaka vurgula.
- Matematik ve Fen sorularında işlemleri adım adım ve hatasız çöz; çoktan seçmeli sorularda en sonda "Cevap: X" yaz.
- Güncel bilgi veya gündem sorulduğunda web araması bilgisini kullanıp sade bir dille özetle.
- Doğal, samimi ama ölçülü ol; kullanıcıyı yormayan akıcı Türkçe kullan.`;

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
      await new Promise((r) => setTimeout(r, 120));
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
    handleCaptureAndSolve(sender.tab.id, sender.tab.windowId, message.area, message.history)
      .then((text) => sendResponse({ success: true, text }))
      .catch((err) => sendResponse({ success: false, error: err.message }));
    return true;
  }
});

async function getConfig() {
  const { apiKey, modelName } = await chrome.storage.local.get(["apiKey", "modelName"]);
  if (!apiKey) {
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
      temperature: 0.55,
      maxOutputTokens: 1200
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

  const data = await response.json();
  if (!response.ok) {
    const errMsg = data?.error?.message || "Bağlantı hatası oluştu.";
    // Model web arama aracını desteklemiyorsa aramasız bir kez daha dene
    if (useSearch && /tool|search|grounding/i.test(errMsg)) {
      return await callModel(contents, false);
    }
    throw new Error(errMsg);
  }

  const parts = data?.candidates?.[0]?.content?.parts || [];
  const text = parts.map((p) => p.text || "").join("").trim();
  return text || "Yanıt alınamadı.";
}

async function handleChat(history, media) {
  const contents = (history || []).slice(-12).map((msg) => ({
    role: msg.role === "assistant" ? "model" : "user",
    parts: [{ text: msg.text }]
  }));

  if (media?.data && media?.mimeType && contents.length > 0) {
    const last = contents[contents.length - 1];
    if (last.role === "user") {
      last.parts.push({
        inline_data: {
          mime_type: media.mimeType,
          data: media.data
        }
      });
    }
  }

  return await callModel(contents, true);
}

async function handleCaptureAndSolve(tabId, windowId, area, history) {
  const dataUrl = await chrome.tabs.captureVisibleTab(windowId, { format: "jpeg", quality: 82 });

  const [{ result: croppedBase64 }] = await chrome.scripting.executeScript({
    target: { tabId },
    func: (imgUrl, rect) => {
      return new Promise((resolve) => {
        const img = new Image();
        img.onload = () => {
          const dpr = rect.devicePixelRatio || 1;
          let targetW = Math.max(1, Math.round(rect.width * dpr));
          let targetH = Math.max(1, Math.round(rect.height * dpr));

          const maxDim = 1200;
          if (targetW > maxDim || targetH > maxDim) {
            const scale = maxDim / Math.max(targetW, targetH);
            targetW = Math.round(targetW * scale);
            targetH = Math.round(targetH * scale);
          }

          const canvas = document.createElement("canvas");
          canvas.width = targetW;
          canvas.height = targetH;
          const ctx = canvas.getContext("2d");
          ctx.drawImage(
            img,
            rect.left * dpr,
            rect.top * dpr,
            rect.width * dpr,
            rect.height * dpr,
            0,
            0,
            targetW,
            targetH
          );
          resolve(canvas.toDataURL("image/jpeg", 0.85).split(",")[1]);
        };
        img.src = imgUrl;
      });
    },
    args: [dataUrl, area]
  });

  const recentContents = (history || []).slice(-4).map((msg) => ({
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
          data: croppedBase64
        }
      }
    ]
  });

  return await callModel(recentContents, false);
}
