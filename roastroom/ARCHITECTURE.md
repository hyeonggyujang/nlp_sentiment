# Roastroom 아키텍처

**설계 초안 · 2026-12-26 (요구사항 [requirements_def.txt](./requirements_def.txt) 반영)**　|　[Frontend](#frontend) · [Backend](#backend) · [Infrastructure](#infrastructure)

로스터가 Google 계정으로 가입해 원두·고객·배치·주문을 관리하고, Shopify 주문 CSV를 가져와 원두별 월 로스팅 계획을 계산하는 것이 1차 목표다. 계획에서 남은 원두(재고)는 다음 달 계산에 이월한다. AWS 단일 리전에서 운영하며 월 인프라 비용은 가능한 한 0달러에 가깝게 유지한다.

| 구분 | 현재 저장소 | 1차 목표 |
|---|---|---|
| 화면 | [단일 HTML 앱](<./Roastroom · 생산 계획.html>): 자체 CSV 형식, 감량률 기반 계산, 로그인 없음 | Svelte SPA: Dashboard · Orders · Beans · Customers · Configs |
| 데이터 | 원두 설정만 브라우저에 저장 | 로스터별 데이터를 Aurora DSQL에 저장 ([스키마](./db/001-schema.sql)) |
| 서버 | 없음 | Google ID 토큰을 검증하고 Lambda 한 개에서 업무별 API 처리 |

포장·배송·결제는 1차 범위에서 제외한다. 기존 HTML 앱의 감량률 계산은 1차 계산식에 포함하지 않는다(요구사항 7).

## Frontend

### 화면

**Svelte 5 + Vite + TypeScript** 정적 SPA. 페이지마다 해당 API를 호출하며 별도 전역 상태 라이브러리 없이 시작한다.

| 화면 | 로스터가 하는 일 | 요구사항 |
|---|---|---|
| **Dashboard** (첫 화면) | 원두별 현재 재고, 이번 달 원두별 주문량(상태별 누적), 이번 달 원두별 로스팅 계획(주문 중량·배치 수·이월 재고) 확인, 월 계획 확정 | 5, 7, 9 |
| **Orders** | 월별 주문 목록, Shopify CSV 가져오기, 주문 추가·수정·삭제, 여러 주문 상태 일괄 변경 | 3, 10 |
| **Beans** | 원두 추가·수정·삭제, 재고 직접 수정, 원두별 배치 지정 | 2 |
| **Customers** | 고객 추가·수정·삭제 | 4 |
| **Configs** | 내 정보(이름·이메일·시간대), 배치 추가·수정·삭제, 품목명 매핑 관리 | 8 |

- **상태** — 페이지 데이터와 편집 중인 값은 `$state`, 원두별 합계와 계획 미리보기는 `$derived`로 계산한다. 계산 함수는 서버와 공유한다([생산 계획](#월-로스팅-계획)).
- **화면 디자인** — 기존 올리브색 강조와 밝은 배경을 CSS 변수로 관리한다. 대화상자·선택 메뉴처럼 키보드 조작이 필요한 요소에는 Bits UI, 아이콘에는 Lucide Svelte를 쓴다.
- **통신** — 공통 Fetch 함수가 Google ID 토큰을 첨부하고 인증 만료(재로그인), 입력 오류, 충돌을 구분한다. 저장에 실패하면 편집 내용을 유지한다.

### Shopify CSV 가져오기

입력은 Shopify 주문 내보내기 형식이다([예시](<./samples/orders_export (1).csv>)). 한 파일은 2 MB, 10,000행까지 받으며 여러 번 나눠 가져와도 된다. 브라우저에서 파싱·검증·미리보기를 하고, 로스터가 승인하면 API로 전송한다.

| CSV 열 | 사용처 |
|---|---|
| `Name` (예: `#1649`) | `orders.source_order`, 중복 방지 키 |
| `Email`, `Billing Name`(없으면 `Shipping Name`) | 고객 찾기·생성 |
| `Created at` | `orders.ordered_at`, 월 구분 |
| `Lineitem name`, `Lineitem quantity` | 품목 매핑 → 원두·유형·중량, 수량 |
| `Fulfillment Status`, `Cancelled at` | 상태 초기값, 취소 주문 제외 |

1. **주문 단위 필드 채우기** — Shopify는 품목이 여러 개인 주문에서 둘째 행부터 `Email`·`Created at` 등을 비워 둔다. 같은 `Name`의 첫 행 값으로 채운다.
2. **제외** — `Cancelled at`이 있는 주문, 그리고 품목 매핑에서 '무시'로 지정한 품목(예: 스티커 세트)은 가져오지 않는다.
3. **품목 매핑** — 처음 보는 `Lineitem name`은 미리보기에서 원두·유형(retail/bulk)을 지정해야 가져올 수 있다. 벌크는 1개당 g을 직접 입력한다. 지정한 값은 `item_mappings`에 저장해 다음 가져오기에 그대로 쓴다.
4. **중량** — 리테일은 원두의 `weight_g`(1봉 중량), 벌크는 매핑의 `unit_g`를 주문의 `unit_g`로 복사한다. 주문 중량은 `quantity × unit_g`다. 이후 원두 정보를 바꿔도 기존 주문 중량은 바뀌지 않는다.
5. **상태 초기값** — `Fulfillment Status = fulfilled`이면 `Shipped`, 그 밖에는 `Received`.
6. **중복** — `(로스터, Name, Lineitem name)`이 이미 있으면 건너뛰고, 미리보기에 건수를 표시한다. 같은 파일을 다시 가져와도 주문이 늘지 않는다.

**개인정보** — CSV에는 주소, 전화번호, 결제 참조값이 들어 있다. 브라우저에서 위 표의 열만 추려 전송하고 나머지는 서버로 보내지 않는다. CSV 내보내기 시 수식으로 실행될 수 있는 셀은 기존처럼 이스케이프한다.

## Backend

### 요청 처리

**TypeScript + Hono를 AWS Lambda 한 개에 배포**한다. API Gateway HTTP API의 JWT 인증기가 Google ID 토큰(발급자 `https://accounts.google.com`, 대상 = OAuth 클라이언트 ID)을 검증한다. Lambda는 토큰의 `sub`로 `roasters` 행을 찾고, 모든 조회·수정을 해당 `roaster_id`로 제한한다. 다른 로스터의 ID를 넣어도 결과는 '없음'이다.

| 모듈 | API 초안 | 책임 |
|---|---|---|
| 내 정보 | `POST /api/me`, `GET /api/me`, `PATCH /api/me` | 첫 로그인 시 토큰의 email·name으로 로스터 생성(가입), 이름·시간대 수정 |
| 원두 | `GET/POST /api/beans`, `PATCH/DELETE /api/beans/{id}` | 원두 CRUD, 재고·배치 지정 |
| 배치 | `GET/POST /api/batches`, `PATCH/DELETE /api/batches/{id}` | 배치 CRUD |
| 고객 | `GET/POST /api/customers`, `PATCH/DELETE /api/customers/{id}` | 고객 CRUD |
| 주문 | `GET /api/orders?month=YYYY-MM`, `POST /api/orders`, `PATCH/DELETE /api/orders/{id}` | 주문 CRUD |
| 주문 | `POST /api/orders/import`, `PATCH /api/orders/status` | CSV 일괄 등록, 상태 일괄 변경(`{ ids, status }`) |
| 매핑 | `GET /api/item-mappings`, `PUT/DELETE /api/item-mappings/{id}` | 품목명 매핑 관리 |
| 계획 | `GET /api/plans?month=YYYY-MM`, `POST /api/plans/{month}/confirm`, `DELETE /api/plans/{month}/{beanId}` | 월 계획 계산·확정·확정 취소 |
| 대시보드 | `GET /api/dashboard?month=YYYY-MM` | 원두별 재고, 원두·상태별 이번 달 주문 중량 |

**삭제 규칙** — DSQL은 외래 키를 지원하지 않으므로 API가 참조를 검사한다. 주문이 있는 원두·고객과 원두가 지정된 배치는 삭제하지 않고 연결된 건수를 알려 준다.

### 데이터 모델

전체 정의는 [db/001-schema.sql](./db/001-schema.sql). 모든 업무 테이블에 `roaster_id`가 있다. 중량은 정수 g으로 저장한다(배치는 화면에서 kg).

```mermaid
erDiagram
    ROASTERS ||--o{ BEANS : owns
    ROASTERS ||--o{ BATCHES : owns
    ROASTERS ||--o{ CUSTOMERS : owns
    BATCHES  |o--o{ BEANS : "sizes"
    CUSTOMERS ||--o{ ORDERS : places
    BEANS ||--o{ ORDERS : "ordered as"
    BEANS ||--o{ ITEM_MAPPINGS : "mapped from"
    BEANS ||--o{ MONTHLY_PLANS : "planned in"
```

| 테이블 | 주요 필드와 의미 |
|---|---|
| `roasters` | `google_sub`(고유), `email`, `name`, `timezone`. 사용자 = 로스터 |
| `beans` | `name`, `taste_notes`(선택), `farm`, `weight_g`(리테일 1봉), `in_stock_g`(이월 재고), `batch_id` |
| `batches` | `name`, `size_g` |
| `customers` | `name`, `email`. 이메일은 정규화해 로스터 안에서 고유, 비워 둘 수 있음 |
| `orders` | `customer_id`, `bean_id`, `type`(retail/bulk), `quantity`, `unit_g`, `status`(Received/Roasted/Shipped), `ordered_at`, `source_order`·`source_item`(CSV 출처) |
| `item_mappings` | `item_name` → `bean_id`·`type`·`unit_g`(벌크만). `bean_id`가 NULL이면 무시하는 품목 |
| `monthly_plans` | 원두·월별 확정값: `ordered_g`, `stock_before_g`, `batch_size_g`, `batch_count`, `leftover_g` |

**주문 키** — 요구사항 3-2는 (type, customer, amount, status, bean)을 복합 키로 정했다. 그러나 status는 일괄 변경되는 값이고, 같은 고객이 같은 원두를 같은 양만큼 다시 주문하면 키가 겹친다. 그래서 UUID를 기본 키로 쓰고, 다섯 값은 일반 열로 둔다. CSV 중복 방지는 `(roaster_id, source_order, source_item)` 고유 제약으로 한다.

**원두 중량** — 리테일 주문은 원두의 `weight_g`, 벌크 주문은 로스터가 지정한 중량을 쓴다. 두 경우 모두 주문의 `unit_g`에 저장하므로 계산은 `quantity × unit_g` 하나로 처리한다.

### 월 로스팅 계획

월은 로스터 `timezone` 기준 `ordered_at`의 달이다. 그 달의 모든 상태(Received·Roasted·Shipped) 주문을 원두별로 합산한다. 원두에 배치가 지정되지 않았으면 계산하지 않고 '배치 미지정'으로 표시한다.

```
주문 중량  ordered  = Σ quantity × unit_g
필요량     need     = max(0, ordered − in_stock)
배치 수    batches  = ⌈ need ÷ batch.size ⌉
이월 재고  leftover = in_stock + batches × batch.size − ordered
```

요구사항 7과 같은 식이며 감량률은 반영하지 않는다. 예: 주문 3,700 g, 재고 500 g, 배치 1 kg → 4회, 이월 800 g.

- **계산** — 정수 g 연산이므로 올림은 `(need + size − 1) ÷ size`이다. 부동소수점 보정이 필요 없다. 브라우저 미리보기와 Lambda가 같은 TypeScript 함수를 쓴다.
- **확정** — 한 트랜잭션에서 `monthly_plans` 행을 만들고 `beans.in_stock_g`를 `leftover_g`로 바꾼다. 원두·월마다 한 번만 확정되며(고유 제약), 스키마의 CHECK가 위 식과 맞지 않는 값을 거부한다.
- **확정 취소** — 해당 행을 지우고 `in_stock_g`를 `stock_before_g`로 되돌린다. 다음 달을 이미 확정했다면 취소를 거부한다.
- **재고 직접 수정** — Beans 화면에서 `in_stock_g`를 고칠 수 있다(실측 보정). 이후 확정에 반영된다.

### 대시보드 집계

DSQL에서 뷰 지원이 확실하지 않으므로 집계는 API의 SQL 쿼리로 둔다.

- **원두별 재고** — `beans.in_stock_g`.
- **이번 달 원두·상태별 주문량** — `orders`를 `(bean_id, status)`로 묶어 `Σ quantity × unit_g`와 건수를 계산한다. `orders_by_month` 인덱스 `(roaster_id, ordered_at)`를 쓴다.
- 이후 통계는 같은 방식으로 `/api/dashboard` 응답에 항목을 추가한다(요구사항 9-3).

## Infrastructure

### AWS 배치 구성

정적 화면은 CloudFront가 배포하고, API와 데이터베이스는 한 AWS 리전에 둔다. 로그인은 브라우저가 Google Identity Services로 직접 처리한다. Cognito는 쓰지 않는다.

```mermaid
flowchart LR
    Browser["로스터 브라우저"] -->|정적 파일| CDN["CloudFront"]
    CDN -->|OAC| Assets["비공개 S3 버킷"]
    Browser <-->|Google 로그인 · ID 토큰| Google["Google Identity"]
    subgraph Region["AWS 단일 리전"]
        Gateway["API Gateway HTTP API<br/>JWT 인증기"]
        Handler["Lambda · Hono"]
        DB[("Aurora DSQL")]
        Logs["CloudWatch"]
        Gateway --> Handler --> DB
        Gateway -.->|요청 지표| Logs
        Handler -.->|실행 로그| Logs
    end
    Browser -->|ID 토큰| Gateway
```

| 영역 | 설계 |
|---|---|
| 호스팅 | Vite 빌드 결과물을 S3에 배포하고 CloudFront Origin Access Control로 원본 접근을 제한한다. API 허용 출처는 운영 화면 도메인으로 제한한다. |
| 인증 | Google OAuth 클라이언트(웹)를 만들고 승인된 출처에 운영 도메인을 등록한다. HTTP API JWT 인증기가 발급자·대상·만료를 검증한다. ID 토큰은 1시간 뒤 만료되므로 화면에서 재로그인을 유도한다. 가입 = 첫 `POST /api/me`. |
| 데이터 | Aurora DSQL 단일 리전 클러스터. 외래 키·뷰·트리거·시퀀스를 쓰지 않고, DDL은 트랜잭션당 한 문장, 데이터가 있는 테이블의 인덱스는 `CREATE INDEX ASYNC`로 만든다. Lambda 실행 역할에는 DB 접속 권한만 준다. |
| IaC와 배포 | AWS CDK v2(TypeScript)로 DB, API, 정적 호스팅 스택을 분리한다. GitHub Actions는 OIDC로 배포 역할을 쓴다. 스택을 지워도 데이터가 남도록 DB 보존 정책을 둔다. |
| 관측과 비용 | CloudWatch에서 API 오류율, Lambda 실행 시간, DB 처리량을 본다. 로그에는 CSV 본문, 이메일, 토큰을 남기지 않는다. 로그 보관 기간과 AWS Budgets 알림을 설정한다. |

### 비용과 확장 기준

**월 0달러는 목표이며 상한은 아니다.** 무료 사용량을 다른 프로젝트와 공유할 수 있고, API Gateway 호출, 로그, S3 요청, DB 사용량은 과금될 수 있다. 예산 알림은 지출을 막지 않는다. 배포 전에 선택한 리전과 계정의 조건을 [API Gateway](https://aws.amazon.com/api-gateway/pricing/), [Lambda](https://aws.amazon.com/lambda/pricing/), [Aurora DSQL](https://aws.amazon.com/rds/aurora/dsql/pricing/), [CloudFront](https://aws.amazon.com/cloudfront/pricing/) 요금표와 대조한다.

**대량 작업** — DSQL은 트랜잭션 하나가 수정할 수 있는 행 수에 한도가 있다. CSV 10,000행 가져오기와 상태 일괄 변경은 그 한도 아래 묶음으로 나눠 커밋한다. 가져오기는 중복 방지 키 덕분에 중간에 실패해도 다시 실행하면 된다. 배포 전에 실제 한도로 측정한다.

| 다음 단계 | 확장 시점과 방식 |
|---|---|
| 감량률 | 생두 기준 계획이 필요해지면 `beans`에 `loss_bps`를 추가하고 필요량을 `need ÷ (1 − 감량률)`로 바꾼다. |
| 포장 | 품목별 포장 진행 상태가 필요해지면 기존 Lambda에 모듈을 추가한다. |
| 배송 | 송장 발급·배송사 요청에 재시도가 필요해지면 SQS와 작업용 Lambda를 분리한다. |
| 결제 | 결제사 호스팅 화면과 웹훅용 Lambda를 쓴다. 서명 검증, 이벤트 중복 방지를 포함하고 카드 정보는 저장하지 않는다. |
