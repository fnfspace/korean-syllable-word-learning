const syllablePicker = document.getElementById("syllable-picker");
const vowelPicker = document.getElementById("vowel-picker");
const stageContent = document.getElementById("stage-content");
const homePage = document.getElementById("home");
const lessonPage = document.getElementById("lesson");
const stageTitles = {
  1: ["1단계 · 글자 카드", "글자를 눌러 소리 내어 읽어요"],
  2: ["2단계 · 낱말 카드", "글자가 들어간 낱말을 살펴봐요"],
  3: ["3단계 · 글자 찾기", "글자가 들어간 낱말을 찾아요"],
  4: ["4단계 · 공통 글자 찾기", "낱말의 빈칸에 들어갈 글자를 골라요"],
  5: ["5단계 · 낱말 비 게임", "바닥에 닿기 전에 맞는 낱말을 눌러요"],
};

let wordGroups = new Map();
let vowelGroups = new Map();
let activeVowel = "";
let activeStage = 1;
let activeSyllable = "";
let cardIndex = 0;
let gameFrame = 0;
let gameRunning = false;

document.querySelectorAll(".stage-menu-card").forEach((button) => {
  button.addEventListener("click", () => openStage(Number(button.dataset.stage)));
});
document.getElementById("home-button").addEventListener("click", showHome);

loadWords();

async function loadWords() {
  try {
    const response = await fetch("words.txt");
    if (!response.ok) {
      throw new Error(`words.txt 요청 실패: ${response.status}`);
    }
    wordGroups = parseWordFile(await response.text());
    if (wordGroups.size === 0) {
      throw new Error("words.txt에 학습 단어가 없습니다.");
    }
    vowelGroups = groupByVowel(wordGroups);
    activeVowel = vowelGroups.keys().next().value;
    document.getElementById("load-status").remove();
    document.querySelectorAll(".stage-menu-card").forEach((button) => {
      button.disabled = false;
    });
  } catch (error) {
    console.error("단어 파일을 불러오지 못했습니다:", error);
    document.getElementById("load-status").textContent = "단어 파일을 불러오지 못했어요. words.txt를 확인해 주세요.";
    document.getElementById("load-status").classList.add("load-error");
  }
}

function parseWordFile(text) {
  const groups = new Map();
  text.split(/\r?\n/).forEach((line) => {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith("#")) return;
    const separator = trimmed.indexOf("|");
    if (separator < 1) return;
    const syllable = trimmed.slice(0, separator).trim();
    const words = trimmed.slice(separator + 1).split(",").map((word) => word.trim()).filter(Boolean);
    if (syllable && words.length) groups.set(syllable, words);
  });
  return groups;
}

function groupByVowel(groups) {
  const vowels = ["ㅏ", "ㅐ", "ㅑ", "ㅒ", "ㅓ", "ㅔ", "ㅕ", "ㅖ", "ㅗ", "ㅘ", "ㅙ", "ㅚ", "ㅛ", "ㅜ", "ㅝ", "ㅞ", "ㅟ", "ㅠ", "ㅡ", "ㅢ", "ㅣ"];
  const result = new Map();
  for (const [syllable, words] of groups) {
    const code = syllable.charCodeAt(0) - 0xac00;
    if (syllable.length !== 1 || code < 0 || code >= 11172 || code % 28 !== 0) {
      throw new Error(`받침 없는 한글 글자가 아닙니다: ${syllable}`);
    }
    const vowel = vowels[Math.floor((code % 588) / 28)];
    if (!result.has(vowel)) result.set(vowel, new Map());
    result.get(vowel).set(syllable, words);
  }
  return result;
}

function renderVowelPicker() {
  vowelPicker.replaceChildren();
  for (const [vowel, groups] of vowelGroups) {
    const syllables = [...groups.keys()];
    const button = document.createElement("button");
    button.className = "vowel-button";
    button.type = "button";
    button.textContent = `${vowel} ${syllables[0]}~${syllables[syllables.length - 1]}`;
    button.setAttribute("aria-pressed", String(vowel === activeVowel));
    button.addEventListener("click", () => {
      if (vowel === activeVowel) return;
      activeVowel = vowel;
      openStage(activeStage);
      vowelPicker.querySelector('[aria-pressed="true"]').focus();
    });
    vowelPicker.appendChild(button);
  }
}

