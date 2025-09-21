const express = require('express');
const router = express.Router();
const { Todo } = require('../models');

// 대시보드용 할일 통계 조회
router.get('/dashboard', async (req, res) => {
  try {
    const { userId } = req.query;
    let filter = {};
    
    if (userId) {
      filter.user = userId;
    }
    
    // 기본 통계 조회
    const [
      totalTodos,
      completedTodos,
      incompleteTodos,
      urgentTodos,
      todosByPriority,
      todosByCategory,
      recentTodos,
      upcomingTodos
    ] = await Promise.all([
      // 전체 할일 수
      Todo.countDocuments(filter),
      
      // 완료된 할일 수
      Todo.countDocuments({ ...filter, completed: true }),
      
      // 미완료 할일 수
      Todo.countDocuments({ ...filter, completed: false }),
      
      // 마감 임박 할일 수 (3일 이내)
      Todo.findUrgent().then(todos => 
        userId ? todos.filter(todo => todo.user && todo.user.toString() === userId) : todos
      ).then(todos => todos.length),
      
      // 우선순위별 할일 수
      Todo.aggregate([
        { $match: filter },
        { $group: { _id: '$priority', count: { $sum: 1 } } },
        { $sort: { _id: 1 } }
      ]),
      
      // 카테고리별 할일 수 (상위 10개)
      Todo.aggregate([
        { $match: { ...filter, category: { $exists: true, $ne: null } } },
        { $group: { _id: '$category', count: { $sum: 1 } } },
        { $sort: { count: -1 } },
        { $limit: 10 }
      ]),
      
      // 최근 생성된 할일 (5개)
      Todo.find(filter)
        .sort({ createdAt: -1 })
        .limit(5)
        .select('title completed priority category createdAt'),
      
      // 다가오는 마감일 할일 (5개)
      Todo.find({
        ...filter,
        completed: false,
        dueDate: { $gte: new Date() }
      })
        .sort({ dueDate: 1 })
        .limit(5)
        .select('title priority category dueDate daysUntilDue isUrgent')
    ]);
    
    // 완료율 계산
    const completionRate = totalTodos > 0 ? Math.round((completedTodos / totalTodos) * 100) : 0;
    
    // 우선순위별 데이터 정리
    const priorityStats = {
      low: todosByPriority.find(p => p._id === 'low')?.count || 0,
      medium: todosByPriority.find(p => p._id === 'medium')?.count || 0,
      high: todosByPriority.find(p => p._id === 'high')?.count || 0
    };
    
    res.json({
      success: true,
      message: '대시보드 통계를 성공적으로 가져왔습니다',
      data: {
        summary: {
          total: totalTodos,
          completed: completedTodos,
          incomplete: incompleteTodos,
          urgent: urgentTodos,
          completionRate: completionRate
        },
        priorityDistribution: priorityStats,
        topCategories: todosByCategory,
        recentTodos: recentTodos,
        upcomingTodos: upcomingTodos
      }
    });
    
  } catch (error) {
    console.error('대시보드 조회 오류:', error);
    res.status(500).json({
      success: false,
      message: '대시보드 데이터를 가져오는 중 오류가 발생했습니다',
      error: process.env.NODE_ENV === 'development' ? error.message : '내부 서버 오류'
    });
  }
});

