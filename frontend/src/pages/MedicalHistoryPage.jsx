import { useEffect, useState } from 'react';
import { FileDown, FileText, Pill } from 'lucide-react';
import api from '../api/client';

export default function MedicalHistoryPage() {
  const [prescriptions, setPrescriptions] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    api
      .get('/prescriptions/my')
      .then((res) => setPrescriptions(res.data.prescriptions || []))
      .catch((err) => setError(err.message))
      .finally(() => setLoading(false));
  }, []);

  const downloadPdf = async (id) => {
    try {
      const res = await api.get(`/prescriptions/${id}/pdf`, { responseType: 'blob' });
      const url = window.URL.createObjectURL(new Blob([res.data], { type: 'application/pdf' }));
      const a = document.createElement('a');
      a.href = url;
      a.download = `prescription-${id}.pdf`;
      a.click();
      window.URL.revokeObjectURL(url);
    } catch (err) {
      setError(err.message);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">Prescriptions & Medical History</h1>
        <p className="text-sm text-slate-500">Your chronological clinical summaries and downloadable Rx PDFs</p>
      </div>

      {error && (
        <div className="p-3 rounded-lg bg-rose-50 border border-rose-200 text-sm text-rose-700">
          {error}
        </div>
      )}

      {loading ? (
        <div className="py-12 text-center text-slate-500">Loading history...</div>
      ) : prescriptions.length === 0 ? (
        <div className="bg-white rounded-2xl border border-slate-200 p-12 text-center text-slate-500">
          <FileText className="w-10 h-10 mx-auto text-slate-300 mb-3" />
          No prescriptions issued yet. Completed consultations will appear here.
        </div>
      ) : (
        <div className="space-y-5">
          {prescriptions.map((rx) => (
            <div key={rx._id} className="bg-white rounded-2xl border border-slate-200 p-6 shadow-sm space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-slate-100">
                <div>
                  <h2 className="font-bold text-slate-900">
                    Dr. {rx.doctor?.user?.name} •{' '}
                    <span className="text-teal-700 font-medium">{rx.doctor?.department?.name}</span>
                  </h2>
                  <p className="text-xs text-slate-500">
                    Visit Date: {rx.appointment?.date || new Date(rx.createdAt).toLocaleDateString()}
                  </p>
                </div>
                <button
                  onClick={() => downloadPdf(rx._id)}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-teal-700 text-white text-xs font-semibold hover:bg-teal-800 self-start"
                >
                  <FileDown className="w-4 h-4" />
                  Download PDF
                </button>
              </div>

              <div>
                <p className="text-xs font-semibold uppercase tracking-wider text-slate-400">Diagnosis</p>
                <p className="text-sm text-slate-800 mt-0.5 font-medium">{rx.diagnosis}</p>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs border border-slate-200 rounded-lg overflow-hidden">
                  <thead className="bg-slate-50 text-slate-600">
                    <tr>
                      <th className="px-3 py-2 font-semibold">Medicine</th>
                      <th className="px-3 py-2 font-semibold">Dosage</th>
                      <th className="px-3 py-2 font-semibold">Frequency</th>
                      <th className="px-3 py-2 font-semibold">Duration</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {rx.medicines.map((m, idx) => (
                      <tr key={idx}>
                        <td className="px-3 py-2 font-medium text-slate-900 flex items-center gap-1.5">
                          <Pill className="w-3.5 h-3.5 text-teal-600" />
                          {m.name}
                        </td>
                        <td className="px-3 py-2 text-slate-600">{m.dosage}</td>
                        <td className="px-3 py-2 text-slate-600">{m.frequency}</td>
                        <td className="px-3 py-2 text-slate-600">{m.duration}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              {rx.notes && (
                <p className="text-xs text-slate-600 bg-slate-50 p-3 rounded-lg">
                  <span className="font-semibold text-slate-800">Notes: </span>
                  {rx.notes}
                </p>
              )}

              {rx.followUpDate && (
                <p className="text-xs font-semibold text-teal-700">
                  Follow-up recommended on: {rx.followUpDate}
                </p>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

