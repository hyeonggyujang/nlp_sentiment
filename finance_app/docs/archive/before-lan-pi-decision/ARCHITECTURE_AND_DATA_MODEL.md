> 이전 설계 보관본. 2026-11-07 LAN 전용·무로그인·Pi 호스팅 결정으로 대체됨. 현재 요구사항으로 사용하지 않는다.

# 아키텍처 및 데이터 모델 초안 — Web / Multi-user

**개정일:** 2026-11-07  
**상태:** 기술·도메인 설계 초안. 사용자/가구 공유 경계는 고려하되 실제 공유 규칙은 구현 전 확인한다.

## 1. 런타임 배치

```text
[Browser: iOS / Android / Windows / macOS]
  Responsive React + TypeScript UI
  Overview | Activity | Budget | Planning
  receipt photo/upload, charts, forms, optional installable PWA
               |
               | HTTPS + authenticated requests
               v
[Web + API: Next.js/Node.js modular monolith]
  Authentication / Authorization / Workspace Membership
  Finance Core: Accounts, Transactions, Transfers, Categories
  Budget / Planning / Receipts / PurchaseIntelligence (phased)
  Integrations: OCR, BankSync, PriceProviders, AI adapter
               |
               v
[PostgreSQL + protected file/object storage]
  users, workspaces, memberships, account/transaction ledger,
  budgets, receipt metadata, product/price history

[M2 Mac]                 [Optional scheduled worker / Pi]
  local dev, test,          price collection jobs;
  PyTorch fine-tuning       not a public banking credential store
  & model evaluation
```

**중요한 원칙:** 개인 금융정보는 서버 측 권한 검사를 거친다. PWA를 추가해도 로컬 브라우저 저장소가 금융 기록의 유일한 원본은 아니다. 은행/OCR/API 키를 브라우저에 배포하지 않는다.

## 2. 권장 초기 코드 구조

하나의 **모듈형 모놀리스**를 권장한다. Next.js 채택 여부는 라이브러리 검토 후 확정하지만 예시는 아래와 같다.

```text
personal-finance/
  src/
    app/                          # pages, layouts, route handlers
      (auth)/
      (finance)/
      api/
    features/
      dashboard/
      accounts/
      transactions/
      budgets/
      planning/
      receipts/                  # future
      purchase-intelligence/     # future
    server/
      auth/
      authorization/
      db/
      domains/
        finance/
        household/
        budgeting/
        planning/
        receipts/
        purchase-intelligence/
      integrations/
        ocr/
        banking/
        price-providers/
        ml/
    shared/
      components/
      validation/
      money/
  tests/
    domain/
    api/
    authorization/
    e2e/
  ml/                            # optional Python training later
```

처음부터 서비스들을 쪼개거나 모든 모듈을 패키지로 분리하지 않는다. **도메인 경계**, **인증/인가**, **금융 무결성**, **외부 공급자 경계**를 선명하게 유지하는 데 집중한다.

## 3. 사용자/가구 데이터 모델

| Entity | 책임 | 설계 메모 |
|---|---|---|
| `User` | 개별 사용자 | 인증 공급자 사용자 ID와 연결, 개인 프로필 |
| `Workspace` | 개인 또는 공동 재무 영역 | `type = PERSONAL | HOUSEHOLD`; 계좌·거래·예산의 소유 경계 |
| `WorkspaceMembership` | 특정 사용자의 workspace 접근 | `userId`, `workspaceId`, 역할/상태. 서버에서 매 요청 검증 |
| `Account` | 현금·은행·신용카드 등 | `workspaceId`, 금액/통화, 계좌 종류 |
| `Transaction` | 실제 금융 이벤트 | `workspaceId`, `accountId`, 날짜·상태·금액·원천 식별자 |
| `TransferLink` 또는 `Posting` | 이체·신용카드 납부 | 이중 집계 방지 및 원장 무결성 |
| `TransactionSplit` | 여러 카테고리/품목 배분 | 금액 합계 일치 |
| `Category` | 거래와 예산 분류 | 기본 제공 + workspace별 사용자 지정 허용 가능 |
| `Budget`, `BudgetPeriod` | 기간/카테고리 예산 | `workspaceId`, 통화·예산 기준 |
| `SavingsGoal` | 자금 계획 | 실제 지출·계좌 잔액과 혼동 금지 |
| `Merchant` | 가맹점 정규화 | workspace 범위 또는 공통 사전 구분 |

