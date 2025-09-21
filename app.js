const express = require('express');
const cors = require('cors');
require('dotenv').config();

const app = express();
const PORT = process.env.PORT || 3000;

// 미들웨어 설정
app.use(cors());
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// 기본 라우트
app.get('/', (req, res) => {
  res.json({
    message: 'Todo Backend API가 정상적으로 실행 중입니다!',
    version: '1.0.0',
    timestamp: new Date().toISOString()
  });
});

// Todo 관련 라우트 (기본 구조)
app.get('/api/todos', (req, res) => {
  res.json({
    message: 'Todo 목록을 가져옵니다',
    todos: []
  });
});

app.post('/api/todos', (req, res) => {
  res.json({
    message: '새로운 Todo를 생성합니다',
    todo: req.body
  });
});

// 서버 시작
app.listen(PORT, () => {
  console.log(`서버가 포트 ${PORT}에서 실행 중입니다`);
  console.log(`http://localhost:${PORT}에서 확인할 수 있습니다`);
});

module.exports = app;
