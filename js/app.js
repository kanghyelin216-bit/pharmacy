// 화면 동작(UI) 전체
import { CONFIG } from "./config.js";
import { fetchPharmacies, DAY_LABELS, getStatus, hoursText, todayKey, distanceKm } from "./api.js";
import { signUp, logIn, logOut, watchAuth, watchBookmarks, addBookmark, saveMemo, removeBookmark } from "./firebase.js";

const $ = (s) => document.querySelector(s);
const esc = (v) => String(v ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

const state = {
  user: null,
  results: [], total: 0, page: 1, query: null,
  bookmarks: [], unwatch: null,
  coords: null, sortNear: false,
};

// ---------- 공통 ----------
let toastTimer;
function toast(msg) {
  const t = $("#toast");
  t.textContent = msg; t.classList.add("show");
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => t.classList.remove("show"), 2200);
}
const bookmarkIds = () => new Set(state.bookmarks.map((b) => b.id));

// ---------- 탭 ----------
function showTab(name) {
  document.querySelectorAll(".tab").forEach((b) => b.classList.toggle("is-active", b.dataset.tab === name));
  $("#view-search").hidden = name !== "search";
  $("#view-bookmarks").hidden = name !== "bookmarks";
  if (name === "bookmarks") renderBookmarks();
}
document.querySelectorAll(".tab").forEach((b) => b.addEventListener("click", () => showTab(b.dataset.tab)));

// ---------- 시계 + 간판 ----------
function tick() {
  const n = new Date();
  const wd = DAY_LABELS[todayKey(n)];
  $("#clock").textContent = `${n.getMonth() + 1}월 ${n.getDate()}일 ${wd} ${String(n.getHours()).padStart(2, "0")}:${String(n.getMinutes()).padStart(2, "0")} 기준`;
}
tick(); setInterval(tick, 30000);

function updateSign() {
  const list = state.results;
  const sign = $("#sign");
  if (!list.length) { sign.dataset.state = "idle"; return; }
  sign.dataset.state = list.some((p) => getStatus(p.hours).state === "open") ? "open" : "closed";
}

// ---------- 검색 폼 초기화 ----------
$("#fSido").innerHTML = CONFIG.SIDO_LIST.map((s) => `<option ${s === CONFIG.DEFAULT_SIDO ? "selected" : ""}>${s}</option>`).join("");
$("#fDay").innerHTML =
  `<option value="">전체 요일</option>` +
  Object.entries(DAY_LABELS).map(([k, v]) => `<option value="${k}" ${+k === todayKey() ? "selected" : ""}>${v}${+k === todayKey() ? " (오늘)" : ""}</option>`).join("");

$("#searchForm").addEventListener("submit", (e) => {
  e.preventDefault();
  state.query = {
    sido: $("#fSido").value,
    sigungu: $("#fSigungu").value.trim(),
    day: $("#fDay").value,
    name: $("#fName").value.trim(),
  };
  state.results = []; state.page = 1;
  load();
});
$("#btnMore").addEventListener("click", () => { state.page += 1; load(); });
["#optOpenNow", "#optLate"].forEach((id) => $(id).addEventListener("change", renderResults));

$("#btnNear").addEventListener("click", () => {
  if (!navigator.geolocation) return toast("이 브라우저는 위치 기능을 지원하지 않아요.");
  toast("현재 위치를 확인하는 중…");
  navigator.geolocation.getCurrentPosition(
    (pos) => {
      state.coords = { lat: pos.coords.latitude, lon: pos.coords.longitude };
      state.sortNear = true;
      $("#btnNear").classList.add("on");
      renderResults();
      toast("가까운 순으로 정렬했어요.");
    },
    () => toast("위치 권한이 필요해요. 브라우저 설정에서 허용해 주세요."),
    { timeout: 8000 }
  );
});

// ---------- API 호출 ----------
async function load() {
  const status = $("#statusMsg");
  status.className = "status"; status.textContent = "약국 정보를 불러오는 중…";
  $("#btnMore").hidden = true;
  try {
    const { items, total } = await fetchPharmacies({ ...state.query, page: state.page });
    state.results = state.results.concat(items);
    state.total = total;
    renderResults();
  } catch (err) {
    console.error(err);
    status.className = "status error";
    status.textContent = err.message || "약국 정보를 가져오지 못했어요.";
  }
}

