# Fitness Tracker — 개인 운동 관리 웹사이트

React + TypeScript + Tailwind CSS + Supabase(PostgreSQL) 로 만든 개인 운동 분석 서비스입니다.
ChatGPT가 Supabase에 넣는 기록을 **Realtime** 으로 바로 반영하고, 사이트에서도 기록을 추가·수정할 수 있습니다.

- 모든 날짜 계산은 **한국 시간(Asia/Seoul)** 기준
- 운동 기록은 **Supabase에만 저장** (localStorage 는 다크/라이트 테마 설정에만 사용)
- 가짜/샘플 데이터 없음 — 비어 있는 값은 비어 있는 그대로 표시
- 모바일 하단 탭 / PC 사이드바, 다크·라이트 모드

---

## 1. 실제 스키마 확인 결과 (2026-12-05, 읽기 전용 조회)

| 테이블 | 주요 컬럼 | 비고 |
|---|---|---|
| workout_sessions | workout_date, kind(strength/running/swimming/walking/rest), title, status(completed/planned/skipped), notes | UNIQUE(workout_date, kind, title) |
| strength_logs | session_id, exercise, weight_kg, reps, sets, duration_seconds, rest_seconds, rir, notes | UNIQUE(session_id, exercise) |
| running_logs | session_id(PK), distance_km, duration_seconds, pace_seconds_per_km, avg_hr, max_hr, cadence, vo2max, elevation_m, notes | |
| training_plans | workout_date, title, details, status(planned/completed/skipped) | |
| body_metrics | measured_date, weight_kg, skeletal_muscle_kg, body_fat_pct, notes | |
| race_records | race_date, name, distance_km, official_seconds(필수), notes | |
| training_goals | title, details, target_date, active | |

- **RLS: 7개 테이블 모두 이미 활성화**. `user_id = auth.uid()` 정책(근력·러닝 로그는 세션 소유자 기준)이 걸려 있습니다.
- `user_id` 기본값은 `auth.uid()` 이고 NULL 허용입니다.
- 확인 시점 데이터: workout_sessions 1건, strength_logs 9건 — **모두 user_id 가 NULL** → 로그인해도 보이지 않는 상태.
- Realtime publication 에 등록된 테이블 없음 → 실시간 이벤트가 오지 않는 상태.

## 2. 추가 SQL (먼저 검토 후 실행)

기존 테이블·컬럼·데이터는 **삭제·변경하지 않는 추가형 변경**만 담았습니다. 실행하지 않아도 사이트는 작동하며, 해당 기능은 "이름/제목 기반 추정" 또는 "요청서 기본값"으로 동작합니다.

### `supabase/01_additive_schema.sql`

| 변경 | 이유 |
|---|---|
| `exercise_catalog` 테이블 (+RLS) | 덤벨 한 손/바벨 총중량 구분, 운동 부위, 더블 프로그레션 목표(반복 범위·RIR·증량 단위)를 종목 단위로 저장 |
| `user_settings` 테이블 (+RLS) | 목표 체중 77kg, 주 3/2/2 구성, 8주 블록 시작일 저장 |
| `running_logs.run_type` (NULL 허용) | E런/T런/인터벌/롱런/레이스 |
| `training_plans.kind` (NULL 허용) | 캘린더 색상, 휴식 계획의 달성 계산 |
| `training_goals.category` (NULL 허용) | 대회 목표 구분 → D-day (race_records 는 공식 기록 필수라 미래 대회를 넣을 수 없음) |
| Realtime publication 등록 | ChatGPT 변경 사항 즉시 반영 |

### `supabase/02_claim_ownership.sql` — 계정 생성 **후** 실행

1. 파일 상단 `v_email` 을 본인 로그인 이메일로 변경
2. `user_id IS NULL` 인 행만 내 계정으로 연결 (다른 사람 소유 행은 건드리지 않음)
3. **소유자 자동 채움 트리거** 설치: ChatGPT 등 서버 측 연동이 `user_id` 없이 INSERT 해도 내 계정으로 채워짐 (없으면 이후 ChatGPT 기록이 사이트에서 계속 안 보임)

> 권장 실행 순서: `01` → 사이트에서 회원가입 → `02`.
> 개인용이므로 이후 Supabase → Authentication → Sign In / Providers 에서 **새 회원가입 허용을 끄는 것**을 권장합니다.

## 3. 로컬 실행

```bash
npm install
cp .env.example .env    # 값 채우기
npm run dev             # http://localhost:5173
```

`.env`

```
VITE_SUPABASE_URL=https://toseliqoagxelfdbveoy.supabase.co
VITE_SUPABASE_PUBLISHABLE_KEY=sb_publishable_...
```

- Publishable 키: Supabase 대시보드 → Project Settings → **API Keys** (구버전 프로젝트라면 `anon` 키도 동작, 변수명 `VITE_SUPABASE_ANON_KEY` 도 인식)
- **Secret / service_role 키는 절대 넣지 마세요.** 코드에서 감지하면 실행을 중단합니다.
- `.env` 는 `.gitignore` 에 포함되어 있습니다.

