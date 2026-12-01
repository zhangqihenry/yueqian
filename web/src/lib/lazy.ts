import { lazy, type ComponentType } from 'react';

const FLAG = 'yq_reloaded_for_update';

/**
 * 按需加载页面模块。服务器更新后，旧页面引用的模块文件已经不存在，加载会失败，
 * 这时自动刷新一次页面取得新版本。用会话标记防止反复刷新。
 */
export function lazyWithReload<T extends ComponentType<any>>(load: () => Promise<{ default: T }>) {
  return lazy(() =>
    load()
      .then((module) => {
        sessionStorage.removeItem(FLAG);
        return module;
      })
      .catch((error) => {
        if (sessionStorage.getItem(FLAG)) throw error;
        sessionStorage.setItem(FLAG, '1');
        window.location.reload();
        return new Promise<{ default: T }>(() => undefined);
      }),
  );
}
