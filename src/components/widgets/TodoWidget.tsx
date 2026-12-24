'use client';

import { Card } from '@astryxdesign/core/Card';
import { Text } from '@astryxdesign/core/Text';
import { VStack } from '@astryxdesign/core/VStack';
import { Check, Plus, Trash2 } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import useSWR from 'swr';
import { request } from '@/lib/request/request';
import type { TodoItem, WidgetSize } from '@/types';

interface TodoWidgetProps {
  instanceId: string;
  size?: WidgetSize;
}

interface TodoResponse {
  items: TodoItem[];
}

const todoKey = (id: string) => `/api/widgets/todo?instanceId=${encodeURIComponent(id)}`;

/** 待办 / 便签挂件（借鉴 FlatNas 待办清单与 NOWEN 书签待办思路） */
export function TodoWidget({ instanceId, size = 'M' }: TodoWidgetProps) {
  const compact = size === 'S';
  const maxVisible = size === 'L' ? 7 : 4;
  const { data } = useSWR(todoKey(instanceId), (key) =>
    request<TodoResponse>(key),
  );
  const [items, setItems] = useState<TodoItem[]>([]);
  const [draft, setDraft] = useState('');
  const [saving, setSaving] = useState(false);
  const loadedRef = useRef(false);

  useEffect(() => {
    if (!loadedRef.current && data?.items) {
      loadedRef.current = true;
      setItems(data.items);
    }
  }, [data]);

  const persist = async (next: TodoItem[]) => {
    const previous = items;
    setItems(next);
    setSaving(true);
    try {
      await request<TodoResponse>('/api/widgets/todo', {
        method: 'POST',
        body: { instanceId, items: next },
      });
    } catch {
      setItems(previous);
    } finally {
      setSaving(false);
    }
  };

  const addItem = () => {
    const text = draft.trim();
    if (!text || saving) return;
    const item: TodoItem = {
      id: `t_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`,
      text: text.slice(0, 200),
      done: false,
      createdAt: new Date().toISOString(),
    };
    setDraft('');
    void persist([item, ...items]);
  };

  const toggleItem = (id: string) => {
    if (saving) return;
    void persist(
      items.map((item) =>
        item.id === id ? { ...item, done: !item.done } : item,
      ),
    );
  };

  const removeItem = (id: string) => {
    if (saving) return;
    void persist(items.filter((item) => item.id !== id));
  };

  const pending = items.filter((item) => !item.done);
  const visible = items.slice(0, compact ? 0 : maxVisible);

  return (
    <Card className="widget-surface h-full" elevation="none" padding={compact ? 3 : 4}>
      <VStack gap={compact ? 1.5 : 2} className="h-full min-w-0">
        <div className="flex items-center justify-between gap-2">
          <span className="widget-kicker">待办便签</span>
          <span className="nas-widget-legend whitespace-nowrap">
            {pending.length} 项待完成
          </span>
        </div>

        {compact ? (
          <div className="flex items-baseline gap-1.5">
            <span className="nas-widget-value" style={{ fontSize: 'calc(1.9rem * var(--widget-fit-scale, 1))' }}>
              {pending.length}
            </span>
            <span className="nas-widget-hero-total">/{items.length}</span>
          </div>
        ) : (
          <>
            <div className="flex min-h-0 flex-1 flex-col gap-1 overflow-hidden">
              {visible.length === 0 ? (
                <Text size="sm" color="secondary">
                  暂无待办，在下方输入一条开始记录
                </Text>
              ) : (
                visible.map((item) => (
                  <div
                    key={item.id}
                    className="group flex min-w-0 items-center gap-1.5"
                  >
                    <button
                      type="button"
                      aria-label={item.done ? '标记为未完成' : '标记为完成'}
                      disabled={saving}
                      onClick={() => toggleItem(item.id)}
                      className={`widget-no-drag flex h-4 w-4 flex-none items-center justify-center rounded border transition-colors ${
                        item.done
                          ? 'border-success bg-success text-white'
                          : 'border-border-control hover:border-accent'
                      }`}
                    >
                      {item.done && <Check size={10} strokeWidth={3} />}
                    </button>
                    <span
                      className={`min-w-0 flex-1 truncate text-xs ${
                        item.done
                          ? 'text-tertiary line-through'
                          : 'text-primary'
                      }`}
                      title={item.text}
                    >
                      {item.text}
                    </span>
                    <button
                      type="button"
                      aria-label={`删除 ${item.text}`}
                      disabled={saving}
                      onClick={() => removeItem(item.id)}
                      className="widget-no-drag inline-flex h-5 w-5 flex-none items-center justify-center rounded-md text-tertiary opacity-0 transition-opacity hover:bg-error/10 hover:text-error group-hover:opacity-100 max-md:opacity-100"
                    >
                      <Trash2 size={11} />
                    </button>
                  </div>
                ))
              )}
              {items.length > visible.length && (
                <span className="nas-widget-legend">
                  还有 {items.length - visible.length} 项
                </span>
              )}
            </div>

            <form
              className="mt-auto flex items-center gap-1.5"
              onSubmit={(e) => {
                e.preventDefault();
                addItem();
              }}
            >
              <input
                value={draft}
                onChange={(e) => setDraft(e.target.value)}
                maxLength={200}
                placeholder="添加一条待办，回车保存"
                className="widget-no-drag h-7 min-w-0 flex-1 rounded-md border border-border/70 bg-surface-2/50 px-2 text-xs text-primary outline-none placeholder:text-tertiary focus:border-accent"
              />
              <button
                type="submit"
                aria-label="添加待办"
                disabled={!draft.trim() || saving}
                className="widget-no-drag inline-flex h-7 w-7 flex-none items-center justify-center rounded-md bg-accent/90 text-white transition-colors hover:bg-accent disabled:opacity-40"
              >
                <Plus size={13} />
              </button>
            </form>
          </>
        )}
      </VStack>
    </Card>
  );
}
