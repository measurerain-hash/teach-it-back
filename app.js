(() => {
  "use strict";

  const el = (id) => document.getElementById(id);
  const widget = document.querySelector("polli-connect");
  const key = () => (widget && widget.apiKey ? widget.apiKey : null);
  const MODEL = "openai/gpt-5.4-nano";

  const state = {
    topic: "",
    lesson: "",
    history: [],
    questions: 0,
    phase: "lesson",
  };
  let busy = false;

  const systemPupil =
    "You are Pippin, a curious and friendly pupil. A learner is teaching you one small thing. " +
    "Ask one short, specific question at a time. Do not explain the topic yet. " +
    "Do not use markdown or lists. Keep every message under 60 words.";
  const systemExplain =
    "You are Pippin, a curious and friendly pupil who has just been taught one small idea by a learner. " +
    "Use only what the learner taught you. Be concrete, natural and honest; if something is still unclear, say so. " +
    "Do not invent facts beyond the lesson. Do not use markdown or lists. Keep every message under 100 words.";

  function setStatus(text, isBusy = false) {
    el("status").textContent = text;
    el("status").classList.toggle("busy", isBusy);
  }

  function setBusy(value) {
    busy = value;
    for (const id of ["teach", "send", "explain", "got-it", "not-quite", "revise", "reset"]) {
      const button = el(id);
      if (button) button.disabled = value;
    }
    el("answer").disabled = value;
    el("correction").disabled = value;
  }

  async function ask(messages, maxTokens = 260) {
    if (!key()) throw new Error("Connect with Pollinations first.");
    const response = await fetch("https://gen.pollinations.ai/v1/chat/completions", {
      method: "POST",
      headers: {
        "content-type": "application/json",
        authorization: "Bearer " + key(),
      },
      body: JSON.stringify({
        model: MODEL,
        messages,
        temperature: 0.55,
        max_tokens: maxTokens,
      }),
    });
    if (!response.ok) throw new Error("Model request failed (HTTP " + response.status + ").");
    const data = await response.json();
    const text =
      data && data.choices && data.choices[0] && data.choices[0].message
        ? data.choices[0].message.content
        : "";
    if (!text || !text.trim()) throw new Error("The pupil did not answer. Try again.");
    return text.trim();
  }

  function addTurn(role, text) {
    const turn = document.createElement("div");
    turn.className = "turn " + (role === "pupil" ? "pupil-turn" : "learner-turn");
    const who = document.createElement("span");
    who.className = "who";
    who.textContent = role === "pupil" ? "Pippin" : "You";
    const bubble = document.createElement("div");
    bubble.className = "bubble";
    bubble.textContent = text;
    turn.append(who, bubble);
    el("transcript").appendChild(turn);
    turn.scrollIntoView({ behavior: "smooth", block: "nearest" });
  }

  function showClassroom() {
    el("classroom").hidden = false;
    el("verdict").hidden = true;
    el("completion").hidden = true;
    el("correction-box").hidden = true;
    el("correction-actions").hidden = true;
    el("answer-box").hidden = false;
    el("score").textContent = state.questions + (state.questions === 1 ? " question" : " questions");
    el("topic").value = state.topic;
    el("lesson").value = state.lesson;
  }

  function showVerdict(phase) {
    const applying = phase === "apply";
    state.phase = phase;
    el("verdict-step").textContent = applying ? "04 · use it somewhere new" : "03 · did it land?";
    el("verdict-title").textContent = applying
      ? "Did Pippin use it correctly?"
      : "Did Pippin get it?";
    el("got-it").textContent = applying ? "Yes, that fits" : "Yes, it got it";
    el("not-quite").textContent = applying ? "Not quite — correct it" : "Not quite — try again";
    el("correction-label").textContent = applying
      ? "What did it get wrong in this situation?"
      : "What did it miss?";
    el("correction").placeholder = applying
      ? "Correct how it used the idea here, or offer a better example."
      : "Give it one correction or a better example.";
    el("revise").textContent = applying ? "Try the situation again" : "Give it another try";
    el("correction").value = "";
    el("correction-box").hidden = true;
    el("correction-actions").hidden = true;
    el("answer-box").hidden = true;
    el("completion").hidden = true;
    el("verdict").hidden = false;
    setStatus(applying
      ? "Your turn: did Pippin use the idea correctly in the new situation?"
      : "Your turn: did Pippin understand it?");
  }

  async function startLesson() {
    if (busy) return;
    const topic = el("topic").value.trim();
    const lesson = el("lesson").value.trim();
    if (!key()) {
      setStatus("Connect with Pollinations to begin.");
      return;
    }
    if (topic.length < 2 || lesson.length < 12) {
      setStatus("Add a topic and a little more explanation first.");
      return;
    }
    const initialHistory = [
      {
        role: "user",
        content:
          "Topic: " + topic + "\n\nMy explanation: " + lesson +
          "\n\nAsk me one question that checks whether I explained this clearly.",
      },
    ];
    setBusy(true);
    setStatus("Pippin is thinking of a question...", true);
    try {
      const reply = await ask([{ role: "system", content: systemPupil }, ...initialHistory]);
      state.topic = topic;
      state.lesson = lesson;
      state.history = [...initialHistory, { role: "assistant", content: reply }];
      state.questions = 1;
      state.phase = "questions";
      el("transcript").textContent = "";
      showClassroom();
      addTurn("pupil", reply);
      el("score").textContent = "1 question";
      el("answer").value = "";
      el("answer").focus();
      setStatus("Answer in your own words.");
    } catch (error) {
      setStatus(error.message || "Something went wrong. Try again.");
    } finally {
      setBusy(false);
    }
  }

  async function sendAnswer() {
    if (busy) return;
    const answer = el("answer").value.trim();
    if (!answer) {
      setStatus("Write an answer first.");
      return;
    }
    if (!key()) {
      setStatus("Connect with Pollinations first.");
      return;
    }
    if (state.phase !== "questions") return;
    setBusy(true);
    setStatus("Pippin is thinking...", true);
    try {
      if (state.questions < 2) {
        const pendingHistory = [...state.history, { role: "user", content: answer }];
        const reply = await ask([
          { role: "system", content: systemPupil },
          ...pendingHistory,
          { role: "user", content: "Ask me one more question about the part you are least sure about." },
        ]);
        state.history = pendingHistory;
        state.questions += 1;
        state.history.push({ role: "assistant", content: reply });
        addTurn("learner", answer);
        addTurn("pupil", reply);
        el("answer").value = "";
        el("score").textContent = state.questions + " questions";
        el("answer").focus();
        setStatus("One more answer, then Pippin will try to explain it back.");
      } else {
        await requestExplanation(answer);
      }
    } catch (error) {
      setStatus(error.message || "Something went wrong. Try again.");
    } finally {
      setBusy(false);
    }
  }

  async function requestExplanation(pendingAnswer) {
    const requestHistory = [...state.history];
    if (pendingAnswer) requestHistory.push({ role: "user", content: pendingAnswer });
    const reply = await ask([
      { role: "system", content: systemExplain },
      ...requestHistory,
      {
        role: "user",
        content:
          "Now explain the idea back to me in your own words, in under 100 words. " +
          "Do not ask a question. Be honest if something is still unclear.",
      },
    ], 320);
    if (pendingAnswer) {
      state.history.push({ role: "user", content: pendingAnswer });
      addTurn("learner", pendingAnswer);
      el("answer").value = "";
    }
    state.history.push({ role: "assistant", content: reply });
    addTurn("pupil", reply);
    showVerdict("explain");
  }

  async function explainBack() {
    if (busy) return;
    if (!key()) {
      setStatus("Connect with Pollinations first.");
      return;
    }
    if (!state.history.length) {
      setStatus("Teach Pippin something first.");
      return;
    }
    setBusy(true);
    setStatus("Pippin is trying to explain it back...", true);
    try {
      await requestExplanation(null);
    } catch (error) {
      setStatus(error.message || "Something went wrong. Try again.");
    } finally {
      setBusy(false);
    }
  }

  async function applyIdea() {
    if (busy) return;
    if (!key()) {
      setStatus("Connect with Pollinations first.");
      return;
    }
    if (!state.history.length) {
      setStatus("Teach Pippin something first.");
      return;
    }
    setBusy(true);
    setStatus("Pippin is trying the idea in a new situation...", true);
    try {
      const reply = await ask([
        { role: "system", content: systemExplain },
        ...state.history,
        {
          role: "user",
          content:
            "The learner says your explanation is right. Now use the idea in one new, concrete situation that we have not discussed. " +
            "Name the situation briefly, then show how the idea applies to it. " +
            "Stay under 100 words. Do not ask a question and do not use markdown.",
        },
      ], 340);
      state.history.push({ role: "assistant", content: reply });
      addTurn("pupil", reply);
      showVerdict("apply");
    } catch (error) {
      setStatus(error.message || "Something went wrong. Try again.");
    } finally {
      setBusy(false);
    }
  }

  async function revise() {
    if (busy) return;
    const correction = el("correction").value.trim();
    if (!correction) {
      setStatus("Tell Pippin what it missed.");
      return;
    }
    if (!key()) {
      setStatus("Connect with Pollinations first.");
      return;
    }
    if (!state.history.length) {
      setStatus("Teach Pippin something first.");
      return;
    }
    const applying = state.phase === "apply";
    const correctionTurn = { role: "user", content: "Correction: " + correction };
    setBusy(true);
    setStatus(applying ? "Pippin is trying that situation again..." : "Pippin is trying again...", true);
    try {
      const reply = await ask([
        { role: "system", content: systemExplain },
        ...state.history,
        correctionTurn,
        {
          role: "user",
          content: applying
            ? "Use my correction and try the idea again in the same new situation, or a fresh one if needed. " +
              "Show the situation briefly and how the idea applies. Stay under 100 words."
            : "Use my correction and explain the idea back again in under 100 words, in your own words.",
        },
      ], 340);
      state.history.push(correctionTurn);
      state.history.push({ role: "assistant", content: reply });
      addTurn("learner", "Correction: " + correction);
      addTurn("pupil", reply);
      el("correction").value = "";
      showVerdict(applying ? "apply" : "explain");
      setStatus(applying
        ? "Did Pippin use it correctly this time?"
        : "Did Pippin get it this time?");
    } catch (error) {
      setStatus(error.message || "Something went wrong. Try again.");
    } finally {
      setBusy(false);
    }
  }

  function gotIt() {
    if (busy) return;
    if (state.phase === "explain") {
      applyIdea();
      return;
    }
    if (state.phase === "apply") completeLesson();
  }

  function completeLesson() {
    state.phase = "complete";
    el("verdict").hidden = true;
    el("answer-box").hidden = true;
    el("correction-box").hidden = true;
    el("correction-actions").hidden = true;
    el("completion").hidden = false;
    el("completion-copy").textContent =
      "Pippin explained \"" + state.topic + "\" back and used it in a new situation. You were the judge both times.";
    setStatus("Lesson complete. Pippin can now explain and use your idea.");
  }

  function notQuite() {
    if (busy) return;
    el("correction-box").hidden = false;
    el("correction-actions").hidden = false;
    el("correction").focus();
    setStatus(state.phase === "apply"
      ? "Tell Pippin what it got wrong in this new situation."
      : "Give Pippin one concrete correction.");
  }

  function reset() {
    state.topic = "";
    state.lesson = "";
    state.history = [];
    state.questions = 0;
    state.phase = "lesson";
    el("topic").value = "";
    el("lesson").value = "";
    el("transcript").textContent = "";
    el("answer").value = "";
    el("correction").value = "";
    el("classroom").hidden = true;
    el("verdict").hidden = true;
    el("completion").hidden = true;
    el("completion-copy").textContent = "";
    el("correction-box").hidden = true;
    el("correction-actions").hidden = true;
    el("answer-box").hidden = false;
    setStatus(key() ? "Ready when you are." : "Connect with Pollinations to begin.");
  }

  el("teach").addEventListener("click", startLesson);
  el("send").addEventListener("click", sendAnswer);
  el("explain").addEventListener("click", explainBack);
  el("got-it").addEventListener("click", gotIt);
  el("not-quite").addEventListener("click", notQuite);
  el("revise").addEventListener("click", revise);
  el("reset").addEventListener("click", reset);
  el("answer").addEventListener("keydown", (event) => {
    if (event.key === "Enter" && (event.metaKey || event.ctrlKey)) sendAnswer();
  });

  setStatus("Connect with Pollinations to begin.");
})();
