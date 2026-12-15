// 공공데이터포털 약국 API 호출 + XML 파싱 + 영업 상태 계산
import { CONFIG } from "./config.js";

export const DAY_LABELS = { 1: "월요일", 2: "화요일", 3: "수요일", 4: "목요일", 5: "금요일", 6: "토요일", 7: "일요일", 8: "공휴일" };

const tag = (el, name) => el.getElementsByTagName(name)[0]?.textContent?.trim() ?? "";

function normalizeKey(key) {
  // Encoding 키(%2B 등)가 들어와도 이중 인코딩되지 않도록 한 번 디코딩
  try { return key.includes("%") ? decodeURIComponent(key) : key; } catch { return key; }
}

function parseItem(el) {
  const hours = {};
  for (let d = 1; d <= 8; d++) {
    const open = tag(el, `dutyTime${d}s`);
    const close = tag(el, `dutyTime${d}c`);
    hours[d] = open && close ? { open, close } : null;
  }
  return {
    hpid: tag(el, "hpid") || `${tag(el, "dutyName")}-${tag(el, "dutyAddr")}`,
    name: tag(el, "dutyName"),
    addr: tag(el, "dutyAddr"),
    tel: tag(el, "dutyTel1"),
    etc: tag(el, "dutyEtc"),
    lat: parseFloat(tag(el, "wgs84Lat")) || null,
    lon: parseFloat(tag(el, "wgs84Lon")) || null,
    hours,
  };
}

/** 약국 목록 조회 */
export async function fetchPharmacies({ sido, sigungu, name, day, page = 1 }) {
  const { BASE_URL, LIST_ENDPOINT, SERVICE_KEY, NUM_OF_ROWS } = CONFIG.PUBLIC_DATA;
  if (!SERVICE_KEY || SERVICE_KEY.startsWith("여기에")) {
    throw new Error("js/config.js 에 공공데이터포털 인증키를 먼저 입력해 주세요.");
  }

  const params = new URLSearchParams({
    serviceKey: normalizeKey(SERVICE_KEY),
    pageNo: String(page),
    numOfRows: String(NUM_OF_ROWS),
  });
  if (sido) params.set("Q0", sido);        // 시도
  if (sigungu) params.set("Q1", sigungu);  // 시군구
  if (day) params.set("QT", String(day));  // 요일 (1~7 월~일, 8 공휴일)
  if (name) params.set("QN", name);        // 기관명

  const res = await fetch(`${BASE_URL}${LIST_ENDPOINT}?${params.toString()}`);
  if (!res.ok) throw new Error(`서버 응답 오류 (HTTP ${res.status})`);

  const xml = new DOMParser().parseFromString(await res.text(), "application/xml");
  if (xml.getElementsByTagName("parsererror").length) throw new Error("응답을 해석하지 못했어요. (XML 파싱 오류)");

  // 인증키 오류 등 게이트웨이 에러 응답
  const authMsg = xml.getElementsByTagName("returnAuthMsg")[0]?.textContent;
  if (authMsg) throw new Error(`인증 오류: ${authMsg} (인증키 반영에는 활용신청 후 최대 1~2시간이 걸릴 수 있어요)`);

  const code = xml.getElementsByTagName("resultCode")[0]?.textContent;
  if (code && code !== "00") {
    throw new Error(`API 오류: ${xml.getElementsByTagName("resultMsg")[0]?.textContent ?? code}`);
  }

  const total = parseInt(xml.getElementsByTagName("totalCount")[0]?.textContent ?? "0", 10);
  const items = Array.from(xml.getElementsByTagName("item")).map(parseItem);
  return { items, total };
}

// ---------- 영업 시간 계산 ----------
export const fmtTime = (t) => (t && t.length >= 4 ? `${t.slice(0, 2)}:${t.slice(2, 4)}` : "");
const toMin = (t) => parseInt(t.slice(0, 2), 10) * 60 + parseInt(t.slice(2, 4), 10);

export function todayKey(now = new Date()) {
  return now.getDay() === 0 ? 7 : now.getDay(); // JS: 일=0 → API: 일=7
}

export function hoursText(h) {
  return h ? `${fmtTime(h.open)} ~ ${fmtTime(h.close)}` : "휴무 / 정보 없음";
}

/** 지금 영업 중인지 + 야간(20시 이후) 영업 여부 */
export function getStatus(hours, now = new Date()) {
  const h = hours[todayKey(now)];
  if (!h) return { state: "off", label: "오늘 휴무·정보 없음", late: false };
  const open = toMin(h.open);
  let close = toMin(h.close);
  if (close <= open) close += 1440; // 자정을 넘기는 경우
  const cur = now.getHours() * 60 + now.getMinutes();
  const isOpen = cur >= open && cur < close;
  const late = close >= 20 * 60;
  if (isOpen) return { state: "open", label: `영업 중 · ${fmtTime(h.close)}까지`, late };
  if (cur < open) return { state: "soon", label: `${fmtTime(h.open)}에 열어요`, late };
  return { state: "closed", label: "영업 종료", late };
}

/** 두 좌표 사이 거리(km) */
export function distanceKm(lat1, lon1, lat2, lon2) {
  const R = 6371, rad = (x) => (x * Math.PI) / 180;
  const a = Math.sin(rad(lat2 - lat1) / 2) ** 2 +
    Math.cos(rad(lat1)) * Math.cos(rad(lat2)) * Math.sin(rad(lon2 - lon1) / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(a));
}
