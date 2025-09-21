const express = require('express');
const router = express.Router();
const { Todo } = require('../models');

// 할일 생성 라우터
router.post('/', async (req, res) => {
  try {
    const { title, description, priority, category, dueDate, userId } = req.body;
    
    // 필수 필드 검증
    if (!title || title.trim() === '') {
      return res.status(400).json({
        success: false,
        message: '할일 제목은 필수입니다',
        errors: {
          title: '제목을 입력해주세요'
        }
      });
    }
    
    // 제목 길이 검증
    if (title.length > 100) {
      return res.status(400).json({
        success: false,
        message: '할일 제목은 100자 이하로 입력해주세요',
        errors: {
          title: '제목이 너무 깁니다 (최대 100자)'
        }
      });
    }
    
    // 설명 길이 검증
    if (description && description.length > 500) {
      return res.status(400).json({
        success: false,
        message: '할일 설명은 500자 이하로 입력해주세요',
        errors: {
          description: '설명이 너무 깁니다 (최대 500자)'
        }
      });
    }
    
    // 우선순위 검증
    const validPriorities = ['low', 'medium', 'high'];
    if (priority && !validPriorities.includes(priority)) {
      return res.status(400).json({
        success: false,
        message: '올바른 우선순위를 선택해주세요',
        errors: {
          priority: '우선순위는 low, medium, high 중 하나여야 합니다'
        }
      });
    }
    
    // 카테고리 길이 검증
    if (category && category.length > 50) {
      return res.status(400).json({
        success: false,
        message: '카테고리는 50자 이하로 입력해주세요',
        errors: {
          category: '카테고리가 너무 깁니다 (최대 50자)'
        }
      });
    }
    
    // 마감일 검증
    let parsedDueDate = null;
    if (dueDate) {
      parsedDueDate = new Date(dueDate);
      if (isNaN(parsedDueDate.getTime())) {
        return res.status(400).json({
          success: false,
          message: '올바른 마감일 형식을 입력해주세요',
          errors: {
            dueDate: '유효한 날짜 형식이 아닙니다'
          }
        });
      }
      
      // 마감일이 현재 시간보다 이전인지 확인
      if (parsedDueDate <= new Date()) {
        return res.status(400).json({
          success: false,
          message: '마감일은 현재 시간보다 늦어야 합니다',
          errors: {
            dueDate: '마감일을 미래로 설정해주세요'
          }
        });
      }
    }
    
    // 사용자 ID는 선택사항으로 처리 (사용자 관리 기능이 없는 경우)
    
    // 새 할일 생성
    const todoData = {
      title: title.trim(),
      description: description ? description.trim() : undefined,
      priority: priority || 'medium',
      category: category ? category.trim() : undefined,
      dueDate: parsedDueDate
    };
    
    // 사용자 ID가 제공된 경우 추가
    if (userId) {
      todoData.user = userId;
    }
    
    const todo = new Todo(todoData);
    await todo.save();
    
    // 생성된 할일을 다시 조회하여 가상 필드 포함
    const createdTodo = await Todo.findById(todo._id);
    
    res.status(201).json({
      success: true,
      message: '할일이 성공적으로 생성되었습니다',
      todo: createdTodo,
      metadata: {
        createdAt: todo.createdAt,
        isUrgent: createdTodo.isUrgent,
        daysUntilDue: createdTodo.daysUntilDue
      }
    });
    
  } catch (error) {
    console.error('할일 생성 오류:', error);
    
    // Mongoose 유효성 검사 오류 처리
    if (error.name === 'ValidationError') {
      const errors = {};
      Object.keys(error.errors).forEach(key => {
        errors[key] = error.errors[key].message;
      });
      
      return res.status(400).json({
        success: false,
        message: '입력 데이터가 올바르지 않습니다',
        errors: errors
      });
    }
    
    res.status(500).json({
      success: false,
      message: '할일 생성 중 서버 오류가 발생했습니다',
      error: process.env.NODE_ENV === 'development' ? error.message : '내부 서버 오류'
    });
  }
});

