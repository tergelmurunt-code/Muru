/* =====================================================
   ЦАХИМ ЗАЛИЛАНГААС СЭРГИЙЛЭХ САЙТ - script.js
   ===================================================== */

/* 1. SUPABASE ТОХИРГОО
   Доорх хоёр утгыг өөрийн Supabase project-оос авна.
   Project URL: Project Settings -> API
   Publishable/anon key: Project Settings -> API Keys
   Нууц service_role/secret key-г ЭНД БҮҮ ХИЙ.
*/
const SUPABASE_URL = "https://nrblgntekuutgvvumzsb.supabase.co";
const SUPABASE_ANON_KEY = "sb_publishable_zX0BiRczjsLbx3aiGpkM3Q_oKZrfR6r";
const TABLE_NAME = "survey_responses";

const isSupabaseConfigured =
  SUPABASE_URL.startsWith("https://") &&
  !SUPABASE_URL.includes("YOUR_") &&
  SUPABASE_ANON_KEY.length > 20 &&
  !SUPABASE_ANON_KEY.includes("YOUR_");

let supabaseClient = null;

if (isSupabaseConfigured && window.supabase?.createClient) {
  supabaseClient = window.supabase.createClient(
    SUPABASE_URL,
    SUPABASE_ANON_KEY
  );
}

/* 2. ЭЛЕМЕНТҮҮД */
const root = document.documentElement;
const form = document.getElementById("surveyForm");
const formMessage = document.getElementById("formMsg");
const resultsBox = document.getElementById("results");
const resultsInfo = document.getElementById("resInfo");
const submitButton = form.querySelector('button[type="submit"]');
const protectionInput = document.getElementById("protection");

/* 3. LOCAL STORAGE - тохиргоог хадгалах */
const store = {
  get(key) {
    try { return localStorage.getItem(key); }
    catch { return null; }
  },
  set(key, value) {
    try { localStorage.setItem(key, value); }
    catch { /* Browser storage хаалттай бол алгасна */ }
  }
};

/* 4. ХАР / ЦАГААН ГОРИМ */
function applyTheme(theme) {
  root.setAttribute("data-theme", theme);
}

const savedTheme = store.get("theme");
const systemTheme = window.matchMedia?.("(prefers-color-scheme: dark)").matches
  ? "dark"
  : "light";

applyTheme(savedTheme || systemTheme);

document.getElementById("themeBtn").addEventListener("click", () => {
  const nextTheme =
    root.getAttribute("data-theme") === "dark" ? "light" : "dark";

  applyTheme(nextTheme);
  store.set("theme", nextTheme);
});

/* 5. ҮСГИЙН ХЭМЖЭЭ */
const FONT_MIN = 80;
const FONT_MAX = 150;
const FONT_STEP = 10;

let fontPercent = Number(store.get("fontPct")) || 100;

function applyFontSize() {
  fontPercent = Math.max(FONT_MIN, Math.min(FONT_MAX, fontPercent));
  root.style.fontSize = `${fontPercent}%`;
  store.set("fontPct", String(fontPercent));
}

applyFontSize();

document.getElementById("fontUp").addEventListener("click", () => {
  fontPercent += FONT_STEP;
  applyFontSize();
});

document.getElementById("fontDown").addEventListener("click", () => {
  fontPercent -= FONT_STEP;
  applyFontSize();
});

document.getElementById("fontReset").addEventListener("click", () => {
  fontPercent = 100;
  applyFontSize();
});

/* 6. ТЭМДЭГТИЙН ТОО */
protectionInput.addEventListener("input", () => {
  document.getElementById("charCount").textContent =
    protectionInput.value.length;
});

/* 7. НЭРШЛҮҮД */
const LABELS = {
  yes: "Тийм, хохирол амссан",
  almost: "Тулгарсан ч хохирол амсаагүй",
  no: "Үгүй",
  phishing: "Хуурамч линк",
  account: "Данс, нууц үг хулгайлах",
  social: "Фэйсбүүк болон чат залилан",
  shop: "Хуурамч онлайн дэлгүүр",
  phone: "Утасны залилан"
};

const ENCOUNTER_KEYS = ["yes", "almost", "no"];
const TYPE_KEYS = ["phishing", "account", "social", "shop", "phone"];

/* 8. МЕССЕЖ ХАРУУЛАХ */
function showMessage(message, type) {
  formMessage.className = `msg ${type}`;
  formMessage.textContent = message;
}

/* 9. SUPABASE-Д ХАДГАЛАХ */
async function saveResponse(response) {
  if (!supabaseClient) {
    throw new Error(
      "Supabase тохируулагдаагүй байна. script.js дотор URL болон API key-гээ шалгана уу."
    );
  }

  const { error } = await supabaseClient
    .from(TABLE_NAME)
    .insert([response]);

  if (error) throw error;
}