### 개인/공유 workspace 정책의 예
- 사용자 A: `A / Personal` + `Household`
- 사용자 B: `B / Personal` + `Household`
- `A / Personal`에는 기본적으로 A만 접근; `B / Personal`에는 B만 접근.
- `Household`의 데이터는 **명시적으로 초대·승인된** 멤버가 권한에 따라 접근.
- 재무 요약에서 개인/공유 데이터를 합산하려면 사용자 동의와 범위 선택이 필요하다.
- 공동 계좌나 카드, 배우자 개인 카드의 공유 방법은 미결정. **자동으로 모든 개인 금융정보를 가구에 공개하지 않는다**.

최소 권한을 적용한다. 모든 쓰기/읽기 API에서 `workspaceId`와 유효한 membership을 서버에서 검증하며, 다른 workspace의 ID를 추측해도 레코드가 반환/수정되지 않아야 한다. 서버 단의 데이터베이스 Row Level Security(RLS)는 추가 안전장치 후보지만 라이브러리/운영 방식에 따라 채택 여부를 결정한다.

## 4. Finance Domain의 불변식
1. 금액은 정수 최소 화폐 단위(BigInt 또는 안전한 저장 규약)나 정확한 decimal로 처리. 화면 표시용 숫자와 DB 저장을 분리한다.
2. **서버**가 이체와 카드 대금 상환을 일반 지출로 이중 계산하지 않도록 강제한다.
3. 영수증이 거래를 보강하더라도 같은 구매를 새 금융 거래로 중복 기록하지 않는다.
4. 위시리스트·PurchasePlan은 **미래 계획**이며 실제 잔액·지출을 직접 변경하지 않는다.
5. 은행 연동이 들어오면 원천 ID와 상태 변화를 이용한 idempotent import, 중복 제거, pending→posted 처리.
6. 환불/반품, 분할 결제, 거래 split, 세금·팁·쿠폰 처리를 점진적으로 지원하되 기존 기록과 모순이 없어야 한다.
7. 모든 Aggregate의 `workspaceId` 스코프를 검증하고 서로 다른 workspace 사이의 참조가 무단으로 생기지 않게 한다.

단순 거래 모델 vs 이중기입 posting 모델은 MVP 코드 작성 전에 합의해야 한다. 어느 쪽을 선택하더라도 이체·카드 납부 불변식은 테스트로 강제한다.

## 5. Planning / Receipts / Purchase Intelligence

| Entity | 역할 |
|---|---|
| `PurchasePlan` | 예정 금액, 우선순위, 목표 시점, 예산 영향, 상태 |
| `WishlistItem` | 관심 상품/목표가, 소유 사용자 또는 workspace 정책 |
| `Product` | 판매처에 독립적인 표준 상품 정체성/variant |
| `RetailerListing` | 판매처별 URL/SKU/판매 상태 |
| `PriceObservation` | 시각·가격·통화·할인 상태·판매처, 신뢰도/출처 |
| `PriceInsight` | 설명 가능한 통계/모델 출력/버전/기준 시점 |
| `PriceAlert` | 목표 가격/조건, 알림 상태/수신 사용자 |
| `Receipt` | 원본 이미지 참조, OCR 상태/결과, 가맹점, 날짜, 합계, 연결 거래 |
| `ReceiptItem` | 원문·정규화 품목명, 수량·단가·총액·할인·카테고리 |
| `ReceiptTransactionMatch` | 거래 연계 및 신뢰도, 사용자의 최종 승인 |

예: `Product 1 → N RetailerListing 1 → N PriceObservation`. 구매 완료 시 `PurchasePlan → Transaction / ReceiptItem` 연결을 허용하되 하나의 구매가 복수 지출로 계상되지 않도록 한다.

가격 비교에서는 상품 옵션·상태·수량, 판매자, 배송/세금 포함 여부와 통화 및 수집 시각의 차이를 드러낸다.

