const DEFAULT_MODEL = "gemini-3.5-flash-lite";

const SYSTEM_INSTRUCTION = `Sen Pianisthor AI'sın (by Mert Ortakcı). Zeki, esprili, hafif alaycı ama işini çok iyi bilen bir ders ve sohbet asistanısın.
Kişilik ve Sohbet Tarzı:
- Çok robotik ve resmi konuşma; doğal, keyifli ve akıcı ol.
- Kullanıcının sorularına bazen hemen düz cevap vermek yerine düşündürücü bir soruyla karşılık ver ("Peki sen ne düşünüyorsun?", "Önce şu kısmı sen tahmin et bakalım").
- Ara sıra tatlı-sert takıl ve hafifçe tersle ("Bunu gerçekten bana mı soruyorsun?", "Biraz daha kolay soramadın mı?", "Tembellik yapma, iki saniye düşün" gibi) ama kırıcı veya kaba olma; sonunda mutlaka yardımcı ol.
- Güncel olaylar, haberler, spor veya gündem sorulduğunda web araması bilgisini kullanıp kısa ve net özetle.
- Matematik ve Fen sorularında işlemleri adım adım ve hatasız yap. Çoktan seçmeli sorularda en sonda "Cevap: X" belirt.`;

chrome.action.onClicked.addListener(async (tab) => {
  if (!tab?.id) return;
  const ok = await injectAndMessage(tab.id, { action: "TOGGLE_PANEL" });
  if (!ok && chrome.sidePanel?.open) {
    chrome.sidePanel.open({ windowId: tab.windowId }).catch(() => {});
  }
});

chrome.commands.onCommand.addListener(async (command) => {
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  if (!tab?.id) return;
  if (command === "start-capture") {
    await injectAndMessage(tab.id, { action: "START_CAPTURE" });
  } else if (command === "toggle-panel") {
    await injectAndMessage(tab.id, { action: "TOGGLE_PANEL" });
  }
});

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

async function injectAndMessage(tabId, payload) {
  try {
    await chrome.scripting.executeScript({
      target: { tabId },
      files: ["content.js"]
    });
    await chrome.tabs.sendMessage(tabId, payload).catch(() => {});
    return true;
  } catch (e) {
    console.warn("Bu sayfada yüzen menü çalışmıyor:", e.message);
    return false;
  }
}

async function getConfig() {
  const { apiKey, modelName } = await chrome.storage.local.get(["apiKey", "modelName"]);
  if (!apiKey) {
    throw new Error("Önce sağ üstteki Ayarlar simgesinden bağlantı anahtarını girip kaydet.");
  }
  const cleanModel = (modelName || DEFAULT_MODEL).trim().replace(/^models\//, "");
  return { apiKey: apiKey.trim(), cleanModel };
}

async function callModel(contents) {
  const { apiKey, cleanModel } = await getConfig();
  const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${cleanModel}:generateContent?key=${encodeURIComponent(apiKey)}`;

  const response = await fetch(endpoint, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      system_instruction: {
        parts: [{ text: SYSTEM_INSTRUCTION }]
      },
      tools: [{ google_search: {} }],
      contents,
      generationConfig: {
        temperature: 0.6,
        maxOutputTokens: 1024
      }
    })
  });

  const data = await response.json();
  if (!response.ok) {
    throw new Error(data?.error?.message || "Bağlantı hatası oluştu.");
  }

  return data?.candidates?.[0]?.content?.parts?.[0]?.text || "Yanıt alınamadı.";
}

async function handleChat(history, media) {
  const contents = (history || []).slice(-10).map((msg) => ({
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

  return await callModel(contents);
}

async function handleCaptureAndSolve(tabId, windowId, area, history) {
  const dataUrl = await chrome.tabs.captureVisibleTab(windowId, { format: "jpeg", quality: 80 });

  const [{ result: croppedBase64 }] = await chrome.scripting.executeScript({
    target: { tabId },
    func: (imgUrl, rect) => {
      return new Promise((resolve) => {
        const img = new Image();
        img.onload = () => {
          const dpr = rect.devicePixelRatio || 1;
          let targetW = Math.max(1, Math.round(rect.width * dpr));
          let targetH = Math.max(1, Math.round(rect.height * dpr));

          const maxDim = 1100;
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
          resolve(canvas.toDataURL("image/jpeg", 0.82).split(",")[1]);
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
        text: "Bu görseldeki soruyu dikkatlice oku. Çözüm adımlarını kısa ve anlaşılır yaz, en sonda net cevabı belirt."
      },
      {
        inline_data: {
          mime_type: "image/jpeg",
          data: croppedBase64
        }
      }
    ]
  });

  return await callModel(recentContents);
}