/* 10. SUPABASE-ЭЭС УНШИХ */
async function loadResponses() {
  if (!supabaseClient) {
    throw new Error("Supabase тохиргоо дутуу байна.");
  }

  const { data, error } = await supabaseClient
    .from(TABLE_NAME)
    .select("encountered, types, created_at")
    .order("created_at", { ascending: false });

  if (error) throw error;
  return data || [];
}

/* 11. ҮР ДҮНГИЙН БАГАНАН ГРАФИК */
function buildBars(title, keys, counts, total) {
  let html = `<h4>${title}</h4>`;

  keys.forEach((key) => {
    const count = counts[key] || 0;
    const percent = total ? Math.round((count / total) * 100) : 0;

    html += `
      <div class="row">
        <div class="top">
          <span>${LABELS[key]}</span>
          <strong>${count} (${percent}%)</strong>
        </div>
        <div class="track"
             role="progressbar"
             aria-label="${LABELS[key]}"
             aria-valuenow="${percent}"
             aria-valuemin="0"
             aria-valuemax="100">
          <div class="fill" style="width: ${percent}%"></div>
        </div>
      </div>
    `;
  });

  return html;
}

/* 12. ҮР ДҮНГ ДЭЛГЭЦЭНД ХАРУУЛАХ */
async function renderResults() {
  resultsInfo.textContent = "Өгөгдөл уншиж байна...";
  resultsBox.innerHTML = "";

  try {
    const rows = await loadResponses();
    const total = rows.length;
    const encounterCounts = {};
    const typeCounts = {};

    rows.forEach((row) => {
      encounterCounts[row.encountered] =
        (encounterCounts[row.encountered] || 0) + 1;

      (Array.isArray(row.types) ? row.types : []).forEach((type) => {
        typeCounts[type] = (typeCounts[type] || 0) + 1;
      });
    });

    if (total === 0) {
      resultsBox.innerHTML =
        "<p>Одоогоор судалгааны хариулт алга байна. Та эхний оролцогч болоорой.</p>";
    } else {
      resultsBox.innerHTML =
        buildBars("Залилантай тулгарсан эсэх", ENCOUNTER_KEYS, encounterCounts, total) +
        buildBars("Тулгарсан залилангийн төрөл", TYPE_KEYS, typeCounts, total);
    }

    resultsInfo.textContent =
      `Нийт ${total} хариулт · Supabase өгөгдлийн сан`;

  } catch (error) {
    console.error("Үр дүн уншихад алдаа:", error);
    resultsInfo.textContent =
      "Supabase холболт амжилтгүй. URL, API key, хүснэгт болон RLS тохиргоог шалгана уу.";
    resultsBox.innerHTML = "";
  }
}

/* 13. СУДАЛГАА ИЛГЭЭХ */
form.addEventListener("submit", async (event) => {
  event.preventDefault();

  const encounteredInput =
    form.querySelector('input[name="encountered"]:checked');

  const selectedTypes = Array.from(
    form.querySelectorAll('input[name="types"]:checked')
  ).map((input) => input.value);

  const protection = protectionInput.value.trim();

  if (!encounteredInput) {
    showMessage("1-р асуултад хариулна уу.", "err");
    return;
  }

  if (encounteredInput.value !== "no" && selectedTypes.length === 0) {
    showMessage("2-р асуултаас дор хаяж нэг төрлийг сонгоно уу.", "err");
    return;
  }

  const response = {
    encountered: encounteredInput.value,
    types: encounteredInput.value === "no" ? [] : selectedTypes,
    protection: protection || null
  };

  submitButton.disabled = true;
  submitButton.textContent = "Илгээж байна...";

  try {
    await saveResponse(response);
    showMessage("Баярлалаа! Таны хариулт амжилттай хадгалагдлаа.", "ok");

    form.reset();
    document.getElementById("charCount").textContent = "0";

    await renderResults();
  } catch (error) {
    console.error("Судалгаа хадгалахад алдаа:", error);
    showMessage(
      "Хадгалж чадсангүй. Интернэт болон Supabase тохиргоогоо шалгана уу.",
      "err"
    );
  } finally {
    submitButton.disabled = false;
    submitButton.textContent = "Судалгаа илгээх";
  }
});

/* 14. ҮР ДҮНГ ГАРААР ШИНЭЧЛЭХ */
document.getElementById("refreshBtn").addEventListener("click", renderResults);

/* 15. ХУУДАС АЧААЛАГДАХАД */
renderResults();