// ---------- 카드 ----------
function cardHTML(p, { bookmarked, memoMode, memo }) {
  const st = getStatus(p.hours);
  const today = todayKey();
  const dist = state.coords && p.lat && p.lon ? distanceKm(state.coords.lat, state.coords.lon, p.lat, p.lon) : null;
  const weekRows = Object.entries(DAY_LABELS)
    .map(([k, v]) => `<tr class="${+k === today ? "today" : ""}"><th>${v}</th><td>${esc(hoursText(p.hours[k]))}</td></tr>`).join("");
  const mapUrl = `https://map.naver.com/p/search/${encodeURIComponent(p.name + " " + p.addr)}`;

  return `
  <article class="card" data-id="${esc(p.hpid)}">
    <div class="card-top">
      <span class="badge ${st.state}">${esc(st.label)}</span>
      ${st.late && st.state !== "off" ? `<span class="tag">야간</span>` : ""}
      ${dist != null ? `<span class="dist">${dist < 1 ? Math.round(dist * 1000) + "m" : dist.toFixed(1) + "km"}</span>` : ""}
    </div>
    <h3>${esc(p.name)}</h3>
    <p class="addr">${esc(p.addr)}</p>
    <div class="meta">
      ${p.tel ? `<a href="tel:${esc(p.tel.replace(/[^0-9+]/g, ""))}">${esc(p.tel)}</a>` : `<span class="muted">전화번호 정보 없음</span>`}
      <a href="${mapUrl}" target="_blank" rel="noopener">지도에서 보기</a>
    </div>
    <details>
      <summary>요일별 운영 시간</summary>
      <table class="week">${weekRows}</table>
      ${p.etc ? `<p class="etc">${esc(p.etc)}</p>` : ""}
    </details>
    ${memoMode ? `
    <div class="memo">
      <label for="m-${esc(p.hpid)}">한줄 메모</label>
      <div class="memo-row">
        <input id="m-${esc(p.hpid)}" type="text" maxlength="100" value="${esc(memo)}" placeholder="예: 약사님 친절, 주차 가능" />
        <button class="btn small primary" data-act="memo">저장</button>
      </div>
    </div>` : ""}
    <div class="card-actions">
      <button class="btn small ${bookmarked ? "on" : "ghost"}" data-act="${memoMode ? "unbookmark" : "bookmark"}">
        ${memoMode ? "북마크 해제" : bookmarked ? "★ 북마크됨" : "☆ 북마크"}
      </button>
    </div>
  </article>`;
}

function renderResults() {
  let list = state.results.slice();
  if ($("#optOpenNow").checked) list = list.filter((p) => getStatus(p.hours).state === "open");
  if ($("#optLate").checked) list = list.filter((p) => getStatus(p.hours).late);
  if (state.sortNear && state.coords) {
    const d = (p) => (p.lat && p.lon ? distanceKm(state.coords.lat, state.coords.lon, p.lat, p.lon) : Infinity);
    list.sort((a, b) => d(a) - d(b));
  }

  const ids = bookmarkIds();
  $("#resultList").innerHTML = list.map((p) => cardHTML(p, { bookmarked: ids.has(p.hpid) })).join("");

  const status = $("#statusMsg");
  status.className = "status";
  if (!state.query) status.textContent = "";
  else if (!state.results.length) status.textContent = "검색 결과가 없어요. 시·군·구 이름이나 약국 이름을 바꿔 보세요.";
  else status.textContent = `총 ${state.total.toLocaleString()}곳 중 ${state.results.length}곳을 불러왔어요${list.length !== state.results.length ? ` (필터 적용 ${list.length}곳)` : ""}.`;

  $("#btnMore").hidden = state.results.length >= state.total;
  updateSign();
}

function renderBookmarks() {
  const box = $("#bookmarkList");
  if (!state.user) {
    box.innerHTML = `<div class="empty"><p>북마크는 로그인 후 사용할 수 있어요.</p><button class="btn primary" data-act="login">로그인 / 회원가입</button></div>`;
    return;
  }
  if (!state.bookmarks.length) {
    box.innerHTML = `<div class="empty"><p>아직 북마크한 약국이 없어요.</p><button class="btn primary" data-act="goSearch">약국 찾으러 가기</button></div>`;
    return;
  }
  box.innerHTML = state.bookmarks.map((b) => cardHTML(b, { bookmarked: true, memoMode: true, memo: b.memo })).join("");
}

// ---------- 카드 버튼 이벤트 (위임) ----------
document.addEventListener("click", async (e) => {
  const btn = e.target.closest("[data-act]");
  if (!btn) return;
  const act = btn.dataset.act;
  if (act === "login") return openAuth("login");
  if (act === "goSearch") return showTab("search");

  const card = btn.closest(".card");
  const id = card?.dataset.id;
  if (!id) return;

  if (!state.user) { toast("북마크는 로그인 후 사용할 수 있어요."); return openAuth("login"); }

  try {
    if (act === "bookmark") {
      if (bookmarkIds().has(id)) return await removeBookmark(state.user.uid, id), toast("북마크를 해제했어요.");
      const p = state.results.find((x) => x.hpid === id);
      await addBookmark(state.user.uid, p);
      toast("북마크에 추가했어요. '내 북마크'에서 메모를 남겨 보세요.");
    } else if (act === "unbookmark") {
      await removeBookmark(state.user.uid, id);
      toast("북마크를 해제했어요.");
    } else if (act === "memo") {
      const memo = card.querySelector(".memo input").value.trim();
      await saveMemo(state.user.uid, id, memo);
      toast("메모를 저장했어요.");
    }
  } catch (err) {
    console.error(err);
    toast("저장에 실패했어요. 잠시 후 다시 시도해 주세요.");
  }
});

