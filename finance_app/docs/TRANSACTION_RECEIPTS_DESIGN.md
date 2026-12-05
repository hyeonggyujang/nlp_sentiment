# 거래 상세 및 영수증 확장 설계

작성일: 2026-11-08. 요구 확정, 아래 필드와 API는 구현 제안이다. 기존 원장 모델·가족 PIN/권한 합의를 대체하지 않는다.

## 범위

지금 준비할 부분은 거래 제목 클릭으로 상세 expand/collapse하는 UI와 향후 영수증 첨부·품목 데이터를 연결할 수 있는 경계다. 업로드·OCR·자동 분류·공급자 선택은 후속 버전으로 둔다. 초기 migration에 빈 OCR 테이블을 전부 만들거나 공급자 SDK/작업 큐를 선설치할 필요는 없다. 영수증 없이 거래가 완전히 동작해야 한다.

## UI 예시

```text
11/08  Grocery Store          $42.80
식료품 · 카드 · 소유주
Grocery Store ▾              ← 제목 클릭, 접힌 상태

Grocery Store ▴              ← 제목 클릭, 펼친 상태
  거래 정보 / 메모
  영수증: 첨부된 영수증이 없습니다

  후속 버전: 원본 미리보기 / 처리 상태
  품목           수량   단가    금액
  Milk             2   $3.50   $7.00
  …
  소계 / 할인 / 세금 / 팁 / 총액
  거래 금액과 차이가 있으면 검토 안내
```

예시 금액은 합성 데이터다. 별도 ‘상세’ 버튼 없이 거래 제목을 native button으로 표시하고 방향 아이콘과 접근성 상태로 펼침을 표현한다. 여러 거래를 독립적으로 펼칠 수 있다. 거래 목록과 홈 거래 카드에서 같은 상세 컴포넌트를 사용하는 안이다.

## 관계와 저장 경계

`Transaction 1 → 0..N Receipt → 0..N ReceiptItem / ReceiptAdjustment`.
영수증 한 장은 초기 확장안에서 하나의 거래에 연결한다. 한 장을 여러 결제에 배분하는 기능은 별도 합의 전까지 제외한다. 여러 사진/페이지는 같은 Receipt의 파일들로 묶어 총액을 중복하지 않는다. 복수 영수증의 합계를 무조건 거래 금액으로 덮어쓰지 않는다.

| 엔티티 | 제안 필드 |
|---|---|
| Receipt | id, household/workspace 범위, transactionId, merchantName, purchasedAt/date, currency, subtotalMinor?, discountMinor?, taxMinor?, tipMinor?, totalMinor?, reviewStatus, createdAt, updatedAt |
| ReceiptFile | id, receiptId, storageKey, originalName, mimeType, byteSize, checksum, pageOrder; 파일 본문은 DB 외 비공개 저장소 |
| ReceiptExtraction | id, receiptId, provider, providerVersion, schemaVersion, status, rawText?, rawResultRef?, errorCode?, createdAt; 재처리 이력 구별 |
| ReceiptItem | id, receiptId, lineOrder, rawName, normalizedName?, quantityDecimal?, unitLabel?, unitPriceDecimal?, lineTotalMinor?, categoryId?, categorySource?, extractionId? |
| ReceiptAdjustment | id, receiptId, receiptItemId?, kind TAX/DISCOUNT/TIP/OTHER, amountMinor, description?, includedInLineTotal; 품목/전체 조정의 중복 적용 방지 |

거래 본체는 Receipt 모듈 없이 저장·집계할 수 있다. 연결 ID는 거래/가구 범위와 일치해야 하며 파일 조회도 거래 상세의 읽기 권한을 적용한다. 첨부/상세 편집 권한은 향후 가족 권한 정책과 함께 정하고 UI 숨김만으로 제한하지 않는다.

USD 금액 합계는 정수 cents로 저장하고 API에서는 문자열로 전달한다. 수량과 중량 단가처럼 소수 자릿수가 필요한 값은 정확한 decimal로 저장한다. 누락은 null이며 0과 구별한다. OCR 원문과 사용자 확정값을 분리하고 재인식이 사용자 정정을 덮어쓰지 않게 한다. 품목별 분류는 거래/예산 분류와 별도이며, 자동 예산 배분은 이 결정에 포함하지 않는다.

## 검산과 금융 무결성

- 품목 합계와 조정값의 포함 여부를 명시해 할인/세금/팁을 두 번 더하지 않는다. 공급자별 변환 뒤 검산하며 계산식이 불명확하면 검토 필요로 둔다.
- 영수증 금액과 거래 금액은 독립적으로 보존한다. 불일치 시 차액을 표시하고 사용자 확인 전 원장 금액을 바꾸지 않는다.
- 영수증 첨부·재인식·품목 저장은 새 Transaction이나 Transfer를 만들지 않는다.
- OCR과 분류는 분리한다. 원본 저장 성공과 추출 실패를 구분해 실패 후 재시도할 수 있게 한다.
- 후속 파일 처리 시 크기·형식·내용 검증, 비공개 파일 접근, 중복 업로드 재시도, 거래 삭제/파일 정리 정책과 파일 포함 백업·복원을 설계한다. 원문/영수증을 일반 로그에 남기지 않는다.

## API 경계 제안

- 초기: `GET /api/transactions/:id/details` — 거래 상세와 첨부 요약. 영수증 미구현 시 빈 목록. 목록 응답에는 원본 파일·OCR 본문을 넣지 않는다.
- 후속: `POST /api/transactions/:id/receipts` — 파일 첨부 및 Receipt 연결.
- 후속: `GET /api/receipts/:id`, 별도 보호된 파일 조회 — 상세 및 원본.
- 후속: `POST /api/receipts/:id/extractions` — 추출 작업 요청; 요청 안에서 장시간 OCR 완료를 기다리지 않는 안.
- 후속: `PATCH /api/receipts/:id` — 검토·품목 정정·확정. 버전 검사로 동시 편집 충돌 방지.

초기 상세 API/컴포넌트는 실제 개발 단계에서 구현한다. 후속 API는 이번에 구현하지 않는다.

## 완료 기준

초기 상세 UI: 클릭/키보드로 해당 행만 펼침·접힘, 영수증 없는 거래의 상태 표시, 모바일 레이아웃, 상세 조회 실패/재시도, 기존 댓글·필터 유지, 잔액/지출 불변.

영수증 후속 버전: 여러 사진 한 영수증 처리, 원본/구조화 상세 재조회, 수량·단가의 정확한 계산, 부분 인식/합계 불일치/실패 상태, 재시도 중복 방지, 사용자 수정 보존, 파일 접근권한 및 백업 복원 검증. OCR 없이도 원본 보관이 가능하도록 설계한다.
