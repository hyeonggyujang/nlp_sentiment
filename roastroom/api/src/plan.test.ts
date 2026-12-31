import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { planBean } from "./plan.ts";

describe( "planBean", () => {
    it( "재고가 주문보다 많을 때", () => {
        const result = planBean( 500, 1000, 100 );

        assert.deepStrictEqual( result, {
            need: 0,
            batches: 0,
            leftover: 500
        });
    });

    it( "주문 3,700 g, 재고 500 g, 배치 1,000 g", () => {
        const result = planBean( 3700, 500, 1000 );
        
        assert.deepStrictEqual( result, {
            need: 3200,
            batches: 4,
            leftover: 800
        });
    })

    it( "필요량이 배치 크기로 딱 나누어떨어질 때", () => {
        const result = planBean( 3000, 0, 1000 );
        
        assert.deepStrictEqual( result, {
            need: 3000,
            batches: 3,
            leftover: 0
        });
    })
})