// ---------- 인증 UI ----------
let authMode = "login";
const dlg = $("#authDialog");

function openAuth(mode = "login") {
  setMode(mode);
  $("#authForm").reset(); $("#authError").textContent = "";
  dlg.showModal();
}
function setMode(mode) {
  authMode = mode;
  document.querySelectorAll(".seg-btn").forEach((b) => b.classList.toggle("is-active", b.dataset.mode === mode));
  $("#nameField").hidden = mode !== "signup";
  $("#authSubmit").textContent = mode === "signup" ? "가입하기" : "로그인";
  $("#aPw").autocomplete = mode === "signup" ? "new-password" : "current-password";
  $("#authError").textContent = "";
}
document.querySelectorAll(".seg-btn").forEach((b) => b.addEventListener("click", () => setMode(b.dataset.mode)));
$("#authClose").addEventListener("click", () => dlg.close());
dlg.addEventListener("click", (e) => { if (e.target === dlg) dlg.close(); });

const AUTH_ERRORS = {
  "auth/email-already-in-use": "이미 가입된 이메일이에요. 로그인해 주세요.",
  "auth/invalid-email": "이메일 형식이 올바르지 않아요.",
  "auth/weak-password": "비밀번호는 6자 이상이어야 해요.",
  "auth/invalid-credential": "이메일 또는 비밀번호가 맞지 않아요.",
  "auth/user-not-found": "가입되지 않은 이메일이에요.",
  "auth/wrong-password": "비밀번호가 맞지 않아요.",
  "auth/too-many-requests": "시도가 너무 많아요. 잠시 후 다시 해 주세요.",
  "auth/network-request-failed": "네트워크 연결을 확인해 주세요.",
  "auth/operation-not-allowed": "Firebase 콘솔에서 '이메일/비밀번호' 로그인을 먼저 사용 설정해 주세요.",
};

$("#authForm").addEventListener("submit", async (e) => {
  e.preventDefault();
  const email = $("#aEmail").value.trim(), pw = $("#aPw").value, name = $("#aName").value.trim();
  const err = $("#authError");
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return (err.textContent = "이메일 형식의 아이디를 입력해 주세요.");
  if (pw.length < 6) return (err.textContent = "비밀번호는 6자 이상이어야 해요.");
  if (authMode === "signup" && !name) return (err.textContent = "이름을 입력해 주세요.");

  const submit = $("#authSubmit"); submit.disabled = true;
  try {
    if (authMode === "signup") {
      const u = await signUp(email, pw, name);
      state.user = u; renderAuthArea();
      toast(`${u.name}님, 가입을 환영해요!`);
    } else {
      await logIn(email, pw);
      toast("로그인했어요.");
    }
    dlg.close();
  } catch (ex) {
    console.error(ex);
    err.textContent = AUTH_ERRORS[ex.code] || "문제가 생겼어요. 잠시 후 다시 시도해 주세요.";
  } finally { submit.disabled = false; }
});

function renderAuthArea() {
  const a = $("#authArea");
  if (state.user) {
    a.innerHTML = `<span class="hello"><b>${esc(state.user.name || state.user.email)}</b>님</span><button class="btn small ghost" id="btnLogout">로그아웃</button>`;
    $("#btnLogout").addEventListener("click", async () => { await logOut(); toast("로그아웃했어요."); });
  } else {
    a.innerHTML = `<button class="btn small primary" id="btnLogin">로그인</button>`;
    $("#btnLogin").addEventListener("click", () => openAuth("login"));
  }
}

function renderBmCount() {
  const c = $("#bmCount");
  c.hidden = !state.bookmarks.length;
  c.textContent = state.bookmarks.length;
}

watchAuth((user) => {
  state.user = user;
  state.unwatch?.(); state.unwatch = null;
  renderAuthArea();
  if (user) {
    state.unwatch = watchBookmarks(user.uid, (list) => {
      state.bookmarks = list;
      renderBmCount(); renderResults();
      if (!$("#view-bookmarks").hidden) renderBookmarks();
    });
  } else {
    state.bookmarks = [];
    renderBmCount(); renderResults();
    if (!$("#view-bookmarks").hidden) renderBookmarks();
  }
});

// 첫 화면: 기본 조건(서울 + 오늘 요일)으로 자동 검색
$("#searchForm").requestSubmit();
