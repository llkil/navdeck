'use client';

import { UserPlus, Users } from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { SettingsSection } from '@/components/settings/SettingsSection';
import { ApiError } from '@/lib/request/ApiError';
import { request } from '@/lib/request/request';

interface UserRow {
  id: string;
  username: string;
  createdAt: string;
  isCurrent: boolean;
}

const INPUT_CLASS =
  'w-full rounded-control border border-border bg-surface px-3 py-2 text-sm text-primary outline-none focus:border-accent focus:ring-2 focus:ring-accent/25';

/** 多账号管理：同一套导航数据，可让家人/同事用各自账号登录 */
export function UserManager() {
  const [users, setUsers] = useState<UserRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState<{
    type: 'success' | 'error';
    text: string;
  } | null>(null);

  const load = useCallback(async () => {
    try {
      const data = await request<{ items: UserRow[] }>('/api/users');
      setUsers(data.items);
    } catch (e) {
      setMessage({
        type: 'error',
        text: e instanceof ApiError ? e.message : '账号列表加载失败',
      });
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    setMessage(null);
    if (!username.trim() || !password) {
      setMessage({ type: 'error', text: '请填写用户名和密码' });
      return;
    }
    if (password !== confirm) {
      setMessage({ type: 'error', text: '两次输入的密码不一致' });
      return;
    }
    if (password.length < 6) {
      setMessage({ type: 'error', text: '密码至少 6 位' });
      return;
    }
    setSaving(true);
    try {
      await request('/api/users', {
        method: 'POST',
        body: { username: username.trim(), password },
      });
      setUsername('');
      setPassword('');
      setConfirm('');
      setMessage({ type: 'success', text: '账号已添加' });
      await load();
    } catch (err) {
      setMessage({
        type: 'error',
        text: err instanceof ApiError ? err.message : '添加失败',
      });
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (user: UserRow) => {
    if (!window.confirm(`确定删除账号「${user.username}」吗？`)) return;
    setMessage(null);
    try {
      await request(`/api/users/${user.id}`, { method: 'DELETE' });
      setMessage({ type: 'success', text: '账号已删除' });
      await load();
    } catch (err) {
      setMessage({
        type: 'error',
        text: err instanceof ApiError ? err.message : '删除失败',
      });
    }
  };

  return (
    <SettingsSection
      title="多用户账号"
      description="新增可登录账号，所有账号共用当前导航卡片和设置"
    >
      <div className="flex flex-col gap-4">
        {loading ? (
          <span className="text-sm text-secondary">加载中…</span>
        ) : (
          <div className="flex flex-col divide-y divide-border/60 rounded-panel border border-border/60">
            {users.map((user) => (
              <div
                key={user.id}
                className="flex items-center justify-between gap-3 px-3 py-2.5"
              >
                <div className="flex min-w-0 items-center gap-2">
                  <Users size={15} className="flex-none text-tertiary" />
                  <span className="truncate text-sm font-medium text-primary">
                    {user.username}
                  </span>
                  {user.isCurrent && (
                    <span className="rounded-full bg-accent/10 px-2 py-0.5 text-[11px] font-medium text-accent">
                      当前登录
                    </span>
                  )}
                </div>
                {!user.isCurrent && (
                  <button
                    type="button"
                    onClick={() => void handleDelete(user)}
                    className="rounded-control border border-border px-2.5 py-1 text-xs text-secondary transition-colors hover:border-error/40 hover:text-error"
                  >
                    删除
                  </button>
                )}
              </div>
            ))}
          </div>
        )}

        <form onSubmit={(e) => void handleAdd(e)} className="flex flex-col gap-3">
          <div className="flex items-center gap-1.5 text-sm font-medium text-primary">
            <UserPlus size={15} />
            添加新账号
          </div>
          <div className="grid gap-2 sm:grid-cols-3">
            <input
              aria-label="新账号用户名"
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              placeholder="用户名"
              maxLength={50}
              autoComplete="off"
              className={INPUT_CLASS}
            />
            <input
              aria-label="新账号密码"
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="密码（至少 6 位）"
              maxLength={100}
              autoComplete="new-password"
              className={INPUT_CLASS}
            />
            <input
              aria-label="确认新账号密码"
              type="password"
              value={confirm}
              onChange={(e) => setConfirm(e.target.value)}
              placeholder="确认密码"
              maxLength={100}
              autoComplete="new-password"
              className={INPUT_CLASS}
            />
          </div>
          <div className="flex items-center gap-3">
            <button
              type="submit"
              disabled={saving}
              className="rounded-control bg-accent px-3 py-1.5 text-sm font-medium text-on-accent transition-opacity hover:opacity-90 disabled:opacity-50"
            >
              {saving ? '添加中…' : '添加账号'}
            </button>
            {message && (
              <span
                className={`text-xs ${message.type === 'success' ? 'text-success' : 'text-error'}`}
              >
                {message.text}
              </span>
            )}
          </div>
        </form>
      </div>
    </SettingsSection>
  );
}