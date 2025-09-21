// 모든 모델을 한 곳에서 관리하는 인덱스 파일

const Todo = require('./Todo');

// 모델들을 객체로 내보내기
module.exports = {
  Todo
};

// 개별 모델도 내보내기 (선택사항)
module.exports.Todo = Todo;
