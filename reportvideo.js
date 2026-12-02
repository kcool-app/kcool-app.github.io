// お客さん向けの報告動画（約30秒）をスマホの中で作る。
// 静止画をつなぎ、文字を重ね、ゆっくりズーム＋場面のつなぎ目をなめらかに切り替える。
// 作れる環境では MP4（H.264）、作れない環境では WebM で書き出す。

const W = 720, H = 1280, FPS = 30, FADE = 0.4;
const C = { bg: "#0f2742", bg2: "#173a5e", accent: "#f57c00", before: "#d93025", after: "#188038", white: "#ffffff", soft: "#dbe4ee" };
const FONT = '"Noto Sans JP", "Noto Sans", system-ui, -apple-system, "Hiragino Sans", sans-serif';

const L = {
  ja: { before: "作業前", after: "作業後", work: "作業内容", advice: "気づいた点・ご提案", compare: "ビフォー・アフター" },
  en: { before: "BEFORE", after: "AFTER", work: "Work done", advice: "Notes & advice", compare: "Before & After" },
};

async function loadImage(url) {
  const r = await fetch(url);
  if (!r.ok) throw new Error("image " + r.status);
  return await createImageBitmap(await r.blob());
}

// 日本語は1文字ずつ、英語は単語ごとに折り返す
function wrap(g, text, maxW) {
  const out = [];
  for (const para of String(text || "").split("\n")) {
    const tokens = /[　-鿿＀-￯]/.test(para) ? [...para] : para.split(/(\s+)/);
    let line = "";
    for (const tk of tokens) {
      const test = line + tk;
      if (g.measureText(test).width > maxW && line.trim()) { out.push(line.trim()); line = tk.trimStart(); }
      else line = test;
    }
    if (line.trim()) out.push(line.trim());
  }
  return out;
}

function cover(g, img, zoom, panX = 0, panY = 0, x = 0, y = 0, w = W, h = H) {
  const s = Math.max(w / img.width, h / img.height) * zoom;
  const dw = img.width * s, dh = img.height * s;
  g.save(); g.beginPath(); g.rect(x, y, w, h); g.clip();
  g.drawImage(img, x + (w - dw) / 2 + panX, y + (h - dh) / 2 + panY, dw, dh);
  g.restore();
}

function pill(g, text, color, x, y, size = 34) {
  g.font = `800 ${size}px ${FONT}`;
  const w = g.measureText(text).width + size * 1.2, h = size * 1.7;
  g.fillStyle = color; roundRect(g, x, y, w, h, h / 2); g.fill();
  g.fillStyle = C.white; g.textBaseline = "middle"; g.fillText(text, x + size * 0.6, y + h / 2 + 1);
  return w;
}
function roundRect(g, x, y, w, h, r) {
  g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r);
  g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath();
}
function brand(g, y = 70) {
  g.font = `900 40px ${FONT}`; g.textBaseline = "alphabetic"; g.textAlign = "left";
  g.fillStyle = C.white; g.fillText("Kcool", 48, y);
  g.fillStyle = C.accent; g.fillRect(48, y + 12, 70, 6);
}
function bgFill(g) {
  const gr = g.createLinearGradient(0, 0, 0, H); gr.addColorStop(0, C.bg); gr.addColorStop(1, C.bg2);
  g.fillStyle = gr; g.fillRect(0, 0, W, H);
}
function textBlock(g, lines, x, y, size, color, weight = 700, lh = 1.45, maxW = W - 96) {
  g.font = `${weight} ${size}px ${FONT}`; g.fillStyle = color; g.textBaseline = "top"; g.textAlign = "left";
  let yy = y;
  for (const l of lines) for (const w of wrap(g, l, maxW)) { g.fillText(w, x, yy); yy += size * lh; }
  return yy;
}

