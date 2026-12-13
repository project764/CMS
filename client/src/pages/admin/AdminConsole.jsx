import React, { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { adminApi } from '../../api/services';
import { LoadingState, ErrorAlert, PageHeader } from '../../components/CommonUI';

export default function AdminConsole() {
  const qc = useQueryClient();
  const [tab, setTab] = useState('users');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [role, setRole] = useState('teacher');
  const [empOrRoll, setEmpOrRoll] = useState('');
  const [classId, setClassId] = useState('');
  const [deptId, setDeptId] = useState('');
  const [csvText, setCsvText] = useState('');
  const [parentId, setParentId] = useState('');
  const [studentId, setStudentId] = useState('');
  const [msg, setMsg] = useState('');

  const { data: usersRes, isLoading } = useQuery({ queryKey: ['admin-users'], queryFn: () => adminApi.users() });
  const { data: deptsRes } = useQuery({ queryKey: ['admin-depts'], queryFn: adminApi.departments });
  const { data: classesRes } = useQuery({ queryKey: ['admin-classes'], queryFn: adminApi.classes });
  const { data: studentsRes } = useQuery({ queryKey: ['admin-students'], queryFn: adminApi.students });
  const { data: parentsRes } = useQuery({ queryKey: ['admin-parents'], queryFn: adminApi.parents });
  const { data: auditRes } = useQuery({ queryKey: ['admin-audit'], queryFn: adminApi.auditLogs });

  const createUserMut = useMutation({
    mutationFn: (e) => {
      e.preventDefault();
      const dId = deptId || deptsRes?.data?.[0]?._id;
      const cId = classId || classesRes?.data?.[0]?._id;
      return adminApi.createUser({
        name,
        email,
        role,
        department: dId,
        classId: role === 'student' ? cId : undefined,
        rollNo: role === 'student' ? empOrRoll : undefined,
        employeeId: role === 'teacher' ? empOrRoll : undefined,
        semester: 3,
        admissionYear: 2024,
      });
    },
    onSuccess: () => {
      setMsg('User created (temporary password: Welcome@123, forced change on first login).');
      setName('');
      setEmail('');
      setEmpOrRoll('');
      qc.invalidateQueries();
    },
  });

  const importMut = useMutation({
    mutationFn: (e) => {
      e.preventDefault();
      return adminApi.importUsers(csvText);
    },
    onSuccess: (res) => {
      setMsg(`Imported ${res.data.created} users.`);
      setCsvText('');
      qc.invalidateQueries();
    },
  });

  const linkMut = useMutation({
    mutationFn: (e) => {
      e.preventDefault();
      return adminApi.linkParent({ parentId, studentId });
    },
    onSuccess: () => {
      setMsg('Parent linked to student.');
      qc.invalidateQueries();
    },
  });

  const toggleActiveMut = useMutation({
    mutationFn: (u) => adminApi.updateUser(u._id, { isActive: !u.isActive }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['admin-users'] }),
  });

  if (isLoading) return <LoadingState text="Loading Admin Console..." />;

  return (
    <div>
      <PageHeader title="Admin Console" subtitle="Manage users, CSV imports, parent-student links, academics, and audit logs." />

      {msg && <div className="alert alert-success py-2">{msg}</div>}
      <ErrorAlert error={createUserMut.error || importMut.error || linkMut.error} />

      <ul className="nav nav-pills mb-3">
        {[
          { id: 'users', label: 'Users & CSV' },
          { id: 'links', label: 'Parent Links' },
          { id: 'audit', label: 'Audit Logs' },
        ].map((t) => (
          <li key={t.id} className="nav-item">
            <button type="button" className={`nav-link ${tab === t.id ? 'active' : ''}`} onClick={() => setTab(t.id)}>
              {t.label}
            </button>
          </li>
        ))}
      </ul>

      {tab === 'users' && (
        <div className="row g-4">
          <div className="col-lg-5">
            <div className="hr-card p-3 mb-3">
              <h6>Create User</h6>
              <form onSubmit={(e) => createUserMut.mutate(e)}>
                <input className="form-control mb-2" placeholder="Full Name" value={name} onChange={(e) => setName(e.target.value)} required />
                <input type="email" className="form-control mb-2" placeholder="Email" value={email} onChange={(e) => setEmail(e.target.value)} required />
                <select className="form-select mb-2" value={role} onChange={(e) => setRole(e.target.value)}>
                  <option value="teacher">Teacher</option>
                  <option value="student">Student</option>
                  <option value="parent">Parent</option>
                  <option value="librarian">Librarian</option>
                  <option value="accounts">Accounts Officer</option>
                  <option value="admin">Admin</option>
                </select>
                {(role === 'student' || role === 'teacher') && (
                  <input
                    className="form-control mb-2"
                    placeholder={role === 'student' ? 'Roll No (e.g. CS24099)' : 'Employee ID (e.g. FAC-200)'}
                    value={empOrRoll}
                    onChange={(e) => setEmpOrRoll(e.target.value)}
                    required
                  />
                )}
                {role === 'student' && (
                  <select className="form-select mb-2" value={classId} onChange={(e) => setClassId(e.target.value)}>
                    {(classesRes?.data || []).map((c) => (
                      <option key={c._id} value={c._id}>{c.name}</option>
                    ))}
                  </select>
                )}
                <select className="form-select mb-3" value={deptId} onChange={(e) => setDeptId(e.target.value)}>
                  {(deptsRes?.data || []).map((d) => (
                    <option key={d._id} value={d._id}>{d.name}</option>
                  ))}
                </select>
                <button type="submit" className="btn btn-indigo w-100">Create User</button>
              </form>
            </div>

            <div className="hr-card p-3">
              <h6>Bulk CSV Import</h6>
              <form onSubmit={(e) => importMut.mutate(e)}>
                <textarea
                  className="form-control mb-2"
                  rows={3}
                  placeholder="name,email,role,rollNo,classId,department,semester,admissionYear"
                  value={csvText}
                  onChange={(e) => setCsvText(e.target.value)}
                  required
                />
                <button type="submit" className="btn btn-outline-primary btn-sm">Import CSV</button>
              </form>
            </div>
          </div>

          <div className="col-lg-7">
            <div className="hr-card p-3">
              <h6>Directory ({(usersRes?.data || []).length})</h6>
              <div className="table-responsive">
                <table className="table table-sm align-middle">
                  <thead><tr><th>Name</th><th>Email</th><th>Role</th><th>Status</th><th>Action</th></tr></thead>
                  <tbody>
                    {(usersRes?.data || []).map((u) => (
                      <tr key={u._id}>
                        <td className="small fw-semibold">{u.name}</td>
                        <td className="small">{u.email}</td>
                        <td><span className="badge badge-indigo text-capitalize">{u.role}</span></td>
                        <td>{u.isActive ? 'Active' : 'Inactive'}</td>
                        <td>
                          <button
                            type="button"
                            className="btn btn-outline-secondary btn-sm"
                            onClick={() => toggleActiveMut.mutate(u)}
                          >
                            {u.isActive ? 'Deactivate' : 'Activate'}
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        </div>
      )}

      {tab === 'links' && (
        <div className="hr-card p-4" style={{ maxWidth: 520 }}>
          <h5>Link Parent to Student</h5>
          <form onSubmit={(e) => linkMut.mutate(e)} className="mt-3">
            <select className="form-select mb-2" value={parentId} onChange={(e) => setParentId(e.target.value)} required>
              <option value="">Select Parent...</option>
              {(parentsRes?.data || []).map((p) => (
                <option key={p._id} value={p._id}>{p.user?.name} ({p.user?.email})</option>
              ))}
            </select>
            <select className="form-select mb-3" value={studentId} onChange={(e) => setStudentId(e.target.value)} required>
              <option value="">Select Student...</option>
              {(studentsRes?.data || []).map((s) => (
                <option key={s._id} value={s._id}>{s.user?.name} ({s.rollNo})</option>
              ))}
            </select>
            <button type="submit" className="btn btn-indigo">Link Accounts</button>
          </form>
        </div>
      )}

      {tab === 'audit' && (
        <div className="hr-card p-3">
          <h5>Recent Audit Logs</h5>
          <div className="table-responsive">
            <table className="table table-sm">
              <thead><tr><th>Time</th><th>Actor</th><th>Action</th><th>Entity</th></tr></thead>
              <tbody>
                {(auditRes?.data || []).map((l) => (
                  <tr key={l._id}>
                    <td className="small">{new Date(l.createdAt).toLocaleString()}</td>
                    <td className="small">{l.actor?.name} ({l.actor?.role})</td>
                    <td><code>{l.action}</code></td>
                    <td className="small">{l.entity}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
