import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Award, Building2, CalendarCheck, Clock, Search, Stethoscope } from 'lucide-react';
import api from '../api/client';

export default function DoctorsPage() {
  const [doctors, setDoctors] = useState([]);
  const [departments, setDepartments] = useState([]);
  const [search, setSearch] = useState('');
  const [selectedDept, setSelectedDept] = useState('');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    api.get('/departments').then((res) => setDepartments(res.data.departments || [])).catch(() => {});
  }, []);

  useEffect(() => {
    setLoading(true);
    const params = new URLSearchParams();
    if (search.trim()) params.set('search', search.trim());
    if (selectedDept) params.set('department', selectedDept);

    api
      .get(`/doctors?${params.toString()}`)
      .then((res) => setDoctors(res.data.doctors || []))
      .catch(() => setDoctors([]))
      .finally(() => setLoading(false));
  }, [search, selectedDept]);

  return (
    <div className="space-y-8">
      <section className="rounded-2xl bg-gradient-to-br from-teal-800 via-teal-700 to-emerald-700 text-white p-8 shadow-sm">
        <div className="max-w-2xl space-y-3">
          <span className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider bg-white/15 px-3 py-1 rounded-full">
            <CalendarCheck className="w-3.5 h-3.5" />
            Real-time Slot Availability
          </span>
          <h1 className="text-3xl sm:text-4xl font-bold tracking-tight">
            Find your specialist & book in seconds
          </h1>
          <p className="text-teal-100 text-sm sm:text-base">
            Browse doctors across departments, inspect live consultation slots, manage visits, and download digital prescriptions.
          </p>
        </div>

        <div className="mt-6 max-w-xl relative">
          <Search className="w-5 h-5 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by doctor name, specialization, or department..."
            className="w-full pl-11 pr-4 py-3 rounded-xl bg-white text-slate-900 placeholder:text-slate-400 text-sm shadow-sm focus:outline-none focus:ring-2 focus:ring-teal-300"
          />
        </div>
      </section>

      <section className="space-y-4">
        <div className="flex flex-wrap items-center gap-2">
          <button
            onClick={() => setSelectedDept('')}
            className={`px-3.5 py-1.5 rounded-full text-xs font-semibold border transition-colors ${
              !selectedDept
                ? 'bg-teal-700 text-white border-teal-700'
                : 'bg-white text-slate-600 border-slate-200 hover:border-teal-600'
            }`}
          >
            All Departments
          </button>
          {departments.map((dept) => (
            <button
              key={dept._id}
              onClick={() => setSelectedDept(dept._id)}
              className={`px-3.5 py-1.5 rounded-full text-xs font-semibold border transition-colors ${
                selectedDept === dept._id
                  ? 'bg-teal-700 text-white border-teal-700'
                  : 'bg-white text-slate-600 border-slate-200 hover:border-teal-600'
              }`}
            >
              {dept.name}
            </button>
          ))}
        </div>

        {loading ? (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
            {[1, 2, 3].map((i) => (
              <div key={i} className="h-56 rounded-2xl bg-white border border-slate-200 animate-pulse" />
            ))}
          </div>
        ) : doctors.length === 0 ? (
          <div className="bg-white rounded-2xl border border-slate-200 p-12 text-center text-slate-500">
            No doctors match your search criteria.
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
            {doctors.map((doc) => (
              <div
                key={doc._id}
                className="bg-white rounded-2xl border border-slate-200 p-6 shadow-sm hover:shadow-md hover:border-teal-300 transition-all flex flex-col justify-between"
              >
                <div>
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-center gap-3">
                      <div className="w-12 h-12 rounded-xl bg-teal-50 text-teal-700 flex items-center justify-center font-bold text-lg">
                        {doc.user?.name?.charAt(0) || 'D'}
                      </div>
                      <div>
                        <h2 className="font-bold text-slate-900">Dr. {doc.user?.name}</h2>
                        <p className="text-xs font-medium text-teal-700">{doc.specialization}</p>
                      </div>
                    </div>
                    <span className="text-sm font-bold text-slate-900 bg-slate-100 px-2.5 py-1 rounded-lg">
                      ${doc.fee}
                    </span>
                  </div>

                  <p className="mt-4 text-xs text-slate-600 line-clamp-2">
                    {doc.bio || `${doc.qualification} specialist in ${doc.department?.name || 'medicine'}.`}
                  </p>

                  <div className="mt-4 grid grid-cols-2 gap-2 text-xs text-slate-600">
                    <div className="flex items-center gap-1.5">
                      <Building2 className="w-3.5 h-3.5 text-slate-400" />
                      {doc.department?.name || 'General'}
                    </div>
                    <div className="flex items-center gap-1.5">
                      <Award className="w-3.5 h-3.5 text-slate-400" />
                      {doc.experience} yrs exp
                    </div>
                    <div className="flex items-center gap-1.5">
                      <Clock className="w-3.5 h-3.5 text-slate-400" />
                      {doc.slotDuration} min slot
                    </div>
                    <div className="flex items-center gap-1.5">
                      <Stethoscope className="w-3.5 h-3.5 text-slate-400" />
                      Room {doc.roomNumber || 'OPD'}
                    </div>
                  </div>
                </div>

                <Link
                  to={`/doctors/${doc._id}`}
                  className="mt-5 w-full inline-flex items-center justify-center py-2.5 px-4 rounded-xl bg-teal-700 text-white text-sm font-semibold hover:bg-teal-800 transition-colors"
                >
                  View Schedule & Book
                </Link>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}