// 할일 목록을 보기 좋게 정리해서 조회
router.get('/list', async (req, res) => {
  try {
    const { 
      userId, 
      completed, 
      priority, 
      category, 
      sort = 'createdAt',
      order = 'desc',
      limit = 20,
      page = 1,
      view = 'all' // all, completed, incomplete, urgent, today
    } = req.query;
    
    let filter = {};
    
    // 사용자 필터
    if (userId) {
      filter.user = userId;
    }
    
    // 뷰 타입에 따른 필터 설정
    switch (view) {
      case 'completed':
        filter.completed = true;
        break;
      case 'incomplete':
        filter.completed = false;
        break;
      case 'urgent':
        filter.completed = false;
        filter.dueDate = { 
          $lte: new Date(Date.now() + 3 * 24 * 60 * 60 * 1000), // 3일 후
          $gte: new Date() 
        };
        break;
      case 'today':
        const today = new Date();
        const tomorrow = new Date(today);
        tomorrow.setDate(tomorrow.getDate() + 1);
        filter.dueDate = { $gte: today, $lt: tomorrow };
        break;
      default:
        // 추가 필터들
        if (completed !== undefined) {
          filter.completed = completed === 'true';
        }
        break;
    }
    
    // 추가 필터
    if (priority) {
      filter.priority = priority;
    }
    if (category) {
      filter.category = category;
    }
    
    // 정렬 설정
    let sortOption = {};
    const sortOrder = order === 'asc' ? 1 : -1;
    
    switch (sort) {
      case 'title':
        sortOption = { title: sortOrder };
        break;
      case 'priority':
        sortOption = { priority: sortOrder, createdAt: -1 };
        break;
      case 'dueDate':
        sortOption = { dueDate: sortOrder };
        break;
      case 'completedAt':
        sortOption = { completedAt: sortOrder };
        break;
      default:
        sortOption = { createdAt: sortOrder };
    }
    
    // 페이지네이션
    const pageNum = parseInt(page);
    const limitNum = parseInt(limit);
    const skip = (pageNum - 1) * limitNum;
    
    // 할일 조회
    const [todos, totalCount] = await Promise.all([
      Todo.find(filter)
        .sort(sortOption)
        .skip(skip)
        .limit(limitNum),
      Todo.countDocuments(filter)
    ]);
    
    // 할일 데이터 가공
    const processedTodos = todos.map(todo => {
      const todoObj = todo.toObject();
      
      // 상태 라벨 추가
      todoObj.status = {
        isCompleted: todo.completed,
        isUrgent: todo.isUrgent,
        isOverdue: todo.dueDate && new Date() > todo.dueDate && !todo.completed
      };
      
      // 우선순위 한글 표시
      const priorityMap = {
        low: { label: '낮음', color: 'green' },
        medium: { label: '보통', color: 'yellow' },
        high: { label: '높음', color: 'red' }
      };
      todoObj.priorityInfo = priorityMap[todo.priority] || { label: '보통', color: 'yellow' };
      
      // 마감일 정보
      if (todo.dueDate) {
        const now = new Date();
        const due = new Date(todo.dueDate);
        const diffTime = due - now;
        const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));
        
        todoObj.dueDateInfo = {
          daysUntilDue: diffDays,
          isOverdue: diffDays < 0,
          isToday: diffDays === 0,
          isTomorrow: diffDays === 1,
          isThisWeek: diffDays >= 0 && diffDays <= 7
        };
      }
      
      return todoObj;
    });
    
    // 그룹별 통계
    const stats = {
      total: totalCount,
      completed: processedTodos.filter(t => t.status.isCompleted).length,
      incomplete: processedTodos.filter(t => !t.status.isCompleted).length,
      urgent: processedTodos.filter(t => t.status.isUrgent).length,
      overdue: processedTodos.filter(t => t.status.isOverdue).length
    };
    
    const totalPages = Math.ceil(totalCount / limitNum);
    
    res.json({
      success: true,
      message: '할일 목록을 성공적으로 가져왔습니다',
      data: {
        todos: processedTodos,
        stats: stats,
        pagination: {
          currentPage: pageNum,
          totalPages: totalPages,
          totalCount: totalCount,
          hasNextPage: pageNum < totalPages,
          hasPrevPage: pageNum > 1,
          limit: limitNum
        },
        filters: {
          view: view,
          completed: completed,
          priority: priority,
          category: category,
          sort: sort,
          order: order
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

// 할일 검색
router.get('/search', async (req, res) => {
  try {
    const { 
      q, // 검색어
      userId,
      completed,
      priority,
      category,
      limit = 20,
      page = 1
    } = req.query;
    
    if (!q || q.trim() === '') {
      return res.status(400).json({
        success: false,
        message: '검색어를 입력해주세요'
      });
    }
    
    let filter = {
      $or: [
        { title: { $regex: q, $options: 'i' } },
        { description: { $regex: q, $options: 'i' } },
        { category: { $regex: q, $options: 'i' } }
      ]
    };
    
    // 추가 필터
    if (userId) {
      filter.user = userId;
    }
    if (completed !== undefined) {
      filter.completed = completed === 'true';
    }
    if (priority) {
      filter.priority = priority;
    }
    if (category) {
      filter.category = category;
    }
    
    const pageNum = parseInt(page);
    const limitNum = parseInt(limit);
    const skip = (pageNum - 1) * limitNum;
    
    const [todos, totalCount] = await Promise.all([
      Todo.find(filter)
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(limitNum),
      Todo.countDocuments(filter)
    ]);
    
    // 검색 결과 하이라이트
    const processedTodos = todos.map(todo => {
      const todoObj = todo.toObject();
      
      // 검색어 하이라이트 (간단한 버전)
      if (todo.title.toLowerCase().includes(q.toLowerCase())) {
        todoObj.titleHighlighted = todo.title.replace(
          new RegExp(q, 'gi'), 
          `<mark>$&</mark>`
        );
      }
      
      if (todo.description && todo.description.toLowerCase().includes(q.toLowerCase())) {
        todoObj.descriptionHighlighted = todo.description.replace(
          new RegExp(q, 'gi'), 
          `<mark>$&</mark>`
        );
      }
      
      return todoObj;
    });
    
    const totalPages = Math.ceil(totalCount / limitNum);
    
    res.json({
      success: true,
      message: `"${q}"에 대한 검색 결과입니다`,
      data: {
        query: q,
        todos: processedTodos,
        pagination: {
          currentPage: pageNum,
          totalPages: totalPages,
          totalCount: totalCount,
          hasNextPage: pageNum < totalPages,
          hasPrevPage: pageNum > 1,
          limit: limitNum
        },
        filters: {
          completed: completed,
          priority: priority,
          category: category
        }
      }
    });
    
  } catch (error) {
    console.error('할일 검색 오류:', error);
    res.status(500).json({
      success: false,
      message: '검색 중 오류가 발생했습니다',
      error: process.env.NODE_ENV === 'development' ? error.message : '내부 서버 오류'
    });
  }
});

// 특정 할일 상세 정보 조회
router.get('/detail/:id', async (req, res) => {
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
    
    // 할일 상세 정보 가공
    const todoDetail = todo.toObject();
    
    // 상태 정보
    todoDetail.status = {
      isCompleted: todo.completed,
      isUrgent: todo.isUrgent,
      isOverdue: todo.dueDate && new Date() > todo.dueDate && !todo.completed
    };
    
    // 우선순위 정보
    const priorityMap = {
      low: { label: '낮음', color: 'green', icon: '🟢' },
      medium: { label: '보통', color: 'yellow', icon: '🟡' },
      high: { label: '높음', color: 'red', icon: '🔴' }
    };
    todoDetail.priorityInfo = priorityMap[todo.priority] || { label: '보통', color: 'yellow', icon: '🟡' };
    
    // 마감일 상세 정보
    if (todo.dueDate) {
      const now = new Date();
      const due = new Date(todo.dueDate);
      const diffTime = due - now;
      const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));
      
      todoDetail.dueDateInfo = {
        daysUntilDue: diffDays,
        isOverdue: diffDays < 0,
        isToday: diffDays === 0,
        isTomorrow: diffDays === 1,
        isThisWeek: diffDays >= 0 && diffDays <= 7,
        formatted: {
          date: due.toLocaleDateString('ko-KR'),
          time: due.toLocaleTimeString('ko-KR', { hour: '2-digit', minute: '2-digit' }),
          relative: diffDays < 0 ? `${Math.abs(diffDays)}일 지남` :
                   diffDays === 0 ? '오늘 마감' :
                   diffDays === 1 ? '내일 마감' :
                   `${diffDays}일 후 마감`
        }
      };
    }
    
    // 생성/수정 시간 정보
    todoDetail.timeInfo = {
      createdAt: {
        date: todo.createdAt.toLocaleDateString('ko-KR'),
        time: todo.createdAt.toLocaleTimeString('ko-KR'),
        relative: getRelativeTime(todo.createdAt)
      },
      updatedAt: {
        date: todo.updatedAt.toLocaleDateString('ko-KR'),
        time: todo.updatedAt.toLocaleTimeString('ko-KR'),
        relative: getRelativeTime(todo.updatedAt)
      }
    };
    
    if (todo.completedAt) {
      todoDetail.timeInfo.completedAt = {
        date: todo.completedAt.toLocaleDateString('ko-KR'),
        time: todo.completedAt.toLocaleTimeString('ko-KR'),
        relative: getRelativeTime(todo.completedAt)
      };
    }
    
    res.json({
      success: true,
      message: '할일 상세 정보를 성공적으로 가져왔습니다',
      todo: todoDetail
    });
    
  } catch (error) {
    console.error('할일 상세 조회 오류:', error);
    res.status(500).json({
      success: false,
      message: '할일 상세 정보를 가져오는 중 오류가 발생했습니다',
      error: process.env.NODE_ENV === 'development' ? error.message : '내부 서버 오류'
    });
  }
});

// 카테고리별 할일 통계
router.get('/categories', async (req, res) => {
  try {
    const { userId } = req.query;
    let matchFilter = {};
    
    if (userId) {
      matchFilter.user = userId;
    }
    
    const categoryStats = await Todo.aggregate([
      { $match: { ...matchFilter, category: { $exists: true, $ne: null } } },
      {
        $group: {
          _id: '$category',
          total: { $sum: 1 },
          completed: { $sum: { $cond: ['$completed', 1, 0] } },
          incomplete: { $sum: { $cond: ['$completed', 0, 1] } },
          urgent: {
            $sum: {
              $cond: [
                {
                  $and: [
                    { $eq: ['$completed', false] },
                    { $lte: ['$dueDate', new Date(Date.now() + 3 * 24 * 60 * 60 * 1000)] },
                    { $gte: ['$dueDate', new Date()] }
                  ]
                },
                1,
                0
              ]
            }
          }
        }
      },
      {
        $addFields: {
          completionRate: {
            $round: [
              { $multiply: [{ $divide: ['$completed', '$total'] }, 100] },
              1
            ]
          }
        }
      },
      { $sort: { total: -1 } }
    ]);
    
    res.json({
      success: true,
      message: '카테고리별 통계를 성공적으로 가져왔습니다',
      categories: categoryStats
    });
    
  } catch (error) {
    console.error('카테고리 통계 조회 오류:', error);
    res.status(500).json({
      success: false,
      message: '카테고리 통계를 가져오는 중 오류가 발생했습니다',
      error: process.env.NODE_ENV === 'development' ? error.message : '내부 서버 오류'
    });
  }
});

// 우선순위별 할일 통계
router.get('/priorities', async (req, res) => {
  try {
    const { userId } = req.query;
    let matchFilter = {};
    
    if (userId) {
      matchFilter.user = userId;
    }
    
    const priorityStats = await Todo.aggregate([
      { $match: matchFilter },
      {
        $group: {
          _id: '$priority',
          total: { $sum: 1 },
          completed: { $sum: { $cond: ['$completed', 1, 0] } },
          incomplete: { $sum: { $cond: ['$completed', 0, 1] } }
        }
      },
      {
        $addFields: {
          completionRate: {
            $round: [
              { $multiply: [{ $divide: ['$completed', '$total'] }, 100] },
              1
            ]
          },
          label: {
            $switch: {
              branches: [
                { case: { $eq: ['$_id', 'low'] }, then: '낮음' },
                { case: { $eq: ['$_id', 'medium'] }, then: '보통' },
                { case: { $eq: ['$_id', 'high'] }, then: '높음' }
              ],
              default: '보통'
            }
          },
          color: {
            $switch: {
              branches: [
                { case: { $eq: ['$_id', 'low'] }, then: 'green' },
                { case: { $eq: ['$_id', 'medium'] }, then: 'yellow' },
                { case: { $eq: ['$_id', 'high'] }, then: 'red' }
              ],
              default: 'yellow'
            }
          }
        }
      },
      { $sort: { _id: 1 } }
    ]);
    
    res.json({
      success: true,
      message: '우선순위별 통계를 성공적으로 가져왔습니다',
      priorities: priorityStats
    });
    
  } catch (error) {
    console.error('우선순위 통계 조회 오류:', error);
    res.status(500).json({
      success: false,
      message: '우선순위 통계를 가져오는 중 오류가 발생했습니다',
      error: process.env.NODE_ENV === 'development' ? error.message : '내부 서버 오류'
    });
  }
});

// 시간대별 할일 생성 통계 (최근 30일)
router.get('/timeline', async (req, res) => {
  try {
    const { userId, days = 30 } = req.query;
    let matchFilter = {};
    
    if (userId) {
      matchFilter.user = userId;
    }
    
    const daysAgo = new Date();
    daysAgo.setDate(daysAgo.getDate() - parseInt(days));
    matchFilter.createdAt = { $gte: daysAgo };
    
    const timelineStats = await Todo.aggregate([
      { $match: matchFilter },
      {
        $group: {
          _id: {
            year: { $year: '$createdAt' },
            month: { $month: '$createdAt' },
            day: { $dayOfMonth: '$createdAt' }
          },
          total: { $sum: 1 },
          completed: { $sum: { $cond: ['$completed', 1, 0] } }
        }
      },
      {
        $addFields: {
          date: {
            $dateFromParts: {
              year: '$_id.year',
              month: '$_id.month',
              day: '$_id.day'
            }
          }
        }
      },
      { $sort: { date: 1 } },
      {
        $project: {
          _id: 0,
          date: 1,
          total: 1,
          completed: 1,
          incomplete: { $subtract: ['$total', '$completed'] }
        }
      }
    ]);
    
    res.json({
      success: true,
      message: '시간대별 통계를 성공적으로 가져왔습니다',
      timeline: timelineStats
    });
    
  } catch (error) {
    console.error('시간대별 통계 조회 오류:', error);
    res.status(500).json({
      success: false,
      message: '시간대별 통계를 가져오는 중 오류가 발생했습니다',
      error: process.env.NODE_ENV === 'development' ? error.message : '내부 서버 오류'
    });
  }
});

// 상대 시간 계산 헬퍼 함수
function getRelativeTime(date) {
  const now = new Date();
  const diff = now - date;
  const seconds = Math.floor(diff / 1000);
  const minutes = Math.floor(seconds / 60);
  const hours = Math.floor(minutes / 60);
  const days = Math.floor(hours / 24);
  
  if (seconds < 60) return '방금 전';
  if (minutes < 60) return `${minutes}분 전`;
  if (hours < 24) return `${hours}시간 전`;
  if (days < 7) return `${days}일 전`;
  if (days < 30) return `${Math.floor(days / 7)}주 전`;
  if (days < 365) return `${Math.floor(days / 30)}개월 전`;
  return `${Math.floor(days / 365)}년 전`;
}

module.exports = router;
