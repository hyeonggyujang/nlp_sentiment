> **2026-11-08 구현 기준:** 가족별 PIN(D-025), Transaction + 별도 Transfer 원장(D-026) 확정. React/TypeScript + Vite + Express, Node 24, PostgreSQL 방향(D-027). 아래 무로그인·원장 합의 전·Next.js/Prisma 제안은 이 결정과 충돌하는 부분에서 대체됨. [16세션 구현 계획](IMPLEMENTATION_PLAN.md)을 현재 실행 기준으로 사용한다.

> **2026-11-07 변경:** 가족별 PIN 및 소유자별 계좌 연결/해제 권한 요구가 추가되어 아래 무로그인 전제는 대체되었다. 이 준비안/API 초안은 인증·권한 재설계 전 구현 기준으로 확정하지 않는다. [최신 UX 요구사항](UX_REQUIREMENTS.md)을 참조한다.

# V0.1 도메인/API 초안

상태: 2026-11-07 제안. 원장 모델 합의 후 migration으로 구체화한다.

사용자 확정: V0.1 통화는 USD만 사용한다. 금액은 cents 정수이며 다른 통화 입력은 거절한다. 아래 currency 필드는 향후 확장을 위한 명시적 데이터 속성이다.

## 단일 가구 공간

로그인 없이 집 LAN에서만 사용한다. Raspberry Pi 3에 앱/DB를 호스팅하며 OS 설치가 필요하다. V0.1은 User/WorkspaceMembership/역할을 구현하지 않는다. 하나의 가구 공간을 서버에서 고정하고 접속자 모두 같은 기록을 읽고 수정한다. workspaceId를 유지한다면 서버가 고정값을 지정하며 클라이언트 선택은 받지 않는다. 사용자별 신원·개인정보 격리를 제공하지 않는다.

외부 접근 차단은 네트워크 계층에서 검증한다. 서버는 입력과 예상 Host/Origin, 교차 출처 쓰기 요청을 검증한다. 에러는 입력 오류 400/422, 엔티티 없음 404, 충돌 409로 구분한다.

## 데이터 초안

| 엔티티 | 주요 필드/제약 |
|---|---|
| Workspace | 선택적 단일 가구 행, id와 reportingTimeZone; 서버에서 고정 |
| Account | id, workspaceId, name, type CASH/BANK/CREDIT_CARD, currency, openingBalanceMinor, openingDate, archivedAt |
| Category | id, workspaceId, name, kind INCOME/EXPENSE |
| Transaction | id, workspaceId, accountId, kind INCOME/EXPENSE/REFUND, amountMinor > 0, currency, occurredOn (DATE), status PENDING/POSTED, categoryId, originalTransactionId? |
| Transfer | id, workspaceId, fromAccountId, toAccountId, amountMinor > 0, currency, occurredOn, status |
| MutationKey | workspaceId, operation, key, requestHash, resultId; scoped unique key |

Account와 Category는 `(workspaceId, id)` unique를 두고 거래/이체는 복합 FK로 참조한다. 서비스에서도 통화 일치·계좌 상태를 검증한다. 금융 기록은 계좌 삭제 시 cascade 삭제하지 않는다. 첫 단계는 계좌 보관 처리만 허용한다.

`amountMinor`는 DB BIGINT, TypeScript bigint, JSON 문자열로 취급한다. 금액 파서는 문자열에서 정수로 변환하고 통화별 소수 자리수를 초과하면 거절한다. Float 계산이나 JSON number를 통한 금액 왕복을 사용하지 않는다.

## 잔액·집계 규칙 제안

