import { BRAND, QUESTIONS, TYPES } from "./data.js";
import { scoreAnswers } from "./engine.js";

const screens = {
  intro: document.querySelector("#intro"),
  quiz: document.querySelector("#quiz"),
  computing: document.querySelector("#computing"),
  result: document.querySelector("#result"),
};

const elements = {
  startBtn: document.querySelector("#startBtn"),
  backBtn: document.querySelector("#backBtn"),
  currentNumber: document.querySelector("#currentNumber"),
  progressBar: document.querySelector("#progressBar"),
  progressFill: document.querySelector("#progressFill"),
  questionCard: document.querySelector("#questionCard"),
  questionEyebrow: document.querySelector("#questionEyebrow"),
  questionTitle: document.querySelector("#questionTitle"),
  choices: document.querySelector("#choices"),
  resultContent: document.querySelector("#resultContent"),
  toast: document.querySelector("#toast"),
};

const state = {
  screen: "intro",
  index: 0,
  answers: [],
  ranking: null,
  locked: false,
  timers: [],
};

const LETTERS = ["A", "B", "C", "D"];
const typeById = new Map(TYPES.map((type) => [type.id, type]));
let toastTimer = null;

function clearTimers() {
  for (const timer of state.timers) window.clearTimeout(timer);
  state.timers = [];
}

function later(callback, delay) {
  const timer = window.setTimeout(callback, delay);
  state.timers.push(timer);
  return timer;
}

function showScreen(name) {
  state.screen = name;
  for (const [screenName, screen] of Object.entries(screens)) {
    screen.hidden = screenName !== name;
  }
  window.scrollTo({ top: 0, behavior: "auto" });
}

function resetTest() {
  clearTimers();
  state.index = 0;
  state.answers = [];
  state.ranking = null;
  state.locked = false;
  elements.resultContent.replaceChildren();
  elements.resultContent.removeAttribute("style");
}

function startTest() {
  resetTest();
  showScreen("quiz");
  renderQuestion();
}

function updateProgress(completed) {
  const total = QUESTIONS.length;
  const current = Math.min(completed + 1, total);
  elements.currentNumber.textContent = String(current).padStart(2, "0");
  const percent = (completed / total) * 100;
  elements.progressFill.style.width = `${percent}%`;
  elements.progressBar.setAttribute("aria-valuenow", String(completed));
}

function renderQuestion() {
  clearTimers();
  state.locked = false;
  const question = QUESTIONS[state.index];
  const displayNumber = String(state.index + 1).padStart(2, "0");

  updateProgress(state.index);
  elements.questionEyebrow.textContent = `心动的第 ${displayNumber} 个瞬间`;
  elements.questionTitle.textContent = question.prompt;
  elements.choices.replaceChildren();

  question.choices.forEach((choice, choiceIndex) => {
    const button = document.createElement("button");
    button.type = "button";
    button.className = "choice-btn";
    button.dataset.index = String(choiceIndex);
    button.dataset.type = choice.type;
    button.innerHTML = `
      <span class="choice-letter" aria-hidden="true">${LETTERS[choiceIndex]}</span>
      <span class="choice-text"></span>
    `;
    button.querySelector(".choice-text").textContent = choice.text;
    button.addEventListener("click", () => selectChoice(choice.type, button));
    elements.choices.append(button);
  });

  elements.questionCard.classList.remove("enter");
  // Restart the short entrance animation for each new question.
  void elements.questionCard.offsetWidth;
  elements.questionCard.classList.add("enter");
}

function selectChoice(typeId, button) {
  if (state.locked) return;
  state.locked = true;
  state.answers[state.index] = typeId;

  button.classList.add("selected");
  for (const choice of elements.choices.querySelectorAll(".choice-btn")) {
    choice.disabled = true;
  }
  updateProgress(state.index + 1);

  const isLast = state.index === QUESTIONS.length - 1;
  later(() => {
    if (isLast) {
      finishTest();
      return;
    }
    state.index += 1;
    renderQuestion();
  }, 280);
}

function goBack() {
  if (state.locked) return;
  clearTimers();
  if (state.index === 0) {
    resetTest();
    showScreen("intro");
    return;
  }
  state.answers.length = state.index;
  state.index -= 1;
  renderQuestion();
}

function finishTest() {
  state.locked = true;
  showScreen("computing");
  later(() => {
    state.ranking = scoreAnswers(state.answers);
    renderResult();
    showScreen("result");
  }, 1450);
}

