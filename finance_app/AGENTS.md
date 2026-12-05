# Finance app 작업 지침

## 기준 문서
- `Personal_Finance_Project_Starter_Web/PROJECT_INSTRUCTIONS.md`
- `Personal_Finance_Project_Starter_Web/PROJECT_CONTEXT.md`
- `Personal_Finance_Project_Starter_Web/ARCHITECTURE_AND_DATA_MODEL.md`
- `Personal_Finance_Project_Starter_Web/ROADMAP_AND_DECISIONS.md`
- `docs/V0_1_SETUP.md`: 현재 개발 준비 상태와 실행 순서
- `docs/V0_1_DOMAIN_API_DRAFT.md`: 합의 전 도메인/API 제안

한국어로 소통하고 코드/API 이름은 영어로 쓴다. 확정된 요구와 제안을 구분한다. 웹앱 우선이며 기존 Simpler Budget App과 별개다. Finance Core부터 구현하고 OCR·은행 연동·AI는 후속 범위로 둔다.

구현 일정과 진행 기준: `docs/IMPLEMENTATION_PLAN.md`의 16개 세션을 따른다.

## 구현 원칙
- React/TypeScript + Node.js + PostgreSQL 방향의 모듈형 모놀리스. 구체적 패키지는 공식 문서를 확인한 뒤 선택하고 lockfile로 고정한다.
- 2026-11-08 원장 합의: 일반 Transaction + 별도 Transfer(카드 납부 포함) 모델로 진행한다. 사용자 답변을 결정 기록에 반영하고 관련 문서를 함께 갱신한다.
- 2026-11-08 확정: 가족별 PIN으로 구성원을 확인한다. 집 LAN 전용, Raspberry Pi 3, USD, 가구 공유 공간은 유지한다. 서버 세션/권한은 별도 구현하며 무로그인 설계는 대체되었다.
- 서버에서 엔티티 참조 무결성을 검사한다. LAN 차단은 실제 네트워크에서 검증하고 Origin/Host 검증으로 교차 출처 쓰기를 차단한다.
- 금액은 정수 minor unit 또는 정확한 decimal로 저장한다. API에서는 큰 정수를 문자열로 전달한다.
- 카드 납부와 이체는 소비 집계에서 제외한다. 이체 양쪽 기록은 하나의 DB 트랜잭션으로 저장한다.
- 금융 무결성·입력 검증에는 의미 있는 단위 및 DB 통합 테스트를 포함한다.
- 비밀·실제 금융정보를 코드, 로그, fixture에 넣지 않는다. 예제에는 합성 데이터만 쓴다.

## 저장소 경계
현재 `finance_app`은 독립 Git 저장소가 아니며 상위 저장소에 포함되어 있다. Git 초기화·커밋·브랜치 작업 전 저장소 경계를 확인한다. 상위/형제 프로젝트의 파일이나 변경을 포함하지 않는다.
