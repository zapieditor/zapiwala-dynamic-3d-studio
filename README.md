# ⚡ Zapiwala Dynamic 3D Studio

An original, all-in-one AI skill by **Zapiwala AI** that merges a **Dynamic 7-Step Multilingual Script Wizard** with a **Full Procedural 3D Toon Video Engine** (Three.js + Headless Chrome + Free Multilingual Neural `edge-tts` + `-14 LUFS` Procedural SFX/Music).

## ✨ What It Does (Works on BOTH Mobile & PC!)
1. **Dynamic 8-Step Script Engine:**
   - **Step 1:** Preferred Chat Language (switches the entire chat dynamically)
   - **Step 2:** Video Language (dynamically suggested based on Step 1 + Custom)
   - **Step 3:** Country & Location / Surrounding Setting (Village, High-Rise City, Night Highway, Local Bazaar, Hill Station, or Custom)
   - **Step 4:** Video Duration (30s to 15 min + Custom)
   - **Step 5:** 5 Viral Story Topic Ideas (`more` for 5 new ideas or Custom)
   - **Step 6:** Voice & Dialogue Style (Single/Multi Voice + Simple vs. ElevenLabs Expression Tags)
   - **Step 7:** Channel Name Branding (weaves your channel name organically into 3D shop signs, props, vehicles, screens & end card!)
   - **Step 8:** Aspect Ratio (`9:16`, `16:9`, `1:1`, or Custom)
2. **Dual-Engine 3D Toon Video Studio with 5 Director Checkpoints (Auto-Detects Mobile vs. PC):**
   - **Checkpoint 1:** 7-Step Dynamic Script Setup
   - **Checkpoint 2:** Multi-Voice Audio Studio (Free multilingual neural `edge-tts` OR Pro ElevenLabs/custom MP3 alignment)
   - **Checkpoint 3:** 3D Cast Approval (`cast_sheet.png` review & live outfit/color tweaks)
   - **Checkpoint 4:** Storyboard & HUD Review (`shot_sheet.png` camera, lighting & Hook/Meter check)
   - **Checkpoint 5:** BGM & SFX (`Yes — Auto-Matched to Story` vs. `Voiceover Only`), `-14 LUFS` Mastering, 1080p/720p Render & Viral Export Pack
   - **PC / Mac Mode:** Three.js WebGL + Headless Chrome | **Mobile / Cloud Mode:** Pure-Python 3D Toon Renderer (`scripts/mobile_3d_renderer.py` — zero Chrome, zero GPU, zero C compiler needed)

## 📁 Repository Structure
```text
zapiwala-dynamic-3d-studio/
├── SKILL.md                    # Merged Master Prompt + Dual-Engine 3D Video Skill
├── STYLE_BIBLE_100.md          # 100-Point Production Style Bible (sizing %, lighting, camera, HUD, audio)
├── README.md                   # Documentation & quick install
├── LICENSE                     # MIT License
├── engine/
│   └── zapi_studio_3d.js       # Dynamic Vector-Face & Soft Painterly 3D Toon Studio engine
└── scripts/
    ├── generate_voices.py      # Free multilingual edge-tts + ElevenLabs v4/v3/v2 API + offline MP3 aligner
    ├── mix_audio.py            # Broadcast -14 LUFS music + procedural SFX mixer
    └── mobile_3d_renderer.py   # Pure-Python 3D toon renderer (works on Claude Mobile / CPU)
```

## 🚀 Quick Install (Claude Code / Google Antigravity)
Paste this into a new conversation:
```text
Install the skill from https://github.com/zapieditor/zapiwala-dynamic-3d-studio
```
Then simply say:
```text
Start Zapiwala Dynamic 3D Studio
```

## 🎙️ Optional: Auto-Generate Studio Voices with ElevenLabs MCP
Get your ElevenLabs API key here: **https://zapiwala.ai/s/ipR4S**

Add the official ElevenLabs MCP server to Claude Code / Antigravity (`mcp_config.json`):
```json
{
  "mcpServers": {
    "ElevenLabs": {
      "command": "uvx",
      "args": ["elevenlabs-mcp"],
      "env": {
        "ELEVENLABS_API_KEY": "YOUR_API_KEY_HERE"
      }
    }
  }
}
```
Or simply export `ELEVENLABS_API_KEY` and let `scripts/generate_voices.py --elevenlabs` auto-generate every character's locked Voice ID with exact word-level timestamps!

## 📄 License
MIT License — 100% Original by Zapiwala AI.