function renderResult() {
  const ranking = state.ranking;
  const top = ranking[0].type;
  const paired = typeById.get(top.pairedWith);
  const topThree = ranking.slice(0, 3);
  const typeNumber = String(TYPES.findIndex((type) => type.id === top.id) + 1).padStart(2, "0");

  elements.resultContent.style.setProperty("--type-a", top.colors[0]);
  elements.resultContent.style.setProperty("--type-b", top.colors[1]);

  const tendencyRows = topThree
    .map(
      (entry) => `
        <div class="tendency-row">
          <div class="tendency-name">
            <span aria-hidden="true">${entry.type.emoji}</span>
            <span>${entry.type.name}</span>
          </div>
          <div class="tendency-track" aria-hidden="true">
            <div class="tendency-fill" style="width:${entry.tendency}%"></div>
          </div>
          <div class="tendency-value">${entry.tendency}</div>
        </div>
      `,
    )
    .join("");

  elements.resultContent.innerHTML = `
    <section class="result-hero" style="--type-a:${top.colors[0]};--type-b:${top.colors[1]}">
      <div class="hero-topline">
        <span class="result-label"><span aria-hidden="true">♡</span> 你的主类型</span>
        <span class="result-code">LOVE ARCHETYPE · ${typeNumber}/12</span>
      </div>
      <div class="result-hero-main">
        <div class="result-emoji" aria-hidden="true">${top.emoji}</div>
        <div class="result-name-wrap">
          <p class="result-kicker">你的恋爱原型是</p>
          <h1 id="resultName" class="result-name">${top.name}</h1>
          <p class="result-tagline">${top.tagline}</p>
        </div>
      </div>
      <div class="result-tags" aria-label="类型关键词">
        ${top.tags.map((tag) => `<span class="result-tag"># ${tag}</span>`).join("")}
      </div>
      <p class="result-summary">${top.summary}</p>
    </section>

    <section class="result-sheet" aria-labelledby="tendencyTitle">
      <div class="section-heading">
        <h3 id="tendencyTitle">你的恋爱倾向拼图</h3>
        <span>TOP 3</span>
      </div>
      <div class="tendency-list">${tendencyRows}</div>
      <p class="tendency-note">数值表示本次选择中不同倾向的相对占比，不代表能力高低或心理测量准确率。</p>
    </section>

    <section class="insights" aria-label="类型解读">
      <article class="insight-card accent">
        <div class="insight-icon" aria-hidden="true">💗</div>
        <h3>你在爱里的样子</h3>
        <p>${top.love}</p>
      </article>
      <article class="insight-card">
        <div class="insight-icon" aria-hidden="true">✨</div>
        <h3>你的心动开关</h3>
        <p>${top.spark}</p>
      </article>
      <article class="insight-card">
        <div class="insight-icon" aria-hidden="true">🫧</div>
        <h3>没说出口的那一面</h3>
        <p>${top.hidden}</p>
      </article>
      <article class="insight-card accent">
        <div class="insight-icon" aria-hidden="true">🌱</div>
        <h3>给关系的一点小提醒</h3>
        <p>${top.tip}</p>
      </article>
    </section>

    <section class="pair-card" aria-label="互补拍档">
      <div class="pair-emoji" aria-hidden="true">${paired.emoji}</div>
      <div class="pair-copy">
        <small>很有趣的互补拍档</small>
        <h3>${paired.name}</h3>
        <p>${top.pairNote}</p>
      </div>
      <span class="pair-heart" aria-hidden="true">♡</span>
    </section>

    <p class="result-disclaimer">“互补拍档”只提供一种相处视角，不是配对定论，也不限制你能和谁相爱。</p>

    <div class="result-actions">
      <button id="posterBtn" class="share-btn" type="button"><span aria-hidden="true">▣</span> 生成结果卡片</button>
      <button id="shareBtn" class="ghost-btn" type="button"><span aria-hidden="true">↗</span> 分享给朋友</button>
      <button id="restartBtn" class="ghost-btn" type="button"><span aria-hidden="true">↻</span> 重新测一次</button>
    </div>
  `;

  document.querySelector("#posterBtn").addEventListener("click", handlePoster);
  document.querySelector("#shareBtn").addEventListener("click", handleShare);
  document.querySelector("#restartBtn").addEventListener("click", startTest);
}

function resultShareText() {
  const ranking = state.ranking;
  const top = ranking[0].type;
  const second = ranking[1].type;
  return [
    `我在「${BRAND.name}」测出的恋爱原型是：${top.emoji} ${top.name}`,
    `“${top.tagline}”`,
    `我的第二倾向是 ${second.name}。你是哪一种恋爱频率？`,
    window.location.href,
  ].join("\n");
}

async function copyText(text) {
  if (navigator.clipboard && window.isSecureContext) {
    await navigator.clipboard.writeText(text);
    return;
  }
  const area = document.createElement("textarea");
  area.value = text;
  area.setAttribute("readonly", "");
  area.style.position = "fixed";
  area.style.opacity = "0";
  document.body.append(area);
  area.select();
  const copied = document.execCommand("copy");
  area.remove();
  if (!copied) throw new Error("Copy failed");
}

async function handleShare() {
  const text = resultShareText();
  if (navigator.share) {
    try {
      await navigator.share({
        title: `我的恋爱原型：${state.ranking[0].type.name}`,
        text,
      });
      return;
    } catch (error) {
      if (error && error.name === "AbortError") return;
    }
  }
  try {
    await copyText(text);
    showToast("结果文案已复制，可以去分享了");
  } catch {
    showToast("复制没有成功，请截屏保存结果");
  }
}

function showToast(message) {
  window.clearTimeout(toastTimer);
  elements.toast.textContent = message;
  elements.toast.classList.add("visible");
  toastTimer = window.setTimeout(() => {
    elements.toast.classList.remove("visible");
  }, 2600);
}

function roundedRect(ctx, x, y, width, height, radius) {
  const r = Math.min(radius, width / 2, height / 2);
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + width, y, x + width, y + height, r);
  ctx.arcTo(x + width, y + height, x, y + height, r);
  ctx.arcTo(x, y + height, x, y, r);
  ctx.arcTo(x, y, x + width, y, r);
  ctx.closePath();
}

function wrapCanvasText(ctx, text, x, y, maxWidth, lineHeight, maxLines = 2) {
  const lines = [];
  let line = "";
  for (const char of text) {
    const test = line + char;
    if (ctx.measureText(test).width > maxWidth && line) {
      lines.push(line);
      line = char;
      if (lines.length === maxLines) break;
    } else {
      line = test;
    }
  }
  if (lines.length < maxLines && line) lines.push(line);
  lines.forEach((value, index) => ctx.fillText(value, x, y + index * lineHeight));
  return lines.length;
}

function drawPoster() {
  const width = 1080;
  const height = 1440;
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d");
  const ranking = state.ranking;
  const top = ranking[0].type;
  const topThree = ranking.slice(0, 3);

  const background = ctx.createLinearGradient(0, 0, width, height);
  background.addColorStop(0, top.colors[0]);
  background.addColorStop(1, top.colors[1]);
  ctx.fillStyle = background;
  ctx.fillRect(0, 0, width, height);

  // Decorative light spots keep the exported card close to the page's visual language.
  ctx.save();
  ctx.globalAlpha = 0.15;
  ctx.strokeStyle = "#ffffff";
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(980, 60, 270, 0, Math.PI * 2);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(40, 1370, 235, 0, Math.PI * 2);
  ctx.stroke();
  ctx.globalAlpha = 0.2;
  ctx.fillStyle = "#ffffff";
  for (const [x, y, radius] of [
    [96, 130, 5],
    [934, 176, 8],
    [886, 92, 3],
    [125, 1290, 4],
    [960, 1318, 6],
  ]) {
    ctx.beginPath();
    ctx.arc(x, y, radius, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();

  // Brand header.
  ctx.fillStyle = "rgba(255,255,255,.95)";
  ctx.textAlign = "left";
  ctx.textBaseline = "middle";
  ctx.font = '700 38px "Songti SC", "STSong", serif';
  ctx.fillText("♡  心动频率", 82, 94);
  ctx.textAlign = "right";
  ctx.font = '600 25px "PingFang SC", sans-serif';
  ctx.fillStyle = "rgba(255,255,255,.78)";
  ctx.fillText("12种恋爱性格测试", 998, 96);

  // Frosted result panel.
  ctx.save();
  ctx.fillStyle = "rgba(255,255,255,.15)";
  ctx.strokeStyle = "rgba(255,255,255,.29)";
  ctx.lineWidth = 2;
  roundedRect(ctx, 64, 154, 952, 1152, 58);
  ctx.fill();
  ctx.stroke();
  ctx.restore();

  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillStyle = "rgba(255,255,255,.23)";
  ctx.strokeStyle = "rgba(255,255,255,.36)";
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(540, 368, 142, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.font = '160px "Apple Color Emoji", "Segoe UI Emoji", sans-serif';
  ctx.fillText(top.emoji, 540, 372);

  ctx.fillStyle = "rgba(255,255,255,.76)";
  ctx.font = '600 28px "PingFang SC", sans-serif';
  ctx.fillText("我 的 恋 爱 原 型 是", 540, 564);

  ctx.fillStyle = "#ffffff";
  ctx.shadowColor = "rgba(69,23,53,.16)";
  ctx.shadowBlur = 22;
  ctx.shadowOffsetY = 6;
  ctx.font = '800 92px "Songti SC", "STSong", serif';
  ctx.fillText(top.name, 540, 664);
  ctx.shadowColor = "transparent";

  ctx.fillStyle = "rgba(255,255,255,.94)";
  ctx.font = '500 37px "Songti SC", "STSong", serif';
  ctx.fillText(`“${top.tagline}”`, 540, 754);

  // Three short tags as translucent pills.
  ctx.font = '600 28px "PingFang SC", sans-serif';
  const pillGap = 18;
  const pillPadding = 32;
  const pillWidths = top.tags.map((tag) => ctx.measureText(tag).width + pillPadding * 2);
  const pillsWidth = pillWidths.reduce((sum, value) => sum + value, 0) + pillGap * (top.tags.length - 1);
  let pillX = (width - pillsWidth) / 2;
  top.tags.forEach((tag, index) => {
    const pillWidth = pillWidths[index];
    ctx.fillStyle = "rgba(255,255,255,.14)";
    ctx.strokeStyle = "rgba(255,255,255,.24)";
    ctx.lineWidth = 1.5;
    roundedRect(ctx, pillX, 804, pillWidth, 58, 29);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = "rgba(255,255,255,.95)";
    ctx.fillText(tag, pillX + pillWidth / 2, 834);
    pillX += pillWidth + pillGap;
  });

  ctx.strokeStyle = "rgba(255,255,255,.22)";
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(144, 909);
  ctx.lineTo(936, 909);
  ctx.stroke();

  ctx.fillStyle = "rgba(255,255,255,.74)";
  ctx.textAlign = "left";
  ctx.font = '600 26px "PingFang SC", sans-serif';
  ctx.fillText("我 的 恋 爱 倾 向 拼 图", 150, 956);

  // Top-three tendency bars.
  topThree.forEach((entry, index) => {
    const y = 1012 + index * 76;
    ctx.fillStyle = "rgba(255,255,255,.94)";
    ctx.font = '600 29px "PingFang SC", sans-serif';
    ctx.textAlign = "left";
    ctx.fillText(`${entry.type.emoji} ${entry.type.name}`, 150, y);

    const trackX = 434;
    const trackWidth = 432;
    ctx.fillStyle = "rgba(255,255,255,.18)";
    roundedRect(ctx, trackX, y - 7, trackWidth, 14, 7);
    ctx.fill();
    ctx.fillStyle = "rgba(255,255,255,.94)";
    roundedRect(ctx, trackX, y - 7, Math.max(18, trackWidth * (entry.tendency / 100)), 14, 7);
    ctx.fill();

    ctx.fillStyle = "rgba(255,255,255,.84)";
    ctx.font = '500 25px Georgia, serif';
    ctx.textAlign = "right";
    ctx.fillText(String(entry.tendency), 934, y);
  });

  ctx.textAlign = "center";
  ctx.fillStyle = "rgba(255,255,255,.68)";
  ctx.font = '400 24px "PingFang SC", sans-serif';
  ctx.fillText("不是给爱下定义，而是多一种语言认识自己。", 540, 1244);

  // Footer with the page address so a saved card can lead back to the test.
  const address = `${window.location.host}${window.location.pathname}`.replace(/\/$/, "");
  ctx.fillStyle = "rgba(255,255,255,.94)";
  ctx.font = '700 34px "Songti SC", "STSong", serif';
  ctx.fillText("你也来测测自己的恋爱频率", 540, 1350);
  ctx.fillStyle = "rgba(255,255,255,.7)";
  ctx.font = '400 22px "PingFang SC", sans-serif';
  ctx.fillText(address, 540, 1396);

  return canvas;
}

function canvasToBlob(canvas) {
  return new Promise((resolve, reject) => {
    canvas.toBlob((blob) => {
      if (blob) resolve(blob);
      else reject(new Error("Could not create poster"));
    }, "image/png");
  });
}

async function handlePoster(event) {
  const button = event.currentTarget;
  const original = button.innerHTML;
  button.disabled = true;
  button.innerHTML = '<span aria-hidden="true">◌</span> 正在制作…';
  try {
    const top = state.ranking[0].type;
    const blob = await canvasToBlob(drawPoster());
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `心动频率-${top.name}.png`;
    document.body.append(link);
    link.click();
    link.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 8000);
    showToast("结果卡片已生成，请查看下载或分享面板");
  } catch {
    showToast("结果卡片生成失败，可以先截屏保存本页");
  } finally {
    button.disabled = false;
    button.innerHTML = original;
  }
}

elements.startBtn.addEventListener("click", startTest);
elements.backBtn.addEventListener("click", goBack);

// Keep browser back/forward from showing a stale result while a fresh visit starts clean.
window.addEventListener("pageshow", (event) => {
  if (event.persisted && state.screen === "computing") {
    resetTest();
    showScreen("intro");
  }
});
