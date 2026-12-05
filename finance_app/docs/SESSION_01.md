# 세션 1 — 실행 기반

시작일: 2026-11-08. 완료일: 2026-11-21.

2026-11-21: 공식 nvm과 `.nvmrc`로 Node 24를 선택하도록 구성했다. `npm run check`를 통과했고, 사용자가 실습 확인을 마쳐 세션 2로 진행하기로 했다.

2026-11-09 진행 구분: 위 완료는 에이전트가 기반 코드를 작성·검증했다는 의미다. 사용자는 직접 구현하는 방식을 원하며 현재 세션 1의 구조·실행 흐름을 학습 중이다. 개발 프록시/CORS 개념과 client/server/shared 및 app.ts/index.ts 분리 이유를 설명했다. 다음은 app.ts와 index.ts의 요청 처리/시작 흐름을 읽고 사용자가 직접 실행·작은 변경을 확인하는 단계다.

## 결과

16세션 구현 계획을 작성했다. 가족별 PIN과 일반 Transaction + 별도 Transfer 원장 합의를 결정 기록에 반영했다. 기존 무로그인/원장 합의 전 지침은 최신 결정으로 대체 표시했다.

React/TypeScript + Vite 화면과 Express API를 만들었다. 운영 빌드에서는 정적 UI와 API를 하나의 localhost Node 서버에서 제공한다. 앱 화면은 합성 데이터임을 명시하고 미구현 화면은 준비 중으로 표시한다. 거래 제목 펼침/접힘·검색·영수증 없음 상태와 서버 연결 상태를 제공한다. PIN이나 영구 저장을 시연용으로 흉내 내지 않는다.

Node 24 런타임은 시스템 설정을 바꾸지 않고 `/private/tmp/finance-app-runtime`에 임시 설치했다. package-lock.json에 실제 의존성을 고정했다. 새 환경에서는 `.nvmrc`에 맞춰 Node 24 설치 후 npm ci를 사용한다.

## 검증

- `npm run check` 통과: TypeScript 검사, 테스트 3개, Vite 및 서버 TypeScript 빌드.
- 금액: 안전 정수 범위를 넘는 값·음수 cents·과도한 소수 자릿수/과학적 표기 입력 검증.
- HTTP: health 응답과 없는 API의 404 검증. DB 미구성을 정상 DB로 표시하지 않음.
- 빌드 후 `npm start` 실행, 실제 인앱 브라우저에서 React 렌더링과 API 연결 확인.
- 브라우저에서 거래 제목 클릭으로 상세 펼침, Enter로 접기, 검색 결과 없음, 검색 초기화 후 재펼침 확인.
- 화면 캡처: `mockups/session-01-app.png`. 모바일 기기/지정 뷰포트, Pi, DB/복구, PIN/권한은 미검증.
- 설치 시 npm audit 출력상 알려진 취약점 0건. 보안 완성 판정은 아니다.

## 다음 세션

세션 2는 Docker 개발 환경 + PostgreSQL 개발/테스트 DB와 migration 기반으로 변경했다(2026-11-09). 사용자가 Dockerfile·Compose를 직접 작성하고 app/db 통신·볼륨·healthcheck·DB 연결을 검증한다. 오늘 DB나 Docker daemon, Pi OS는 구성하지 않았다. 앞선 Docker 접근 확인은 샌드박스 소켓 접근 제한으로 실패했으므로 daemon 정상 여부를 판정하지 않았다.

세션 3 전에 PIN 길이·시도 제한·복구와 가족별 편집 권한을 구체화한다. 원장 모델은 이미 합의되었으므로 다시 선택하지 않는다.
