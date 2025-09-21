# Vibe Todo Backend

MongoDB Atlas와 연결된 완전한 Todo 관리 백엔드 API 서버입니다.

## 🚀 주요 기능

- ✅ **할일 CRUD**: 생성, 조회, 수정, 삭제
- 📊 **대시보드**: 통계 및 분석 데이터
- 🔍 **검색 기능**: 제목, 설명, 카테고리 검색
- 📅 **마감일 관리**: 우선순위, 마감 임박 알림
- 🏷️ **카테고리 분류**: 할일 분류 및 관리
- 📱 **RESTful API**: 완전한 REST API 지원

## 🛠️ 기술 스택

- **Node.js** - JavaScript 런타임
- **Express.js** - 웹 프레임워크
- **MongoDB Atlas** - 클라우드 데이터베이스
- **Mongoose** - MongoDB ODM
- **CORS** - Cross-Origin Resource Sharing
- **dotenv** - 환경 변수 관리

## 📦 설치 및 실행

### 1. 저장소 클론
```bash
git clone https://github.com/ElviaChoi/vibe-todo-backend.git
cd vibe-todo-backend
```

### 2. 의존성 설치
```bash
npm install
```

### 3. 환경 변수 설정
`.env` 파일을 생성하고 다음 내용을 추가하세요:
```env
MONGODB_URI=mongodb+srv://사용자명:비밀번호@클러스터주소/데이터베이스명
PORT=5000
NODE_ENV=development
```

### 4. 서버 실행
```bash
# 개발 모드 (nodemon 사용)
npm run dev

# 프로덕션 모드
npm start
```

### 5. 서버 확인
브라우저에서 `http://localhost:5000`에 접속하여 API 상태를 확인할 수 있습니다.

## 📚 API 엔드포인트

### 기본 정보
- `GET /` - 서버 상태 확인

### Todo 관리 API (`/api/todos`)
- `GET /api/todos` - 모든 할일 조회 (필터링 지원)
- `GET /api/todos/:id` - 특정 할일 조회
- `POST /api/todos` - 새로운 할일 생성
- `PUT /api/todos/:id` - 할일 수정
- `DELETE /api/todos/:id` - 할일 삭제
- `GET /api/todos/status/completed` - 완료된 할일 조회
- `GET /api/todos/status/incomplete` - 미완료 할일 조회
- `GET /api/todos/status/urgent` - 마감 임박 할일 조회
- `PATCH /api/todos/:id/complete` - 할일 완료 처리
- `PATCH /api/todos/:id/incomplete` - 할일 미완료 처리

### 표시 및 통계 API (`/api/display`)
- `GET /api/display/dashboard` - 대시보드 통계
- `GET /api/display/list` - 가공된 할일 목록
- `GET /api/display/search` - 할일 검색
- `GET /api/display/detail/:id` - 할일 상세 정보
- `GET /api/display/categories` - 카테고리별 통계
- `GET /api/display/priorities` - 우선순위별 통계
- `GET /api/display/timeline` - 시간대별 통계

## 💾 데이터 모델

### Todo 스키마
```javascript
{
  title: String,           // 할일 제목 (필수, 최대 100자)
  description: String,     // 설명 (최대 500자)
  completed: Boolean,      // 완료 상태 (기본값: false)
  priority: String,        // 우선순위 (low, medium, high)
  category: String,        // 카테고리 (최대 50자)
  dueDate: Date,          // 마감일
  createdAt: Date,        // 생성일
  updatedAt: Date,        // 수정일
  completedAt: Date       // 완료일 (자동 설정)
}
```

## 📁 프로젝트 구조

```
vibe-todo-backend/
├── index.js              # 메인 서버 파일
├── models/
│   ├── Todo.js          # Todo 데이터 모델
│   └── index.js         # 모델 통합 관리
├── routes/
│   ├── todoRoutes.js    # Todo API 라우터
│   ├── displayRoutes.js # 표시 및 통계 라우터
│   └── index.js         # 라우터 통합 관리
├── package.json         # 프로젝트 설정 및 의존성
├── .env                 # 환경 변수 (로컬)
├── .gitignore          # Git 무시 파일 목록
└── README.md           # 프로젝트 설명서
```

## 🔧 사용 예시

### 할일 생성
```javascript
const response = await fetch('http://localhost:5000/api/todos', {
  method: 'POST',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify({
    title: '프로젝트 완료하기',
    description: 'React 앱 개발 완료',
    priority: 'high',
    category: '업무',
    dueDate: '2024-12-25T18:00:00.000Z'
  })
});
```

### 할일 목록 조회
```javascript
const response = await fetch('http://localhost:5000/api/display/list?view=urgent&limit=10');
const data = await response.json();
console.log(data.todos);
```

## 🔒 보안

- 환경 변수를 통한 민감한 정보 보호
- .env 파일은 Git에 커밋되지 않음
- CORS 설정으로 안전한 API 접근
- MongoDB Atlas의 네트워크 보안 활용

## 📈 성능

- MongoDB 인덱스 최적화
- 페이지네이션 지원
- 효율적인 데이터베이스 쿼리
- 메모리 효율적인 데이터 처리

## 🤝 기여하기

1. Fork the Project
2. Create your Feature Branch (`git checkout -b feature/AmazingFeature`)
3. Commit your Changes (`git commit -m 'Add some AmazingFeature'`)
4. Push to the Branch (`git push origin feature/AmazingFeature`)
5. Open a Pull Request

## 📄 라이선스

이 프로젝트는 ISC 라이선스 하에 배포됩니다.