// 모든 할일 조회
router.get('/', async (req, res) => {
  try {
    const { completed, priority, category, userId, limit, page, sort } = req.query;
    let filter = {};
    
    // 필터 설정
    if (completed !== undefined) {
      filter.completed = completed === 'true';
    }
    if (priority) {
      filter.priority = priority;
    }
    if (category) {
      filter.category = category;
    }
    if (userId) {
      filter.user = userId;
    }
    
    // 정렬 설정
    let sortOption = { createdAt: -1 }; // 기본: 최신순
    if (sort) {
      switch (sort) {
        case 'title':
          sortOption = { title: 1 };
          break;
        case 'priority':
          sortOption = { priority: 1, createdAt: -1 };
          break;
        case 'dueDate':
          sortOption = { dueDate: 1 };
          break;
        case 'oldest':
          sortOption = { createdAt: 1 };
          break;
      }
    }
    
    // 페이지네이션 설정
    const pageNum = parseInt(page) || 1;
    const limitNum = parseInt(limit) || 10;
    const skip = (pageNum - 1) * limitNum;
    
    // 할일 조회
    const todos = await Todo.find(filter)
      .sort(sortOption)
      .skip(skip)
      .limit(limitNum);
    
    // 전체 개수 조회 (페이지네이션용)
    const totalCount = await Todo.countDocuments(filter);
    const totalPages = Math.ceil(totalCount / limitNum);
    
    res.json({
      success: true,
      message: '할일 목록을 성공적으로 가져왔습니다',
      data: {
        todos: todos,
        pagination: {
          currentPage: pageNum,
          totalPages: totalPages,
          totalCount: totalCount,
          hasNextPage: pageNum < totalPages,
          hasPrevPage: pageNum > 1
        }
      }
    });
    
  } catch (error) {
    console.error('할일 목록 조회 오류:', error);
    res.status(500).json({
      success: false,
      message: '할일 목록을 가져오는 중 오류가 발생했습니다',
      error: process.env.NODE_ENV === 'development' ? error.message : '내부 서버 오류'
    });
  }
});

// 특정 할일 조회
router.get('/:id', async (req, res) => {
  try {
    const { id } = req.params;
    
    // ObjectId 형식 검증
    if (!id.match(/^[0-9a-fA-F]{24}$/)) {
      return res.status(400).json({
        success: false,
        message: '올바른 할일 ID 형식이 아닙니다'
      });
    }
    
    const todo = await Todo.findById(id);
    
    if (!todo) {
      return res.status(404).json({
        success: false,
        message: '해당 할일을 찾을 수 없습니다'
      });
    }
    
    res.json({
      success: true,
      message: '할일을 성공적으로 가져왔습니다',
      todo: todo
    });
    
  } catch (error) {
    console.error('할일 조회 오류:', error);
    res.status(500).json({
      success: false,
      message: '할일을 가져오는 중 오류가 발생했습니다',
      error: process.env.NODE_ENV === 'development' ? error.message : '내부 서버 오류'
    });
  }
});

// 할일 수정
router.put('/:id', async (req, res) => {
  try {
    const { id } = req.params;
    const { title, description, completed, priority, category, dueDate } = req.body;
    
    // ObjectId 형식 검증
    if (!id.match(/^[0-9a-fA-F]{24}$/)) {
      return res.status(400).json({
        success: false,
        message: '올바른 할일 ID 형식이 아닙니다'
      });
    }
    
    // 수정할 데이터 준비
    const updateData = {};
    const errors = {};
    
    if (title !== undefined) {
      if (!title || title.trim() === '') {
        errors.title = '제목을 입력해주세요';
      } else if (title.length > 100) {
        errors.title = '제목은 100자 이하로 입력해주세요';
      } else {
        updateData.title = title.trim();
      }
    }
    
    if (description !== undefined) {
      if (description && description.length > 500) {
        errors.description = '설명은 500자 이하로 입력해주세요';
      } else {
        updateData.description = description ? description.trim() : undefined;
      }
    }
    
    if (completed !== undefined) {
      updateData.completed = completed;
    }
    
    if (priority !== undefined) {
      const validPriorities = ['low', 'medium', 'high'];
      if (!validPriorities.includes(priority)) {
        errors.priority = '우선순위는 low, medium, high 중 하나여야 합니다';
      } else {
        updateData.priority = priority;
      }
    }
    
    if (category !== undefined) {
      if (category && category.length > 50) {
        errors.category = '카테고리는 50자 이하로 입력해주세요';
      } else {
        updateData.category = category ? category.trim() : undefined;
      }
    }
    
    if (dueDate !== undefined) {
      if (dueDate) {
        const parsedDueDate = new Date(dueDate);
        if (isNaN(parsedDueDate.getTime())) {
          errors.dueDate = '유효한 날짜 형식이 아닙니다';
        } else if (parsedDueDate <= new Date()) {
          errors.dueDate = '마감일을 미래로 설정해주세요';
        } else {
          updateData.dueDate = parsedDueDate;
        }
      } else {
        updateData.dueDate = undefined;
      }
    }
    
    // 오류가 있으면 반환
    if (Object.keys(errors).length > 0) {
      return res.status(400).json({
        success: false,
        message: '입력 데이터가 올바르지 않습니다',
        errors: errors
      });
    }
    
    // 할일 수정
    const todo = await Todo.findByIdAndUpdate(
      id,
      updateData,
      { new: true, runValidators: true }
    );
    
    if (!todo) {
      return res.status(404).json({
        success: false,
        message: '해당 할일을 찾을 수 없습니다'
      });
    }
    
    res.json({
      success: true,
      message: '할일이 성공적으로 수정되었습니다',
      todo: todo
    });
    
  } catch (error) {
    console.error('할일 수정 오류:', error);
    
    if (error.name === 'ValidationError') {
      const errors = {};
      Object.keys(error.errors).forEach(key => {
        errors[key] = error.errors[key].message;
      });
      
      return res.status(400).json({
        success: false,
        message: '입력 데이터가 올바르지 않습니다',
        errors: errors
      });
    }
    
    res.status(500).json({
      success: false,
      message: '할일 수정 중 오류가 발생했습니다',
      error: process.env.NODE_ENV === 'development' ? error.message : '내부 서버 오류'
    });
  }
});

