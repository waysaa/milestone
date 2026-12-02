import {createHash} from 'node:crypto';

export function turnKey(sessionId, rootId) {
  return createHash('sha256').update(JSON.stringify([sessionId, rootId])).digest('hex');
}

// Discovery stores one row per user-initiated root, including its automatic continuations.
export function constructionTasks(rows) {
  return rows.toSorted((a,b) => a.startedAt - b.startedAt || a.id.localeCompare(b.id))
    .map(({id, sessionId, project, requestText, startedAt, completedAt, usage}) => {
      const turn = {
        id, sessionId, requestText, title:requestText.replace(/\s+/g,' ').slice(0,110),
        startedAt, completedAt, state:completedAt == null ? 'running' : 'completed',
        ...(usage ? {usage} : {})
      };
      return {...turn, project, turns:[turn]};
    });
}
