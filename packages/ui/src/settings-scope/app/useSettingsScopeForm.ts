import { useCallback, useState } from "react";

/** 子智能体、钩子页共用的表单打开状态。 */
export interface SettingsScopeForm<T> {
  form: T | null;
  openForm(value: T): void;
  closeForm(): void;
}

/**
 * 远程设备 Scope 下线后设置页只剩一个本机范围，表单不再需要设备归属；
 * 保留独立 hook 是为了让子智能体、钩子页共用同一份“打开/关闭表单”语义。
 */
export function useSettingsScopeForm<T>(): SettingsScopeForm<T> {
  const [form, setForm] = useState<T | null>(null);
  const openForm = useCallback((value: T) => setForm(value), []);
  const closeForm = useCallback(() => setForm(null), []);
  return { form, openForm, closeForm };
}
