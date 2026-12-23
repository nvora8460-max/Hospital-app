import { useCallback, useEffect, useState } from 'react';
import { AlertCircle, Building2, CheckCircle2, Plus, Stethoscope } from 'lucide-react';
import api from '../api/client';

export default function AdminManagePage() {
  const [tab, setTab] = useState('doctors');
  const [doctors, setDoctors] = useState([]);
  const [departments, setDepartments] = useState([]);
  const [feedback, setFeedback] = useState('');
  const [error, setError] = useState('');

  // New department form
  const [deptName, setDeptName] = useState('');
  const [deptDesc, setDeptDesc] = useState('');

  // New doctor form
  const [docForm, setDocForm] = useState({
    name: '',
    email: '',
    password: 'Password123!',
    department: '',
    specialization: '',
    qualification: 'MBBS, MD',
    experience: 5,
    fee: 100,
    slotDuration: 30,
    roomNumber: '',
  });

  const loadAll = useCallback(async () => {
    const [dRes, depRes] = await Promise.all([
      api.get('/doctors?includeInactive=true'),
      api.get('/departments?includeInactive=true'),
    ]);
    setDoctors(dRes.data.doctors || []);
    const deps = depRes.data.departments || [];
    setDepartments(deps);
    if (deps[0]) {
      setDocForm((f) => (f.department ? f : { ...f, department: deps[0]._id }));
    }
  }, []);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  const handleAddDepartment = async (e) => {
    e.preventDefault();
    setError('');
    setFeedback('');
    try {
      await api.post('/departments', { name: deptName, description: deptDesc });
      setDeptName('');
      setDeptDesc('');
      setFeedback('Department created.');
      await loadAll();
    } catch (err) {
      setError(err.message);
    }
  };

  const handleAddDoctor = async (e) => {
    e.preventDefault();
    setError('');
    setFeedback('');
    try {
      await api.post('/doctors', docForm);
      setDocForm((f) => ({
        ...f,
        name: '',
        email: '',
        specialization: '',
        roomNumber: '',
      }));
      setFeedback('Doctor created with default Mon-Fri schedule.');
      await loadAll();
    } catch (err) {
      setError(err.message);
    }
  };

  const toggleDoctorStatus = async (doc) => {
    await api.patch(`/doctors/${doc._id}`, { isActive: !doc.isActive });
    await loadAll();
  };

  const toggleDeptStatus = async (dept) => {
    await api.patch(`/departments/${dept._id}`, { isActive: !dept.isActive });
    await loadAll();
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">Doctors & Departments Management</h1>
        <p className="text-sm text-slate-500">Add clinical departments, onboard doctors, and manage status</p>
      </div>

      {feedback && (
        <div className="flex items-center gap-2 p-3.5 rounded-xl bg-emerald-50 border border-emerald-200 text-sm text-emerald-800">
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          {feedback}
        </div>
      )}

      {error && (
        <div className="flex items-center gap-2 p-3.5 rounded-xl bg-rose-50 border border-rose-200 text-sm text-rose-700">
          <AlertCircle className="w-4 h-4 shrink-0" />
          {error}
        </div>
      )}

      <div className="flex gap-2 border-b border-slate-200">
        <button
          onClick={() => setTab('doctors')}
          className={`inline-flex items-center gap-1.5 px-4 py-2.5 text-sm font-semibold border-b-2 ${
            tab === 'doctors' ? 'border-teal-700 text-teal-800' : 'border-transparent text-slate-500'
          }`}
        >
          <Stethoscope className="w-4 h-4" />
          Doctors ({doctors.length})
        </button>
        <button
          onClick={() => setTab('departments')}
          className={`inline-flex items-center gap-1.5 px-4 py-2.5 text-sm font-semibold border-b-2 ${
            tab === 'departments' ? 'border-teal-700 text-teal-800' : 'border-transparent text-slate-500'
          }`}
        >
          <Building2 className="w-4 h-4" />
          Departments ({departments.length})
        </button>
      </div>

      {tab === 'doctors' ? (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <form
            onSubmit={handleAddDoctor}
            className="lg:col-span-5 bg-white rounded-2xl border border-slate-200 p-6 shadow-sm space-y-3 h-fit"
          >
            <h2 className="text-base font-bold text-slate-900">Onboard New Doctor</h2>
            <input
              required
              value={docForm.name}
              onChange={(e) => setDocForm({ ...docForm, name: e.target.value })}
              placeholder="Doctor Name *"
              className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm"
            />
            <input
              required
              type="email"
              value={docForm.email}
              onChange={(e) => setDocForm({ ...docForm, email: e.target.value })}
              placeholder="Work Email *"
              className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm"
            />
            <select
              required
              value={docForm.department}
              onChange={(e) => setDocForm({ ...docForm, department: e.target.value })}
              className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm bg-white"
            >
              {departments.map((d) => (
                <option key={d._id} value={d._id}>
                  {d.name}
                </option>
              ))}
            </select>
            <input
              required
              value={docForm.specialization}
              onChange={(e) => setDocForm({ ...docForm, specialization: e.target.value })}
              placeholder="Specialization (e.g. Cardiology) *"
              className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm"
            />
            <div className="grid grid-cols-3 gap-2">
              <input
                type="number"
                min={0}
                value={docForm.experience}
                onChange={(e) => setDocForm({ ...docForm, experience: Number(e.target.value) })}
                placeholder="Exp (yrs)"
                className="px-3 py-2 rounded-lg border border-slate-300 text-sm"
              />
              <input
                type="number"
                min={0}
                value={docForm.fee}
                onChange={(e) => setDocForm({ ...docForm, fee: Number(e.target.value) })}
                placeholder="Fee ($)"
                className="px-3 py-2 rounded-lg border border-slate-300 text-sm"
              />
              <select
                value={docForm.slotDuration}
                onChange={(e) => setDocForm({ ...docForm, slotDuration: Number(e.target.value) })}
                className="px-2 py-2 rounded-lg border border-slate-300 text-sm bg-white"
              >
                <option value={15}>15 min</option>
                <option value={20}>20 min</option>
                <option value={30}>30 min</option>
                <option value={45}>45 min</option>
              </select>
            </div>
            <input
              value={docForm.roomNumber}
              onChange={(e) => setDocForm({ ...docForm, roomNumber: e.target.value })}
              placeholder="Room Number (e.g. C-102)"
              className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm"
            />
            <button
              type="submit"
              className="w-full inline-flex items-center justify-center gap-1.5 py-2.5 rounded-xl bg-teal-700 text-white text-sm font-semibold hover:bg-teal-800"
            >
              <Plus className="w-4 h-4" />
              Add Doctor
            </button>
          </form>

          <div className="lg:col-span-7 bg-white rounded-2xl border border-slate-200 p-6 shadow-sm space-y-3">
            <h2 className="text-base font-bold text-slate-900">Registered Doctors</h2>
            <div className="divide-y divide-slate-100">
              {doctors.map((d) => (
                <div key={d._id} className="py-3 flex items-center justify-between gap-4 text-sm">
                  <div>
                    <p className="font-semibold text-slate-900">
                      Dr. {d.user?.name}{' '}
                      <span className="text-xs font-normal text-slate-500">({d.department?.name})</span>
                    </p>
                    <p className="text-xs text-slate-500">
                      {d.specialization} • {d.experience} yrs • ${d.fee} • {d.slotDuration}m slots
                    </p>
                  </div>
                  <button
                    onClick={() => toggleDoctorStatus(d)}
                    className={`px-3 py-1 rounded-full text-xs font-semibold ${
                      d.isActive
                        ? 'bg-emerald-50 text-emerald-700 hover:bg-emerald-100'
                        : 'bg-slate-100 text-slate-500 hover:bg-slate-200'
                    }`}
                  >
                    {d.isActive ? 'Active' : 'Inactive'}
                  </button>
                </div>
              ))}
            </div>
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <form
            onSubmit={handleAddDepartment}
            className="lg:col-span-5 bg-white rounded-2xl border border-slate-200 p-6 shadow-sm space-y-3 h-fit"
          >
            <h2 className="text-base font-bold text-slate-900">Add Department</h2>
            <input
              required
              value={deptName}
              onChange={(e) => setDeptName(e.target.value)}
              placeholder="Department Name *"
              className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm"
            />
            <textarea
              rows={3}
              value={deptDesc}
              onChange={(e) => setDeptDesc(e.target.value)}
              placeholder="Description..."
              className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm"
            />
            <button
              type="submit"
              className="w-full inline-flex items-center justify-center gap-1.5 py-2.5 rounded-xl bg-teal-700 text-white text-sm font-semibold hover:bg-teal-800"
            >
              <Plus className="w-4 h-4" />
              Create Department
            </button>
          </form>

          <div className="lg:col-span-7 bg-white rounded-2xl border border-slate-200 p-6 shadow-sm space-y-3">
            <h2 className="text-base font-bold text-slate-900">Clinical Departments</h2>
            <div className="divide-y divide-slate-100">
              {departments.map((dept) => (
                <div key={dept._id} className="py-3 flex items-center justify-between gap-4 text-sm">
                  <div>
                    <p className="font-semibold text-slate-900">{dept.name}</p>
                    <p className="text-xs text-slate-500">{dept.description}</p>
                  </div>
                  <button
                    onClick={() => toggleDeptStatus(dept)}
                    className={`px-3 py-1 rounded-full text-xs font-semibold ${
                      dept.isActive
                        ? 'bg-emerald-50 text-emerald-700 hover:bg-emerald-100'
                        : 'bg-slate-100 text-slate-500 hover:bg-slate-200'
                    }`}
                  >
                    {dept.isActive ? 'Active' : 'Inactive'}
                  </button>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
