import React, { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { adminApi, timetableApi } from '../../api/services';
import { LoadingState, ErrorAlert, PageHeader } from '../../components/CommonUI';

const DAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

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

  // Timetable state
  const [ttFilterClass, setTtFilterClass] = useState('');
  const [editingSlotId, setEditingSlotId] = useState('');
  const [ttClassId, setTtClassId] = useState('');
  const [ttSubjectId, setTtSubjectId] = useState('');
  const [ttTeacherId, setTtTeacherId] = useState('');
  const [ttDay, setTtDay] = useState(1);
  const [ttPeriod, setTtPeriod] = useState(1);
  const [ttStart, setTtStart] = useState('09:00');
  const [ttEnd, setTtEnd] = useState('10:00');
  const [ttRoom, setTtRoom] = useState('LH-201');

  const { data: usersRes, isLoading } = useQuery({ queryKey: ['admin-users'], queryFn: () => adminApi.users() });
  const { data: deptsRes } = useQuery({ queryKey: ['admin-depts'], queryFn: adminApi.departments });
  const { data: classesRes } = useQuery({ queryKey: ['admin-classes'], queryFn: adminApi.classes });
  const { data: subjectsRes } = useQuery({ queryKey: ['admin-subjects'], queryFn: adminApi.subjects });
  const { data: teachersRes } = useQuery({ queryKey: ['admin-teachers'], queryFn: adminApi.teachers });
  const { data: studentsRes } = useQuery({ queryKey: ['admin-students'], queryFn: adminApi.students });
  const { data: parentsRes } = useQuery({ queryKey: ['admin-parents'], queryFn: adminApi.parents });
  const { data: auditRes } = useQuery({ queryKey: ['admin-audit'], queryFn: adminApi.auditLogs });
  const { data: ttRes } = useQuery({
    queryKey: ['admin-timetable', ttFilterClass],
    queryFn: () => timetableApi.list(ttFilterClass ? { class: ttFilterClass } : undefined),
  });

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

  const saveTtMut = useMutation({
    mutationFn: (e) => {
      e.preventDefault();
      const payload = {
        classId: ttClassId || classesRes?.data?.[0]?._id,
        subjectId: ttSubjectId || subjectsRes?.data?.[0]?._id,
        teacherId: ttTeacherId || teachersRes?.data?.[0]?._id,
        dayOfWeek: Number(ttDay),
        period: Number(ttPeriod),
        startTime: ttStart,
        endTime: ttEnd,
        room: ttRoom,
      };
      return editingSlotId
        ? adminApi.updateTimetable(editingSlotId, payload)
        : adminApi.createTimetable(payload);
    },
    onSuccess: () => {
      setMsg(editingSlotId ? 'Timetable slot updated.' : 'Timetable slot added.');
      setEditingSlotId('');
      qc.invalidateQueries({ queryKey: ['admin-timetable'] });
      qc.invalidateQueries({ queryKey: ['timetable'] });
    },
  });

  const deleteTtMut = useMutation({
    mutationFn: adminApi.deleteTimetable,
    onSuccess: () => {
      setMsg('Timetable slot removed.');
      qc.invalidateQueries({ queryKey: ['admin-timetable'] });
      qc.invalidateQueries({ queryKey: ['timetable'] });
    },
  });

  const startEditSlot = (slot) => {
    setEditingSlotId(slot._id);
    setTtClassId(slot.class?._id || '');
    setTtSubjectId(slot.subject?._id || '');
    setTtTeacherId(slot.teacher?._id || '');
    setTtDay(slot.dayOfWeek);
    setTtPeriod(slot.period || 1);
    setTtStart(slot.startTime);
    setTtEnd(slot.endTime);
    setTtRoom(slot.room || '');
  };

  if (isLoading) return <LoadingState text="Loading Admin Console..." />;

  const classes = classesRes?.data || [];
  const subjects = subjectsRes?.data || [];
  const teachers = teachersRes?.data || [];
  const timetableEntries = ttRes?.data || [];

  return (
    <div>
      <PageHeader title="Admin Console" subtitle="Manage users, CSV imports, parent-student links, timetable, and audit logs." />

      {msg && <div className="alert alert-success py-2">{msg}</div>}
      <ErrorAlert error={createUserMut.error || importMut.error || linkMut.error || saveTtMut.error || deleteTtMut.error} />

      <ul className="nav nav-pills mb-3">
        {[
          { id: 'users', label: 'Users & CSV' },
          { id: 'timetable', label: 'Timetable' },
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
                    {classes.map((c) => (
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

      {tab === 'timetable' && (
        <div className="row g-4">
          <div className="col-lg-4">
            <div className="hr-card p-3">
              <h6>{editingSlotId ? 'Edit Timetable Slot' : 'Add Timetable Slot'}</h6>
              <form onSubmit={(e) => saveTtMut.mutate(e)}>
                <div className="mb-2">
                  <label htmlFor="ttClass" className="form-label small">Class</label>
                  <select id="ttClass" className="form-select form-select-sm" value={ttClassId || classes[0]?._id || ''} onChange={(e) => setTtClassId(e.target.value)}>
                    {classes.map((c) => (
                      <option key={c._id} value={c._id}>{c.name}</option>
                    ))}
                  </select>
                </div>
                <div className="mb-2">
                  <label htmlFor="ttSubject" className="form-label small">Subject</label>
                  <select id="ttSubject" className="form-select form-select-sm" value={ttSubjectId || subjects[0]?._id || ''} onChange={(e) => setTtSubjectId(e.target.value)}>
                    {subjects.map((s) => (
                      <option key={s._id} value={s._id}>{s.code} — {s.name}</option>
                    ))}
                  </select>
                </div>
                <div className="mb-2">
                  <label htmlFor="ttTeacher" className="form-label small">Teacher</label>
                  <select id="ttTeacher" className="form-select form-select-sm" value={ttTeacherId || teachers[0]?._id || ''} onChange={(e) => setTtTeacherId(e.target.value)}>
                    {teachers.map((t) => (
                      <option key={t._id} value={t._id}>{t.user?.name}</option>
                    ))}
                  </select>
                </div>
                <div className="row g-2 mb-2">
                  <div className="col-7">
                    <label htmlFor="ttDay" className="form-label small">Day</label>
                    <select id="ttDay" className="form-select form-select-sm" value={ttDay} onChange={(e) => setTtDay(Number(e.target.value))}>
                      {[1, 2, 3, 4, 5, 0, 6].map((d) => (
                        <option key={d} value={d}>{DAYS[d]}</option>
                      ))}
                    </select>
                  </div>
                  <div className="col-5">
                    <label htmlFor="ttPeriod" className="form-label small">Period</label>
                    <input id="ttPeriod" type="number" min={1} max={10} className="form-control form-control-sm" value={ttPeriod} onChange={(e) => setTtPeriod(Number(e.target.value))} />
                  </div>
                </div>
                <div className="row g-2 mb-2">
                  <div className="col-6">
                    <label htmlFor="ttStart" className="form-label small">Start</label>
                    <input id="ttStart" className="form-control form-control-sm" value={ttStart} onChange={(e) => setTtStart(e.target.value)} required />
                  </div>
                  <div className="col-6">
                    <label htmlFor="ttEnd" className="form-label small">End</label>
                    <input id="ttEnd" className="form-control form-control-sm" value={ttEnd} onChange={(e) => setTtEnd(e.target.value)} required />
                  </div>
                </div>
                <div className="mb-3">
                  <label htmlFor="ttRoom" className="form-label small">Room</label>
                  <input id="ttRoom" className="form-control form-control-sm" value={ttRoom} onChange={(e) => setTtRoom(e.target.value)} />
                </div>
                <div className="d-flex gap-2">
                  <button type="submit" className="btn btn-indigo btn-sm flex-grow-1" disabled={saveTtMut.isPending}>
                    {editingSlotId ? 'Update Slot' : 'Add Slot'}
                  </button>
                  {editingSlotId && (
                    <button type="button" className="btn btn-outline-secondary btn-sm" onClick={() => setEditingSlotId('')}>
                      Cancel
                    </button>
                  )}
                </div>
              </form>
            </div>
          </div>

          <div className="col-lg-8">
            <div className="hr-card p-3">
              <div className="d-flex justify-content-between align-items-center mb-3 flex-wrap gap-2">
                <h6 className="mb-0">Schedule Slots ({timetableEntries.length})</h6>
                <select className="form-select form-select-sm" style={{ width: 'auto' }} value={ttFilterClass} onChange={(e) => setTtFilterClass(e.target.value)}>
                  <option value="">All Classes</option>
                  {classes.map((c) => (
                    <option key={c._id} value={c._id}>{c.name}</option>
                  ))}
                </select>
              </div>
              <div className="table-responsive">
                <table className="table table-sm align-middle">
                  <thead><tr><th>Day</th><th>Time</th><th>Class</th><th>Subject</th><th>Teacher</th><th>Room</th><th>Actions</th></tr></thead>
                  <tbody>
                    {timetableEntries.map((slot) => (
                      <tr key={slot._id}>
                        <td className="small fw-semibold">{DAYS[slot.dayOfWeek]} (P{slot.period})</td>
                        <td className="small">{slot.startTime}-{slot.endTime}</td>
                        <td className="small">{slot.class?.name}</td>
                        <td className="small">{slot.subject?.code}</td>
                        <td className="small">{slot.teacher?.user?.name}</td>
                        <td className="small">{slot.room || '-'}</td>
                        <td>
                          <div className="d-flex gap-1">
                            <button type="button" className="btn btn-outline-primary btn-sm" onClick={() => startEditSlot(slot)}>
                              Edit
                            </button>
                            <button type="button" className="btn btn-outline-danger btn-sm" onClick={() => deleteTtMut.mutate(slot._id)}>
                              Delete
                            </button>
                          </div>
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
