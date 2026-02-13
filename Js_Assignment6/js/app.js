
/* ========= Local Storage Keys ========= */
const LS_KEYS = { // all localStorage keys in one place
  prefs: "dlp_prefs", // user preferences
  saved: "dlp_saved", // saved jokes
  history: "dlp_history", // seen joke IDs (repeat prevention)
};

/* ========= Default Preferences ========= */
const DEFAULT_PREFS = { // starting settings
  mood: "random", // default mood
  categories: ["Programming", "Misc"], // allowed categories
  safeMode: true, // safe mode on by default
};

/* ========= DOM Elements ========= */
const savedCountEl = document.querySelector("#savedCount"); // saved count
const jokeCategoryEl = document.querySelector("#jokeCategory"); // category label
const jokeSetupEl = document.querySelector("#jokeSetup"); // setup text
const jokeDeliveryEl = document.querySelector("#jokeDelivery"); // delivery text
const jokeNoteEl = document.querySelector("#jokeNote"); // note text
const savedListEl = document.querySelector("#savedList"); // saved list container
const jokeCardEl = document.querySelector(".joke-card"); // joke card element
const btnGetJoke = document.querySelector("#btnGetJoke"); // get joke button
const btnSaveJoke = document.querySelector("#btnSaveJoke"); // save button
const btnClearHistory = document.querySelector("#btnClearHistory"); // clear history button
const catProgrammingEl = document.querySelector("#catProgramming"); // category checkbox
const catMiscEl = document.querySelector("#catMisc"); // category checkbox
const safeModeEl = document.querySelector("#safeMode"); // safe mode checkbox

/* ========= App State ========= */
let prefs = loadPrefs(); // current preferences
let saved = loadJSON(LS_KEYS.saved, []); // saved jokes array
let history = loadJSON(LS_KEYS.history, []); // seen joke IDs array
let currentJoke = null; // the joke currently shown

/* ========= Helpers ========= */
function loadJSON(key, fallback) { // safe JSON reader
  try { // try to parse
    const raw = localStorage.getItem(key); // read string
    return raw ? JSON.parse(raw) : fallback; // parse or fallback
  } catch { // handle bad JSON
    return fallback; // return fallback if broken
  }
}
function replayAnimation(el, className) { // replays a CSS animation class
  el.classList.remove(className); // remove class
  void el.offsetWidth; // force reflow so animation can restart
  el.classList.add(className); // add class back
  el.addEventListener("animationend", () => el.classList.remove(className), { once: true }); // cleanup
}


function saveJSON(key, value) { // safe JSON writer
  localStorage.setItem(key, JSON.stringify(value)); // store as string
}

function loadPrefs() { // load preferences with defaults
  const stored = loadJSON(LS_KEYS.prefs, null); // read stored prefs
  return stored ? { ...DEFAULT_PREFS, ...stored } : { ...DEFAULT_PREFS }; // merge
}

function savePrefs() { // persist preferences
  saveJSON(LS_KEYS.prefs, prefs); // store prefs
}

function setNote(message) { // update the note area
  jokeNoteEl.textContent = message; // set text
}

function updateSavedCount() { // update badge count
  savedCountEl.textContent = String(saved.length); // show total
}

function renderSavedList() { // show saved jokes
  savedListEl.innerHTML = ""; // clear container

  if (saved.length === 0) { // if none saved
    const empty = document.createElement("p"); // create text
    empty.textContent = "No saved jokes yet. Save one to build your Laugh List."; // message
    savedListEl.appendChild(empty); // add to DOM
    return; // stop
  }

  saved.forEach((j) => { // loop saved jokes
    const item = document.createElement("div"); // create wrapper
    item.className = "saved-item"; // set class

    const text = document.createElement("p"); // joke text
    text.textContent = j.text; // set text

    const removeBtn = document.createElement("button"); // remove button
    removeBtn.className = "btn btn-ghost"; // button style
    removeBtn.type = "button"; // button type
    removeBtn.textContent = "Remove"; // button label
    removeBtn.addEventListener("click", () => removeSaved(j.id)); // click handler

    item.appendChild(text); // add text
    item.appendChild(removeBtn); // add button
    savedListEl.appendChild(item); // add item to list
  });
}

/* ========= API: Get a Joke ========= */
function buildJokeApiUrl() { // build the API URL from prefs
  const cats = prefs.categories.length ? prefs.categories.join(",") : "Any"; // categories
  const url = new URL(`https://v2.jokeapi.dev/joke/${cats}`); // base URL :contentReference[oaicite:1]{index=1}

  url.searchParams.set("type", "single"); // we want one-line jokes
  url.searchParams.set("format", "json"); // JSON output

  if (prefs.safeMode) { // if safe mode enabled
    url.searchParams.set("safe-mode", ""); // value-less param :contentReference[oaicite:2]{index=2}
  }

  return url.toString(); // return final URL
}

