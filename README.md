# 💊 오늘약국 — 지금 문 연 우리 동네 약국 찾기

> 전국 약국을 **지역 · 요일 · 이름**으로 검색하고, **지금 영업 중인지** 바로 확인한 뒤, 자주 가는 약국은 **북마크 + 한줄 메모**로 저장하는 웹앱입니다.

## 🔗 배포 주소
- **GitHub Pages**: https://kanghyelin216-bit.github.io/pharmacy/
- **GitHub Repository**: https://github.com/kanghyelin216-bit/pharmacy/
## 📌 선택한 Open API
| 항목 | 내용 |
| --- | --- |
| 제공처 | 공공데이터포털 · 국립중앙의료원 |
| API명 | 전국 약국 정보 조회 서비스 (`getParmacyListInfoInqire`) |
| 활용 데이터 | 약국명, 주소, 전화번호, 좌표, 요일별(월~일·공휴일) 운영 시작/종료 시간 |
| 응답 형식 | XML (`DOMParser`로 파싱) |

## ✨ 주요 구현 기능
### 필수 기능
- **회원 인증 (Firebase Authentication)** — 이메일 형식 ID · 비밀번호 · 이름으로 회원가입, 로그인/로그아웃, 새로고침 후에도 로그인 상태 유지
  - 가입 시 이름은 Auth 프로필(`displayName`)과 Firestore(`users/{uid}`)에 함께 저장
- **Open API 데이터 조회** — 시·도 / 시·군·구 / 요일 / 약국 이름으로 조회, "더 보기" 페이지네이션

### 자율 선택 기능
- **⭐ 나만의 북마크** — 로그인 사용자별로 Firestore에 저장, 실시간 동기화
- **📝 항목별 한줄 메모** — 북마크한 약국마다 메모(최대 100자) 저장·수정

### 추가 기능 (사용성 개선)
- **지금 영업 중 / 영업 종료 / 곧 오픈** 상태를 현재 시각 기준으로 자동 계산
- 화면 상단 **약국 간판(약)** — 검색 결과에 영업 중인 약국이 있으면 불이 켜짐
- **20시 이후까지 운영** 야간 약국 필터, **내 위치에서 가까운 순** 정렬
- 요일별 운영 시간 표(오늘 요일 강조), 전화 걸기, 네이버 지도 바로가기
- 로딩 · 빈 결과 · 오류(인증키/네트워크) 안내 메시지, 모바일 반응형

## 🛠 기술 스택
- **Frontend**: HTML5, CSS3, Vanilla JavaScript (ES Modules)
- **Backend / Auth / DB**: Firebase Authentication, Cloud Firestore (Web SDK v10 modular)
- **Open API**: 공공데이터포털 (HTTPS 호출)
- **배포**: GitHub Pages (정적 호스팅)

## 🗂 프로젝트 구조
```
├── index.html
├── css/style.css
├── js/
│   ├── config.js     # ★ API 인증키 · Firebase 설정을 한 곳에 모아둔 파일
│   ├── api.js        # 약국 API 호출, XML 파싱, 영업 상태 계산
│   ├── firebase.js   # 회원가입/로그인, 북마크·메모 저장
│   └── app.js        # 화면 렌더링 및 이벤트 처리
└── README.md
```

## 🗃 Firestore 데이터 구조
```
users/{uid}                     { name, email, createdAt }
users/{uid}/bookmarks/{hpid}    { name, addr, tel, lat, lon, hours, memo, createdAt, updatedAt }
```

## 🚀 실행 방법
1. `js/config.js`에 공공데이터포털 인증키와 Firebase 설정값 입력
2. Firebase 콘솔에서 **Authentication → 이메일/비밀번호** 사용 설정, **Firestore** 생성
3. 로컬 실행: `python -m http.server 8000` 후 `http://localhost:8000` 접속 (ES Module은 `file://`에서 동작하지 않음)
4. GitHub에 push 후 **Settings → Pages → Branch: main / root** 로 배포

## ⚠️ 참고
- 약국 영업 시간은 실제와 다를 수 있으므로 방문 전 전화 확인을 권장합니다.
- 공공데이터 인증키는 클라이언트 코드에 포함되는 구조이므로 개인정보·유료 키를 사용하지 않았습니다.
