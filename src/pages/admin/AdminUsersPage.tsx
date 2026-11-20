import { useCallback, useEffect, useState } from 'react';
import { Pencil, ShieldCheck, Trash2, UserCheck, UserX } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import {
  ADMIN_PERMISSION_LABELS,
  ADMIN_ROLE_LABELS,
  ADMIN_SECTION_KEYS,
  DEFAULT_PERMISSIONS_BY_ROLE,
  normalizeAdminPermissions,
  validateAdminUserInput,
  type AdminRole,
  type AdminSectionKey,
} from '../../lib/admin-tools';
import {
  adminDeleteDoc,
  adminFetchCollection,
  adminSaveAdminUser,
} from '../../services/firestore-admin.service';
import type { AdminUser } from '../../types/domain';

const BOOTSTRAPPED_ADMIN_EMAIL = 'halimmz5@gmail.com';

const ASSIGNABLE_SECTIONS: AdminSectionKey[] = ADMIN_SECTION_KEYS.filter((s) => s !== 'users');

export function AdminUsersPage() {
  const { user, adminRole } = useAuth();
  const [users, setUsers] = useState<AdminUser[]>([]);
  const [createdAtMap, setCreatedAtMap] = useState<Record<string, unknown>>({});
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  const [editingUid, setEditingUid] = useState<string | null>(null);
  const [uid, setUid] = useState('');
  const [email, setEmail] = useState('');
  const [role, setRole] = useState<AdminRole>('editor');
  const [permissions, setPermissions] = useState<string[]>(DEFAULT_PERMISSIONS_BY_ROLE.editor);
  const [isActive, setIsActive] = useState(true);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const list = await adminFetchCollection<AdminUser & { createdAt?: unknown }>('adminUsers');
      const map: Record<string, unknown> = {};
      const normalized = list.map((row) => {
        const docUid = row.uid || row.id;
        map[docUid] = row.createdAt;
        return {
          ...row,
          uid: docUid,
          permissions: Array.isArray(row.permissions) ? row.permissions : [],
        } as AdminUser;
      });
      setCreatedAtMap(map);
      setUsers(normalized);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'تعذر تحميل قائمة المشرفين.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const resetForm = () => {
    setEditingUid(null);
    setUid('');
    setEmail('');
    setRole('editor');
    setPermissions(DEFAULT_PERMISSIONS_BY_ROLE.editor);
    setIsActive(true);
  };

  const handleRoleChange = (nextRole: AdminRole) => {
    setRole(nextRole);
    setPermissions(DEFAULT_PERMISSIONS_BY_ROLE[nextRole]);
  };

  const togglePermission = (section: AdminSectionKey) => {
    setPermissions((prev) =>
      prev.includes(section) ? prev.filter((item) => item !== section) : [...prev, section],
    );
  };

  const handleStartEdit = (target: AdminUser) => {
    setError(null);
    setSuccess(null);
    setEditingUid(target.uid);
    setUid(target.uid);
    setEmail(target.email);
    setRole(target.role);
    setPermissions(normalizeAdminPermissions(target.role, target.permissions));
    setIsActive(Boolean(target.isActive));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSuccess(null);

    const validation = validateAdminUserInput({ uid, email, role });
    if (validation.valid === false) {
      setError(validation.error);
      return;
    }

    const cleanUid = uid.trim();
    const isNew = editingUid === null;
    if (isNew && users.some((u) => u.uid === cleanUid)) {
      setError('هذا المعرف (UID) مسجل مسبقاً. استخدم زر التعديل لتحديث صلاحياته.');
      return;
    }

    setSaving(true);
    try {
      const normalizedPerms = normalizeAdminPermissions(role, permissions);
      await adminSaveAdminUser(
        {
          uid: cleanUid,
          email: email.trim().toLowerCase(),
          role,
          permissions: normalizedPerms,
          isActive,
        },
        isNew,
        isNew ? undefined : createdAtMap[cleanUid],
      );
      setSuccess(isNew ? 'تمت إضافة المشرف بنجاح.' : 'تم تحديث صلاحيات المشرف بنجاح.');
      resetForm();
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'تعذر حفظ بيانات المشرف.');
    } finally {
      setSaving(false);
    }
  };

  const handleToggleActive = async (target: AdminUser) => {
    if (target.uid === user?.uid) {
      setError('لا يمكنك تعطيل حسابك الحالي.');
      return;
    }
    setError(null);
    setSuccess(null);
    try {
      await adminSaveAdminUser(
        {
          uid: target.uid,
          email: target.email,
          role: target.role,
          permissions: normalizeAdminPermissions(target.role, target.permissions),
          isActive: !target.isActive,
        },
        false,
        createdAtMap[target.uid],
      );
      setSuccess(!target.isActive ? 'تم تفعيل حساب المشرف.' : 'تم تعطيل حساب المشرف.');
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'تعذر تغيير حالة التفعيل.');
    }
  };

  const handleDelete = async (target: AdminUser) => {
    if (target.uid === user?.uid) {
      setError('لا يمكنك حذف حسابك النشط.');
      return;
    }
    setError(null);
    setSuccess(null);
    try {
      await adminDeleteDoc('adminUsers', target.uid);
      if (editingUid === target.uid) resetForm();
      setSuccess('تم حذف المشرف من قائمة الإدارة.');
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'تعذر حذف المشرف.');
    }
  };

  if (adminRole !== 'super_admin') {
    return (
      <div className="bg-amber-50 border border-amber-200 rounded-xl p-6 text-sm text-amber-900">
        هذا القسم مخصص للمسؤول العام (Super Admin) فقط.
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-extrabold text-[#123B5D]">إدارة المشرفين والصلاحيات</h1>
          <p className="text-xs text-slate-600 mt-1">
            أضف أعضاء الفريق عبر معرف Firebase UID الخاص بهم وحدد أدوارهم وصلاحيات الأقسام.
          </p>
        </div>
      </div>

      {error && (
        <div role="alert" className="bg-red-50 border border-red-200 text-[#D21034] rounded-lg p-3 text-sm">
          {error}
        </div>
      )}

      {success && (
        <div className="bg-emerald-50 border border-emerald-200 text-[#006233] rounded-lg p-3 text-sm font-medium">
          {success}
        </div>
      )}

      <form onSubmit={handleSubmit} className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="text-base font-extrabold text-[#123B5D]">
            {editingUid ? 'تعديل صلاحيات مشرف' : 'إضافة مشرف جديد'}
          </h2>
          {editingUid && (
            <button
              type="button"
              onClick={resetForm}
              className="text-xs font-bold text-slate-600 hover:underline"
            >
              إلغاء التعديل
            </button>
          )}
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div>
            <label htmlFor="admin-uid" className="block text-xs font-bold text-slate-700 mb-1">
              معرف المستخدم (Firebase UID)
            </label>
            <input
              id="admin-uid"
              required
              dir="ltr"
              disabled={Boolean(editingUid)}
              value={uid}
              onChange={(e) => setUid(e.target.value)}
              placeholder="مثال: xYz123AbC..."
              className="w-full border border-slate-300 rounded-lg px-3 py-2 text-sm font-mono text-left disabled:bg-slate-100 disabled:text-slate-500"
            />
            <p className="text-[11px] text-slate-500 mt-1">
              يظهر المعرف للمتعاون فور محاولته تسجيل الدخول في صفحة /admin/login.
            </p>
          </div>

          <div>
            <label htmlFor="admin-email" className="block text-xs font-bold text-slate-700 mb-1">
              البريد الإلكتروني المعتمد (Google)
            </label>
            <input
              id="admin-email"
              type="email"
              required
              dir="ltr"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="team@example.com"
              className="w-full border border-slate-300 rounded-lg px-3 py-2 text-sm text-left"
            />
          </div>

          <div>
            <label htmlFor="admin-role" className="block text-xs font-bold text-slate-700 mb-1">
              الدور الوظيفي
            </label>
            <select
              id="admin-role"
              value={role}
              onChange={(e) => handleRoleChange(e.target.value as AdminRole)}
              className="w-full border border-slate-300 rounded-lg px-3 py-2 text-sm bg-white"
            >
              {(Object.keys(ADMIN_ROLE_LABELS) as AdminRole[]).map((r) => (
                <option key={r} value={r}>
                  {ADMIN_ROLE_LABELS[r]}
                </option>
              ))}
            </select>
          </div>
        </div>

        {role === 'super_admin' ? (
          <div className="bg-blue-50 border border-blue-200 rounded-lg p-3 text-xs text-[#123B5D]">
            يمتلك المسؤول العام صلاحية الوصول الكاملة لجميع أقسام الإدارة وإدارة المشرفين.
          </div>
        ) : (
          <div>
            <div className="flex items-center justify-between mb-2">
              <span className="text-xs font-bold text-slate-700">
                الأقسام المسموح بها ({permissions.length})
              </span>
              <button
                type="button"
                onClick={() => setPermissions(DEFAULT_PERMISSIONS_BY_ROLE[role])}
                className="text-[11px] font-bold text-[#2D8FCB] hover:underline"
              >
                استعادة الافتراضي للدور
              </button>
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-2 border border-slate-200 rounded-lg p-3">
              {ASSIGNABLE_SECTIONS.map((sec) => (
                <label key={sec} className="flex items-center gap-2 text-xs cursor-pointer">
                  <input
                    type="checkbox"
                    checked={permissions.includes(sec)}
                    onChange={() => togglePermission(sec)}
                  />
                  <span>{ADMIN_PERMISSION_LABELS[sec]}</span>
                </label>
              ))}
            </div>
          </div>
        )}

        <label className="inline-flex items-center gap-2 text-xs font-bold text-slate-700 cursor-pointer">
          <input
            type="checkbox"
            checked={isActive}
            onChange={(e) => setIsActive(e.target.checked)}
          />
          <span>حساب مفعل ومسموح له بالدخول</span>
        </label>

        <div>
          <button
            type="submit"
            disabled={saving}
            className="px-5 py-2.5 bg-[#123B5D] text-white text-xs font-bold rounded-lg hover:bg-[#0B2740] disabled:opacity-60"
          >
            {saving ? 'جاري الحفظ...' : editingUid ? 'حفظ التعديلات' : 'إضافة المشرف'}
          </button>
        </div>
      </form>

      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between">
          <h2 className="text-base font-extrabold text-[#123B5D]">فريق الإدارة</h2>
          <span className="text-xs text-slate-500">{users.length + 1} حساب</span>
        </div>

        <div className="divide-y divide-slate-100">
          {/* Protected Bootstrapped Admin */}
          <div className="p-4 bg-slate-50/70 flex flex-wrap items-center justify-between gap-4 text-sm">
            <div className="flex items-start gap-3">
              <ShieldCheck className="w-5 h-5 text-[#006233] shrink-0 mt-0.5" aria-hidden="true" />
              <div>
                <p className="font-bold text-[#123B5D]" dir="ltr">
                  {BOOTSTRAPPED_ADMIN_EMAIL}
                </p>
                <p className="text-xs text-slate-600 mt-0.5">
                  {ADMIN_ROLE_LABELS.super_admin} · الحساب الأساسي المهيأ للنظام (محمي)
                </p>
              </div>
            </div>
            <span className="px-2.5 py-1 rounded text-[11px] font-bold bg-emerald-50 text-[#006233]">
              مفعل دائماً
            </span>
          </div>

          {loading ? (
            <p className="p-6 text-center text-xs text-slate-500">جاري تحميل المشرفين...</p>
          ) : users.length === 0 ? (
            <p className="p-6 text-center text-xs text-slate-500">
              لا يوجد مشرفون إضافيون مسجلون بعد.
            </p>
          ) : (
            users.map((item) => {
              const isSelf = item.uid === user?.uid;
              return (
                <div
                  key={item.uid}
                  className="p-4 flex flex-wrap items-center justify-between gap-4 text-sm"
                >
                  <div>
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="font-bold text-[#123B5D]" dir="ltr">
                        {item.email}
                      </span>
                      <span
                        className={`px-2 py-0.5 rounded text-[11px] font-bold ${
                          item.isActive
                            ? 'bg-emerald-50 text-[#006233]'
                            : 'bg-slate-100 text-slate-600'
                        }`}
                      >
                        {item.isActive ? 'مفعل' : 'معطل'}
                      </span>
                      {isSelf && (
                        <span className="px-2 py-0.5 rounded text-[11px] font-bold bg-blue-50 text-[#2D8FCB]">
                          حسابك الحالي
                        </span>
                      )}
                    </div>
                    <p className="text-xs text-slate-500 mt-1">
                      {ADMIN_ROLE_LABELS[item.role]} ·{' '}
                      <span className="font-mono">{item.uid}</span>
                    </p>
                    {item.role !== 'super_admin' && item.permissions.length > 0 && (
                      <p className="text-[11px] text-slate-500 mt-1">
                        الصلاحيات:{' '}
                        {item.permissions
                          .map((p) => ADMIN_PERMISSION_LABELS[p as AdminSectionKey] ?? p)
                          .join('، ')}
                      </p>
                    )}
                  </div>

                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => handleStartEdit(item)}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-bold text-[#123B5D] border border-slate-200 rounded-lg hover:bg-slate-50"
                    >
                      <Pencil className="w-3.5 h-3.5" aria-hidden="true" />
                      تعديل
                    </button>
                    {!isSelf && (
                      <>
                        <button
                          type="button"
                          onClick={() => void handleToggleActive(item)}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-bold text-slate-700 border border-slate-200 rounded-lg hover:bg-slate-50"
                        >
                          {item.isActive ? (
                            <>
                              <UserX className="w-3.5 h-3.5 text-amber-600" aria-hidden="true" />
                              تعطيل
                            </>
                          ) : (
                            <>
                              <UserCheck className="w-3.5 h-3.5 text-[#006233]" aria-hidden="true" />
                              تفعيل
                            </>
                          )}
                        </button>
                        <button
                          type="button"
                          onClick={() => void handleDelete(item)}
                          aria-label={`حذف ${item.email}`}
                          className="p-1.5 text-[#D21034] hover:bg-red-50 rounded-lg"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </>
                    )}
                  </div>
                </div>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
}