### Supabase Auth 설정

- Authentication → URL Configuration → **Site URL** 을 배포 주소(예: `https://내-프로젝트.vercel.app`)로, Redirect URLs 에 `http://localhost:5173` 도 추가
- 이메일 인증을 켜 두었다면 가입 후 메일의 링크를 눌러야 로그인됩니다.

## 4. GitHub + Vercel 배포

```bash
git init && git add . && git commit -m "fitness tracker"
git branch -M main
git remote add origin https://github.com/<계정>/fitness-tracker.git
git push -u origin main
```

1. https://vercel.com → **Add New → Project** → GitHub 저장소 Import
2. Framework Preset: **Vite** (자동 인식) · Build Command `npm run build` · Output `dist`
3. **Environment Variables** 에 `VITE_SUPABASE_URL`, `VITE_SUPABASE_PUBLISHABLE_KEY` 추가 → Deploy
4. 배포 주소를 Supabase Auth 의 Site URL / Redirect URLs 에 등록
5. `vercel.json` 의 rewrite 로 새로고침해도 `/calendar` 등 경로가 404 나지 않습니다.

## 5. 동기화 방식

- Supabase Realtime `postgres_changes` 로 모든 테이블 구독 → 변경 시 0.4초 디바운스 후 재조회
- 실시간 연결 실패/불가 시 **20초 재조회**, 연결 중에도 안전망으로 60초마다 재조회
- 탭 복귀·창 포커스·온라인 복귀 시 즉시 재조회, 헤더의 동기화 배지를 누르면 수동 재조회

## 6. ChatGPT 에서 기록할 때 맞춰 주면 좋은 규칙

ChatGPT 에 아래 규칙을 알려 두면 사이트 분석이 정확해집니다.

- 근력: `workout_sessions(kind='strength', status='completed')` 1행 + 종목별 `strength_logs` 1행 (같은 세션에 같은 종목 1행 — UNIQUE 제약)
- 덤벨 한 손 기준은 `notes` 에 "한 손 기준", 덤벨 1개는 "덤벨 하나" — 또는 `exercise_catalog.load_basis` 지정
- 모르는 값(세트 수, RIR 등)은 **NULL** 로 저장 (사이트도 임의로 채우지 않음)
- RIR 을 기록해야 더블 프로그레션의 **증량 판정**이 확정됩니다
- 러닝: `workout_sessions(kind='running')` + `running_logs`, 종류는 `run_type`(easy/tempo/interval/long/race)
- 휴식: `workout_sessions(kind='rest')` 또는 `training_plans(kind='rest')`
- 대회 예정: `training_goals(category='race', target_date=대회일)`, 완주 후 공식 기록은 `race_records`

## 7. 계산 규칙

| 항목 | 규칙 |
|---|---|
| 총 볼륨 | 중량 × 반복 × 세트 (하나라도 NULL 이면 계산 안 함). 덤벨 한 손 기준 종목은 한 손 중량 기준 |
| 지난 훈련 대비 | 같은 종목 직전 완료 기록과 중량·반복·세트·볼륨 비교. 중량↑반복↓처럼 섞이면 추정 1RM(Epley)으로 판정 |
| 더블 프로그레션 | 반복 ≥ 목표 상한 && RIR ≥ 목표 RIR → 증량(기본 덤벨 +2kg, 그 외 +2.5kg), 미달 → 같은 중량 반복 +1, RIR 미기록 → "RIR 확인" |
| 주간 달성률 | (min(근력, 3) + min(러닝, 2) + min(휴식, 2)) / 7. 휴식은 휴식 기록 또는 날짜가 지난 휴식 계획(그날 다른 운동 없음) |
| 캘린더 상태 | 계획: 같은 날 같은 제목/종류의 완료 기록 → 완료, 날짜 지남 → 미수행(휴식 계획은 완료), 미래 → 예정 |
| PR | 5km / 10km / 하프(±2%) — `race_records` 공식 기록 + `run_type='race'` 러닝 |
| 체지방량 | 체중 × 체지방률 (같은 측정에 두 값이 있을 때만) |
| 8주 블록 | `user_settings.block_start_date` 부터 8주. 없으면 첫 운동 기록일 기준(화면에 표시) |

## 8. 구조

```
src/
  lib/        supabase 클라이언트, 타입, KST 날짜, 계산 로직(domain.ts), 쓰기 API
  hooks/      useAuth, useData(조회·Realtime·재조회), useStrength, useTheme
  components/ Layout(사이드바·하단 탭), ui, charts(Recharts), forms
  pages/      Dashboard, Calendar, Strength, Overload, Running, Body, Settings, Login
supabase/     01_additive_schema.sql, 02_claim_ownership.sql
```
