import { useState, useRef } from 'react';
import { useAuth } from '../contexts/AuthContext';
import { useData } from '../contexts/DataContext';
import { KYC_DOC_TYPES, KycDocType } from '../types';
import {
  Upload, Shield, CheckCircle, AlertCircle, Clock,
  FileText, Loader, Info
} from 'lucide-react';

export default function KycUpload() {
  const { user } = useAuth();
  const { addKycDocument, getKycForUser } = useData();
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [selectedType, setSelectedType] = useState<KycDocType | null>(null);
  const [dragOver, setDragOver] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [message, setMessage] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  const userDocs = user ? getKycForUser(user.id) : [];

  const handleFile = async (file: File) => {
    if (!selectedType) { setMessage({ type: 'error', text: 'Please select a document type first' }); return; }
    if (file.size > 10 * 1024 * 1024) { setMessage({ type: 'error', text: 'File too large. Maximum 10 MB.' }); return; }

    setUploading(true);
    setMessage(null);

    try {
      const reader = new FileReader();
      const base64 = await new Promise<string>((resolve, reject) => {
        reader.onload = () => resolve(reader.result as string);
        reader.onerror = () => reject(new Error('Failed to read file'));
        reader.readAsDataURL(file);
      });

      if (user) {
        addKycDocument(user.id, selectedType, file.name, base64);
        setMessage({ type: 'success', text: `${KYC_DOC_TYPES.find(d => d.key === selectedType)?.label} uploaded successfully! Awaiting admin review.` });
        setSelectedType(null);
        if (fileInputRef.current) fileInputRef.current.value = '';
      }
    } catch {
      setMessage({ type: 'error', text: 'Failed to upload file. Please try again.' });
    }
    setUploading(false);
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setDragOver(false);
    if (e.dataTransfer.files.length > 0) handleFile(e.dataTransfer.files[0]);
  };

  const statusBadge = (status: string) => {
    switch (status) {
      case 'approved': return <span className="flex items-center gap-1 px-2.5 py-1 bg-emerald-500/10 text-emerald-400 rounded-lg text-[11px] font-medium"><CheckCircle className="w-3 h-3" /> Approved</span>;
      case 'rejected': return <span className="flex items-center gap-1 px-2.5 py-1 bg-red-500/10 text-red-400 rounded-lg text-[11px] font-medium"><AlertCircle className="w-3 h-3" /> Rejected</span>;
      case 'pending': return <span className="flex items-center gap-1 px-2.5 py-1 bg-amber-500/10 text-amber-400 rounded-lg text-[11px] font-medium"><Clock className="w-3 h-3" /> Pending</span>;
      default: return <span className="flex items-center gap-1 px-2.5 py-1 bg-slate-500/10 text-slate-400 rounded-lg text-[11px] font-medium">Not Submitted</span>;
    }
  };

  return (
    <div className="max-w-3xl mx-auto space-y-8">
      {/* Header */}
      <div>
        <h1 className="text-2xl font-bold text-white flex items-center gap-3">
          <Shield className="w-7 h-7 text-cyan-400" />
          Verification (KYC)
        </h1>
        <p className="text-slate-400 text-sm mt-1">
          Submit required documents to unlock all platform features.
        </p>
      </div>

      {/* Requirements Notice */}
      <div className="bg-gradient-to-br from-cyan-500/5 to-blue-600/5 border border-cyan-500/10 rounded-2xl p-6">
        <h3 className="text-sm font-semibold text-white mb-3 flex items-center gap-2">
          <Info className="w-4 h-4 text-cyan-400" />
          What's Required
        </h3>
        <div className="space-y-3">
          {KYC_DOC_TYPES.map(dt => {
            const doc = userDocs.find(d => d.docType === dt.key);
            const docStatus = doc?.status || 'not_submitted';
            return (
              <div key={dt.key} className="flex items-center justify-between p-3 bg-white/5 rounded-xl">
                <div className="flex items-center gap-3">
                  <div className={`w-8 h-8 rounded-lg flex items-center justify-center ${
                    docStatus === 'approved' ? 'bg-emerald-500/20 text-emerald-400' :
                    docStatus === 'rejected' ? 'bg-red-500/20 text-red-400' :
                    docStatus === 'pending' ? 'bg-amber-500/20 text-amber-400' :
                    'bg-slate-500/20 text-slate-400'
                  }`}>
                    <FileText className="w-4 h-4" />
                  </div>
                  <div>
                    <p className="text-sm text-white font-medium">{dt.label}</p>
                    <p className="text-xs text-slate-500">{dt.desc}</p>
                    <p className="text-[10px] text-cyan-400/70 mt-0.5">Required for: {dt.requiredFor}</p>
                  </div>
                </div>
                {statusBadge(docStatus)}
              </div>
            );
          })}
        </div>
      </div>

      {/* Upload Form */}
      <div className="bg-white/5 border border-white/10 rounded-2xl p-6">
        <h3 className="text-lg font-semibold text-white mb-4">Upload Document</h3>

        {/* Document Type Selector */}
        <div className="flex flex-wrap gap-2 mb-5">
          {KYC_DOC_TYPES.map(dt => {
            const isSubmitted = userDocs.some(d => d.docType === dt.key && d.status !== 'rejected');
            return (
              <button key={dt.key} onClick={() => !isSubmitted && setSelectedType(dt.key)}
                disabled={isSubmitted}
                className={`flex items-center gap-2 px-4 py-2.5 rounded-xl text-sm font-medium transition-all border ${
                  selectedType === dt.key
                    ? 'bg-cyan-600/20 border-cyan-500/40 text-cyan-300'
                    : isSubmitted
                      ? 'bg-white/5 border-white/5 text-slate-600 cursor-not-allowed'
                      : 'bg-white/5 border-white/10 text-slate-400 hover:text-white hover:border-white/20'
                }`}>
                <FileText className="w-4 h-4" />
                {dt.label}
                {isSubmitted && <CheckCircle className="w-3 h-3 text-emerald-400/50" />}
              </button>
            );
          })}
        </div>

        {!selectedType && (
          <p className="text-sm text-slate-500 text-center py-4">Select a document type above to upload</p>
        )}

        {selectedType && (
          <>
            {/* Drop Zone */}
            <div
              onDragOver={e => { e.preventDefault(); setDragOver(true); }}
              onDragLeave={() => setDragOver(false)}
              onDrop={handleDrop}
              onClick={() => fileInputRef.current?.click()}
              className={`border-2 border-dashed rounded-2xl p-8 text-center cursor-pointer transition-all ${
                dragOver ? 'border-cyan-500 bg-cyan-500/5' : 'border-white/10 hover:border-cyan-500/30 hover:bg-white/5'
              }`}>
              <input ref={fileInputRef} type="file" accept=".pdf,.jpg,.jpeg,.png,.webp" className="hidden"
                onChange={e => e.target.files?.[0] && handleFile(e.target.files[0])} />
              <Upload className="w-10 h-10 text-slate-400 mx-auto mb-3" />
              <p className="text-white font-medium mb-1">Drop your document here or click to browse</p>
              <p className="text-xs text-slate-500">PDF, JPG, PNG up to 10 MB</p>
            </div>

            {uploading && (
              <div className="flex items-center justify-center gap-2 mt-4 text-sm text-slate-400">
                <Loader className="w-4 h-4 animate-spin" /> Uploading...
              </div>
            )}

            {message && (
              <div className={`flex items-center gap-2 p-3 rounded-xl text-sm mt-4 ${
                message.type === 'success'
                  ? 'bg-emerald-500/10 border border-emerald-500/20 text-emerald-300'
                  : 'bg-red-500/10 border border-red-500/20 text-red-300'
              }`}>
                {message.type === 'success' ? <CheckCircle className="w-4 h-4 flex-shrink-0" /> : <AlertCircle className="w-4 h-4 flex-shrink-0" />}
                {message.text}
              </div>
            )}
          </>
        )}
      </div>

      {/* Submitted Documents */}
      {userDocs.length > 0 && (
        <div className="bg-white/5 border border-white/10 rounded-2xl overflow-hidden">
          <div className="p-4 border-b border-white/10">
            <h3 className="text-lg font-semibold text-white">Submitted Documents ({userDocs.length})</h3>
          </div>
          <div className="divide-y divide-white/5">
            {userDocs.map(doc => {
              const dtInfo = KYC_DOC_TYPES.find(d => d.key === doc.docType)!;
              return (
                <div key={doc.id} className="p-4 flex items-center justify-between hover:bg-white/5 transition-colors">
                  <div className="flex items-center gap-3">
                    <div className={`w-8 h-8 rounded-lg flex items-center justify-center ${
                      doc.status === 'approved' ? 'bg-emerald-500/20' :
                      doc.status === 'rejected' ? 'bg-red-500/20' :
                      'bg-amber-500/20'
                    }`}>
                      <FileText className={`w-4 h-4 ${
                        doc.status === 'approved' ? 'text-emerald-400' :
                        doc.status === 'rejected' ? 'text-red-400' :
                        'text-amber-400'
                      }`} />
                    </div>
                    <div>
                      <p className="text-sm text-white font-medium">{dtInfo.label}</p>
                      <p className="text-xs text-slate-500">{doc.fileName}</p>
                      <p className="text-[10px] text-slate-600">Submitted {new Date(doc.submittedAt).toLocaleDateString()}</p>
                    </div>
                  </div>
                  <div className="text-right">
                    {statusBadge(doc.status)}
                    {doc.notes && <p className="text-xs text-slate-500 mt-1 max-w-[200px] truncate">{doc.notes}</p>}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
