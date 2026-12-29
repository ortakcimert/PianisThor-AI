{
  "manifest_version": 3,
  "name": "Pianisthor AI",
  "version": "2.2.0",
  "description": "Günlük hayat, sayfa özetleme, fotoğraf/ekran soru çözme ve şaklatma/ıslık ile uyanan asistan.",
  "permissions": ["activeTab", "scripting", "storage", "tabs"],
  "host_permissions": ["<all_urls>"],
  "icons": {
    "16": "icon.png",
    "48": "icon.png",
    "128": "icon.png"
  },
  "action": {
    "default_title": "Pianisthor AI Aç/Kapat",
    "default_icon": {
      "16": "icon.png",
      "48": "icon.png",
      "128": "icon.png"
    }
  },
  "background": {
    "service_worker": "background.js"
  },
  "content_scripts": [
    {
      "matches": ["http://*/*", "https://*/*"],
      "js": ["content.js"],
      "run_at": "document_idle"
    }
  ],
  "commands": {
    "toggle-panel": {
      "suggested_key": {
        "default": "Alt+P"
      },
      "description": "Pianisthor AI panelini aç/kapat"
    },
    "start-capture": {
      "suggested_key": {
        "default": "Alt+S"
      },
      "description": "Ekrandan soru/alan seç"
    }
  }
}
