(() => {
  const STORAGE_KEY = 'englishCornerProgress';

  function localDateString(date = new Date()) {
    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, '0');
    const day = String(date.getDate()).padStart(2, '0');
    return `${year}-${month}-${day}`;
  }

  function yesterdayDateString() {
    const date = new Date();
    date.setDate(date.getDate() - 1);
    return localDateString(date);
  }

  function emptyState() {
    return {
      version: 1,
      streak: { count: 0, lastDate: null },
      lessons: {},
      courseQuizzes: {},
      lastSession: null
    };
  }

  function load() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return emptyState();
      const parsed = JSON.parse(raw);
      if (!parsed || typeof parsed !== 'object') return emptyState();
      return {
        version: 1,
        streak: parsed.streak && typeof parsed.streak === 'object'
          ? { count: Number(parsed.streak.count) || 0, lastDate: parsed.streak.lastDate || null }
          : { count: 0, lastDate: null },
        lessons: parsed.lessons && typeof parsed.lessons === 'object' ? parsed.lessons : {},
        courseQuizzes: parsed.courseQuizzes && typeof parsed.courseQuizzes === 'object' ? parsed.courseQuizzes : {},
        lastSession: parsed.lastSession && typeof parsed.lastSession === 'object' ? parsed.lastSession : null
      };
    } catch {
      return emptyState();
    }
  }

  function save(data) {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
    } catch {
      // Ignore storage write errors when browser storage is unavailable.
    }
    return data;
  }

  function reset() {
    const fresh = emptyState();
    try {
      localStorage.removeItem(STORAGE_KEY);
    } catch {
      // Ignore storage errors.
    }
    return fresh;
  }

  function lessonKey(deckTitle, lessonName) {
    return `${deckTitle}::${lessonName}`;
  }

  function lessonsOf(deck) {
    return deck.groups ? deck.groups.flatMap(group => group.lessons) : deck.lessons;
  }

  function touchStreak(data) {
    const today = localDateString();
    const yesterday = yesterdayDateString();
    if (data.streak.lastDate === today) {
      if (data.streak.count < 1) data.streak.count = 1;
      return;
    }
    data.streak.count = data.streak.lastDate === yesterday ? data.streak.count + 1 : 1;
    data.streak.lastDate = today;
  }

  function activeStreakCount(data) {
    const today = localDateString();
    const yesterday = yesterdayDateString();
    if (data.streak.lastDate === today || data.streak.lastDate === yesterday) {
      return data.streak.count || 0;
    }
    return 0;
  }

  function ensureLesson(data, deckTitle, lessonName, totalCards = 0) {
    const key = lessonKey(deckTitle, lessonName);
    if (!data.lessons[key] || typeof data.lessons[key] !== 'object') {
      data.lessons[key] = {
        seenCards: [],
        totalCards,
        completed: false,
        studiedAt: null,
        lastCardIndex: 0,
        quizAttempts: 0,
        bestScore: null,
        lastScore: null,
        lastCorrect: null,
        lastTotal: null,
        quizzedAt: null
      };
    }
    if (totalCards > 0) data.lessons[key].totalCards = totalCards;
    if (!Array.isArray(data.lessons[key].seenCards)) data.lessons[key].seenCards = [];
    return data.lessons[key];
  }

  function recordCardSeen(deckTitle, lessonName, cardId, cardIndex, totalCards) {
    const data = load();
    const entry = ensureLesson(data, deckTitle, lessonName, totalCards);
    if (cardId && !entry.seenCards.includes(cardId)) {
      entry.seenCards.push(cardId);
    }
    if (typeof cardIndex === 'number' && cardIndex >= 0) {
      entry.lastCardIndex = cardIndex;
    }
    entry.studiedAt = Date.now();
    if (totalCards > 0 && entry.seenCards.length >= totalCards) {
      entry.completed = true;
    }
    data.lastSession = { deckTitle, lessonName };
    touchStreak(data);
    return save(data);
  }

  function recordLessonOpened(deckTitle, lessonName, totalCards = 1) {
    const data = load();
    const entry = ensureLesson(data, deckTitle, lessonName, totalCards);
    entry.studiedAt = Date.now();
    data.lastSession = { deckTitle, lessonName };
    touchStreak(data);
    return save(data);
  }

  function toggleGrammarCompleted(deckTitle, lessonName) {
    const data = load();
    const entry = ensureLesson(data, deckTitle, lessonName, 1);
    entry.completed = !entry.completed;
    entry.studiedAt = Date.now();
    data.lastSession = { deckTitle, lessonName };
    if (entry.completed) touchStreak(data);
    return save(data);
  }

  function recordQuizResult(deckTitle, lessonName, correct, total) {
    const data = load();
    const pct = total > 0 ? Math.round((correct / total) * 100) : 0;
    const now = Date.now();
    let isNewBest = false;

    if (lessonName) {
      const entry = ensureLesson(data, deckTitle, lessonName, 0);
      isNewBest = entry.bestScore === null || pct > entry.bestScore;
      entry.quizAttempts = (entry.quizAttempts || 0) + 1;
      entry.lastScore = pct;
      entry.bestScore = entry.bestScore === null ? pct : Math.max(entry.bestScore, pct);
      entry.lastCorrect = correct;
      entry.lastTotal = total;
      entry.quizzedAt = now;
      if (pct >= 70) entry.completed = true;
      data.lastSession = { deckTitle, lessonName };
    } else {
      const prev = data.courseQuizzes[deckTitle];
      const prevBest = prev && prev.bestScore !== null ? prev.bestScore : null;
      isNewBest = prevBest === null || pct > prevBest;
      data.courseQuizzes[deckTitle] = {
        attempts: (prev?.attempts || 0) + 1,
        lastScore: pct,
        bestScore: prevBest === null ? pct : Math.max(prevBest, pct),
        lastCorrect: correct,
        lastTotal: total,
        quizzedAt: now
      };
      data.lastSession = { deckTitle, lessonName: null };
    }

    touchStreak(data);
    save(data);
    return { pct, isNewBest, data };
  }

  function touchStreakOnly() {
    const data = load();
    touchStreak(data);
    return save(data);
  }

  function getLessonProgress(deckTitle, lessonName) {
    const data = load();
    return data.lessons[lessonKey(deckTitle, lessonName)] || null;
  }

  function getCourseQuizProgress(deckTitle) {
    const data = load();
    return data.courseQuizzes[deckTitle] || null;
  }

  function getSummary(decks) {
    const data = load();
    let totalLessons = 0;
    let completedLessons = 0;
    let totalCards = 0;
    let seenCards = 0;
    let quizzedLessons = 0;
    let bestScoreSum = 0;

    const byDeck = decks.map(deck => {
      const lessons = lessonsOf(deck);
      let deckCompleted = 0;
      let deckTotalCards = 0;
      let deckSeenCards = 0;
      let deckQuizzed = 0;

      for (const lesson of lessons) {
        const entry = data.lessons[lessonKey(deck.title, lesson.name)];
        const cardCount = lesson.cards ? lesson.cards.length : 0;
        deckTotalCards += cardCount;
        if (entry) {
          if (entry.completed) deckCompleted++;
          if (cardCount > 0) {
            const uniqueSeen = Math.min(cardCount, (entry.seenCards || []).length);
            deckSeenCards += uniqueSeen;
          }
          if (entry.bestScore !== null && entry.bestScore !== undefined) {
            deckQuizzed++;
            quizzedLessons++;
            bestScoreSum += entry.bestScore;
          }
        }
      }

      totalLessons += lessons.length;
      completedLessons += deckCompleted;
      totalCards += deckTotalCards;
      seenCards += deckSeenCards;

      return {
        title: deck.title,
        totalLessons: lessons.length,
        completedLessons: deckCompleted,
        totalCards: deckTotalCards,
        seenCards: deckSeenCards,
        quizzedLessons: deckQuizzed,
        courseQuiz: data.courseQuizzes[deck.title] || null
      };
    });

    return {
      streak: activeStreakCount(data),
      totalLessons,
      completedLessons,
      totalCards,
      seenCards,
      quizzedLessons,
      averageBestScore: quizzedLessons ? Math.round(bestScoreSum / quizzedLessons) : null,
      lastSession: data.lastSession,
      byDeck
    };
  }

  window.APP_PROGRESS = {
    load,
    save,
    reset,
    lessonKey,
    recordCardSeen,
    recordLessonOpened,
    toggleGrammarCompleted,
    recordQuizResult,
    touchStreakOnly,
    getLessonProgress,
    getCourseQuizProgress,
    getSummary
  };
})();
