const API_BASE = '/api';

export async function getConfig() {
  const res = await fetch(`${API_BASE}/config`);
  return res.json();
}

export async function updateConfig(gitlab_url, gitlab_token) {
  const res = await fetch(`${API_BASE}/config`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ gitlab_url, gitlab_token }),
  });
  return res.json();
}

export async function listProjects() {
  const res = await fetch(`${API_BASE}/projects`);
  return res.json();
}

export async function initProject(gitlab_project_id) {
  const res = await fetch(`${API_BASE}/projects/init`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ gitlab_project_id }),
  });
  if (!res.ok) {
    const err = await res.json();
    throw new Error(err.detail || '初始化失败');
  }
  return res.json();
}

export async function getCards(project_id) {
  const res = await fetch(`${API_BASE}/projects/${project_id}/cards`);
  return res.json();
}

export async function createPlanCard(project_id, title, description = '') {
  const res = await fetch(`${API_BASE}/cards/plan`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ project_id, title, description }),
  });
  return res.json();
}

export async function completeCard(card_id, commit_url, commit_hash) {
  const res = await fetch(`${API_BASE}/cards/${card_id}/complete`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ commit_url, commit_hash }),
  });
  if (!res.ok) {
    const err = await res.json();
    throw new Error(err.detail || '完成失败');
  }
  return res.json();
}

export async function deleteCard(card_id) {
  const res = await fetch(`${API_BASE}/cards/${card_id}`, {
    method: 'DELETE',
  });
  return res.json();
}

export async function syncProject(project_id) {
  const res = await fetch(`${API_BASE}/projects/${project_id}/sync`, {
    method: 'POST',
  });
  return res.json();
}