// 할일 삭제
router.delete('/:id', async (req, res) => {
  try {
    const { id } = req.params;
    
    // ObjectId 형식 검증
    if (!id.match(/^[0-9a-fA-F]{24}$/)) {
      return res.status(400).json({
        success: false,
        message: '올바른 할일 ID 형식이 아닙니다'
      });
    }
    
    const todo = await Todo.findByIdAndDelete(id);
    
    if (!todo) {
      return res.status(404).json({
        success: false,
        message: '해당 할일을 찾을 수 없습니다'
      });
    }
    
    res.json({
      success: true,
      message: '할일이 성공적으로 삭제되었습니다',
      deletedTodo: {
        id: todo._id,
        title: todo.title,
        deletedAt: new Date()
      }
    });
    
  } catch (error) {
    console.error('할일 삭제 오류:', error);
    res.status(500).json({
      success: false,
      message: '할일 삭제 중 오류가 발생했습니다',
      error: process.env.NODE_ENV === 'development' ? error.message : '내부 서버 오류'
    });
  }
});

// 완료된 할일 조회
router.get('/status/completed', async (req, res) => {
  try {
    const { limit, page, sort } = req.query;
    
    const pageNum = parseInt(page) || 1;
    const limitNum = parseInt(limit) || 10;
    const skip = (pageNum - 1) * limitNum;
    
    let sortOption = { completedAt: -1 }; // 완료일 기준 내림차순
    if (sort === 'oldest') {
      sortOption = { completedAt: 1 };
    }
    
    const todos = await Todo.findCompleted()
      .sort(sortOption)
      .skip(skip)
      .limit(limitNum);
    
    const totalCount = await Todo.countDocuments({ completed: true });
    const totalPages = Math.ceil(totalCount / limitNum);
    
    res.json({
      success: true,
      message: '완료된 할일 목록을 성공적으로 가져왔습니다',
      data: {
        todos: todos,
        pagination: {
          currentPage: pageNum,
          totalPages: totalPages,
          totalCount: totalCount,
          hasNextPage: pageNum < totalPages,
          hasPrevPage: pageNum > 1
        }
      }
    });
    
  } catch (error) {
    console.error('완료된 할일 조회 오류:', error);
    res.status(500).json({
      success: false,
      message: '완료된 할일 목록을 가져오는 중 오류가 발생했습니다',
      error: process.env.NODE_ENV === 'development' ? error.message : '내부 서버 오류'
    });
  }
});

// 미완료 할일 조회
router.get('/status/incomplete', async (req, res) => {
  try {
    const { limit, page, sort } = req.query;
    
    const pageNum = parseInt(page) || 1;
    const limitNum = parseInt(limit) || 10;
    const skip = (pageNum - 1) * limitNum;
    
    let sortOption = { createdAt: -1 }; // 생성일 기준 내림차순
    if (sort === 'priority') {
      sortOption = { priority: 1, createdAt: -1 };
    } else if (sort === 'dueDate') {
      sortOption = { dueDate: 1 };
    }
    
    const todos = await Todo.findIncomplete()
      .sort(sortOption)
      .skip(skip)
      .limit(limitNum);
    
    const totalCount = await Todo.countDocuments({ completed: false });
    const totalPages = Math.ceil(totalCount / limitNum);
    
    res.json({
      success: true,
      message: '미완료 할일 목록을 성공적으로 가져왔습니다',
      data: {
        todos: todos,
        pagination: {
          currentPage: pageNum,
          totalPages: totalPages,
          totalCount: totalCount,
          hasNextPage: pageNum < totalPages,
          hasPrevPage: pageNum > 1
        }
      }
    });
    
  } catch (error) {
    console.error('미완료 할일 조회 오류:', error);
    res.status(500).json({
      success: false,
      message: '미완료 할일 목록을 가져오는 중 오류가 발생했습니다',
      error: process.env.NODE_ENV === 'development' ? error.message : '내부 서버 오류'
    });
  }
});