- 계좌 잔액은 시작 잔액 + POSTED 거래 변동 + 입금 이체 - 출금 이체. 초기 잔액은 수입으로 집계하지 않는다.
- 자산 계좌는 양수가 보유액, 신용카드는 음수가 미상환 부채다. 카드 지출은 잔액을 감소시키고 은행→카드 납부는 카드 잔액을 증가시킨다.
- 지출은 잔액 감소, 수입/환불은 증가. 월 지출은 지출 - 환불로 표현하며 수입과 환불을 구분한다. 환불은 발생 월에 반영하고 원거래 링크는 동일 workspace·계좌·통화만 허용한다.
- 이체는 같은 workspace·같은 통화의 서로 다른 두 계좌 사이에서만 허용한다. 개인↔공유 이동, 외환 이체, 분할 거래는 V0.1 제외 제안이다.
- 이체 한 행이 두 계좌 효과를 나타낸다. 별도의 일반 지출/수입 거래를 함께 생성하지 않는다. 카드 납부도 Transfer로 처리한다.
- 목록·대시보드는 통화별 집계만 반환한다. PENDING은 목록에 표시하되 확정 잔액/집계에서 제외한다.
- 수동 입력 날짜는 workspace의 달력 날짜 `YYYY-MM-DD`다. 월 범위는 월 시작 이상, 다음 달 시작 미만. 생성/수정 시각은 별도 UTC timestamp다.
- 거래 작성은 idempotency key와 요청 hash를 같은 DB 트랜잭션에 기록한다. 같은 키/본문은 기존 결과 반환, 같은 키/다른 본문은 409. 병렬 요청도 unique 제약으로 중복을 차단한다.

## API 초안

2026-11-08 확장 요구(D-024): 거래 상세 조회/표시 경계와 Transaction → Receipt → ReceiptItem 관계를 준비한다. 원장 모델과 독립적으로 원본 파일·구조화 상세·OCR 원문/정정 이력을 보존한다. 업로드/OCR/분류는 후속 범위다. 필드/API 제안은 [영수증 확장 설계](TRANSACTION_RECEIPTS_DESIGN.md)를 참조한다.

기본 경로 `/api`. 단일 가구 공간을 서버에서 고정한다. 모든 쓰기 API에 입력·Host/Origin 검증을 적용한다.

| Method / path | 동작 | 추가 검증 |
|---|---|---|
| GET /accounts | 계좌 목록 | 서버의 고정 가구 범위 |
| POST /accounts | 계좌 생성 | 통화, 시작 날짜/잔액, 허용 유형 |
| GET /categories | 카테고리 목록 | 서버의 고정 가구 범위 |
| POST /categories | 카테고리 생성 | 이름/종류 검증 |
| GET /transactions?month=YYYY-MM&cursor=… | 거래 목록 | 날짜/페이지 크기 검증, 안정적인 cursor |
| POST /transactions | 수입/지출/환불 | 계좌·카테고리 소속/통화/종류, idempotency key |
| POST /transfers | 이체 또는 카드 납부 | 두 계좌 소속·통화·상태, idempotency key |
| GET /summary?month=YYYY-MM | 통화별 수입/지출/잔액 | POSTED만, 이체/시작 잔액 소비 제외 |

거래 수정/취소 API는 감사 이력을 함께 설계해 추가한다. Overview / Activity / Accounts부터 시작하며 로그인·workspace 전환 UI는 제외한다.

## 핵심 검증 사례

1. 허용된 집 LAN에서 두 기기가 동일 기록을 읽고 수정한다.
2. 비허용 네트워크에서 웹 접속 실패, 호스트 외부에서 DB 접속 실패.
3. 카드 구매 80 + 납부 80 → 소비 80, 두 계좌 잔액 일치.
4. 동일 이체의 병렬 재시도 → 기록 1건, 양쪽 효과 1회.
5. 저장 실패 시 일부 계좌만 변하는 상태 없음.
6. 시작 잔액·pending은 월 지출에서 제외, USD 이외 입력 거절.
7. 월말/윤일·부분 환불·큰 정수 금액을 정확하게 처리.
8. 잘못된 Host/Origin과 교차 출처 쓰기 요청 거절.
9. Pi 재부팅 및 백업 복원 후 금융 기록 일치.
