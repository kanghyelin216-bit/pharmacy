// ============================================================
//  ★ 설정은 이 파일 하나에만 넣으면 됩니다 ★
//  (공공데이터포털 인증키 + Firebase 설정 + API 주소를 모아둔 파일)
// ============================================================

export const CONFIG = {
  // ------------------------------------------------------------
  // 1) 공공데이터포털 - 국립중앙의료원_전국 약국 정보 조회 서비스
  // ------------------------------------------------------------
  PUBLIC_DATA: {
    // 공공데이터포털 > 마이페이지 > 활용신청 현황 > '일반 인증키(Decoding)' 를 붙여넣으세요.
    // (Encoding 키를 넣어도 코드에서 자동으로 처리합니다)
    SERVICE_KEY: "ec3f7ef297eb3f592b66a248f3cdfc87a34e5e89a4950965a1d1c484fd6d6423",

    // HTTPS 필수 (GitHub Pages는 https → http 호출 시 Mixed Content 오류 발생)
    BASE_URL: "https://apis.data.go.kr/B552657/ErmctInsttInfoInqireService",
    LIST_ENDPOINT: "/getParmacyListInfoInqire", // 약국 목록 정보 조회
    NUM_OF_ROWS: 20, // 한 번에 가져올 약국 수
  },

  // ------------------------------------------------------------
  // 2) Firebase 설정
  //    Firebase 콘솔 > 프로젝트 설정 > 내 앱(웹) > SDK 설정 및 구성 에서 복사
  // ------------------------------------------------------------
  FIREBASE: {
    apiKey: "AIzaSyAqyEkESAxy_v2EP78N1__uIAkImWMS8eE",
    authDomain: "myproject-83411.firebaseapp.com",
    databaseURL: "https://myproject-83411-default-rtdb.asia-southeast1.firebasedatabase.app",
    projectId: "myproject-83411",
    storageBucket: "myproject-83411.firebasestorage.app",
    messagingSenderId: "87585253690",
    appId: "1:87585253690:web:dab4a3561a2e3cdfccc803"

  },

  // ------------------------------------------------------------
  // 3) 화면 옵션
  // ------------------------------------------------------------
  SIDO_LIST: [
    "서울특별시", "부산광역시", "대구광역시", "인천광역시", "광주광역시",
    "대전광역시", "울산광역시", "세종특별자치시", "경기도", "강원특별자치도",
    "충청북도", "충청남도", "전북특별자치도", "전라남도", "경상북도",
    "경상남도", "제주특별자치도",
  ],
  DEFAULT_SIDO: "서울특별시",
};
