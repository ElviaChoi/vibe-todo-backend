const mongoose = require('mongoose');

// Todo 스키마 정의
const todoSchema = new mongoose.Schema({
  // 사용자 참조 (선택 - 사용자 관리가 필요한 경우)
  user: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: false // 사용자 관리가 필요 없는 경우 false로 설정
  },
  
  // 할일 제목 (필수)
  title: {
    type: String,
    required: [true, '할일 제목은 필수입니다'],
    trim: true,
    maxlength: [100, '제목은 100자 이하로 입력해주세요']
  },
  
  // 할일 설명 (선택)
  description: {
    type: String,
    trim: true,
    maxlength: [500, '설명은 500자 이하로 입력해주세요']
  },
  
  // 완료 상태 (기본값: false)
  completed: {
    type: Boolean,
    default: false
  },
  
  // 우선순위 (낮음, 보통, 높음)
  priority: {
    type: String,
    enum: ['low', 'medium', 'high'],
    default: 'medium'
  },
  
  // 카테고리/태그
  category: {
    type: String,
    trim: true,
    maxlength: [50, '카테고리는 50자 이하로 입력해주세요']
  },
  
  // 마감일
  dueDate: {
    type: Date,
    validate: {
      validator: function(value) {
        return !value || value > new Date();
      },
      message: '마감일은 현재 시간보다 늦어야 합니다'
    }
  },
  
  // 생성일
  createdAt: {
    type: Date,
    default: Date.now
  },
  
  // 수정일
  updatedAt: {
    type: Date,
    default: Date.now
  },
  
  // 완료일
  completedAt: {
    type: Date
  }
}, {
  // 옵션 설정
  timestamps: true, // createdAt, updatedAt 자동 관리
  versionKey: false // __v 필드 제거
});

// 인덱스 설정 (검색 성능 향상)
todoSchema.index({ title: 'text', description: 'text' }); // 텍스트 검색용
todoSchema.index({ completed: 1 }); // 완료 상태별 조회용
todoSchema.index({ priority: 1 }); // 우선순위별 조회용
todoSchema.index({ dueDate: 1 }); // 마감일별 조회용
todoSchema.index({ createdAt: -1 }); // 최신순 조회용

// 완료 상태 변경 시 completedAt 자동 설정
todoSchema.pre('save', function(next) {
  if (this.isModified('completed')) {
    if (this.completed && !this.completedAt) {
      this.completedAt = new Date();
    } else if (!this.completed) {
      this.completedAt = undefined;
    }
  }
  this.updatedAt = new Date();
  next();
});

// 가상 필드: 마감까지 남은 시간
todoSchema.virtual('daysUntilDue').get(function() {
  if (!this.dueDate) return null;
  const now = new Date();
  const diffTime = this.dueDate - now;
  const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));
  return diffDays;
});

// 가상 필드: 마감 임박 여부 (3일 이내)
todoSchema.virtual('isUrgent').get(function() {
  return this.dueDate && this.daysUntilDue <= 3 && this.daysUntilDue >= 0;
});

// JSON 변환 시 가상 필드 포함
todoSchema.set('toJSON', { virtuals: true });
todoSchema.set('toObject', { virtuals: true });

// 인스턴스 메서드: 할일 완료
todoSchema.methods.markAsCompleted = function() {
  this.completed = true;
  this.completedAt = new Date();
  return this.save();
};

// 인스턴스 메서드: 할일 미완료로 변경
todoSchema.methods.markAsIncomplete = function() {
  this.completed = false;
  this.completedAt = undefined;
  return this.save();
};

// 정적 메서드: 완료된 할일 조회
todoSchema.statics.findCompleted = function() {
  return this.find({ completed: true });
};

// 정적 메서드: 미완료 할일 조회
todoSchema.statics.findIncomplete = function() {
  return this.find({ completed: false });
};

// 정적 메서드: 우선순위별 조회
todoSchema.statics.findByPriority = function(priority) {
  return this.find({ priority: priority });
};

// 정적 메서드: 마감 임박 할일 조회 (3일 이내)
todoSchema.statics.findUrgent = function() {
  const threeDaysFromNow = new Date();
  threeDaysFromNow.setDate(threeDaysFromNow.getDate() + 3);
  
  return this.find({
    completed: false,
    dueDate: { $lte: threeDaysFromNow, $gte: new Date() }
  });
};

// 모델 생성 및 내보내기
const Todo = mongoose.model('Todo', todoSchema);

module.exports = Todo;
