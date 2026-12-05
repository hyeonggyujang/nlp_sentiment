> 이전 설계 보관본. 2026-11-07 LAN 전용·무로그인·Pi 호스팅 결정으로 대체됨. 현재 요구사항으로 사용하지 않는다.

# V0.1 도메인/API 초안

상태: 2026-11-07 제안. 공유 범위·통화·원장 모델 합의 후 migration으로 구체화한다.

사용자 확정: V0.1 통화는 USD만 사용한다. 금액은 cents 정수이며 다른 통화 입력은 거절한다. 아래 currency 필드는 향후 확장을 위한 명시적 데이터 속성이다.

## 소유권과 인가

`User → WorkspaceMembership → Workspace → Account / Category / Transaction / Transfer`.
개인 workspace에는 소유자 한 명만 접근한다. household는 명시적으로 승인된 멤버만 접근한다. V0.1 역할 제안은 `OWNER`와 `MEMBER`이며 둘 다 재무 기록을 편집하되 멤버 관리는 OWNER만 한다. 공유 UI를 미루더라도 타 workspace 참조 차단은 처음부터 검증한다.

모든 요청에서 서버 세션의 userId를 사용하고, 활성 membership을 확인한 후 엔티티를 `(workspaceId, id)`로 조회한다. 비멤버/타 workspace 엔티티는 존재 여부가 노출되지 않도록 404를 반환하는 안을 사용한다. 로그인 없음은 401, 멤버의 역할 부족은 403이다. 역할·개인 공간 소유권은 클라이언트 입력으로 설정할 수 없다.

## 데이터 초안

| 엔티티 | 주요 필드/제약 |
|---|---|
| User | id, authSubject (unique); 인증 공급자 식별자에 연결 |
| Workspace | id, type PERSONAL/HOUSEHOLD, ownerUserId, reportingTimeZone; 개인 공간 사용자당 하나 |
| Membership | workspaceId, userId, role, status; (workspaceId, userId) unique |
| Account | id, workspaceId, name, type CASH/BANK/CREDIT_CARD, currency, openingBalanceMinor, openingDate, archivedAt |
| Category | id, workspaceId, name, kind INCOME/EXPENSE |
| Transaction | id, workspaceId, accountId, kind INCOME/EXPENSE/REFUND, amountMinor > 0, currency, occurredOn (DATE), status PENDING/POSTED, categoryId, originalTransactionId?, createdBy |
| Transfer | id, workspaceId, fromAccountId, toAccountId, amountMinor > 0, currency, occurredOn, status, createdBy |
| MutationKey | workspaceId, actorUserId, operation, key, requestHash, resultId; scoped unique key |

Account와 Category는 `(workspaceId, id)` unique를 두고 거래/이체는 복합 FK로 참조한다. 서비스에서도 통화 일치·역할·계좌 상태를 검증한다. 금융 기록은 계좌 삭제 시 cascade 삭제하지 않는다. 첫 단계는 계좌 보관 처리만 허용한다.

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

기본 경로 `/api/workspaces/:workspaceId`. 모든 하위 API는 활성 membership 검증을 공통으로 수행한다.

| Method / path | 동작 | 추가 검증 |
|---|---|---|
| GET /api/workspaces | 자신에게 허용된 공간만 조회 | 서버 세션 사용자로 한정 |
| GET /accounts | 계좌 목록 | workspace 범위 |
| POST /accounts | 계좌 생성 | 통화, 시작 날짜/잔액, 허용 유형 |
| GET /categories | 카테고리 목록 | workspace 범위 |
| POST /categories | 카테고리 생성 | 이름/종류 검증 |
| GET /transactions?month=YYYY-MM&cursor=… | 거래 목록 | 날짜/페이지 크기 검증, 안정적인 cursor |
| POST /transactions | 수입/지출/환불 | 계좌·카테고리 소속/통화/종류, idempotency key |
| POST /transfers | 이체 또는 카드 납부 | 두 계좌 소속·통화·상태, idempotency key |
| GET /summary?month=YYYY-MM | 통화별 수입/지출/잔액 | POSTED만, 이체/시작 잔액 소비 제외 |

공유 초대 API, 거래 수정/취소 API는 정책 확정 후 추가한다. 기존 금융 기록을 조용히 덮어쓰는 수정은 피하고 감사 이력을 함께 설계한다. 브라우저 UI는 Overview / Activity / Accounts부터 시작하는 제안이며 workspace 전환은 합의된 범위에 맞춘다.

## 핵심 검증 사례

1. A의 로그인으로 B의 개인 workspace/계좌/거래 읽기·쓰기 모두 실패.
2. A가 자신의 workspace에 B의 accountId/categoryId를 넣어도 실패.
3. 카드 구매 80, 카드 납부 80 → 소비 80; 은행/카드 잔액 각각 일치.
4. 동일 이체 요청의 병렬 재시도 → 이체 1건, 양쪽 계좌에 1회만 반영.
5. 이체 저장 실패 → 일부 계좌만 변하는 상태 없음.
6. 초기 잔액·pending·다른 통화가 월 지출에 섞이지 않음.
7. 월말/윤일, 부분 환불, 안전 정수 범위를 넘는 금액을 정확하게 처리.
8. 공유 활성화 시 두 멤버는 공동 기록을 볼 수 있고 서로의 개인 기록은 볼 수 없음.
