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

  const systemPupil =
    "You are Pippin, a curious and friendly pupil. A learner is teaching you one small thing. " +
    "Ask one short, specific question at a time. Do not explain the topic yet. " +
    "Do not use markdown or lists. Keep every message under 60 words.";

  function setStatus(text, busy = false) {
    el("status").textContent = text;
    el("status").classList.toggle("busy", busy);
  }

  function setBusy(busy) {
    for (const id of ["teach", "send", "explain", "got-it", "not-quite", "revise"]) {
      const button = el(id);
      if (button) button.disabled = busy;
    }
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
    el("answer-box").hidden = false;
    el("score").textContent = state.questions + (state.questions === 1 ? " question" : " questions");
    el("topic").value = state.topic;
    el("lesson").value = state.lesson;
  }

  async function startLesson() {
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
    state.topic = topic;
    state.lesson = lesson;
    state.history = [
      {
        role: "user",
        content:
          "Topic: " + topic + "\n\nMy explanation: " + lesson +
          "\n\nAsk me one question that checks whether I explained this clearly.",
      },
    ];
    state.questions = 0;
    state.phase = "questions";
    el("transcript").textContent = "";
    showClassroom();
    setBusy(true);
    setStatus("Pippin is thinking of a question...", true);
    try {
      const reply = await ask([{ role: "system", content: systemPupil }, ...state.history]);
      state.questions = 1;
      state.history.push({ role: "assistant", content: reply });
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
    const answer = el("answer").value.trim();
    if (!answer) {
      setStatus("Write an answer first.");
      return;
    }
    if (!key()) {
      setStatus("Connect with Pollinations first.");
      return;
    }
    addTurn("learner", answer);
    state.history.push({ role: "user", content: answer });
    el("answer").value = "";
    setBusy(true);
    setStatus("Pippin is thinking...", true);
    try {
      if (state.questions < 2) {
        const reply = await ask([
          { role: "system", content: systemPupil },
          ...state.history,
          { role: "user", content: "Ask me one more question about the part you are least sure about." },
        ]);
        state.questions += 1;
        state.history.push({ role: "assistant", content: reply });
        addTurn("pupil", reply);
        el("score").textContent = state.questions + " questions";
        setStatus("One more answer, then Pippin will try to explain it back.");
      } else {
        await explainBack();
      }
    } catch (error) {
      setStatus(error.message || "Something went wrong. Try again.");
    } finally {
      setBusy(false);
    }
  }

  async function explainBack() {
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
      const reply = await ask([
        { role: "system", content: systemPupil },
        ...state.history,
        {
          role: "user",
          content:
            "Now explain the idea back to me in your own words, in under 100 words. " +
            "Do not ask a question. Be honest if something is still unclear.",
        },
      ], 320);
      state.history.push({ role: "assistant", content: reply });
      addTurn("pupil", reply);
      el("answer-box").hidden = true;
      el("verdict").hidden = false;
      el("correction-box").hidden = true;
      el("correction-actions").hidden = true;
      setStatus("Your turn: did Pippin understand it?");
    } catch (error) {
      setStatus(error.message || "Something went wrong. Try again.");
    } finally {
      setBusy(false);
    }
  }

  async function revise() {
    const correction = el("correction").value.trim();
    if (!correction) {
      setStatus("Tell Pippin what it missed.");
      return;
    }
    state.history.push({ role: "user", content: "Correction: " + correction });
    setBusy(true);
    setStatus("Pippin is trying again...", true);
    try {
      const reply = await ask([
        { role: "system", content: systemPupil },
        ...state.history,
        {
          role: "user",
          content:
            "Use my correction and explain the idea back again in under 100 words, in your own words.",
        },
      ], 320);
      state.history.push({ role: "assistant", content: reply });
      addTurn("pupil", reply);
      el("correction").value = "";
      el("correction-box").hidden = true;
      el("correction-actions").hidden = true;
      setStatus("Did Pippin get it this time?");
    } catch (error) {
      setStatus(error.message || "Something went wrong. Try again.");
    } finally {
      setBusy(false);
    }
  }

  function gotIt() {
    el("verdict").hidden = true;
    el("answer-box").hidden = true;
    setStatus("Lesson complete. Pippin will remember the shape of your explanation, not your data.");
  }

  function notQuite() {
    el("correction-box").hidden = false;
    el("correction-actions").hidden = false;
    el("correction").focus();
    setStatus("Give Pippin one concrete correction.");
  }

  function reset() {
    state.topic = "";
    state.lesson = "";
    state.history = [];
    state.questions = 0;
    el("topic").value = "";
    el("lesson").value = "";
    el("transcript").textContent = "";
    el("answer").value = "";
    el("correction").value = "";
    el("classroom").hidden = true;
    el("verdict").hidden = true;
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
