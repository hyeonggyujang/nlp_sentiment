# Personal Finance & Purchase Intelligence — ChatGPT Project Starter

**개정일:** 2026-11-07  
**상태:** 웹앱 전환 결정 반영 / 설계 진행 / 구현 미착수  
**프로젝트 이름:** `Personal Finance & Purchase Intelligence`

## 최신 운영 결정 — 2026-11-07

로그인 없이 집 내부 네트워크에서만 사용한다. Raspberry Pi 3가 호스팅 서버이며 OS 설치가 필요하다. V0.1은 USD 전용이다. 이전 개인 로그인/멤버십 및 클라우드 배포 방향은 대체되었다. 준비 상태는 `../docs/V0_1_SETUP.md`를 확인한다.

## 목적
일상에서 실제로 사용할 **반응형 웹 기반 개인·가구 재무 관리 앱**을 개발한다. 사용자는 iPhone/Mac, 배우자는 기타 OS/기기를 사용하므로 **어떤 최신 브라우저에서도 이용할 수 있어야 한다**. 필요하면 후속 단계에서 PWA 설치 경험을 제공한다. 별도 iOS/Android 앱은 초기 요구사항이 아니다.

제품의 주인공은 계좌·거래·예산·재무 분석이다. 영수증 OCR, 구매 계획, 위시리스트, 가격 추적 및 개인화된 AI Purchase Intelligence는 **Finance Core와 자연스럽게 연결하는 확장 기능**이다. 과거 `Simpler Budget App`과는 별개의 코드베이스다.

## ChatGPT 프로젝트에 등록/갱신
1. ChatGPT 프로젝트 `Personal Finance & Purchase Intelligence`를 생성하거나 이미 만들었다면 연다.
2. 프로젝트 지침(Instructions)을 **이번 버전의 `PROJECT_INSTRUCTIONS.md` 전체**로 교체한다.
3. 프로젝트 소스에 기존 문서 대신 이번 버전 `PROJECT_CONTEXT.md`, `ARCHITECTURE_AND_DATA_MODEL.md`, `ROADMAP_AND_DECISIONS.md`를 넣는다. 중복되고 상충하는 옛 버전은 제거하거나 명확히 'superseded'로 표시한다.
4. 해당 프로젝트로 원래 대화를 이동할 수 있다면 이동해 의사결정 배경을 보존한다.
5. 다음 작업은 `ROADMAP_AND_DECISIONS.md`의 V0.1부터 시작한다.

**중요:** 이 파일 묶음이 생성되었다고 해서 ChatGPT 계정의 실제 프로젝트 설정이 자동으로 변경된 것은 아니다. 프로젝트 UI에서 수동 적용이 필요하다.

## 구성
- `PROJECT_INSTRUCTIONS.md`: ChatGPT 프로젝트 지침에 붙여 넣을 내용
- `PROJECT_CONTEXT.md`: 제품 비전·사용자 환경·확정된 결정·범위·제약
- `ARCHITECTURE_AND_DATA_MODEL.md`: 웹 아키텍처·멀티 사용자 도메인·무결성·보안
- `ROADMAP_AND_DECISIONS.md`: 단계별 범위·수용 기준·결정 기록·미결정 항목

이 문서에서는 **확정된 요구사항**, **권장 기술 선택**, **아직 합의되지 않은 사항**을 구별한다.