function currentWordGroups() {
  return vowelGroups.get(activeVowel);
}

function openStage(stage, selectedSyllable = "") {
  stopGame();
  activeStage = stage;
  activeSyllable = "";
  homePage.classList.add("hidden");
  lessonPage.classList.remove("hidden");
  lessonPage.classList.toggle("stage2-page", stage === 2);
  lessonPage.classList.toggle("stage3-page", stage === 3);
  lessonPage.classList.toggle("stage4-page", stage === 4);
  lessonPage.classList.toggle("stage5-page", stage === 5);

  const [title, instruction] = stageTitles[stage];
  document.getElementById("stage-label").textContent = `${activeVowel} 계열 · ${stage}단계`;
  document.getElementById("stage-title").textContent = title;
  document.getElementById("stage-instruction").textContent = instruction;

  renderVowelPicker();
  syllablePicker.replaceChildren();
  syllablePicker.classList.toggle("stage1-syllable-picker", stage === 1);
  syllablePicker.classList.toggle("hidden", stage === 4);
  if (stage !== 4) {
    for (const syllable of currentWordGroups().keys()) {
      const button = document.createElement("button");
      button.className = "syllable-button";
      button.type = "button";
      button.textContent = syllable;
      button.setAttribute("aria-pressed", "false");
      button.addEventListener("click", () => selectSyllable(syllable));
      syllablePicker.appendChild(button);
    }
  }
  stageContent.replaceChildren();

  if (stage === 4) {
    startCommonLetterQuiz();
  } else if (stage === 1) {
    const nextButton = document.createElement("button");
    nextButton.className = "stage1-next-button";
    nextButton.type = "button";
    nextButton.textContent = "선택한 글자의 낱말 카드 보기";
    nextButton.disabled = true;
    nextButton.addEventListener("click", () => {
      if (activeSyllable) openStage(2, activeSyllable);
    });
    stageContent.appendChild(nextButton);
  } else if (selectedSyllable && currentWordGroups().has(selectedSyllable)) {
    selectSyllable(selectedSyllable);
  }
}

function selectSyllable(syllable) {
  stopGame();
  activeSyllable = syllable;
  cardIndex = 0;
  syllablePicker.querySelectorAll(".syllable-button").forEach((button) => {
    const selected = button.textContent === syllable;
    button.classList.toggle("selected", selected);
    button.setAttribute("aria-pressed", String(selected));
  });

  if (activeStage === 1) {
    const nextButton = document.querySelector(".stage1-next-button");
    if (nextButton) {
      nextButton.disabled = false;
      nextButton.textContent = `‘${syllable}’ 낱말 카드 보기`;
    }
    speak(syllable);
  }
  if (activeStage === 2) showCard();
  if (activeStage === 3) showQuiz();
  if (activeStage === 5) startGame();
}

function showCard() {
  const words = wordGroups.get(activeSyllable) || [];
  stageContent.replaceChildren();

  if (!words.length) {
    stageContent.innerHTML = '<p class="load-error">이 글자에 해당하는 낱말이 아직 없어요.</p>';
    return;
  }

  const card = document.createElement("div");
  card.className = "word-card";
  card.setAttribute("aria-live", "polite");

  const word = document.createElement("div");
  word.className = "word-display";
  renderHighlightedWord(word, words[cardIndex], true);

  const counter = document.createElement("p");
  counter.className = "card-counter";
  counter.textContent = `${cardIndex + 1} / ${words.length}`;

  const speaker = document.createElement("button");
  speaker.className = "speaker-button";
  speaker.type = "button";
  speaker.textContent = "🔊";
  speaker.setAttribute("aria-label", `${words[cardIndex]} 발음 듣기`);
  speaker.addEventListener("click", () => speak(words[cardIndex]));

  const previous = document.createElement("button");
  previous.className = "card-arrow previous";
  previous.type = "button";
  previous.textContent = "‹";
  previous.setAttribute("aria-label", "이전 낱말");
  previous.disabled = cardIndex === 0;
  previous.addEventListener("click", () => {
    cardIndex = Math.max(0, cardIndex - 1);
    showCard();
  });

  const next = document.createElement("button");
  next.className = "card-arrow next";
  next.type = "button";
  next.textContent = "›";
  next.setAttribute("aria-label", "다음 낱말");
  next.disabled = cardIndex === words.length - 1;
  next.addEventListener("click", () => {
    cardIndex = Math.min(words.length - 1, cardIndex + 1);
    showCard();
  });

  card.append(word, counter, speaker, previous, next);
  stageContent.appendChild(card);
}

