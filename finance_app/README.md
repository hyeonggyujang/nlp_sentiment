# 우리 집 가계부

집 LAN에서 Raspberry Pi 3로 운영할 가족 가계부. USD, 가족별 PIN, 수동 계좌/거래 입력부터 구현한다.

현재 **16개 세션 중 1번째: 개발 기반**까지 구현했다. 화면은 합성 데이터이며 DB·PIN·금융 저장 API는 아직 없다. 상세 계획은 [구현 계획](docs/IMPLEMENTATION_PLAN.md), 이번 결과는 [세션 1](docs/SESSION_01.md)을 참조한다.

## 실행

Node **24.x**와 npm을 사용한다. `.nvmrc`가 있으며 시스템의 기존 Node 20.10/23은 권장 실행 환경이 아니다.

```sh
nvm install
nvm use
npm ci
npm run dev
```

개발 UI: http://127.0.0.1:5173 · API: http://127.0.0.1:3001/api/health

```sh
npm run check
npm run build
npm start
```

빌드 후 http://127.0.0.1:3001 에서 UI/API를 함께 제공한다. 개발 서버와 운영 미리보기는 같은 API 포트를 사용하므로 동시에 실행하지 않는다. `npm run check`는 타입 검사·테스트·빌드를 수행한다. 독립 lint 설정은 아직 추가하지 않았다.

이번 작업에서만 쓴 임시 Node 런타임이 남아 있다면 아래와 같이 실행할 수도 있다. 이는 영구 설치 경로가 아니며 새 환경에서는 Node 24를 정상 설치한다.

```sh
env PATH=/private/tmp/finance-app-runtime/node_modules/.bin:/usr/local/bin:/usr/bin:/bin npm run dev
```

## 현재 동작

- 우리 집/거래 화면, 합성 거래 검색과 결과 없음 상태
- 거래 제목 클릭/키보드로 개별 상세 펼침·접힘, 빈 영수증 영역
- `/api/health`: 서버 상태와 DB 미구성 구분
- 정확한 USD 문자열↔bigint cents 변환
- 나머지 화면은 준비 중 표시. 전체 기존 목업은 `prototype/index.html`

`src/client`: React UI · `src/server`: Express API/정적 UI · `src/shared`: 계약/금액 · `tests`: 기반 검증.

## 운영 범위

서버는 현재 localhost에만 바인딩한다. 집 LAN에서의 접근·차단, HTTPS, PIN/권한, DB·백업은 후속 세션에서 구현/실장비 검증한다. 개발 화면에 실제 금융정보를 입력하지 않는다. 은행 동기화·영수증 업로드/OCR/자동 분류는 후속 버전이다. `.env.example`의 DB 문자열은 준비용이며 현재 DB 연결에 사용하지 않는다.