// ---------- 場面 ----------
function sceneTitle(s) {
  return (g, t) => {
    bgFill(g);
    const a = Math.min(1, t / 0.6);
    g.globalAlpha = a;
    g.font = `900 120px ${FONT}`; g.fillStyle = C.white; g.textBaseline = "alphabetic"; g.textAlign = "left";
    g.fillText("Kcool", 48, 470);
    g.fillStyle = C.accent; g.fillRect(48, 500, 160 * a, 12);
    let y = textBlock(g, [s.title], 48, 560, 56, C.white, 800);
    textBlock(g, [s.subtitle], 48, y + 20, 34, C.soft, 600);
    g.globalAlpha = 1;
  };
}
function sceneImage(img, phase, caption, dirt, lang) {
  return (g, t, d) => {
    g.fillStyle = "#000"; g.fillRect(0, 0, W, H);
    const p = t / d;
    cover(g, img, 1.02 + 0.08 * p, 0, -20 * p);
    // 上下を少し暗くして文字を読みやすく
    const top = g.createLinearGradient(0, 0, 0, 260); top.addColorStop(0, "rgba(0,0,0,.55)"); top.addColorStop(1, "rgba(0,0,0,0)");
    g.fillStyle = top; g.fillRect(0, 0, W, 260);
    brand(g);
    const lab = phase === "after" ? L[lang].after : L[lang].before;
    pill(g, lab, phase === "after" ? C.after : C.before, 48, 120, 36);
    if (caption) {
      g.font = `700 40px ${FONT}`;
      const lines = wrap(g, caption, W - 140).slice(0, 3);
      const bh = lines.length * 58 + 56 + (dirt && phase !== "after" ? 50 : 0);
      g.fillStyle = "rgba(15,39,66,.88)"; roundRect(g, 36, H - bh - 60, W - 72, bh, 24); g.fill();
      let y = textBlock(g, lines, 68, H - bh - 32, 40, C.white, 700, 1.4, W - 140);
      if (dirt && phase !== "after") {
        g.font = `700 30px ${FONT}`; g.fillStyle = C.soft; g.textBaseline = "top";
        g.fillText((lang === "ja" ? "汚れ度 " : "Dirt level ") + "●".repeat(dirt) + "○".repeat(5 - dirt), 68, y + 6);
      }
    }
  };
}
function sceneCompare(bImg, aImg, lang) {
  return (g, t, d) => {
    bgFill(g);
    const p = t / d, half = (H - 120) / 2;
    cover(g, bImg, 1.03 + 0.05 * p, 0, 0, 0, 120, W, half - 4);
    cover(g, aImg, 1.03 + 0.05 * p, 0, 0, 0, 120 + half + 4, W, half - 4);
    brand(g);
    g.font = `800 34px ${FONT}`; g.fillStyle = C.white; g.textAlign = "right"; g.textBaseline = "alphabetic";
    g.fillText(L[lang].compare, W - 48, 70); g.textAlign = "left";
    pill(g, L[lang].before, C.before, 36, 140, 32);
    pill(g, L[lang].after, C.after, 36, 120 + half + 24, 32);
  };
}
function sceneList(heading, lines, icon) {
  return (g, t) => {
    bgFill(g); brand(g);
    g.font = `800 54px ${FONT}`; g.fillStyle = C.accent; g.textBaseline = "top"; g.textAlign = "left";
    g.fillText(heading, 48, 300);
    let y = 400;
    lines.forEach((l, i) => {
      const a = Math.max(0, Math.min(1, (t - 0.3 - i * 0.35) / 0.4));
      g.globalAlpha = a;
      g.font = `700 44px ${FONT}`; g.fillStyle = C.accent; g.fillText(icon, 48, y);
      y = textBlock(g, [l], 110, y, 44, C.white, 700, 1.4, W - 160) + 24;
      g.globalAlpha = 1;
    });
  };
}
function sceneClosing(s) {
  return (g, t) => {
    bgFill(g);
    g.globalAlpha = Math.min(1, t / 0.6);
    let y = textBlock(g, [s.closing], 48, 520, 52, C.white, 800);
    g.font = `900 96px ${FONT}`; g.fillStyle = C.white; g.textBaseline = "top"; g.fillText("Kcool", 48, y + 60);
    g.fillStyle = C.accent; g.fillRect(48, y + 175, 140, 10);
    g.globalAlpha = 1;
  };
}

// ---------- 台本から場面の並びを作る ----------
async function buildScenes(script, onProgress) {
  const lang = script.lang === "en" ? "en" : "ja";
  const cap = new Map((script.captions || []).map((c) => [c.media_id, c.text]));
  // 作業前は「作業前」の画像。無ければ作業後以外（作業中・ー）から選ぶ
  // ブロワーとドレンパン（トレイ）を優先。コイル正面は前後の違いがわかりにくいので後回し
  const rank = (m) => ({ blower: 0, "drain pan": 0, fins: 2 }[m.part] ?? 1);
  const byRank = (a, b) => rank(a) - rank(b);
  let before = script.media.filter((m) => m.phase === "before");
  if (!before.length) before = script.media.filter((m) => m.phase !== "after");
  before = [...before].sort(byRank).slice(0, 3);
  const after = script.media.filter((m) => m.phase === "after").sort(byRank).slice(0, 3);
  // 比べる画面は、同じ部屋・同じ部分（例：ブロワー）の組み合わせを優先
  const pair = (() => {
    for (const b of before) { const a = after.find((x) => x.room === b.room && x.part && x.part === b.part); if (a) return [b, a]; }
    for (const b of before) { const a = after.find((x) => x.room && x.room === b.room); if (a) return [b, a]; }
    return before.length && after.length ? [before[0], after[0]] : null;
  })();
  const imgs = new Map();
  const all = [...before, ...after];
  for (let i = 0; i < all.length; i++) { imgs.set(all[i].id, await loadImage(all[i].url)); onProgress?.("load", i + 1, all.length); }
  const sc = [{ d: 3, f: sceneTitle(script) }];
  for (const m of before) sc.push({ d: 3.2, f: sceneImage(imgs.get(m.id), "before", cap.get(m.id), m.dirt, lang) });
  for (const m of after) sc.push({ d: 3.2, f: sceneImage(imgs.get(m.id), "after", cap.get(m.id), null, lang) });
  if (pair) sc.push({ d: 3.5, f: sceneCompare(imgs.get(pair[0].id), imgs.get(pair[1].id), lang) });
  if (script.work?.length) sc.push({ d: 4, f: sceneList(L[lang].work, script.work.slice(0, 4), "✓") });
  if (script.advice?.length) sc.push({ d: 4, f: sceneList(L[lang].advice, script.advice.slice(0, 2), "•") });
  sc.push({ d: 3, f: sceneClosing(script) });
  return sc;
}