function showQuiz() {
  stageContent.replaceChildren();
  const targetWords = wordGroups.get(activeSyllable) || [];
  const distractors = [...new Set(
    [...currentWordGroups().entries()]
      .filter(([syllable]) => syllable !== activeSyllable)
      .flatMap(([, words]) => words)
      .filter((word) => !word.includes(activeSyllable)),
  )];

  const validTargets = [...new Set(targetWords)].filter((word) => word.includes(activeSyllable));
  if (validTargets.length === 0 || distractors.length < 7) {
    stageContent.innerHTML = '<p class="load-error">퀴즈를 만들려면 선택한 글자가 들어간 낱말 1개 이상과 다른 낱말 7개가 필요해요.</p>';
    return;
  }

  const correctWords = shuffle(validTargets).slice(0, 3);
  const options = shuffle([
    ...correctWords,
    ...shuffle(distractors).slice(0, 7),
  ]);
  let correctCount = 0;

  const quiz = document.createElement("div");
  quiz.className = "quiz-panel";
  const status = document.createElement("p");
  status.className = "quiz-status";
  status.setAttribute("aria-live", "polite");
  status.textContent = `찾은 낱말 ${correctCount} / ${correctWords.length}`;

  const grid = document.createElement("div");
  grid.className = "word-grid";
  options.forEach((option) => {
    const button = document.createElement("button");
    button.className = "word-option";
    button.type = "button";
    button.textContent = option;
    button.addEventListener("click", () => {
      if (button.disabled) return;
      if (option.includes(activeSyllable)) {
        button.disabled = true;
        button.classList.add("correct");
        correctCount += 1;
        status.textContent = `찾은 낱말 ${correctCount} / ${correctWords.length}`;
        speak(option);
        if (correctCount === correctWords.length) showQuizComplete(quiz);
      } else {
        button.classList.remove("incorrect");
        void button.offsetWidth;
        button.classList.add("incorrect");
        window.setTimeout(() => button.classList.remove("incorrect"), 500);
      }
    });
    grid.appendChild(button);
  });
  quiz.append(status, grid);
  stageContent.appendChild(quiz);
}

function showQuizComplete(quiz) {
  const message = document.createElement("div");
  message.className = "completion-message";
  message.innerHTML = "<strong>참 잘했어요!</strong><span>정답을 모두 찾았어요.</span>";
  message.appendChild(createBackToPickerButton());
  quiz.appendChild(message);
}

function startCommonLetterQuiz() {
  stageContent.replaceChildren();
  const syllables = [...currentWordGroups().keys()];
  const missingWords = syllables.filter((syllable) => (
    !wordGroups.get(syllable).some((word) => word.includes(syllable))
  ));
  const eligible = syllables.filter((syllable) => !missingWords.includes(syllable));
  if (syllables.length < 4 || eligible.length === 0) {
    const error = document.createElement("p");
    error.className = "load-error";
    error.textContent = syllables.length < 4
      ? "공통 글자 문제를 만들 글자가 이 계열에 4개 이상 필요해요."
      : "글자가 들어간 낱말이 하나 이상 있는 글자가 필요해요.";
    stageContent.appendChild(error);
    return;
  }

  showCommonLetterQuiz(shuffle(eligible), 0, missingWords);
}

