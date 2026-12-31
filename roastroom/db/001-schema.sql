-- Roastroom 1차 스키마 (Aurora DSQL).
-- DSQL 제약: 외래 키·뷰·트리거·시퀀스 미사용. 참조 무결성과 집계는 API가 맡는다.
-- DDL은 트랜잭션당 한 문장씩 실행한다. 모든 업무 테이블은 roaster_id로 소유자를 구분한다.
-- 중량은 정수 g. 배치 수 계산에서 부동소수점을 쓰지 않는다.

-- 로스터(사용자). Google 로그인 ID 토큰의 sub·email·name으로 첫 요청 시 생성한다.
CREATE TABLE roasters (
    id UUID PRIMARY KEY,
    google_sub TEXT NOT NULL UNIQUE,
    email TEXT NOT NULL,
    name TEXT NOT NULL,
    -- 월별 집계의 달 경계. Configs에서 변경한다.
    timezone TEXT NOT NULL DEFAULT 'UTC',
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- 배치(로스터기 1회 투입량). 화면은 kg, 저장은 g.
CREATE TABLE batches (
    id UUID PRIMARY KEY,
    roaster_id UUID NOT NULL,                 -- → roasters.id
    name TEXT NOT NULL CHECK (length(trim(name)) > 0),
    size_g BIGINT NOT NULL CHECK (size_g > 0),
    UNIQUE (roaster_id, name)
);

CREATE TABLE beans (
    id UUID PRIMARY KEY,
    roaster_id UUID NOT NULL,                 -- → roasters.id
    name TEXT NOT NULL CHECK (length(trim(name)) > 0),
    taste_notes TEXT,
    farm TEXT NOT NULL,
    -- 리테일 1봉 중량. 벌크 주문은 주문별 unit_g를 쓴다.
    weight_g INTEGER NOT NULL CHECK (weight_g > 0),
    -- 지난 계획에서 남은 볶은 원두. 월 계획 확정 시 갱신되고 직접 수정도 가능.
    in_stock_g BIGINT NOT NULL DEFAULT 0 CHECK (in_stock_g >= 0),
    -- 계획 계산에 쓰는 배치. 없으면 해당 원두는 '배치 미지정'으로 표시한다.
    batch_id UUID,                            -- → batches.id
    UNIQUE (roaster_id, name)
);

-- 고객. CSV 가져오기에서는 정규화한 이메일(trim + 소문자)로 기존 고객을 찾는다.
CREATE TABLE customers (
    id UUID PRIMARY KEY,
    roaster_id UUID NOT NULL,                 -- → roasters.id
    name TEXT NOT NULL CHECK (length(trim(name)) > 0),
    email TEXT CHECK (email = lower(trim(email)) AND length(email) <= 254),
    UNIQUE (roaster_id, email)                -- NULL 이메일은 여러 명 허용
);

-- Shopify 품목명 → 원두·유형. bean_id가 NULL이면 커피가 아닌 품목으로 보고 가져오지 않는다.
CREATE TABLE item_mappings (
    id UUID PRIMARY KEY,
    roaster_id UUID NOT NULL,                 -- → roasters.id
    item_name TEXT NOT NULL,                  -- CSV의 Lineitem name 원문
    bean_id UUID,                             -- → beans.id, NULL = 무시
    type TEXT CHECK (type IN ('retail', 'bulk')),
    -- 벌크 1개당 중량(사용자 지정). 리테일은 beans.weight_g를 쓰므로 NULL.
    unit_g INTEGER CHECK (unit_g > 0),
    UNIQUE (roaster_id, item_name),
    CHECK (
        (bean_id IS NULL AND type IS NULL AND unit_g IS NULL)
        OR (type = 'retail' AND bean_id IS NOT NULL AND unit_g IS NULL)
        OR (type = 'bulk' AND bean_id IS NOT NULL AND unit_g IS NOT NULL)
    )
);

-- 주문 1행 = 원두 1종. Shopify 주문에 품목이 여럿이면 여러 행이 된다.
CREATE TABLE orders (
    id UUID PRIMARY KEY,
    roaster_id UUID NOT NULL,                 -- → roasters.id
    customer_id UUID NOT NULL,                -- → customers.id
    bean_id UUID NOT NULL,                    -- → beans.id
    type TEXT NOT NULL CHECK (type IN ('retail', 'bulk')),
    quantity INTEGER NOT NULL CHECK (quantity > 0),
    -- 1개당 중량. 가져올 때 리테일은 beans.weight_g, 벌크는 item_mappings.unit_g로 채운다.
    -- 주문 중량(amount) = quantity × unit_g
    unit_g INTEGER NOT NULL CHECK (unit_g > 0),
    status TEXT NOT NULL DEFAULT 'Received' CHECK (status IN ('Received', 'Roasted', 'Shipped')),
    ordered_at TIMESTAMPTZ NOT NULL,
    -- CSV에서 온 주문만: Shopify 주문번호(Name, 예: #1649)와 품목명. 재가져오기 중복 방지용.
    source_order TEXT,
    source_item TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    UNIQUE (roaster_id, source_order, source_item),  -- 직접 입력한 주문(NULL)은 제약 없음
    CHECK ((source_order IS NULL) = (source_item IS NULL))
);

CREATE INDEX ASYNC orders_by_month ON orders (roaster_id, ordered_at);

-- 원두별 월 계획 확정 기록. 확정 시 beans.in_stock_g를 leftover_g로 바꾼다.
-- 삭제(확정 취소) 시 in_stock_g를 stock_before_g로 되돌린다.
CREATE TABLE monthly_plans (
    id UUID PRIMARY KEY,
    roaster_id UUID NOT NULL,                 -- → roasters.id
    bean_id UUID NOT NULL,                    -- → beans.id
    month DATE NOT NULL CHECK (EXTRACT(DAY FROM month) = 1),  -- 해당 월 1일
    ordered_g BIGINT NOT NULL CHECK (ordered_g >= 0),
    stock_before_g BIGINT NOT NULL CHECK (stock_before_g >= 0),
    batch_size_g BIGINT NOT NULL CHECK (batch_size_g > 0),
    batch_count INTEGER NOT NULL CHECK (batch_count >= 0),
    leftover_g BIGINT NOT NULL CHECK (leftover_g >= 0),
    confirmed_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    UNIQUE (roaster_id, bean_id, month),
    -- need = max(0, ordered − stock), batch_count = ceil(need / size), leftover = stock + batch_count×size − ordered
    CHECK (batch_count = (GREATEST(ordered_g - stock_before_g, 0) + batch_size_g - 1) / batch_size_g),
    CHECK (leftover_g = stock_before_g + batch_count * batch_size_g - ordered_g)
);