function renderAt(g, scenes, time) {
  let start = 0;
  for (let i = 0; i < scenes.length; i++) {
    const s = scenes[i];
    if (time < start + s.d || i === scenes.length - 1) {
      const t = time - start;
      if (i > 0 && t < FADE) {
        const prev = scenes[i - 1];
        prev.f(g, prev.d - FADE + t, prev.d);
        g.globalAlpha = t / FADE; s.f(g, t, s.d); g.globalAlpha = 1;
      } else s.f(g, t, s.d);
      return;
    }
    start += s.d;
  }
}

async function encodeMp4(scenes, total, onProgress) {
  const { Muxer, ArrayBufferTarget } = await import("https://esm.sh/mp4-muxer@5.1.3");
  let codec = null;
  for (const c of ["avc1.42002a", "avc1.4d002a", "avc1.640028", "avc1.42001f"]) {
    try { const s = await VideoEncoder.isConfigSupported({ codec: c, width: W, height: H, bitrate: 3_000_000, framerate: FPS }); if (s.supported) { codec = c; break; } } catch (_) {}
  }
  if (!codec) throw new Error("no-h264");
  const muxer = new Muxer({ target: new ArrayBufferTarget(), video: { codec: "avc", width: W, height: H }, fastStart: "in-memory" });
  let err = null;
  const enc = new VideoEncoder({ output: (chunk, meta) => muxer.addVideoChunk(chunk, meta), error: (e) => { err = e; } });
  enc.configure({ codec, width: W, height: H, bitrate: 3_000_000, framerate: FPS });
  const cv = new OffscreenCanvas(W, H), g = cv.getContext("2d");
  const n = Math.round(total * FPS);
  for (let i = 0; i < n; i++) {
    if (err) throw err;
    renderAt(g, scenes, i / FPS);
    const fr = new VideoFrame(cv, { timestamp: Math.round(i * 1e6 / FPS), duration: Math.round(1e6 / FPS) });
    enc.encode(fr, { keyFrame: i % (FPS * 2) === 0 }); fr.close();
    while (enc.encodeQueueSize > 8) await new Promise((r) => setTimeout(r, 5));
    if (i % 15 === 0) { onProgress?.("encode", i, n); await new Promise((r) => setTimeout(r, 0)); }
  }
  await enc.flush(); if (err) throw err;
  muxer.finalize();
  return new Blob([muxer.target.buffer], { type: "video/mp4" });
}

// WebCodecs が使えない端末向け：画面を描きながら実時間で録画（WebM）
async function encodeRecorder(scenes, total, onProgress) {
  const cv = document.createElement("canvas"); cv.width = W; cv.height = H;
  const g = cv.getContext("2d");
  const type = ["video/mp4;codecs=avc1", "video/webm;codecs=vp9", "video/webm"].find((t) => MediaRecorder.isTypeSupported(t)) || "video/webm";
  const rec = new MediaRecorder(cv.captureStream(FPS), { mimeType: type, videoBitsPerSecond: 3_000_000 });
  const chunks = []; rec.ondataavailable = (e) => e.data.size && chunks.push(e.data);
  const done = new Promise((r) => rec.onstop = r);
  rec.start(500);
  const t0 = performance.now();
  await new Promise((resolve) => {
    const step = () => {
      const t = (performance.now() - t0) / 1000;
      renderAt(g, scenes, Math.min(t, total));
      onProgress?.("encode", Math.round(t * FPS), Math.round(total * FPS));
      if (t < total) requestAnimationFrame(step); else resolve();
    };
    step();
  });
  rec.stop(); await done;
  return new Blob(chunks, { type: type.split(";")[0] });
}

export async function makeReportVideo(script, onProgress) {
  if (document.fonts?.load) { try { await document.fonts.load(`800 40px ${FONT}`, "あA"); } catch (_) {} }
  const scenes = await buildScenes(script, onProgress);
  const total = scenes.reduce((a, s) => a + s.d, 0);
  if (typeof VideoEncoder !== "undefined" && typeof OffscreenCanvas !== "undefined") {
    try { return await encodeMp4(scenes, total, onProgress); } catch (e) { console.warn("mp4 failed, fallback", e); }
  }
  return await encodeRecorder(scenes, total, onProgress);
}
