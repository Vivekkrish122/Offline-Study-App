import React from 'react';
import { useAppStore, Task, Chapter, Subject } from '../store/appStore';

export const SyllabusPage: React.FC = () => {
  const { state, updateTaskStatus, deleteTask } = useAppStore();

  const subjects = Object.values(state.subjects);
  const chapters = Object.values(state.chapters);
  // Only display tasks that are not marked as deleted
  const tasks = Object.values(state.tasks).filter(t => !t.deleted);

  // Helper to calculate chapter progress
  const getChapterProgress = (chapterId: string): number => {
    const chapterTasks = tasks.filter(t => t.chapterId === chapterId);
    if (chapterTasks.length === 0) return 0;
    const completedTasks = chapterTasks.filter(t => t.status === 'DONE');
    return completedTasks.length / chapterTasks.length;
  };

  // Helper to calculate subject progress
  const getSubjectProgress = (subjectId: string): number => {
    const subjectChapters = chapters.filter(c => c.subjectId === subjectId);
    if (subjectChapters.length === 0) return 0;
    const totalProgress = subjectChapters.reduce((sum, ch) => sum + getChapterProgress(ch.id), 0);
    return totalProgress / subjectChapters.length;
  };

  return (
    <div className="card">
      <h2>Syllabus Progress</h2>
      <p style={{ color: '#718096', marginBottom: '1.5rem' }}>
        Progress updates instantly offline. In case of conflicts, version comparison is used.
      </p>

      {subjects.map(subject => {
        const subProgress = getSubjectProgress(subject.id);
        const subChapters = chapters.filter(c => c.subjectId === subject.id);

        return (
          <div key={subject.id} className="subject-item">
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <h3 style={{ margin: '0.5rem 0' }}>📘 {subject.name}</h3>
              <span style={{ fontWeight: 'bold', color: '#2b6cb0' }}>
                {(subProgress * 100).toFixed(0)}% Completed
              </span>
            </div>
            <div className="progress-bar">
              <div className="progress-fill" style={{ width: `${subProgress * 100}%` }}></div>
            </div>

            {subChapters.map(chapter => {
              const chProgress = getChapterProgress(chapter.id);
              const chapterTasks = tasks.filter(t => t.chapterId === chapter.id);

              return (
                <div key={chapter.id} className="chapter-item">
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: '1rem' }}>
                    <h4 style={{ margin: '0', color: '#4a5568' }}>📂 {chapter.name}</h4>
                    <span style={{ fontSize: '0.9rem', color: '#48bb78', fontWeight: 'bold' }}>
                      {(chProgress * 100).toFixed(0)}%
                    </span>
                  </div>
                  <div className="progress-bar" style={{ height: '6px' }}>
                    <div className="progress-fill" style={{ width: `${chProgress * 100}%` }}></div>
                  </div>

                  <div style={{ marginTop: '0.5rem' }}>
                    {chapterTasks.length === 0 ? (
                      <div style={{ marginLeft: '3rem', fontSize: '0.9rem', color: '#a0aec0', fontStyle: 'italic' }}>
                        No active tasks in this chapter
                      </div>
                    ) : (
                      chapterTasks.map(task => (
                        <div key={task.id} className="task-item">
                          <span style={{ flexGrow: 1, fontSize: '0.95rem' }}>
                            📝 {task.name} <span style={{ fontSize: '0.75rem', color: '#a0aec0' }}>(v{task.version})</span>
                          </span>
                          <select
                            value={task.status}
                            className={`status-badge status-${task.status}`}
                            onChange={(e) => updateTaskStatus(task.id, e.target.value as Task['status'])}
                            style={{ border: '1px solid #cbd5e0', padding: '0.2rem 0.5rem', borderRadius: '4px', cursor: 'pointer' }}
                          >
                            <option value="NOT_STARTED">Not Started</option>
                            <option value="IN_PROGRESS">In Progress</option>
                            <option value="DONE">Done</option>
                          </select>
                          <button
                            className="danger"
                            onClick={() => deleteTask(task.id)}
                            style={{ padding: '0.2rem 0.5rem', fontSize: '0.8rem' }}
                          >
                            Delete
                          </button>
                        </div>
                      ))
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        );
      })}
    </div>
  );
};
