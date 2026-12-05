import React, { useEffect, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { formatUsd } from '../shared/money';
import type { HealthResponse } from '../shared/contracts';
import './styles.css';

// 합성 화면 예시. 서버의 금융 데이터나 잔액으로 사용하지 않는다.
const examples = [
  {id:'demo-grocery', title:'동네 마트', owner:'서연', account:'서연의 카드', category:'식료품', cents:4280n, date:'11월 8일', note:'이번 주 식료품'},
  {id:'demo-electric', title:'전기요금', owner:'공동', account:'공동 생활비 계좌', category:'주거·공과금', cents:8420n, date:'11월 7일', note:'11월 전기요금'},
];
const navigation = ['우리 집', '가족', '거래', '예산', '계좌', '보고서'];
function App() {
  const [page, setPage] = useState('우리 집');
  const [expanded, setExpanded] = useState<Set<string>>(new Set());
  const [query, setQuery] = useState('');
  const [health, setHealth] = useState<'loading'|'ready'|'failed'>('loading');
  const [retry, setRetry] = useState(0);
  useEffect(() => {
    const controller = new AbortController();
    setHealth('loading');
    fetch('/api/health', {signal: controller.signal})
      .then(async response => {
        if (!response.ok) throw new Error('Health failed');
        const data: HealthResponse = await response.json();
        if (data.status !== 'ok' || data.service !== 'household-finance') throw new Error('Unexpected response');
        setHealth('ready');
      }).catch(() => { if (!controller.signal.aborted) setHealth('failed'); });
    return () => controller.abort();
  }, [retry]);
  function toggle(id: string) {
    setExpanded(previous => { const next = new Set(previous); next.has(id) ? next.delete(id) : next.add(id); return next; });
  }
  const items = examples.filter(item => [item.title,item.owner,item.category,item.note].some(value => value.includes(query)));
  return <>
    <aside><nav aria-label="주 메뉴">{navigation.map(name => <button key={name} aria-current={name===page?'page':undefined} className={name===page?'active':''} onClick={()=>setPage(name)}>{name}</button>)}</nav><p className="sidebar-note">개발 세션 1 / 16<br/>PIN 기능은 아직 준비 중</p></aside>
    <main>
      <header><span>2026년 11월 <span className="muted">· 가족 전체</span></span><span className="tag">개발 화면</span></header>
      <div className="notice" role="status">합성 데이터 미리보기 · 아직 저장되지 않습니다. 은행 연결·영수증 첨부·OCR는 후속 범위입니다.</div>
      {page==='우리 집'||page==='거래'? <>
        {page==='거래'&&<h1>거래</h1>}
        {page==='우리 집'&&<section className="summary" aria-label="구현 준비 상태"><div><span>가구 공간</span><strong>함께 기록</strong></div><div><span>입력 방식</span><strong>수동 입력</strong></div><div><span>통화</span><strong>USD</strong></div></section>}
        <label className="search"><span className="sr-only">예시 거래 검색</span><input placeholder="거래처, 메모, 가족 이름으로 검색" value={query} onChange={event=>setQuery(event.target.value)}/></label>
        <section className="feed" aria-label="거래 예시">{items.length ? items.map(item => <article key={item.id}>
          <div className="person"><span className="avatar">{item.owner.slice(0,1)}</span><b>{item.owner}</b><span className="muted">{item.date}</span><span className="tag">수동 입력 예시</span></div>
          <div className="transaction"><div><button className="title" aria-expanded={expanded.has(item.id)} aria-controls={`detail-${item.id}`} onClick={()=>toggle(item.id)}>{item.title} <span aria-hidden="true">{expanded.has(item.id)?'▴':'▾'}</span></button><p className="muted">{item.category} · {item.account}</p></div><strong>−{formatUsd(item.cents)}</strong></div>
          <section id={`detail-${item.id}`} hidden={!expanded.has(item.id)} className="details" aria-label={`${item.title} 상세`}><dl><div><dt>계좌 · 소유주</dt><dd>{item.account} · {item.owner}</dd></div><div><dt>메모</dt><dd>{item.note}</dd></div></dl><h2>영수증 상세</h2><p className="muted">첨부된 영수증이 없습니다.</p><small>원본·품목 상세를 연결할 공간입니다. 첨부·OCR·자동 분류는 추후 제공됩니다.</small></section>
        </article>):<p className="empty">검색 조건에 맞는 예시 거래가 없습니다.</p>}</section>
      </>:<section className="placeholder"><h1>{page}</h1><p>이 화면은 구현 계획에 따라 순서대로 연결합니다.</p>{import.meta.env.DEV&&<a href="/prototype/index.html">전체 디자인 목업 보기 →</a>}</section>}
      <footer><span role="status">API {health==='loading'?'확인 중':health==='ready'?'연결됨 · DB 미구성':'연결 실패'}</span>{health==='failed'&&<button onClick={()=>setRetry(value=>value+1)}>다시 확인</button>}<span>LAN 배포·PIN 인증은 아직 미구현</span></footer>
    </main>
  </>;
}
createRoot(document.getElementById('root')!).render(<React.StrictMode><App/></React.StrictMode>);