async function fetchJoke() { // fetch one new joke
  setNote("Loading joke…"); // show loading note
  btnSaveJoke.disabled = true; // disable save until joke is loaded

  const url = buildJokeApiUrl(); // build API URL
  const res = await fetch(url); // fetch data
  const data = await res.json(); // parse JSON

  if (data.error) { // API says error
    throw new Error("API returned an error."); // throw
  }

  // JokeAPI returns { joke: "..." } when type=single
  const id = String(data.id ?? Date.now()); // unique ID (fallback to timestamp)
  const text = data.joke || "No joke text received."; // joke text
  const category = data.category || "—"; // category name

  // repeat prevention: if we’ve seen this ID, try again (limited attempts)
  if (history.includes(id)) { // if repeated
    setNote("Got a repeat — grabbing a fresh one…"); // note
    return fetchJoke(); // try again
  }

  history.unshift(id); // add to front of history
  history = history.slice(0, 50); // keep last 50 only
  saveJSON(LS_KEYS.history, history); // persist history

  currentJoke = { id, text, category }; // store current joke
  renderJoke(currentJoke); // show it
}

function renderJoke(j) { // render current joke
  jokeCategoryEl.textContent = `Category: ${j.category}`; // show category
  jokeSetupEl.textContent = j.text; // show joke in setup line
  jokeDeliveryEl.textContent = ""; // clear delivery line (single jokes)
  setNote(`Mood: ${prefs.mood} • Safe mode: ${prefs.safeMode ? "On" : "Off"}`); // show note
  btnSaveJoke.disabled = false; // enable save
  replayAnimation(jokeCardEl, "is-animating"); // pop-in on new joke
  replayAnimation(jokeDeliveryEl, "is-wiggling"); // wiggle delivery line
}

/* ========= Save / Remove ========= */
function saveCurrentJoke() { // save current joke
  if (!currentJoke) return; // guard
  replayAnimation(btnSaveJoke, "is-bouncing"); // bounce on save
  const exists = saved.some((j) => j.id === currentJoke.id); // check duplicate
  if (exists) { // if already saved
    setNote("Already saved."); // message
    return; // stop
  }

  saved.unshift(currentJoke); // add to front
  saveJSON(LS_KEYS.saved, saved); // persist
  updateSavedCount(); // update badge
  renderSavedList(); // re-render
  setNote("Saved to My Laughs ✅"); // confirmation
}

function removeSaved(id) { // remove saved by ID
  saved = saved.filter((j) => j.id !== id); // filter out
  saveJSON(LS_KEYS.saved, saved); // persist
  updateSavedCount(); // update badge
  renderSavedList(); // re-render
  setNote("Removed."); // message
}

function clearHistory() { // clear repeat-prevention history
  history = []; // reset
  saveJSON(LS_KEYS.history, history); // persist
  setNote("History cleared."); // message
}

/* ========= Wire Controls ========= */
function syncControlsFromPrefs() { // update UI controls from prefs
  catProgrammingEl.checked = prefs.categories.includes("Programming"); // sync checkbox
  catMiscEl.checked = prefs.categories.includes("Misc"); // sync checkbox
  safeModeEl.checked = prefs.safeMode; // sync safe mode
}

function readPrefsFromControls() { // read UI controls into prefs
  const cats = []; // categories array
  if (catProgrammingEl.checked) cats.push("Programming"); // add programming
  if (catMiscEl.checked) cats.push("Misc"); // add misc

  prefs.categories = cats.length ? cats : ["Any"]; // fallback
  prefs.safeMode = safeModeEl.checked; // set safe mode
  savePrefs(); // persist
}

/* ========= Init ========= */
function init() { // app start
  syncControlsFromPrefs(); // set initial UI state
  updateSavedCount(); // show saved count
  renderSavedList(); // render saved list

  document.querySelectorAll(".chip").forEach((btn) => { // mood chips
    btn.addEventListener("click", () => { // click handler
      prefs.mood = btn.dataset.mood; // set mood
      savePrefs(); // persist mood
      setNote(`Mood set to: ${prefs.mood}`); // confirm
    });
  });

  catProgrammingEl.addEventListener("change", () => readPrefsFromControls()); // category change
  catMiscEl.addEventListener("change", () => readPrefsFromControls()); // category change
  safeModeEl.addEventListener("change", () => readPrefsFromControls()); // safe mode change

  btnGetJoke.addEventListener("click", () => fetchJoke().catch(() => setNote("Could not load a joke. Try again."))); // fetch joke
  btnSaveJoke.addEventListener("click", saveCurrentJoke); // save joke
  btnClearHistory.addEventListener("click", clearHistory); // clear history
}

init(); 