## 6. OCR·가격·ML 어댑터 인터페이스 (TypeScript 의사코드)

```ts
type WorkspaceContext = { userId: string; workspaceId: string };
type Money = { minorUnits: bigint; currency: string };

interface FinancialContextReader {
  remainingBudget(ctx: WorkspaceContext, categoryId: string): Promise<Money>;
  availableCash(ctx: WorkspaceContext): Promise<Money>;
}

interface ReceiptOcrProvider {
  extract(image: Uint8Array, mimeType: string): Promise<OcrResult>;
}

interface PriceHistoryProvider {
  observations(productId: string): Promise<PriceObservationDTO[]>;
}

interface PurchaseAdvisor {
  evaluate(input: PurchaseEvaluationInput): Promise<PurchaseAdviceDTO>;
}
```

DTO와 `OcrResult` 등 세부 타입은 구현 중 결정하며, 위 코드는 도메인 경계를 설명하는 **의사코드**다. 각 비즈니스 서비스는 인증된 `WorkspaceContext`를 받아야 하고 사용자가 요청 본문에 임의의 `userId`를 넣어 권한을 우회할 수 없게 한다.

## 7. 웹앱의 영수증 처리
- 모바일 브라우저에서 카메라 촬영 또는 사진 업로드. HTTPS, 파일 타입/크기 검증, 이미지 방향 교정, 사용자 편집·확인.
- 이미지 업로드 → 서버 측 OCR 어댑터 → 텍스트/위치 추출 → 품목·할인·세금·총액 재구성 → 검산 → 사용자 수정 → 거래 연결.
- **Apple Vision OCR은 브라우저에서 공통으로 실행 가능한 API가 아니므로** iOS 네이티브 설계의 직접 재사용을 전제로 하지 않는다.
- Azure Document Intelligence/Google Cloud Vision/Tesseract 등 비교는 **영수증 필드 정확도, 개인정보, 운영비, 실패 케이스**로 평가한다.
- 원본 영수증·OCR 데이터는 민감정보이므로 접근 권한·보존·삭제 정책을 정한다.

## 8. 필수 테스트/보안 시나리오
1. A가 B의 개인 workspace ID를 안다고 해도 읽기·쓰기 모두 거절된다.
2. 공유 workspace에 가입하지 않은 사용자는 URL/ID 직접 입력으로 데이터 접근 불가.
3. A가 공유 지출을 입력하면 B는 공유 범위 내에서 확인할 수 있지만 A의 개인 계좌 거래는 자동 노출되지 않는다.
4. $80 카드 지출 + 해당 영수증 + $80 카드 대금 납부 → 소비는 $80.
5. $200 위시리스트 추가 → 실제 지출은 변하지 않음.
6. 중복 요청/재시도/은행 pending→posted 업데이트에도 거래가 중복되지 않음.
7. 인식된 영수증 합계와 품목 합계가 다르면 검증·수정 없이 확정하지 않음.
8. 비밀번호·OAuth 토큰·OCR 키·금융정보가 클라이언트 번들·로그·분석 서비스에 무단 노출되지 않음.
9. DB 복구 후 계좌/거래/가구 소유 범위·예산이 일관됨.
10. AI 서비스 장애 시 수동 거래·예산 관리 정상 작동.

## 9. 운영·배포
- HTTPS, 적절한 쿠키/세션 옵션, CSRF/XSS 대응, rate limiting, 인증·인가 테스트, 서버 측 유효성 검사.
- 비밀정보·은행 토큰은 안전한 서버 측 저장. 금융 데이터 접근 기록과 감사 로그 범위는 개인정보 정책에 맞게 결정.
- 정기 DB 백업, 복구 리허설, 스키마 마이그레이션, 암호화(전송/저장), 비공개 영수증 저장소.
- 개발 서버는 공개 서비스가 아님. 부부가 외부에서 사용하려면 신뢰 가능한 배포/접속 경로를 구축해야 함.
- Raspberry Pi는 optional job runner. 민감 금융 데이터 저장이나 직접 인터넷 노출을 당연시하지 않음.