// 마감 임박 할일 조회
router.get('/status/urgent', async (req, res) => {
  try {
    const { limit, page } = req.query;
    
    const pageNum = parseInt(page) || 1;
    const limitNum = parseInt(limit) || 10;
    const skip = (pageNum - 1) * limitNum;
    
    const todos = await Todo.findUrgent()
      .sort({ dueDate: 1 }) // 마감일 기준 오름차순
      .skip(skip)
      .limit(limitNum);
    
    const threeDaysFromNow = new Date();
    threeDaysFromNow.setDate(threeDaysFromNow.getDate() + 3);
    
    const totalCount = await Todo.countDocuments({
      completed: false,
      dueDate: { $lte: threeDaysFromNow, $gte: new Date() }
    });
    const totalPages = Math.ceil(totalCount / limitNum);
    
    res.json({
      success: true,
      message: '마감 임박 할일 목록을 성공적으로 가져왔습니다',
      data: {
        todos: todos,
        pagination: {
          currentPage: pageNum,
          totalPages: totalPages,
          totalCount: totalCount,
          hasNextPage: pageNum < totalPages,
          hasPrevPage: pageNum > 1
        }
      }
    });
    
  } catch (error) {
    console.error('마감 임박 할일 조회 오류:', error);
    res.status(500).json({
      success: false,
      message: '마감 임박 할일 목록을 가져오는 중 오류가 발생했습니다',
      error: process.env.NODE_ENV === 'development' ? error.message : '내부 서버 오류'
    });
  }
});

// 할일 완료 처리
router.patch('/:id/complete', async (req, res) => {
  try {
    const { id } = req.params;
    
    // ObjectId 형식 검증
    if (!id.match(/^[0-9a-fA-F]{24}$/)) {
      return res.status(400).json({
        success: false,
        message: '올바른 할일 ID 형식이 아닙니다'
      });
    }
    
    const todo = await Todo.findById(id);
    
    if (!todo) {
      return res.status(404).json({
        success: false,
        message: '해당 할일을 찾을 수 없습니다'
      });
    }
    
    if (todo.completed) {
      return res.status(400).json({
        success: false,
        message: '이미 완료된 할일입니다'
      });
    }
    
    await todo.markAsCompleted();
    
    res.json({
      success: true,
      message: '할일이 완료 처리되었습니다',
      todo: todo
    });
    
  } catch (error) {
    console.error('할일 완료 처리 오류:', error);
    res.status(500).json({
      success: false,
      message: '할일 완료 처리 중 오류가 발생했습니다',
      error: process.env.NODE_ENV === 'development' ? error.message : '내부 서버 오류'
    });
  }
});

// 할일 미완료 처리
router.patch('/:id/incomplete', async (req, res) => {
  try {
    const { id } = req.params;
    
    // ObjectId 형식 검증
    if (!id.match(/^[0-9a-fA-F]{24}$/)) {
      return res.status(400).json({
        success: false,
        message: '올바른 할일 ID 형식이 아닙니다'
      });
    }
    
    const todo = await Todo.findById(id);
    
    if (!todo) {
      return res.status(404).json({
        success: false,
        message: '해당 할일을 찾을 수 없습니다'
      });
    }
    
    if (!todo.completed) {
      return res.status(400).json({
        success: false,
        message: '아직 완료되지 않은 할일입니다'
      });
    }
    
    await todo.markAsIncomplete();
    
    res.json({
      success: true,
      message: '할일이 미완료 처리되었습니다',
      todo: todo
    });
    
  } catch (error) {
    console.error('할일 미완료 처리 오류:', error);
    res.status(500).json({
      success: false,
      message: '할일 미완료 처리 중 오류가 발생했습니다',
      error: process.env.NODE_ENV === 'development' ? error.message : '내부 서버 오류'
    });
  }
});

module.exports = router;
