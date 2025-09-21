const mongoose = require('mongoose');
const express = require('express');
const cors = require('cors');
require('dotenv').config();

// 모델 import
const { Todo } = require('./models');

// 라우터 import
const todoRoutes = require('./routes/todoRoutes');
const displayRoutes = require('./routes/displayRoutes');

const app = express();
const PORT = process.env.PORT || 5000;

// MongoDB 연결 설정
const MONGODB_URI = process.env.MONGODB_URI || 'mongodb://localhost:27017/todo-backend';

// 환경변수 디버깅
console.log('🔍 환경변수 디버깅:');
console.log('MONGODB_URI 읽힘:', process.env.MONGODB_URI ? 'YES' : 'NO');
console.log('MONGODB_URI 길이:', process.env.MONGODB_URI ? process.env.MONGODB_URI.length : 0);
console.log('최종 사용 URI:', MONGODB_URI.substring(0, 50) + '...');


// 미들웨어 설정
app.use(cors());
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// MongoDB 연결 함수
async function connectToMongoDB() {
  try {
    console.log('🔄 MongoDB 연결 시도 중...');
    console.log(`📍 연결 URI: ${MONGODB_URI.substring(0, 30)}...`);
    
    await mongoose.connect(MONGODB_URI, {
      useNewUrlParser: true,
      useUnifiedTopology: true,
    });
    
    console.log('✅ MongoDB 연결 성공!');
    console.log(`📊 데이터베이스: ${mongoose.connection.name}`);
    console.log(`🔗 호스트: ${mongoose.connection.host}`);
    console.log(`🔗 포트: ${mongoose.connection.port}`);
    console.log(`🔗 연결 상태: ${mongoose.connection.readyState}`);
    
    // 연결 이벤트 리스너
    mongoose.connection.on('connected', () => {
      console.log('🟢 MongoDB 연결됨');
    });
    
    mongoose.connection.on('error', (err) => {
      console.error('❌ MongoDB 연결 오류:', err);
    });
    
    mongoose.connection.on('disconnected', () => {
      console.log('🔴 MongoDB 연결 끊어짐');
    });
    
  } catch (error) {
    console.error('❌ MongoDB 연결 실패:', error.message);
    process.exit(1);
  }
}

// 기본 라우트
app.get('/', (req, res) => {
  res.json({
    message: 'Todo Backend API가 정상적으로 실행 중입니다!',
    version: '1.0.0',
    port: PORT,
    database: mongoose.connection.readyState === 1 ? 'Connected' : 'Disconnected',
    timestamp: new Date().toISOString(),
    endpoints: {
      todos: '/api/todos',
      display: '/api/display'
    }
  });
});

// API 라우터 연결
app.use('/api/todos', todoRoutes);
app.use('/api/display', displayRoutes);


// 서버 시작 함수
async function startServer() {
  try {
    // MongoDB 연결
    await connectToMongoDB();
    
    // 서버 시작
    app.listen(PORT, () => {
      console.log(`🚀 서버가 포트 ${PORT}에서 실행 중입니다`);
      console.log(`🌐 http://localhost:${PORT}에서 확인할 수 있습니다`);
      console.log(`📅 시작 시간: ${new Date().toLocaleString()}`);
    });
    
  } catch (error) {
    console.error('❌ 서버 시작 실패:', error.message);
    process.exit(1);
  }
}

// Graceful shutdown 처리
process.on('SIGINT', async () => {
  console.log('\n🛑 서버 종료 중...');
  try {
    await mongoose.connection.close();
    console.log('✅ MongoDB 연결 종료됨');
    process.exit(0);
  } catch (error) {
    console.error('❌ 종료 중 오류:', error.message);
    process.exit(1);
  }
});

// 서버 시작
startServer();

module.exports = app;