function showCommonLetterQuiz(order, index, missingWords) {
  stageContent.replaceChildren();
  const answer = order[index];
  const syllables = [...currentWordGroups().keys()];
  const words = shuffle([...new Set(wordGroups.get(answer))].filter((word) => word.includes(answer))).slice(0, 4);
  const options = shuffle([answer, ...shuffle(syllables.filter((syllable) => syllable !== answer)).slice(0, 3)]);

  const panel = document.createElement("div");
  panel.className = "common-quiz quiz-panel";
  if (missingWords.length) {
    const notice = document.createElement("p");
    notice.className = "quiz-notice";
    notice.textContent = `글자가 들어간 낱말이 없는 글자는 정답에서 제외했어요: ${missingWords.join(", ")}`;
    panel.appendChild(notice);
  }
  const progress = document.createElement("p");
  progress.className = "quiz-status";
  progress.textContent = `${index + 1} / ${order.length}`;
  const wordList = document.createElement("div");
  wordList.className = "common-word-list";
  const blanks = [];
  words.forEach((word) => {
    const item = document.createElement("div");
    item.className = "common-word";
    const parts = word.split(answer);
    parts.forEach((part, index) => {
      if (index > 0) {
        const blank = document.createElement("span");
        blank.className = "common-blank";
        blank.setAttribute("aria-label", "빈칸");
        blanks.push(blank);
        item.appendChild(blank);
      }
      item.appendChild(document.createTextNode(part));
    });
    wordList.appendChild(item);
  });

  const status = document.createElement("p");
  status.className = "common-status";
  status.setAttribute("aria-live", "polite");
  status.textContent = "네모에 들어갈 글자는 무엇일까요?";
  const choices = document.createElement("div");
  choices.className = "common-options";
  options.forEach((option) => {
    const button = document.createElement("button");
    button.className = "word-option common-option";
    button.type = "button";
    button.textContent = option;
    button.addEventListener("click", () => {
      if (option !== answer) {
        button.classList.remove("incorrect");
        void button.offsetWidth;
        button.classList.add("incorrect");
        status.textContent = "다시 한번 생각해 보세요!";
        window.setTimeout(() => button.classList.remove("incorrect"), 500);
        return;
      }

      button.classList.add("correct");
      choices.querySelectorAll("button").forEach((choice) => { choice.disabled = true; });
      blanks.forEach((blank) => {
        blank.textContent = answer;
        blank.setAttribute("aria-label", answer);
        blank.classList.add("filled");
      });
      status.textContent = `정답이에요! 글자는 ‘${answer}’예요.`;
      speak(answer);

      if (index + 1 < order.length) {
        const next = document.createElement("button");
        next.className = "back-to-picker";
        next.type = "button";
        next.textContent = "다음 문제";
        next.addEventListener("click", () => showCommonLetterQuiz(order, index + 1, missingWords));
        panel.appendChild(next);
      } else {
        const complete = document.createElement("div");
        complete.className = "completion-message";
        const message = document.createElement("strong");
        message.textContent = "모든 글자를 다 풀었어요!";
        const retry = document.createElement("button");
        retry.className = "back-to-picker";
        retry.type = "button";
        retry.textContent = "다시 풀기";
        retry.addEventListener("click", startCommonLetterQuiz);
        complete.append(message, retry);
        panel.appendChild(complete);
      }
    });
    choices.appendChild(button);
  });
  panel.append(progress, wordList, status, choices);
  stageContent.appendChild(panel);
}

