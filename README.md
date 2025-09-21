# Todo Backend

Node.js와 Express를 사용한 Todo 백엔드 API 서버입니다.

## 설치 및 실행

### 1. 의존성 설치
```bash
npm install
```

### 2. 서버 실행
```bash
# 개발 모드 (nodemon 사용)
npm run dev

# 프로덕션 모드
npm start
```

### 3. 서버 확인
브라우저에서 `http://localhost:3000`에 접속하여 서버가 정상적으로 실행되는지 확인할 수 있습니다.

## API 엔드포인트

### 기본 정보
- `GET /` - 서버 상태 확인

### Todo 관련
- `GET /api/todos` - Todo 목록 조회
- `POST /api/todos` - 새로운 Todo 생성

## 사용된 기술

- **Node.js** - JavaScript 런타임
- **Express** - 웹 프레임워크
- **CORS** - Cross-Origin Resource Sharing 지원
- **dotenv** - 환경 변수 관리
- **nodemon** - 개발 시 자동 재시작

## 프로젝트 구조

```
todo-backend/
├── app.js              # 메인 서버 파일
├── package.json        # 프로젝트 설정 및 의존성
├── .gitignore         # Git 무시 파일 목록
└── README.md          # 프로젝트 설명서
```

## 개발 환경 설정

1. Node.js가 설치되어 있는지 확인하세요
2. 프로젝트 디렉토리로 이동하세요
3. `npm install`로 의존성을 설치하세요
4. `npm run dev`로 개발 서버를 시작하세요

## 다음 단계

- 데이터베이스 연결 (MongoDB, PostgreSQL 등)
- Todo CRUD 기능 완성
- 사용자 인증 시스템
- API 문서화 (Swagger 등)
- 테스트 코드 작성
