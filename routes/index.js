// 모든 라우터를 한 곳에서 관리하는 인덱스 파일

const todoRoutes = require('./todoRoutes');
const displayRoutes = require('./displayRoutes');

// 라우터들을 객체로 내보내기
module.exports = {
  todoRoutes,
  displayRoutes
};

// 개별 라우터도 내보내기 (선택사항)
module.exports.todoRoutes = todoRoutes;
module.exports.displayRoutes = displayRoutes;