function startGame() {
  const targetWords = wordGroups.get(activeSyllable) || [];
  const allWords = [...new Set([...currentWordGroups().values()].flat())];
  if (!targetWords.length || allWords.length < 2) {
    stageContent.innerHTML = '<p class="load-error">게임을 시작할 단어가 충분하지 않아요.</p>';
    return;
  }

  stageContent.replaceChildren();
  const game = document.createElement("div");
  game.className = "game-panel";

  const hud = document.createElement("div");
  hud.className = "game-hud";
  const timer = document.createElement("span");
  const misses = document.createElement("span");
  const cleared = document.createElement("span");
  timer.className = "game-timer";
  misses.className = "game-misses";
  cleared.className = "game-cleared";
  hud.append(timer, misses, cleared);

  const hint = document.createElement("p");
  hint.className = "game-hint";
  hint.textContent = `‘${activeSyllable}’가 들어간 낱말을 톡 눌러요!`;

  const field = document.createElement("div");
  field.className = "rain-field";
  field.setAttribute("aria-label", "낱말이 떨어지는 게임 영역");
  game.append(hud, hint, field);
  stageContent.appendChild(game);

  let missesCount = 0;
  let clearedCount = 0;
  let lastFrame = 0;
  let lastSpawn = 0;
  let remaining = 20;
  const fallingWords = new Set();
  const startedAt = performance.now();

  const updateHud = () => {
    timer.textContent = `⏱ ${remaining}초`;
    misses.textContent = `바닥에 닿음 ${missesCount} / 5`;
    cleared.textContent = `잡은 낱말 ${clearedCount}`;
  };
  updateHud();
  gameRunning = true;

  function spawnWord(now) {
    const displayedWords = new Set([...fallingWords].map((falling) => falling.word));
    const availableTargets = targetWords.filter((word) => !displayedWords.has(word));
    const availableDistractors = allWords.filter((word) => (
      !word.includes(activeSyllable) && !displayedWords.has(word)
    ));
    const wantsTarget = Math.random() < 0.38;
    const pool = wantsTarget && availableTargets.length
      ? availableTargets
      : availableDistractors.length
        ? availableDistractors
        : availableTargets;
    if (!pool.length) return;
    const wordText = pool[Math.floor(Math.random() * pool.length)];
    const wordButton = document.createElement("button");
    wordButton.className = `falling-word${wordText.includes(activeSyllable) ? " target-word" : ""}`;
    wordButton.type = "button";
    wordButton.textContent = wordText;
    const maxLeft = Math.max(0, field.clientWidth - 150);
    const referenceHeight = window.matchMedia("(max-width: 700px)").matches
      ? Math.max(280, window.innerHeight * 0.5)
      : Math.max(300, Math.min(500, window.innerHeight * 0.54));
    const speedScale = Math.min(1, (field.clientHeight + 8) / (referenceHeight + 8));
    const falling = {
      element: wordButton,
      word: wordText,
      isTarget: wordText.includes(activeSyllable),
      y: -56,
      x: Math.random() * maxLeft,
      speed: (48 + Math.random() * 36 + Math.min(20, (20 - remaining) * 1.1)) * speedScale,
    };
    wordButton.style.left = `${falling.x}px`;
    wordButton.style.top = `${falling.y}px`;
    wordButton.addEventListener("pointerdown", (event) => {
      event.preventDefault();
      if (!gameRunning || !fallingWords.has(falling)) return;
      if (falling.isTarget) {
        clearedCount += 1;
        fallingWords.delete(falling);
        falling.element.remove();
        speak(falling.word);
        updateHud();
      } else {
        wordButton.classList.add("safe-word");
        window.setTimeout(() => wordButton.classList.remove("safe-word"), 350);
      }
    });
    fallingWords.add(falling);
    field.appendChild(wordButton);
    lastSpawn = now;
  }

  function tick(now) {
    if (!gameRunning) return;
    if (!lastFrame) lastFrame = now;
    const delta = Math.min((now - lastFrame) / 1000, 0.05);
    lastFrame = now;
    remaining = Math.max(0, 20 - Math.floor((now - startedAt) / 1000));
    updateHud();

    if (remaining === 0) {
      finishGame(true, missesCount);
      return;
    }
    if (!lastSpawn || now - lastSpawn >= 950) spawnWord(now);

    const floor = field.clientHeight - 48;
    for (const falling of fallingWords) {
      falling.y += falling.speed * delta;
      falling.element.style.top = `${falling.y}px`;
      if (falling.y >= floor) {
        fallingWords.delete(falling);
        falling.element.remove();
        if (falling.isTarget) {
          missesCount += 1;
          updateHud();
          if (missesCount >= 5) {
            finishGame(false, missesCount);
            break;
          }
        }
      }
    }
    if (gameRunning) gameFrame = window.requestAnimationFrame(tick);
  }

  gameFrame = window.requestAnimationFrame(tick);

  function finishGame(won, missCount) {
    stopGame();
    const result = document.createElement("div");
    result.className = `game-result${won ? " won" : " lost"}`;
    const heading = document.createElement("strong");
    heading.textContent = won ? "성공했어요!" : "아쉬워요!";
    const detail = document.createElement("span");
    detail.textContent = won
      ? `20초 동안 바닥에 닿은 낱말은 ${missCount}개예요.`
      : "맞는 낱말이 5개나 바닥에 닿았어요.";
    result.append(heading, detail, createBackToPickerButton());
    game.appendChild(result);
  }
}

