# CLAUDE.md

이 파일은 이 저장소에서 작업할 때 Claude Code(claude.ai/code)에 제공되는 안내 문서입니다.

## 프로젝트 개요

Roastroom은 국내 커피 로스터리의 생산 계획을 위한 **단일 파일 오프라인 HTML 앱**입니다. 마크업·CSS·JavaScript 전체가 파일 하나에 담겨 있습니다: `Roastroom · 생산 계획.html`.

빌드 단계, 패키지 매니저, 테스트 프레임워크, 외부 의존성이 없습니다. 브라우저에서 파일을 직접 열면 실행됩니다.

## 아키텍처

단일 HTML 문서 안의 단일 페이지 앱 구조입니다:

- **상태(State)**: 두 개의 전역 변수 — `rows`(주문 목록, `[원두명, 그램수, 주문자명, 이메일?]` 배열 — 이메일은 있을 때만 4번째 요소)와 `settings`(원두별 개별 설정, 원두명을 키로 하는 객체). `defaults`는 용량·감량률 기본값을 보관합니다.
- **영속성**: `roastroom.settings.v1` 키로 `localStorage`에 `{ defaults, beans }` 형태 저장. 설정은 새로고침 후에도 유지되지만 주문은 초기화됩니다.
- **렌더링**: `render()`가 `aggregate()`를 호출해 생산 통계를 계산한 뒤 DOM을 직접 갱신합니다(가상 DOM 없음). 상태 변경 시마다 두 함수가 호출됩니다.
- **계산** (`aggregate()`): 원두명별로 주문을 집계하고, 필요 생두량(`주문 중량 ÷ (1 − 감량률)`)과 최소 배치 수(`⌈ 생두량 ÷ 배치 용량 ⌉`)를 산출합니다.
- **고객별 합계** (`renderCustomers()`): `render()` 끝에서 호출. 정규화한 이메일 기준으로 묶고(이름 아님), 이메일 없는 행은 제외합니다.
- **세 개의 뷰**: `#plan-view`, `#orders-view`, `#settings-view` — 내비게이션 버튼의 `hidden` 속성으로 전환합니다.
- **CSV 가져오기**: 커스텀 `parseCSV()`·`validateCSV()`가 UTF-8 BOM, RFC 4180 인용 부호, 단위 파싱(`g`/`kg`), 인젝션 방지를 처리합니다. 선택 열 `이메일`/`주문자 이메일`/`email`은 `normalizeEmail()`이 trim·소문자화·형식 검증합니다. 2MB·10,000행 제한.
- **CSV 내보내기**: `download()`가 Blob URL을 생성하고 `<a>` 클릭을 트리거한 뒤 URL을 해제합니다.

## 관련 문서

- `requirements_def.txt`: 1차 요구사항. `samples/`: Shopify 주문 CSV 예시.
- `ARCHITECTURE.md`: Svelte + Lambda + Aurora DSQL 전환 설계 초안(미구현). 요구사항과 다르게 정한 부분(주문 키)의 이유가 적혀 있음.
- `db/001-schema.sql`: DSQL 스키마 초안(외래 키·뷰 없음, 중량은 정수 g).

## 핵심 불변 조건

- CSV 출력 시 수식 인젝션 방지를 위해 `=`, `+`, `@`, `-`, 탭, CR으로 시작하는 셀 앞에 `'`를 붙입니다.
- HTML 출력에는 XSS 방지를 위해 `esc()`를 사용합니다.
- 배치 수 계산에 `Math.ceil(green / capacity - 1e-10)`을 사용해 부동소수점 오차로 인한 과대 계산을 방지합니다.
- 파일은 URL에서 저장된 형식(`<!-- saved from url=... -->`)이므로 `meta http-equiv` charset 선언을 유지해야 합니다.
