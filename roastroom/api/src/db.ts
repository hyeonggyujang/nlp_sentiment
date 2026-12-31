import pg from 'pg';

pg.types.setTypeParser(20, Number);    // int8 (BIGINT, COUNT)
pg.types.setTypeParser(1700, Number);  // numeric (SUM(bigint)) — 우리 값은 2^53보다 훨씬 작음

export const db = new pg.Pool({ connectionString: process.env.DATABASE_URL });