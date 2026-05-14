import { useState, useEffect, useCallback } from 'react';
import * as api from './api';

// ============ 配置面板 ============
function ConfigPanel({ onConfigured }) {
  const [gitlabUrl, setGitlabUrl] = useState('');
  const [gitlabToken, setGitlabToken] = useState('');
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    api.getConfig().then(cfg => {
      setGitlabUrl(cfg.gitlab_url || '');
    });
  }, []);

  const handleSave = async () => {
    setLoading(true);
    try {
      await api.updateConfig(gitlabUrl, gitlabToken);
      onConfigured();
    } catch (e) {
      alert('配置保存失败: ' + e.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="max-w-md mx-auto mt-20 bg-white rounded-lg shadow p-6">
      <h2 className="text-xl font-bold mb-4">GitLab 配置</h2>
      <div className="space-y-4">
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">GitLab URL</label>
          <input
            type="text"
            className="w-full border border-gray-300 rounded px-3 py-2 focus:outline-none focus:ring-2 focus:ring-blue-500"
            placeholder="https://gitlab.example.com"
            value={gitlabUrl}
            onChange={e => setGitlabUrl(e.target.value)}
          />
        </div>
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">Private Token</label>
          <input
            type="password"
            className="w-full border border-gray-300 rounded px-3 py-2 focus:outline-none focus:ring-2 focus:ring-blue-500"
            placeholder="glpat-xxxxxxxxxxxx"
            value={gitlabToken}
            onChange={e => setGitlabToken(e.target.value)}
          />
        </div>
        <button
          onClick={handleSave}
          disabled={loading || !gitlabUrl || !gitlabToken}
          className="w-full bg-blue-600 text-white py-2 rounded hover:bg-blue-700 disabled:opacity-50 disabled:cursor-not-allowed"
        >
          {loading ? '保存中...' : '保存配置'}
        </button>
      </div>
    </div>
  );
}

// ============ 项目选择器 ============
function ProjectSelector({ projects, currentProject, onSelect, onInit, onSync }) {
  const [projectId, setProjectId] = useState('');
  const [loading, setLoading] = useState(false);

  const handleInit = async () => {
    if (!projectId) return;
    setLoading(true);
    try {
      await onInit(parseInt(projectId));
      setProjectId('');
    } catch (e) {
      alert('初始化失败: ' + e.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="flex items-center gap-4 flex-wrap">
      <div className="flex items-center gap-2">
        <select
          className="border border-gray-300 rounded px-3 py-2 bg-white focus:outline-none focus:ring-2 focus:ring-blue-500"
          value={currentProject?.id || ''}
          onChange={e => onSelect(parseInt(e.target.value))}
        >
          <option value="">选择项目</option>
          {projects.map(p => (
            <option key={p.id} value={p.id}>{p.name}</option>
          ))}
        </select>
        {currentProject && (
          <button
            onClick={onSync}
            className="bg-green-600 text-white px-3 py-2 rounded hover:bg-green-700 text-sm"
          >
            同步 Commits
          </button>
        )}
      </div>
      <div className="flex items-center gap-2">
        <input
          type="number"
          placeholder="GitLab Project ID"
          className="border border-gray-300 rounded px-3 py-2 w-44 focus:outline-none focus:ring-2 focus:ring-blue-500"
          value={projectId}
          onChange={e => setProjectId(e.target.value)}
        />
        <button
          onClick={handleInit}
          disabled={loading || !projectId}
          className="bg-indigo-600 text-white px-3 py-2 rounded hover:bg-indigo-700 disabled:opacity-50 text-sm"
        >
          {loading ? '初始化中...' : '初始化项目'}
        </button>
      </div>
    </div>
  );
}

// ============ Plan 卡片 ============
function PlanCard({ card, onComplete, onDelete }) {
  const [showForm, setShowForm] = useState(false);
  const [commitUrl, setCommitUrl] = useState('');
  const [commitHash, setCommitHash] = useState('');
  const [loading, setLoading] = useState(false);

  const handleComplete = async () => {
    if (!commitUrl || !commitHash) return;
    setLoading(true);
    try {
      await onComplete(card.id, commitUrl, commitHash);
    } catch (e) {
      alert('完成失败: ' + e.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="bg-white border border-yellow-300 rounded-lg p-4 shadow-sm hover:shadow-md transition-shadow">
      <div className="flex justify-between items-start mb-2">
        <h4 className="font-medium text-gray-800 text-sm">{card.title}</h4>
        <button
          onClick={() => onDelete(card.id)}
          className="text-gray-400 hover:text-red-500 text-xs"
          title="删除"
        >
          ✕
        </button>
      </div>
      {card.description && (
        <p className="text-xs text-gray-500 mb-2">{card.description}</p>
      )}
      {!showForm ? (
        <button
          onClick={() => setShowForm(true)}
          className="text-xs bg-yellow-500 text-white px-2 py-1 rounded hover:bg-yellow-600"
        >
          标记完成
        </button>
      ) : (
        <div className="space-y-2 mt-2 border-t pt-2">
          <input
            type="text"
            placeholder="Commit URL"
            className="w-full border border-gray-300 rounded px-2 py-1 text-xs focus:outline-none focus:ring-1 focus:ring-yellow-500"
            value={commitUrl}
            onChange={e => setCommitUrl(e.target.value)}
          />
          <input
            type="text"
            placeholder="Commit Hash"
            className="w-full border border-gray-300 rounded px-2 py-1 text-xs focus:outline-none focus:ring-1 focus:ring-yellow-500"
            value={commitHash}
            onChange={e => setCommitHash(e.target.value)}
          />
          <div className="flex gap-2">
            <button
              onClick={handleComplete}
              disabled={loading || !commitUrl || !commitHash}
              className="text-xs bg-green-600 text-white px-2 py-1 rounded hover:bg-green-700 disabled:opacity-50"
            >
              {loading ? '提交中...' : '确认完成'}
            </button>
            <button
              onClick={() => setShowForm(false)}
              className="text-xs bg-gray-300 text-gray-700 px-2 py-1 rounded hover:bg-gray-400"
            >
              取消
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

// ============ Done 卡片 ============
function DoneCard({ card }) {
  return (
    <div className="bg-white border border-green-300 rounded-lg p-4 shadow-sm">
      <h4 className="font-medium text-gray-800 text-sm mb-1">{card.title}</h4>
      {card.author && (
        <p className="text-xs text-gray-500 mb-1">by {card.author}</p>
      )}
      {card.commit_hash && (
        <div className="flex items-center gap-2 mt-2">
          <code className="text-xs bg-gray-100 px-1.5 py-0.5 rounded text-gray-600">
            {card.commit_hash.substring(0, 8)}
          </code>
          {card.commit_url && (
            <a
              href={card.commit_url}
              target="_blank"
              rel="noopener noreferrer"
              className="text-xs text-blue-600 hover:underline"
            >
              查看 commit
            </a>
          )}
        </div>
      )}
      {card.committed_at && (
        <p className="text-xs text-gray-400 mt-1">
          {new Date(card.committed_at).toLocaleString('zh-CN')}
        </p>
      )}
    </div>
  );
}

// ============ 新建 Plan 卡片表单 ============
function NewPlanForm({ projectId, onCreated }) {
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!title.trim()) return;
    setLoading(true);
    try {
      await api.createPlanCard(projectId, title, description);
      setTitle('');
      setDescription('');
      onCreated();
    } catch (e) {
      alert('创建失败');
    } finally {
      setLoading(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="bg-white border border-dashed border-gray-300 rounded-lg p-4">
      <input
        type="text"
        placeholder="卡片标题"
        className="w-full border border-gray-300 rounded px-2 py-1 text-sm mb-2 focus:outline-none focus:ring-1 focus:ring-blue-500"
        value={title}
        onChange={e => setTitle(e.target.value)}
      />
      <textarea
        placeholder="描述（可选）"
        className="w-full border border-gray-300 rounded px-2 py-1 text-sm mb-2 resize-none focus:outline-none focus:ring-1 focus:ring-blue-500"
        rows={2}
        value={description}
        onChange={e => setDescription(e.target.value)}
      />
      <button
        type="submit"
        disabled={loading || !title.trim()}
        className="bg-blue-600 text-white px-3 py-1 rounded text-sm hover:bg-blue-700 disabled:opacity-50"
      >
        {loading ? '创建中...' : '添加计划'}
      </button>
    </form>
  );
}

// ============ Kanban 面板 ============
function KanbanBoard({ projectId }) {
  const [cards, setCards] = useState({ plan: [], done: [] });
  const [loading, setLoading] = useState(true);

  const loadCards = useCallback(async () => {
    if (!projectId) return;
    setLoading(true);
    try {
      const data = await api.getCards(projectId);
      setCards(data);
    } catch (e) {
      console.error(e);
    } finally {
      setLoading(false);
    }
  }, [projectId]);

  useEffect(() => {
    loadCards();
  }, [loadCards]);

  const handleComplete = async (cardId, commitUrl, commitHash) => {
    await api.completeCard(cardId, commitUrl, commitHash);
    loadCards();
  };

  const handleDelete = async (cardId) => {
    if (!confirm('确定删除此卡片？')) return;
    await api.deleteCard(cardId);
    loadCards();
  };

  if (loading) {
    return <div className="text-center py-10 text-gray-500">加载中...</div>;
  }

  return (
    <div className="grid grid-cols-1 md:grid-cols-2 gap-6 mt-6">
      {/* Plan 列 */}
      <div>
        <div className="flex items-center gap-2 mb-4">
          <div className="w-3 h-3 bg-yellow-400 rounded-full"></div>
          <h3 className="text-lg font-semibold text-gray-700">
            Plan <span className="text-sm font-normal text-gray-400">({cards.plan.length})</span>
          </h3>
        </div>
        <div className="space-y-3">
          <NewPlanForm projectId={projectId} onCreated={loadCards} />
          {cards.plan.map(card => (
            <PlanCard
              key={card.id}
              card={card}
              onComplete={handleComplete}
              onDelete={handleDelete}
            />
          ))}
        </div>
      </div>

      {/* Done 列 */}
      <div>
        <div className="flex items-center gap-2 mb-4">
          <div className="w-3 h-3 bg-green-400 rounded-full"></div>
          <h3 className="text-lg font-semibold text-gray-700">
            Done <span className="text-sm font-normal text-gray-400">({cards.done.length})</span>
          </h3>
        </div>
        <div className="space-y-3">
          {cards.done.map(card => (
            <DoneCard key={card.id} card={card} />
          ))}
          {cards.done.length === 0 && (
            <p className="text-sm text-gray-400 text-center py-4">暂无已完成卡片</p>
          )}
        </div>
      </div>
    </div>
  );
}

// ============ 主应用 ============
export default function App() {
  const [configured, setConfigured] = useState(false);
  const [projects, setProjects] = useState([]);
  const [currentProject, setCurrentProject] = useState(null);
  const [checkingConfig, setCheckingConfig] = useState(true);

  useEffect(() => {
    api.getConfig().then(cfg => {
      if (cfg.has_token) {
        setConfigured(true);
        loadProjects();
      }
      setCheckingConfig(false);
    }).catch(() => setCheckingConfig(false));
  }, []);

  const loadProjects = async () => {
    const list = await api.listProjects();
    setProjects(list);
    if (list.length > 0 && !currentProject) {
      setCurrentProject(list[0]);
    }
  };

  const handleConfigured = () => {
    setConfigured(true);
    loadProjects();
  };

  const handleInitProject = async (gitlabProjectId) => {
    await api.initProject(gitlabProjectId);
    await loadProjects();
  };

  const handleSelectProject = (id) => {
    const p = projects.find(p => p.id === id);
    setCurrentProject(p || null);
  };

  const handleSync = async () => {
    if (!currentProject) return;
    const result = await api.syncProject(currentProject.id);
    alert(`同步完成，新增 ${result.new_commits} 条 commit`);
  };

  if (checkingConfig) {
    return <div className="text-center py-20 text-gray-500">加载中...</div>;
  }

  if (!configured) {
    return <ConfigPanel onConfigured={handleConfigured} />;
  }

  return (
    <div className="min-h-screen bg-gray-50">
      <header className="bg-white shadow-sm border-b">
        <div className="max-w-7xl mx-auto px-4 py-4 flex items-center justify-between">
          <h1 className="text-xl font-bold text-gray-800">GitLab Kanban</h1>
          <button
            onClick={() => setConfigured(false)}
            className="text-sm text-gray-500 hover:text-gray-700"
          >
            设置
          </button>
        </div>
      </header>
      <main className="max-w-7xl mx-auto px-4 py-6">
        <ProjectSelector
          projects={projects}
          currentProject={currentProject}
          onSelect={handleSelectProject}
          onInit={handleInitProject}
          onSync={handleSync}
        />
        {currentProject ? (
          <KanbanBoard projectId={currentProject.id} />
        ) : (
          <div className="text-center py-20 text-gray-400">
            请选择或初始化一个项目
          </div>
        )}
      </main>
    </div>
  );
}
