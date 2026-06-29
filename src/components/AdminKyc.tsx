import { useState } from 'react';
import { useData } from '../contexts/DataContext';
import { useAuth } from '../contexts/AuthContext';
import { KYC_DOC_TYPES, KycDocument, KycStatus } from '../types';
import {
  Shield, CheckCircle, XCircle, Search,
  FileText, Clock, ExternalLink
} from 'lucide-react';

export default function AdminKyc() {
  const { kycDocuments, reviewKycDocument } = useData();
  const { user, registeredClients, updateUserKycStatus } = useAuth();
  const [statusFilter, setStatusFilter] = useState<KycStatus | 'all'>('pending');
  const [searchTerm, setSearchTerm] = useState('');

  // Get clients with user info
  const clientsWithDocs = registeredClients.map(c => {
    const docs = kycDocuments.filter(d => d.userId === c.id);
    return { ...c, docs };
  }).filter(c => c.docs.length > 0 || statusFilter === 'all');

  const filtered = clientsWithDocs.filter(c => {
    const matchStatus = statusFilter === 'all' || c.docs.some(d => d.status === statusFilter);
    const matchSearch = c.email.toLowerCase().includes(searchTerm.toLowerCase()) || c.username.toLowerCase().includes(searchTerm.toLowerCase());
    return matchStatus && matchSearch;
  });

  const pendingCount = kycDocuments.filter(d => d.status === 'pending').length;
  const approvedCount = kycDocuments.filter(d => d.status === 'approved').length;
  const rejectedCount = kycDocuments.filter(d => d.status === 'rejected').length;
  const totalCount = kycDocuments.length;

  const handleReview = (doc: KycDocument, status: 'approved' | 'rejected') => {
    const notes = prompt(status === 'rejected' ? 'Enter reason for rejection:' : 'Enter approval notes (optional):');
    if (status === 'rejected' && !notes) return; // Require reason for rejection
    reviewKycDocument(doc.id, status, notes || '', user?.username || 'admin');

    // Update user KYC status in AuthContext
    const userDocs = kycDocuments.filter(d => d.userId === doc.userId);
    const updatedDocs = userDocs.map(d => d.id === doc.id ? { ...d, status } : d);
    const tradeLicenseStatus = (updatedDocs.find(d => d.docType === 'trade_license')?.status || 'not_submitted') as KycStatus;
    const idDocumentStatus = (updatedDocs.find(d => d.docType === 'id_document')?.status || 'not_submitted') as KycStatus;
    updateUserKycStatus(doc.userId, { tradeLicense: tradeLicenseStatus, idDocument: idDocumentStatus });
  };

  const statusBadge = (status: string) => {
    switch (status) {
      case 'approved': return <span className="flex items-center gap-1 px-2.5 py-1 bg-emerald-500/10 text-emerald-400 rounded-lg text-[11px] font-medium"><CheckCircle className="w-3 h-3" /> Approved</span>;
      case 'rejected': return <span className="flex items-center gap-1 px-2.5 py-1 bg-red-500/10 text-red-400 rounded-lg text-[11px] font-medium"><XCircle className="w-3 h-3" /> Rejected</span>;
      case 'pending': return <span className="flex items-center gap-1 px-2.5 py-1 bg-amber-500/10 text-amber-400 rounded-lg text-[11px] font-medium"><Clock className="w-3 h-3" /> Pending</span>;
      default: return <span className="flex items-center gap-1 px-2.5 py-1 bg-slate-500/10 text-slate-400 rounded-lg text-[11px] font-medium">Not Submitted</span>;
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-white flex items-center gap-3">
            <Shield className="w-7 h-7 text-cyan-400" />
            KYC Verification
          </h1>
          <p className="text-blue-200 text-sm mt-1">Review and approve client verification documents</p>
        </div>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-4 gap-4">
        {[
          { label: 'Total', count: totalCount, color: 'text-white', bg: 'bg-white/5' },
          { label: 'Pending', count: pendingCount, color: 'text-amber-400', bg: 'bg-amber-500/10' },
          { label: 'Approved', count: approvedCount, color: 'text-emerald-400', bg: 'bg-emerald-500/10' },
          { label: 'Rejected', count: rejectedCount, color: 'text-red-400', bg: 'bg-red-500/10' },
        ].map(s => (
          <div key={s.label} className={`${s.bg} border border-white/10 rounded-2xl p-4`}>
            <p className={`text-2xl font-bold ${s.color}`}>{s.count}</p>
            <p className="text-xs text-slate-400 mt-1">{s.label}</p>
          </div>
        ))}
      </div>

      {/* Filters */}
      <div className="flex items-center gap-3">
        <div className="flex gap-1 bg-white/5 rounded-xl p-1">
          {(['all', 'pending', 'approved', 'rejected'] as const).map(s => (
            <button key={s} onClick={() => setStatusFilter(s)}
              className={`px-4 py-2 rounded-lg text-sm font-medium transition-all capitalize ${
                statusFilter === s
                  ? 'bg-cyan-600 text-white'
                  : 'text-slate-400 hover:text-white'
              }`}>
              {s === 'pending' && <Clock className="w-3 h-3 inline mr-1" />}
              {s === 'approved' && <CheckCircle className="w-3 h-3 inline mr-1" />}
              {s === 'rejected' && <XCircle className="w-3 h-3 inline mr-1" />}
              {s}
            </button>
          ))}
        </div>
        <div className="relative flex-1 max-w-xs">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-500" />
          <input value={searchTerm} onChange={e => setSearchTerm(e.target.value)}
            className="w-full pl-9 pr-4 py-2 bg-white/5 border border-white/10 rounded-xl text-white text-sm"
            placeholder="Search by email or name..." />
        </div>
      </div>

      {/* Document List */}
      <div className="bg-white/5 border border-white/10 rounded-2xl overflow-hidden">
        {filtered.length === 0 ? (
          <div className="p-12 text-center text-slate-500">
            <Shield className="w-12 h-12 mx-auto mb-3 opacity-40" />
            <p>{searchTerm ? 'No matching clients found' : statusFilter === 'pending' ? 'No pending documents 🎉' : 'No KYC documents submitted yet'}</p>
          </div>
        ) : (
          <div className="divide-y divide-white/5">
            {filtered.map(client => (
              <div key={client.id} className="p-4 hover:bg-white/5 transition-colors">
                {/* Client Info */}
                <div className="flex items-center justify-between mb-3">
                  <div className="flex items-center gap-3">
                    <div className="w-9 h-9 rounded-full bg-gradient-to-br from-cyan-500/20 to-blue-600/20 flex items-center justify-center">
                      <span className="text-sm font-medium text-cyan-400">{client.email[0].toUpperCase()}</span>
                    </div>
                    <div>
                      <p className="text-sm font-medium text-white">{client.email}</p>
                      <p className="text-xs text-slate-500">ID: {client.id} · Balance: ${client.balance || 0}</p>
                    </div>
                  </div>
                  {/* Overall KYC Status */}
                  {(() => {
                    const docs = kycDocuments.filter(d => d.userId === client.id);
                    const hasPending = docs.some(d => d.status === 'pending');
                    const allApproved = docs.length > 0 && docs.every(d => d.status === 'approved');
                    return (
                      <span className={`px-3 py-1.5 rounded-lg text-xs font-medium ${
                        allApproved ? 'bg-emerald-600/20 text-emerald-400' :
                        hasPending ? 'bg-amber-600/20 text-amber-400' :
                        'bg-slate-600/20 text-slate-400'
                      }`}>
                        {allApproved ? '✅ Verified' : hasPending ? '⏳ Pending' : '❌ Incomplete'}
                      </span>
                    );
                  })()}
                </div>

                {/* Client's Documents */}
                {client.docs.length > 0 ? (
                  <div className="space-y-2 ml-12">
                    {client.docs.map(doc => {
                      const dtInfo = KYC_DOC_TYPES.find(d => d.key === doc.docType)!;
                      return (
                        <div key={doc.id} className="flex items-center justify-between p-3 bg-white/5 rounded-xl border border-white/5">
                          <div className="flex items-center gap-3">
                            <div className={`w-8 h-8 rounded-lg flex items-center justify-center ${
                              doc.status === 'approved' ? 'bg-emerald-500/20' :
                              doc.status === 'rejected' ? 'bg-red-500/20' : 'bg-amber-500/20'
                            }`}>
                              <FileText className={`w-4 h-4 ${
                                doc.status === 'approved' ? 'text-emerald-400' :
                                doc.status === 'rejected' ? 'text-red-400' : 'text-amber-400'
                              }`} />
                            </div>
                            <div>
                              <p className="text-sm text-white">{dtInfo.label}</p>
                              <p className="text-xs text-slate-500">{doc.fileName}</p>
                              <p className="text-[10px] text-slate-600">{new Date(doc.submittedAt).toLocaleString()}</p>
                              {doc.notes && <p className="text-xs text-slate-400 mt-0.5">Notes: {doc.notes}</p>}
                            </div>
                          </div>
                          <div className="flex items-center gap-2">
                            {/* View Document */}
                            <a href={doc.fileData} target="_blank" rel="noopener noreferrer"
                              className="p-2 hover:bg-white/10 rounded-lg text-slate-400 hover:text-white transition-all"
                              title="View document">
                              <ExternalLink className="w-4 h-4" />
                            </a>

                            {/* Approve / Reject Buttons */}
                            {doc.status === 'pending' && (
                              <>
                                <button onClick={() => handleReview(doc, 'approved')}
                                  className="flex items-center gap-1 px-3 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg text-xs font-medium transition-all">
                                  <CheckCircle className="w-3 h-3" /> Approve
                                </button>
                                <button onClick={() => handleReview(doc, 'rejected')}
                                  className="flex items-center gap-1 px-3 py-1.5 bg-red-600 hover:bg-red-700 text-white rounded-lg text-xs font-medium transition-all">
                                  <XCircle className="w-3 h-3" /> Reject
                                </button>
                              </>
                            )}
                            {doc.status !== 'pending' && statusBadge(doc.status)}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                ) : (
                  <p className="text-xs text-slate-500 ml-12">No documents submitted yet</p>
                )}
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