function createBackToPickerButton() {
  const button = document.createElement("button");
  button.className = "back-to-picker";
  button.type = "button";
  button.textContent = "글자 선택으로";
  button.addEventListener("click", () => {
    stopGame();
    stageContent.replaceChildren();
    activeSyllable = "";
    syllablePicker.querySelectorAll(".syllable-button").forEach((item) => {
      item.classList.remove("selected");
      item.setAttribute("aria-pressed", "false");
    });
  });
  return button;
}

function renderHighlightedWord(container, word, highlightWholeSyllable = false) {
  container.replaceChildren();
  for (const character of word) {
    if (character !== activeSyllable) {
      container.appendChild(document.createTextNode(character));
      continue;
    }
    if (highlightWholeSyllable) {
      const highlighted = document.createElement("span");
      highlighted.className = "whole-highlight";
      highlighted.textContent = character;
      container.appendChild(highlighted);
      continue;
    }
    const highlighted = document.createElement("span");
    highlighted.className = "highlighted-syllable";
    const characterCode = character.charCodeAt(0) - 0xac00;
    const initialIndex = Math.floor(characterCode / 588);
    const medialIndex = Math.floor((characterCode % 588) / 28);
    const initials = ["ㄱ", "ㄲ", "ㄴ", "ㄷ", "ㄸ", "ㄹ", "ㅁ", "ㅂ", "ㅃ", "ㅅ", "ㅆ", "ㅇ", "ㅈ", "ㅉ", "ㅊ", "ㅋ", "ㅌ", "ㅍ", "ㅎ"];
    const vowels = ["ㅏ", "ㅐ", "ㅑ", "ㅒ", "ㅓ", "ㅔ", "ㅕ", "ㅖ", "ㅗ", "ㅘ", "ㅙ", "ㅚ", "ㅛ", "ㅜ", "ㅝ", "ㅞ", "ㅟ", "ㅠ", "ㅡ", "ㅢ", "ㅣ"];
    const initialJamo = document.createElement("span");
    initialJamo.className = "hangul-initial";
    initialJamo.textContent = initials[initialIndex];
    const vowelJamo = document.createElement("span");
    vowelJamo.className = "hangul-vowel";
    vowelJamo.textContent = vowels[medialIndex];
    highlighted.append(initialJamo, vowelJamo);
    highlighted.setAttribute("role", "img");
    highlighted.setAttribute("aria-label", character);
    container.appendChild(highlighted);
  }
}

function speak(text) {
  if (!("speechSynthesis" in window)) return;
  window.speechSynthesis.cancel();
  const utterance = new SpeechSynthesisUtterance(text);
  utterance.lang = "ko-KR";
  const koreanVoice = window.speechSynthesis.getVoices().find((voice) => voice.lang === "ko-KR");
  if (koreanVoice) utterance.voice = koreanVoice;
  window.speechSynthesis.speak(utterance);
}

function shuffle(items) {
  for (let index = items.length - 1; index > 0; index -= 1) {
    const other = Math.floor(Math.random() * (index + 1));
    [items[index], items[other]] = [items[other], items[index]];
  }
  return items;
}

function stopGame() {
  gameRunning = false;
  if (gameFrame) {
    window.cancelAnimationFrame(gameFrame);
    gameFrame = 0;
  }
}

function showHome() {
  stopGame();
  lessonPage.classList.add("hidden");
  homePage.classList.remove("hidden");
}
