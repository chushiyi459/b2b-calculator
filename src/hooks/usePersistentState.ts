import { useCallback, useEffect, useState } from 'react';
import type { Dispatch, SetStateAction } from 'react';

/**
 * usePersistentState — 与 localStorage 同步的 useState。
 *
 * 用法与 useState 完全一致：
 *   const [history, setHistory] = usePersistentState<Item[]>('mat:history', []);
 *
 * 特性：
 *  - 读写均包 try/catch，localStorage 不可用（隐私模式/配额满）时自动降级为内存态，不崩溃。
 *  - 监听 storage 事件，多标签页之间自动同步。
 *  - 仅序列化 JSON，值需可被 JSON.stringify。
 */
export function usePersistentState<T>(
  key: string,
  defaultValue: T,
): [T, Dispatch<SetStateAction<T>>] {
  const readInitial = (): T => {
    if (typeof window === 'undefined') return defaultValue;
    try {
      const raw = window.localStorage.getItem(key);
      return raw === null ? defaultValue : (JSON.parse(raw) as T);
    } catch {
      return defaultValue;
    }
  };

  const [value, setValue] = useState<T>(readInitial);

  // 写回 localStorage
  useEffect(() => {
    if (typeof window === 'undefined') return;
    try {
      window.localStorage.setItem(key, JSON.stringify(value));
    } catch {
      // 配额满或被禁用：静默降级，保持内存态可用
    }
  }, [key, value]);

  // 跨标签页同步
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const onStorage = (e: StorageEvent) => {
      if (e.key !== key) return;
      try {
        setValue(e.newValue === null ? defaultValue : (JSON.parse(e.newValue) as T));
      } catch {
        /* ignore malformed payloads */
      }
    };
    window.addEventListener('storage', onStorage);
    return () => window.removeEventListener('storage', onStorage);
    // defaultValue 故意不入依赖：仅在挂载时绑定一次
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);

  /** 主动清除该键（恢复默认值） */
  const reset = useCallback(() => {
    try {
      window.localStorage.removeItem(key);
    } catch {
      /* ignore */
    }
    setValue(defaultValue);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);

  // 把 reset 挂到 setter 上，方便需要时调用（可选）
  (setValue as unknown as { reset?: () => void }).reset = reset;

  return [value, setValue];
}
